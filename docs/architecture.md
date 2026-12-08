# Kiến trúc đề xuất: Ứng dụng dịch realtime cho cuộc họp

> Phiên bản: 1.3 · Ngày: 2026-12-07 · Đầu vào: [srs.md](srs.md) v1.3
> v1.1: dịch realtime bằng Azure Translator; kiểm tra theo ngữ cảnh và memo bằng Claude Code chạy nền (gói Claude của người dùng); bỏ Claude API.
> v1.2: cập nhật ADR-002 theo kết quả spike C01 (Linux dùng `parec`; Windows/macOS dùng loopback của Electron; khung gửi qua `ipcRenderer.send`).
> v1.3: C02 đổi nhà cung cấp sang **Soniox** cho nhận dạng và dịch trong cùng một luồng (ADR-003, ADR-004, §5); người dùng chốt (USER-P4-7).
> Bối cảnh: dự án cá nhân, toàn bộ code do AI viết (vibe code), ưu tiên ra bản dùng được nhanh nhất.
> Các ADR ở trạng thái **Đề xuất**. ADR-002 đã cập nhật sau spike C01 (chốt từng OS khi có kết quả test tay, xem [test-log.md](test-log.md)); ADR-003 đã chọn Soniox ở C02, chờ số đo NT-02 (xem [implementation-plan.md](implementation-plan.md)).

## 1. Tổng quan

```mermaid
graph LR
    subgraph Renderer["Renderer (React + TypeScript) — chỉ giao diện"]
        UI1["Tạo họp"]
        UI2["Màn hình 2 khung"]
        UI3["Cửa sổ nhỏ"]
        UI4["Lịch sử / Chi tiết / Memo"]
        UI5["Từ điển · Cài đặt · Kiểm tra thiết bị"]
    end
    subgraph Main["Main process (Node + TypeScript) — toàn bộ nghiệp vụ"]
        SES["M-SESSION: máy trạng thái cuộc họp, điều phối pipeline"]
        AUD["M-AUDIO: thu micro / âm thanh hệ thống → PCM 16 kHz mono"]
        STT["M-STT: adapter nhận dạng giọng nói"]
        MT["M-MT: ghép bản dịch Soniox theo câu + từ điển"]
        VER["M-VERIFY: kiểm tra bản dịch theo ngữ cảnh, theo lô"]
        MEMO["M-MEMO: tạo memo"]
        CCR["M-CCRUNNER: chạy Claude Code nền"]
        BUF["M-BUFFER: giữ tạm âm thanh khi mất mạng"]
        STORE["M-STORE: SQLite mã hóa + FTS5"]
        GLO["M-GLO: từ điển, nhập/xuất Excel"]
        EXP["M-EXPORT: xuất .docx"]
        SET["M-SETTINGS: API key (safeStorage), cấu hình"]
        UPD["M-UPDATE: electron-updater"]
    end
    HELPER["Native helper macOS (Swift, ScreenCaptureKit) — chỉ khi cần"]
    SX["Soniox realtime (nhận dạng + dịch, WebSocket)"]
    CC["Claude Code CLI trên máy (gói Claude của người dùng)"]
    GH["GitHub Releases"]

    Renderer <-- "IPC có kiểu (contextBridge)" --> Main
    AUD --> SES
    HELPER -. "PCM qua stdout" .-> AUD
    SES --> STT --> SX
    STT --> MT --> SES
    SES --> VER --> CCR
    SES --> MEMO --> CCR
    CCR --> CC
    SES --> BUF
    SES --> STORE
    GLO --> STORE
    UPD --> GH
```

**Luồng realtime một câu:** micro / âm thanh hệ thống → M-AUDIO (PCM 16 kHz) → M-STT (Soniox, một luồng; nhận về câu tạm, câu chốt, ngôn ngữ, người nói, độ tin cậy và token bản dịch) → M-MT (ghép bản dịch vào câu) → M-SESSION (ghi segment và bản dịch vào M-STORE) → đẩy sự kiện qua IPC → renderer vẽ hai khung. Song song, M-VERIFY gom câu chưa kiểm tra mỗi 20 giây / 8 câu, gửi kèm ngữ cảnh cho Claude Code chạy nền; bản dịch được sửa thì cập nhật DB và UI (FR-TRN-007, 018..022).

## 2. Quyết định kiến trúc (ADR)

