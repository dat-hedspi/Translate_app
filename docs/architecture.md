# Kiến trúc đề xuất: Ứng dụng dịch realtime cho cuộc họp

> Phiên bản: 1.2 · Ngày: 2026-12-07 · Đầu vào: [srs.md](srs.md) v1.2
> v1.1: dịch realtime bằng Azure Translator; kiểm tra theo ngữ cảnh và memo bằng Claude Code chạy nền (gói Claude của người dùng); bỏ Claude API.
> v1.2: cập nhật ADR-002 theo kết quả spike C01 (Linux dùng `parec`; Windows/macOS dùng loopback của Electron; khung gửi qua `ipcRenderer.send`).
> Bối cảnh: dự án cá nhân, toàn bộ code do AI viết (vibe code), ưu tiên ra bản dùng được nhanh nhất.
> Các ADR ở trạng thái **Đề xuất**. ADR-002 đã cập nhật sau spike C01 (chốt từng OS khi có kết quả test tay, xem [test-log.md](test-log.md)); ADR-003 chốt sau C02 (xem [implementation-plan.md](implementation-plan.md)).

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
        MT["M-MT: dịch realtime (Azure Translator + từ điển)"]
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
    AZ["Azure AI Speech (STT)"]
    AZT["Azure AI Translator"]
    CC["Claude Code CLI trên máy (gói Claude của người dùng)"]
    GH["GitHub Releases"]

    Renderer <-- "IPC có kiểu (contextBridge)" --> Main
    AUD --> SES
    HELPER -. "PCM qua stdout" .-> AUD
    SES --> STT --> AZ
    SES --> MT --> AZT
    SES --> VER --> CCR
    SES --> MEMO --> CCR
    CCR --> CC
    SES --> BUF
    SES --> STORE
    GLO --> STORE
    UPD --> GH