### ADR-001: Electron + TypeScript + React cho app desktop
- **Bối cảnh:** cần một codebase chạy trên Windows, macOS, Linux (CON-01) và AI viết được nhanh, ít lỗi.
- **Quyết định:** Electron (bản ổn định mới nhất), Vite, React, TypeScript strict. Đóng gói bằng electron-builder.
- **Lý do:** toàn bộ dùng một ngôn ngữ (TS), dữ liệu huấn luyện của AI rất nhiều nên AI viết tốt. Có sẵn `safeStorage`, `desktopCapturer`, cửa sổ luôn nổi, auto-update.
- **Đánh đổi:** bộ cài lớn (~100 MB), tốn RAM hơn Tauri. Chấp nhận được với NFR-PERF-004 đề xuất (≤ 600 MB).
- **Phương án đã loại:** Tauri. Nhỏ hơn, nhưng phải viết Rust cho phần âm thanh, AI hay mất nhiều vòng sửa lỗi biên dịch, chậm hơn khi vibe code.
- **Áp dụng cho:** toàn bộ FR; FR-SYS-001, FR-DSP-011.

### ADR-002: Thu âm thanh
- **Micro:** `getUserMedia` + AudioWorklet trong renderer. Bật `echoCancellation`, `noiseSuppression`, `autoGainControl`. Worklet trộn về mono, luồng chính của renderer resample về PCM 16 kHz mono Int16 (`StreamingResampler`, windowed-sinc, có lọc chống méo), gửi khung 100 ms sang main qua `ipcRenderer.send('audio:frame')`.
  - *Đổi so với v1.1:* bỏ MessagePort. 10 khung / giây / nguồn, mỗi khung 3,2 KB, nên IPC thường là đủ và đơn giản hơn. Nếu C17 đo thấy trễ thì mới chuyển sang MessagePort.
- **Âm thanh hệ thống (kết quả spike C01, Electron 45.6.1):**

| OS | Cách làm đã chọn | Bằng chứng | Phương án dự phòng |
|---|---|---|---|
| Windows 10/11 | `setDisplayMediaRequestHandler` trả `audio: 'loopback'`; renderer gọi `getDisplayMedia`, bỏ track video | Tài liệu Electron 45 (`electron.d.ts`, `Streams.audio`): loopback "currently only supported on Windows". **Chưa test tay** | Native addon WASAPI loopback |
| macOS 14.2+ | Như Windows. Từ Electron 39, Chromium dùng CoreAudio Tap trên macOS 14.2+. Cần khóa `NSAudioCaptureUsageDescription` trong Info.plist (đã thêm vào electron-builder) và quyền "System Audio Recording"; thiếu quyền thì track ở trạng thái `ended`, app báo `system-audio-denied` | Tài liệu desktopCapturer bản hiện hành; PR electron#53646. **Chưa test tay** | Helper Swift ScreenCaptureKit |
| macOS 13–14.1 | Chưa rõ loopback có chạy không (CoreAudio Tap cần 14.2) | Chưa có | Helper Swift ScreenCaptureKit (`SCStream`, `capturesAudio`) nếu test tay thất bại |
| Ubuntu 22.04+ | Main process chạy `parec --device=@DEFAULT_MONITOR@ --format=s16le --rate=16000 --channels=1 --raw`; PulseAudio / PipeWire (pipewire-pulse) tự đổi định dạng | Spike trên Ubuntu + PulseAudio: thu được tiếng phát ra (RMS 0,09–0,16). Chromium **không** liệt kê nguồn "Monitor of …" làm micro; loopback qua `getDisplayMedia` lần được lần lỗi `Invalid capture constraints` | Thiếu `parec` thì hướng dẫn `sudo apt install pulseaudio-utils`. Không dùng `pw-record` vì bản đang có không ghi rõ cách xuất raw ra stdout |

- **Bẫy trên Linux:** âm lượng của nguồn monitor có thể bị đặt rất thấp (máy dev: 8%, −66 dB), khi đó thu được gần như im lặng. App đọc mức này bằng `pactl get-source-volume @DEFAULT_MONITOR@`, cảnh báo khi dưới 50% và có nút "Đặt về 100%". App chỉ đổi khi người dùng bấm nút.
- **Quyền (FR-AUD-007):** main kiểm tra trước khi thu: micro trên macOS / Windows qua `systemPreferences.getMediaAccessStatus` (macOS hỏi nếu chưa quyết định), Screen Recording trên macOS, `parec` trên Linux. Renderer báo thêm lỗi chỉ phát hiện được khi mở luồng (từ chối micro, track `ended`). Quyền `media` chỉ cấp cho trang của app.
- **"Cả hai" (FR-AUD-003):** hai luồng riêng, mỗi luồng một phiên STT. Nhờ vậy biết chắc nguồn âm của từng câu (FR-SPK-004) và tránh trộn tiếng. Spike Linux: hai file ghi riêng, tiếng phát ra chỉ có ở luồng hệ thống khi dùng tai nghe.
- **Rủi ro:** micro thu lại tiếng loa khi họp online, sinh câu trùng. Khuyến nghị dùng tai nghe.
- **Lọc câu trùng (C09, `src/main/meeting/echo-filter.ts`):** hai câu khác nguồn bắt đầu cách nhau ≤ 2 giây và giống nhau ≥ 75% (hệ số Dice trên cặp ký tự, bỏ dấu câu / khoảng trắng / chữ hoa) thì coi là trùng. Giữ câu của âm thanh hệ thống: câu micro tới sau bị bỏ; câu micro đã hiện thì bị xóa khi câu hệ thống trùng tới (sự kiện `segment-removed`). Ngưỡng 75% là tạm, chỉnh sau khi họp thật.
- **Module:** `src/main/audio/` (`AudioSource`, `AudioCaptureService`, `LinuxSystemSource`, `permissions`), `src/renderer/audio/` (worklet, `capture.ts`), `src/shared/audio/` (resample, PCM, WAV).
- **Trạng thái:** Linux **chốt**. Windows, macOS **chờ test tay** theo [test-log.md](test-log.md).

### ADR-003: Nhận dạng giọng nói (STT) qua adapter: chọn Soniox
- **Interface `SttProvider`** (`src/main/providers/stt/types.ts`): `start({languages, phraseList, translation?}) → SttSession` với `write(pcm)`, `stop()`, `onEvent`, `onError`. Sự kiện: câu `partial | final` `{segmentId, text, lang, speaker, confidence, tStart, tEnd}` và `translation {finalText, pendingText, lang}`. Bản giả: `FakeSttProvider` đọc kịch bản JSON.
- **Tiêu chí chọn:**
  1. Có tiếng Việt, Nhật, Anh, streaming, ra câu tạm.
  2. Nhận diện ngôn ngữ liên tục (FR-TRN-009).
  3. Phân biệt người nói realtime.
  4. Có custom vocabulary (FR-TRN-008).
  5. Điều khoản: không lưu, không dùng để huấn luyện (CON-03).
  6. Độ chính xác (NFR-ACC-004), độ trễ, chi phí.
- **Kết quả tra cứu ở C02** (tài liệu chính thức, đọc ngày 2026-12-07; chi tiết và nguồn ở [poc-stt.md](poc-stt.md)):

| Tiêu chí | Azure AI Speech, gói F0 | Soniox `stt-rt-v6` |
|---|---|---|
| 3 ngôn ngữ, streaming, câu tạm | Có | Có |
| Nhận diện ngôn ngữ liên tục | Có (tối đa 10 ngôn ngữ) | Có, theo từng token |
| Phân biệt người nói realtime | Bảng giới hạn ghi F0 "Not applicable"; S0 tính phí riêng theo giờ | Có, tối đa 15 người, đã gồm trong giá |
| Số phiên đồng thời | **1, không nâng được** (chế độ "Cả hai" cần 2) | 10 |
| Custom vocabulary | Phrase list | `context.terms`, `translation_terms` |
| Dịch trong cùng luồng | Không có kèm phân biệt người nói | Có (`one_way` / `two_way`) |
| Không huấn luyện, không lưu | Có ("does not use customer data to improve its Speech models"; logging tắt sẵn) | Có ("never used to improve Soniox models"; realtime không lưu) |
| Giá | F0: 5 giờ âm thanh/tháng miễn phí; giá S0 chưa lấy được số | $0,12/giờ (gồm người nói, ngôn ngữ); dịch tính theo token |

- **Quyết định (người dùng chốt 2026-12-07, USER-P4-7):** **Soniox** qua WebSocket `wss://stt-rt.soniox.com/transcribe-websocket`, model `stt-rt-v6`, gói `ws` trong main process, xác thực bằng header `Authorization: Bearer`. Adapter: `SonioxSttProvider` + `SonioxSegmenter` (ghép token thành câu theo `<end>` / `<fin>` / đổi người nói).
- **Đã loại:** Azure AI Speech. Gói F0 không chạy được chế độ "Cả hai" và không có phân biệt người nói realtime; S0 tính thêm phí phân biệt người nói và vẫn cần dịch vụ dịch riêng. Adapter Azure viết thử ở C02 đã bỏ (chưa từng chạy với key thật).
- **Trạng thái:** đã chọn, **chờ số đo NT-02** trên bộ mẫu thật (`npm run eval:stt`). Nếu không đạt ngưỡng thì ghi số đo vào poc-stt.md và quyết định lại; adapter giúp đổi nhà cung cấp mà không sửa phần còn lại.