```

**Luồng realtime một câu:** micro / âm thanh hệ thống → M-AUDIO (PCM 16 kHz) → M-STT (stream; nhận về câu tạm, câu chốt, ngôn ngữ, người nói, độ tin cậy) → M-SESSION (ghi segment vào M-STORE) → M-MT (Azure Translator, áp từ điển) → M-STORE → đẩy sự kiện qua IPC → renderer vẽ hai khung. Song song, M-VERIFY gom câu chưa kiểm tra mỗi 20 giây / 8 câu, gửi kèm ngữ cảnh cho Claude Code chạy nền; bản dịch được sửa thì cập nhật DB và UI (FR-TRN-007, 018..022).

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
- **Rủi ro:** micro thu lại tiếng loa khi họp online, sinh câu trùng. Khuyến nghị dùng tai nghe; C09 có thêm bước lọc câu trùng giữa hai nguồn trong khoảng 2 giây.
- **Module:** `src/main/audio/` (`AudioSource`, `AudioCaptureService`, `LinuxSystemSource`, `permissions`), `src/renderer/audio/` (worklet, `capture.ts`), `src/shared/audio/` (resample, PCM, WAV).
- **Trạng thái:** Linux **chốt**. Windows, macOS **chờ test tay** theo [test-log.md](test-log.md).

### ADR-003: Nhận dạng giọng nói (STT) qua adapter
- **Interface `SttProvider`:** `start(lang, candidates, phraseList) → stream` các sự kiện `{partial | final, text, lang, speaker, confidence, tStart, tEnd}`.
- **Tiêu chí chọn**, đo bằng script ở C02:
  1. Có tiếng Việt, Nhật, Anh, streaming, ra câu tạm.
  2. Nhận diện ngôn ngữ liên tục giữa 2 ứng viên (cần cho FR-TRN-009).
  3. Phân biệt người nói realtime.
  4. Có phrase list / custom vocabulary để tăng độ chính xác bằng từ điển (FR-TRN-008).
  5. Điều khoản: không lưu, không dùng để huấn luyện (CON-03).
  6. Độ chính xác (NFR-ACC-004), độ trễ, chi phí theo giờ.
- **Đề xuất mặc định:** **Azure AI Speech** (ConversationTranscriber, có phân biệt người nói realtime, nhận diện ngôn ngữ liên tục, phrase list, có SDK JavaScript). Có gói miễn phí giới hạn số giờ mỗi tháng, đủ cho PoC (xác minh hạn mức ở C02).
- **Ứng viên so sánh:** Soniox, Deepgram. Mọi thông tin về hỗ trợ tiếng Việt, điều khoản và giá **phải xác minh lại ở C02**; tài liệu này không khẳng định.
- **Trạng thái:** chốt sau C02. Adapter giúp đổi nhà cung cấp mà không sửa phần còn lại.

### ADR-004: Dịch realtime bằng Azure Translator, kiểm tra theo ngữ cảnh và memo bằng Claude Code chạy nền
- **Bối cảnh:** dự án cá nhân, muốn không phát sinh chi phí API (USER-P4-5, USER-P4-6). Người dùng đã có gói Claude.
- **Dịch realtime (FR-TRN-005, 006, 008, 009) — interface `Translator`, bản thật `AzureTranslator`:**
  - Azure AI Translator, gói F0 miễn phí 2 triệu ký tự/tháng (tra ngày 2026-12-07; xác minh lại ở C02).
  - Áp từ điển bằng cơ chế dynamic dictionary của Azure Translator (đánh dấu thuật ngữ kèm cách dịch cố định trong câu gửi đi).
  - Bản dịch tạm: chỉ dịch lại khi câu dài thêm ≥ 30% và cách lần trước ≥ 1,5 giây, để tiết kiệm ký tự.
- **Kiểm tra theo ngữ cảnh (FR-TRN-007, 018..022) — module M-VERIFY:**
  - Gom câu chốt chưa kiểm tra, mỗi 20 giây hoặc 8 câu.
  - Gửi kèm: chủ đề, từ điển, 10–20 câu trước (lời gốc + bản dịch đã chốt).
  - Nhận về JSON `[{segment_id, status: "ok" | "fixed", translation}]`, kiểm tra bằng zod; sai định dạng thì gửi lại 1 lần, vẫn sai thì giữ "chưa kiểm tra".
  - Không ghi đè bản dịch người dùng đã sửa tay.
- **Memo (FR-MEMO-001..013) — interface `MemoGenerator`, bản thật dùng M-CCRUNNER:**
  - Đầu vào: bản ghi sau kiểm tra, câu đánh dấu, ghi chú.
  - Yêu cầu trả JSON theo schema 4 phần, mỗi ý có `source_times[]`.
  - Dự phòng: nút "Sao chép prompt + bản ghi" và ô dán kết quả (FR-MEMO-013).
- **M-CCRUNNER (chạy Claude Code nền):**
  - Gọi CLI `claude` ở chế độ không tương tác (headless, `-p`), đầu ra JSON.
  - Trong lúc họp giữ **một phiên chạy liên tục** (đầu vào/đầu ra dạng stream JSON) để tránh mất vài giây khởi động mỗi lô. Nếu chế độ này không ổn định thì gọi `-p` từng lô.
  - **Cờ dòng lệnh cụ thể phải lấy từ tài liệu Claude Code hiện hành ở chunk C19**, không viết theo trí nhớ.
  - **An toàn:** chạy trong thư mục tạm rỗng, tắt mọi công cụ (không đọc/ghi file, không chạy lệnh), chỉ trao đổi văn bản qua stdin/stdout, có timeout.
  - Model dùng theo mặc định của Claude Code, có thể đổi trong Cài đặt.
  - Kiểm tra cài đặt / đăng nhập bằng lệnh xem phiên bản và một lời gọi thử ngắn (FR-CFG-007).
- **Thông tin xác thực:**
  - App **không** đọc, lưu hay dùng token của gói Claude. App chỉ gọi CLI Claude Code mà bạn đã tự đăng nhập (`claude` login hoặc `claude setup-token`).
  - Chỉ dùng cá nhân, không phát hành app cho người khác dùng chung gói.
  - Mỗi lô kiểm tra và memo tính vào hạn mức gói Claude của bạn; hết hạn mức thì app chạy theo FR-TRN-021.
- **Dữ liệu:**
  - Nội dung gửi qua Claude Code dùng gói cá nhân chịu điều khoản người dùng cá nhân của Anthropic; phải tắt cài đặt cho phép dùng dữ liệu để cải thiện mô hình (NFR-SEC-004, TBD-12).
  - Azure: xác minh điều khoản dữ liệu ở C02.
- **Phương án đã loại:**
  - Claude API: chất lượng và tốc độ tốt nhất, nhưng phát sinh chi phí; giữ lại làm phương án nâng cấp vì cùng interface `Translator` / `MemoGenerator`.
  - Gọi Claude Code từng câu: chậm và tốn hạn mức.
  - Dùng token gói Claude để gọi API trực tiếp: trái mục đích của token, rủi ro bị khóa.

### ADR-005: Lưu trữ cục bộ có mã hóa
- **CSDL:** SQLite qua `better-sqlite3-multiple-ciphers` (SQLCipher), có FTS5 để tìm kiếm (FR-HIS-002).
- **Khóa mã hóa:** sinh ngẫu nhiên lần đầu, bọc bằng Electron `safeStorage` (Windows DPAPI / macOS Keychain / Linux libsecret), nên gắn với tài khoản hệ điều hành (NFR-SEC-001). API key lưu cùng cơ chế (NFR-SEC-002).
- **Ghi dữ liệu:**
  - Mỗi câu chốt được ghi ngay một transaction, chế độ WAL, nên mất tối đa < 10 giây (NFR-REL-001).
  - Âm thanh giữ tạm khi mất mạng ghi ra file tạm đã mã hóa, xóa ngay sau khi dịch bù (NFR-SEC-005).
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
| M-MT | TRN-005, 006, 008, 009 | ADR-004 |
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

Hạn mức miễn phí tra ngày 2026-12-07 trên trang giá của Azure; phải xác minh lại ở C02 vì có thể thay đổi.

| Hạng mục | Miễn phí mỗi tháng | Tiêu hao ước tính | Đủ cho |
|---|---|---|---|
| Azure AI Speech (nhận dạng realtime) | 5 giờ âm thanh | 1 giờ họp = 1 giờ âm thanh mỗi nguồn; chế độ "cả hai" = 2 giờ | ~5 giờ họp (~2,5 giờ nếu thu cả micro và âm thanh hệ thống) |
| Azure AI Translator | 2 triệu ký tự | ~30–40 nghìn ký tự/giờ (câu chốt) + bản dịch tạm ×2–3 | ~20 giờ họp có bản dịch tạm, ~50 giờ nếu tắt bản dịch tạm |
| Claude Code (kiểm tra + memo) | Nằm trong gói Claude sẵn có | ~100–180 lô kiểm tra/giờ + 1 memo | Tùy hạn mức gói; đo ở C17 |

**Kết luận:** trong hạn mức thì không tốn thêm tiền. **Nút thắt là 5 giờ âm thanh của Azure Speech**: họp nhiều hơn mức đó mỗi tháng thì phần nhận dạng giọng nói phải trả theo giờ âm thanh (xem bảng giá Azure). App cần hiển thị số giờ / ký tự đã dùng trong tháng để bạn chủ động (đề xuất thêm ở C05, chưa có trong SRS).