### ADR-004: Dịch realtime bằng Soniox, kiểm tra theo ngữ cảnh và memo bằng Claude Code chạy nền
- **Bối cảnh:** dự án cá nhân, muốn không phát sinh chi phí API (USER-P4-5, USER-P4-6). Người dùng đã có gói Claude.
- **Dịch realtime (FR-TRN-005, 006, 008, 009), sửa v1.3:**
  - Soniox dịch ngay trong luồng nhận dạng: `translation: {type: "two_way", language_a, language_b}` theo cặp ngôn ngữ nguồn – đích của cuộc họp. Ngôn ngữ thứ ba chỉ được ghi lời gốc, không dịch, khớp FR-TRN-009.
  - Từ điển: `context.translation_terms` (`{source, target}`) và `context.terms`, gửi một lần khi bắt đầu phiên.
  - **Đã làm ở C10:** `terms` = thuật ngữ gốc của các bộ đã chọn; `translation_terms` = thuật ngữ có cách dịch giữa hai ngôn ngữ của cuộc họp, cả hai chiều (vì `two_way`), trùng thì lấy bộ chọn trước; tối đa 500 mục. Sửa từ điển đang dùng → mở lại phiên (FR-GLO-008). Claude Code kiểm tra bản dịch cũng nhận danh sách thuật ngữ (C19).
  - **File Excel từ điển (C10, `exceljs`):** trang `Tu dien`, tiêu đề cố định `Thuật ngữ gốc | Ngôn ngữ gốc (vi / en / ja) | Tiếng Việt | Tiếng Anh | Tiếng Nhật`; sai tiêu đề = sai mẫu, không nhập dòng nào. Trùng thuật ngữ so khớp không phân biệt hoa thường.
  - Ghép bản dịch vào từng câu: tài liệu Soniox chỉ nói token dịch đến sau lời gốc "chunk by chunk", không gióng 1-1, không có dấu hiệu hết câu. Cách ghép làm ở **C03** dựa trên dữ liệu chạy thật ghi ở C02.
  - **Quy tắc tạm (C07, `src/main/meeting/translation-aligner.ts`), kiểm lại ở C03 bằng dữ liệu thật:**
    1. Câu chốt thuộc ngôn ngữ nguồn hoặc đích vào hàng đợi theo thứ tự chốt; câu ngôn ngữ thứ ba không vào (Soniox không dịch nó).
    2. Bản dịch đã chốt dồn vào câu đầu hàng; câu đầu hàng xong khi bản dịch có đủ số dấu kết câu bằng lời gốc (tối thiểu 1), phần dư chuyển sang câu kế tiếp.
    3. Chống kẹt: hàng đợi quá 3 câu thì chốt câu đầu với phần đã có.
    4. Kết thúc / tạm dừng phiên: chốt hết; câu chưa có chữ nào thành "Chưa dịch" (FR-TRN-011).
    5. Bản dịch tạm (FR-TRN-006) hiện ở câu đầu hàng; hàng đợi rỗng thì hiện dưới câu đang nói.
  - **FR-TRN-009 với `two_way` (C07):** Soniox dịch cả câu thuộc ngôn ngữ đích sang ngôn ngữ nguồn. App vẫn đưa câu đó vào hàng đợi để giữ đúng nhịp ghép, nhưng bỏ bản dịch và đánh "Không dịch". Nhờ vậy đảo chiều dịch (FR-MEET-012) không cần mở lại phiên Soniox: chỉ đổi câu nào được hiện bản dịch.
  - Interface `Translator` vẫn giữ cho phương án dự phòng **Azure AI Translator** (gói F0 2 triệu ký tự/tháng, dynamic dictionary) nếu tắt phần dịch của Soniox. Chỉ viết khi cần.
  - Chi phí: ~$0,06/giờ cho phần dịch (BA ước tính từ giá token; trang giá Soniox tự mâu thuẫn, xác nhận bằng hóa đơn thật).
- **Kiểm tra theo ngữ cảnh (FR-TRN-007, 018..022) — module M-VERIFY:**
  - Gom câu chốt chưa kiểm tra, mỗi 20 giây hoặc 8 câu.
  - Gửi kèm: chủ đề, từ điển, 10–20 câu trước (lời gốc + bản dịch đã chốt).
  - Nhận về JSON `[{segment_id, status: "ok" | "fixed", translation}]`, kiểm tra bằng zod; sai định dạng thì gửi lại 1 lần, vẫn sai thì giữ "chưa kiểm tra".
  - Không ghi đè bản dịch người dùng đã sửa tay.
- **Memo (FR-MEMO-001..013) — interface `MemoGenerator`, bản thật dùng M-CCRUNNER:**
  - Đầu vào: bản ghi sau kiểm tra, câu đánh dấu, ghi chú.
  - Yêu cầu trả JSON theo schema 4 phần, mỗi ý có `source_times[]`.
  - Dự phòng: nút "Sao chép prompt + bản ghi" và ô dán kết quả (FR-MEMO-013).
  - **Đã chốt ở C12** (`src/main/meeting/memo-service.ts`, `memo-format.ts`, prompt `src/main/prompts/memo.md`):
    - Không tách interface `MemoGenerator` riêng: `MemoService` gọi thẳng `ClaudeCodeRunner` (đã có bản Fake), đủ để test không gọi Claude thật.
    - Bản ghi gửi qua stdin dạng văn bản `[mm:ss] Người nói: lời gốc => bản dịch`, câu đánh dấu có `[QUAN TRỌNG]`, kèm ghi chú tay; dùng nội dung đã sửa tay nếu có. Claude trả JSON 4 phần (`summary`, `decisions`, `action_items{owner,task,due}`, `open_issues`), mỗi ý có `source_times[]`.
    - Phần đầu memo (tên, ngày giờ, thời lượng, khách hàng, người tham gia, chủ đề) do app dựng từ CSDL, không nhờ Claude. App đổi JSON sang markdown; mốc sai dạng bị bỏ.
    - Lưu `memos.content_json = {version:1, content}` (Claude / dán JSON) hoặc `{version:1, markdown}` (dán văn bản); bản sửa tay `edited_json = {version:1, markdown}`. Tạo lại xóa bản sửa tay (sau khi người dùng xác nhận).
    - Thứ tự khi kết thúc họp: `VerifyQueue.finish` (kiểm tra bù) → tạo memo, chạy nền; timeout 300 giây; sai định dạng gửi lại 1 lần. Chưa hiển thị dần nội dung trong lúc tạo (NFR-PERF-003 phần "hiển thị dần" để sau).
- **Mất kết nối (C09, `src/main/meeting/meeting-session.ts`):**
  - Lỗi mạng / lỗi tạm của Soniox, hoặc không mở được phiên: cuộc họp vẫn Đang họp, vẫn thu âm, âm thanh giữ trong RAM (tối đa 10 phút), thử kết nối lại sau 2, 5, 10, 20, 30 giây (rồi mỗi 30 giây).
  - Có mạng lại: mở phiên trực tiếp trước để câu mới hiện ngay; phần đã giữ được dịch bù bằng **phiên Soniox riêng**, gửi nhanh gấp 4 lần thời gian thực (tài liệu Soniox: "real time or faster"; tối đa 10 phiên đồng thời), mốc thời gian câu = mốc lúc bắt đầu giữ + thời gian trong phiên. Phiên dịch bù lỗi giữa chừng thì lần sau gửi lại cả đoạn nhưng bỏ các câu đã chèn.
  - Quá 10 phút: ngừng giữ, cảnh báo, ghi sự kiện `gap {fromMs, toMs}`.
  - Kết thúc khi còn âm thanh tạm: vẫn dịch bù khi có mạng; memo chờ `whenCaughtUp` rồi mới kiểm tra bù và tạo memo (FR-TRN-016).
  - Key bị từ chối / hết hạn mức (`auth`, `quota`): Gián đoạn và báo rõ (FR-CFG-006), không thử lại tự động.
  - Câu "Chưa dịch" (bản dịch không về kịp khi phiên đóng): `VerifyQueue` gửi kèm bản dịch rỗng, Claude Code dịch lại (FR-TRN-011). Không có Claude Code thì câu giữ "Chưa dịch".
- **M-CCRUNNER (chạy Claude Code nền):**
  - Gọi CLI `claude` ở chế độ không tương tác (headless, `-p`), đầu ra JSON.
  - Trong lúc họp giữ **một phiên chạy liên tục** (đầu vào/đầu ra dạng stream JSON) để tránh mất vài giây khởi động mỗi lô. Nếu chế độ này không ổn định thì gọi `-p` từng lô.
  - **Cờ dòng lệnh cụ thể phải lấy từ tài liệu Claude Code hiện hành ở chunk C19**, không viết theo trí nhớ.
  - **Đã chốt ở C19** (theo `claude --help` bản 2.1.333 và code.claude.com/docs/en/headless, đọc 2026-12-08; file `src/main/claude/claude-code-runner.ts`):
    - `claude -p --output-format json --json-schema <schema>`; kết quả hợp lệ ở trường `structured_output`, không có trường này thì coi là sai định dạng. Schema sinh từ zod, **bỏ khóa `$schema`** (CLI báo "not a valid JSON Schema" nếu có).
    - `--tools ""` (tắt mọi công cụ), `--strict-mcp-config`, `--disable-slash-commands`, `--no-session-persistence`, `--setting-sources project` và chạy trong thư mục tạm rỗng (không nạp hook / cài đặt của người dùng), `--system-prompt` là prompt kiểm tra cố định; dữ liệu cuộc họp chỉ đi qua stdin.
    - **Không dùng `--bare`**: chế độ đó không đọc đăng nhập OAuth của gói Claude.
    - Gọi `-p` riêng cho từng lô (phương án dự phòng ở trên), chưa dùng phiên chạy liên tục. Chạy thật 2026-12-08: lô 2 câu mất ~4 giây.
    - Lỗi: mã thoát ≠ 0 hoặc `is_error`; đọc chữ ở `result` để phân loại chưa đăng nhập / hết hạn mức (FR-TRN-021). Bản npm cũ trên Windows (`claude.cmd`) chạy qua shell nên chỉ truyền cờ cố định, chỉ dẫn gộp vào stdin, không có `--json-schema` (vẫn kiểm bằng zod).
  - **An toàn:** chạy trong thư mục tạm rỗng, tắt mọi công cụ (không đọc/ghi file, không chạy lệnh), chỉ trao đổi văn bản qua stdin/stdout, có timeout.
  - Model dùng theo mặc định của Claude Code, có thể đổi trong Cài đặt.
  - Kiểm tra cài đặt / đăng nhập bằng lệnh xem phiên bản và một lời gọi thử ngắn (FR-CFG-007).
- **Thông tin xác thực:**
  - App **không** đọc, lưu hay dùng token của gói Claude. App chỉ gọi CLI Claude Code mà bạn đã tự đăng nhập (`claude` login hoặc `claude setup-token`).
  - Chỉ dùng cá nhân, không phát hành app cho người khác dùng chung gói.
  - Mỗi lô kiểm tra và memo tính vào hạn mức gói Claude của bạn; hết hạn mức thì app chạy theo FR-TRN-021.
- **Dữ liệu:**
  - Nội dung gửi qua Claude Code dùng gói cá nhân chịu điều khoản người dùng cá nhân của Anthropic; phải tắt cài đặt cho phép dùng dữ liệu để cải thiện mô hình (NFR-SEC-004, TBD-12).
  - Soniox: đã xác minh ở C02, không dùng dữ liệu để huấn luyện, chế độ realtime không lưu (NFR-SEC-004).
- **Phương án đã loại:**
  - Claude API: chất lượng và tốc độ tốt nhất, nhưng phát sinh chi phí; giữ lại làm phương án nâng cấp vì cùng interface `Translator` / `MemoGenerator`.
  - Gọi Claude Code từng câu: chậm và tốn hạn mức.
  - Dùng token gói Claude để gọi API trực tiếp: trái mục đích của token, rủi ro bị khóa.

### ADR-005: Lưu trữ cục bộ có mã hóa
- **CSDL:** SQLite qua `better-sqlite3-multiple-ciphers` (SQLCipher), có FTS5 để tìm kiếm (FR-HIS-002).
- **Khóa mã hóa:** sinh ngẫu nhiên lần đầu, bọc bằng Electron `safeStorage` (Windows DPAPI / macOS Keychain / Linux libsecret), nên gắn với tài khoản hệ điều hành (NFR-SEC-001). API key lưu cùng cơ chế (NFR-SEC-002).
- **Đã làm ở C04** (`src/main/storage/`):
  - `better-sqlite3-multiple-ciphers` 13.2 (SQLite 3.54, bản build N-API dựng sẵn cho cả 3 hệ điều hành; dùng chung cho Node khi test và Electron, không phải build lại). Mã hóa kiểu SQLCipher v4, khóa thô 32 byte.
  - Khóa lưu trong `<userData>/data/db.key`, bọc bằng `safeStorage` bản bất đồng bộ (bản đồng bộ đã deprecated từ Electron 45). Mất file khóa khi đã có CSDL thì báo lỗi, không tự tạo khóa mới.
  - Linux không có kho khóa (backend `basic_text`) thì vẫn chạy nhưng đánh dấu bảo vệ yếu; C05 sẽ cảnh báo.
  - Tìm kiếm: FTS5 tokenizer `trigram remove_diacritics 1` (tìm được chuỗi con, không phân biệt dấu). Chữ "đ" được đổi sẵn thành "d" trong chỉ mục và trong từ khóa. Từ ngắn dưới 3 ký tự được ghép với từ bên cạnh; nếu cả từ khóa dưới 3 ký tự (vd "会議") thì tìm bằng LIKE.
  - Đóng gói: chỉ kèm file `.node` của hệ điều hành đích (electron-builder.yml).
- **Ghi dữ liệu:**
  - Mỗi câu chốt được ghi ngay một transaction, chế độ WAL, `synchronous = FULL`, nên mất tối đa < 10 giây (NFR-REL-001). Test kill -9 lúc đang ghi: không mất câu đã ghi xong.
  - **Sửa ở C09:** âm thanh giữ tạm khi mất mạng nằm trong **RAM**, không ghi ra đĩa (`src/main/meeting/hold-buffer.ts`): 10 phút PCM 16 kHz mono ≈ 19 MB mỗi nguồn. Dịch bù xong thì ghi đè 0 rồi bỏ (NFR-SEC-005). Không ghi đĩa nên không cần mã hóa và không sót file; đổi lại, thoát app khi chưa dịch bù xong thì phần đó mất (memo vẫn tạo lại được bằng tay, FR-MEMO-012). Kế hoạch ban đầu là file tạm mã hóa.
- **Bảng chính:**
  - `meetings` (id, tên, khách, người tham gia, chủ đề, nguồn, đích, nguồn âm, trạng thái, thời điểm bắt đầu/kết thúc)
  - `segments` (id, meeting_id, t_start, t_end, source_channel, speaker_id, lang, text, text_edited, translation, translation_edited, status: tạm/chốt/chưa dịch/không dịch, low_confidence, important)
  - `speakers` (meeting_id, label, display_name)
  - `notes`, `memos` (json, edited_json, created_at)
  - `glossaries`, `terms` (glossary_id, src, src_lang, vi, en, ja)
  - `meeting_glossaries`, `events` (đảo chiều dịch, mất kết nối, đổi nguồn)
  - `settings`

### ADR-006: Đóng gói và cập nhật
- **Đóng gói:** electron-builder ra NSIS (.exe), DMG (macOS: Intel + Apple Silicon), AppImage và .deb (Linux).
- **Cập nhật:** `electron-updater`, phát hành qua **GitHub Releases** của repo cá nhân (TBD-07). Build bằng GitHub Actions trên 3 hệ điều hành.
- **Ký số:**
  - **Tùy chọn** với dự án cá nhân. Không ký thì Windows hiện cảnh báo SmartScreen, macOS phải mở bằng chuột phải → Open.
  - Trên macOS, auto-update chỉ chạy tin cậy khi có Apple Developer ID và notarize. Không có thì cập nhật bằng cách tải DMG mới (FR-SYS-002 vẫn báo có bản mới).

- **Đã làm ở C16:**
  - `electron-builder.yml`: NSIS x64 (cài cho người dùng hiện tại, hỏi xóa dữ liệu khi gỡ qua `build/installer.nsh`, không hỏi khi gỡ để cập nhật), DMG + zip cho x64 và arm64 (ký ad-hoc `identity: '-'`, `hardenedRuntime: false`), AppImage + deb x64 (deb phụ thuộc thêm `pulseaudio-utils`). `productName` không dấu (`Dich hop`) để đường dẫn cài an toàn; tên hiển thị "Dịch họp" đặt ở lối tắt, Apps & features, menu Linux, `CFBundleDisplayName`. Tên file cài `translate-app-<version>-<os>-<arch>.<ext>`.
  - Thư mục dữ liệu cố định `<appData>/translate-app` (đặt trong main), giống nhau giữa bản dev và bản cài.
  - Phát hành: `.github/workflows/release.yml` chạy khi đẩy tag `v*` (kiểm tra trên Ubuntu, dựng trên Windows / macOS / Ubuntu), `--publish always` với `publish.provider=github`, `releaseType=release`. Cấu hình chính không đặt `publish` để dựng thử trên máy không cần repo (`npm run dist:linux`); bản đó không có `provider` trong `app-update.yml` nên app coi là không tự cập nhật.
  - `UpdateService` (`src/main/update/update-service.ts`): kiểm tra 5 giây sau khi mở app; không tự tải, không cài khi thoát; người dùng bấm Tải rồi Khởi động lại; đang họp thì chặn (FR-SYS-004); lỗi giữ bản cũ (FR-SYS-005). macOS chưa ký: nút mở trang Release để tải DMG.
  - FR-SYS-009 trên macOS / Linux: nút "Xóa toàn bộ dữ liệu" trong Cài đặt (xóa `data`, `debug-recordings`, khởi động lại) theo TBD-13.

### ADR-007: Phân tách tiến trình và bảo mật
- **Main process giữ:** API key, CSDL, mọi lời gọi mạng. Renderer `contextIsolation: true`, `nodeIntegration: false`, chỉ gọi API qua preload có kiểu (một file `ipc-contract.ts` dùng chung).
- **Log** (NFR-OBS-001): `electron-log`, có bộ lọc xóa nội dung cuộc họp và key trước khi ghi.

### ADR-008: Chiến lược kiểm thử cho code do AI viết
- **Unit (Vitest):**
  - máy trạng thái cuộc họp
  - repository
  - ghép ngữ cảnh dịch
  - nhập Excel
  - bộ đệm offline
- **Adapter giả:** `FakeSttProvider` phát lại file kịch bản JSON (câu tạm/chốt/ngôn ngữ/người nói), `FakeTranslator`, `FakeClaudeCodeRunner` (trả JSON định sẵn, giả lập chậm / hết hạn mức / sai định dạng). Nhờ vậy E2E chạy được không cần mạng và key.
- **E2E (Playwright cho Electron):** các use case chính UC-02, 03, 04, 07, 09, 11 với adapter giả.
- **Bộ đo thật** (`scripts/eval-*`): STT, dịch, độ trễ trên file âm thanh mẫu, dùng cho NFR-ACC/PERF. Không chạy trong CI, có tốn tiền.
- **Quy tắc:** mỗi chunk phải có test xanh và `npm run typecheck && npm run lint && npm test` sạch trước khi sang chunk sau.

## 3. Cấu trúc thư mục

```
/src
  /main            # Electron main: session, audio, stt, mt, memo, store, glo, export, settings, update
    /providers     # stt/azure.ts, stt/fake.ts, mt/azure.ts, mt/fake.ts, claude-code/runner.ts, claude-code/fake.ts
  /preload         # contextBridge, ipc-contract.ts
  /renderer        # React: pages/, components/, i18n/vi.json
  /shared          # types, ipc-contract, state machine định nghĩa
/native/macos-audio # helper Swift (chỉ nếu C01 cần)
/scripts           # eval-stt.ts, eval-mt.ts, eval-latency.ts, soak.ts
/tests             # unit, e2e, fixtures (kịch bản STT giả, file âm thanh mẫu không đưa lên git)
/docs              # srs, use-cases, rtm, architecture, implementation-plan
```

## 4. Ánh xạ module ↔ vùng yêu cầu

| Module | Vùng FR | ADR |
|---|---|---|
| M-AUDIO | AUD | ADR-002 |
| M-STT | TRN-001..004, 013, SPK-001, 004, 005 | ADR-003 |
| M-MT | TRN-005, 006, 008, 009 (Soniox trong luồng STT; ghép bản dịch theo câu) | ADR-004 |
| M-VERIFY | TRN-007, 018..022 | ADR-004 |
| M-CCRUNNER | dùng chung cho M-VERIFY, M-MEMO; CFG-007 | ADR-004 |
| M-SESSION | MEET, TRN-010..012, 014..017 | ADR-007 |
| M-BUFFER | TRN-014..017 | ADR-005 |
| M-STORE | HIS, MEET-015, TRN-010 | ADR-005 |
| M-MEMO | MEMO (gồm MEMO-013 dự phòng) | ADR-004 |
| M-GLO | GLO | ADR-005 |
| M-EXPORT | EXP | ADR-001 (thư viện `docx`) |
| M-SETTINGS | CFG | ADR-005, ADR-007 |
| M-UPDATE | SYS-002..005, 009 | ADR-006 |
| UI | DSP, MEET (màn hình), SYS-006..008 | ADR-001 |

## 5. Chi phí vận hành ước tính (TBD-05)

Sửa v1.3. Giá tra trên soniox.com/pricing ngày 2026-12-07; xác nhận lại bằng hóa đơn sau tháng dùng đầu tiên.

| Hạng mục | Đơn giá | Tiêu hao ước tính | Ví dụ 20 giờ họp / tháng |
|---|---|---|---|
| Soniox nhận dạng (đã gồm người nói, nhận diện ngôn ngữ) | $2 / 1 triệu token âm thanh (~30.000 token/giờ) + $4 / 1 triệu token chữ (~15.000 token/giờ) = **$0,12/giờ** | 1 giờ họp = 1 giờ âm thanh mỗi nguồn; chế độ "Cả hai" = 2 luồng | $2,4 (một nguồn) / $4,8 (cả hai) |
| Soniox dịch trong luồng | Tính theo token chữ đầu ra (trang giá tự mâu thuẫn) | BA ước tính **~$0,06/giờ** | ~$1,2 / ~$2,4 |
| Claude Code (kiểm tra + memo) | Nằm trong gói Claude sẵn có | ~100–180 lô kiểm tra/giờ + 1 memo | Tùy hạn mức gói; đo ở C17 |

**Kết luận:** khoảng **$0,18/giờ họp mỗi nguồn âm** (ước tính), tức ~$3,6/tháng nếu họp 20 giờ với một nguồn, ~$7,2 nếu dùng chế độ "Cả hai". Soniox trả trước (nạp tiền hoặc tự động nạp), không có phí tháng, không thấy credit miễn phí cho tài khoản API. App nên hiển thị số giờ đã dùng trong tháng (đề xuất thêm ở C05, chưa có trong SRS).
