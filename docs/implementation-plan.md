# Kế hoạch triển khai theo chunk (cho AI vibe code)

> Phiên bản: 1.2 · Ngày: 2026-12-07 · Đầu vào: [srs.md](srs.md) v1.3, [architecture.md](architecture.md), [use-cases.md](use-cases.md)
> Người làm: một người + AI (Claude Code). Mục tiêu: có bản dùng được trong họp thật sớm nhất, rồi mới đủ tính năng.
> Mỗi chunk là một lần giao việc cho AI. Kết thúc chunk phải có test xanh và một commit. Mã `AT-Cxx` là bộ kiểm thử nghiệm thu của chunk; `NT-xx` là kiểm thử phi chức năng (mục 5). RTM cột Plan ref / Test ref trỏ tới các mã này.

## 1. Lộ trình và mốc

| Mốc | Chunk | Kết quả | Điều kiện qua mốc |
|---|---|---|---|
| **M0: Gỡ rủi ro kỹ thuật** | C00 → C01 → C02 → C03 | Biết chắc thu được âm thanh hệ thống, STT và dịch máy đủ dùng | NT-02, NT-03 đạt trên Linux; có tỷ lệ đúng ý của bản dịch máy (NT-01 chốt ở C19); C01 chạy được trên Windows và macOS. Không đạt → xem mục 4 |
| **M1: Dùng được trong họp thật** | C04 → C05 → C06 → C07 → C08 → C19 → C12 | Tạo họp, xem 2 khung realtime, Claude kiểm tra bản dịch theo ngữ cảnh, lưu, memo tự tạo | Dùng thử 1 cuộc họp thật trên máy của bạn |
| **M2: Đủ tính năng** | C09 → C13 → C14 → C10 → C11 → C15 | Chống lỗi mất mạng, lịch sử, xuất Word, từ điển, cửa sổ nhỏ, kiểm tra thiết bị | Toàn bộ AT-C04..C15 xanh |
| **M3: Phát hành 3 OS** | C16 → C17 → C18 | Bộ cài 3 OS, tự cập nhật, NFR đạt, dùng thật ổn định | NT-01..NT-11 đạt; 3–5 cuộc họp thật không lỗi chặn |

Thứ tự ưu tiên giá trị trước: kiểm tra theo ngữ cảnh (C19) và memo (C12) được kéo lên M1 vì đó là phần làm nên độ chính xác (B6) và lý do dùng app sau họp. C19 dựng bộ chạy Claude Code nền mà C12 dùng lại.

```mermaid
gantt
    dateFormat  X
    axisFormat  %d
    title Khối lượng ước tính (ngày công của bạn, ±30%)
    section M0 Rủi ro
    C00 Khởi tạo           :c00, 0, 1
    C01 Thu âm 3 OS        :c01, after c00, 3
    C02 PoC STT            :c02, after c01, 2
    C03 Dịch realtime      :c03, after c02, 2
    section M1 Dùng được
    C04 Lưu trữ            :c04, after c03, 1
    C05 Cài đặt/key        :c05, after c04, 1
    C06 Tạo họp            :c06, after c05, 1
    C07 Pipeline realtime  :c07, after c06, 2
    C08 Giao diện 2 khung  :c08, after c07, 2
    C19 Kiểm tra ngữ cảnh  :c19, after c08, 2
    C12 Memo               :c12, after c19, 1
    section M2 Đủ tính năng
    C09 Chống lỗi          :c09, after c12, 2
    C13 Lịch sử, sửa       :c13, after c09, 2
    C14 Xuất Word          :c14, after c13, 1
    C10 Từ điển            :c10, after c14, 2
    C11 Cửa sổ nhỏ         :c11, after c10, 1
    C15 Kiểm tra thiết bị  :c15, after c11, 1
    section M3 Phát hành
    C16 Đóng gói, cập nhật :c16, after c15, 2
    C17 Kiểm thử NFR       :c17, after c16, 2
    C18 Dùng thật          :c18, after c17, 3
```

**Tổng ước tính: khoảng 34 ngày công (±30%)** của bạn, gồm cả review và test tay. Làm toàn thời gian khoảng 7 tuần, buổi tối/cuối tuần khoảng 3–4 tháng. Đây là ước lượng sơ bộ (ROM), chưa qua `myself-pm-estimate`.

## 2. Cách giao một chunk cho AI

Prompt mẫu, dùng cho mọi chunk (thay `Cxx`):

```
Đọc CLAUDE.md, docs/architecture.md và chunk Cxx trong docs/implementation-plan.md.
Chỉ làm phạm vi của Cxx. Đọc các FR/NFR được liệt kê trong docs/srs.md trước khi code.
Viết test trước cho từng tiêu chí AT-Cxx, rồi code cho tới khi
`npm run typecheck && npm run lint && npm test` sạch.
Cuối cùng: tóm tắt đã làm gì, FR nào đã đáp ứng, cái gì cần tôi test tay, và commit.
```

Có thể dùng pipeline `myself-dev-all` (phân tích → thiết kế → code → review) cho các chunk lớn (C07, C09, C12). Chunk nhỏ thì giao thẳng bằng prompt trên.

**Giao diện: dùng impeccable** (người dùng yêu cầu ngày 2026-12-07). Skill `impeccable` đã cài trong dự án tại `.github/skills/impeccable/SKILL.md`. Claude Code đọc file này trực tiếp và làm theo.
- **Chunk có giao diện:** C05 (Cài đặt), C06 (tạo cuộc họp), C08 (hai khung), C19 (hiển thị câu đã sửa), C12 (xem memo), C13 (lịch sử), C10 (từ điển), C11 (cửa sổ nhỏ), C15 (kiểm tra thiết bị, khôi phục). Màn debug âm thanh của C01 là màn tạm, không cần thiết kế.
- **Lần đầu, ở C05, trước khi code giao diện:**
  - chạy `impeccable init` để tạo `PRODUCT.md` (sản phẩm, người dùng, bối cảnh họp);
  - chốt hướng thiết kế cho cả app (`new-work`, phần visual world) và ghi vào `DESIGN.md`: màu, chữ, khoảng cách, token.
  - Hai file này dùng chung cho mọi chunk giao diện sau.
- **Mỗi chunk có giao diện:**
  - thiết kế màn hình theo impeccable, chế độ **Operate** (app làm việc, ưu tiên dễ đọc khi đang họp);
  - đọc `reference/craft-floor.md` trước khi sửa giao diện;
  - xem ảnh chụp màn hình thật (Playwright chụp cửa sổ Electron) trước khi kết thúc;
  - cuối chunk chạy `audit` và `polish`.
- **Quy tắc của dự án vẫn giữ:** chữ 100% tiếng Việt trong `vi.json`, renderer không gọi mạng. Font và tài nguyên đóng gói kèm app, không tải từ CDN.

**Chi phí khi phát triển và khi dùng:**
- Code bằng Claude Code với gói Claude của bạn (đăng nhập hoặc `claude setup-token`).
- App không dùng Claude API. Kiểm tra theo ngữ cảnh và memo gọi Claude Code đã đăng nhập trên máy, tính vào hạn mức gói.
- Mọi test dùng `FakeSttProvider` / `FakeTranslator` / `FakeClaudeCodeRunner`, không gọi dịch vụ thật.
- Soniox nhận dạng + dịch trả theo mức dùng (~$0,12–0,18/giờ âm thanh, xem architecture §5). Chỉ C02, C03, C17, C18 và lúc dùng thật mới tốn tiền.

## 3. Danh sách chunk

### C00: Khởi tạo dự án
- **Mục tiêu:** khung Electron + Vite + React + TypeScript chạy được, có CI.
- **Yêu cầu:** FR-SYS-008 (khung i18n tiếng Việt); nền cho mọi FR.
- **Việc cần làm:**
  - Tạo cấu trúc thư mục theo architecture §3.
  - Bật TS strict; ESLint + Prettier; Vitest; Playwright-Electron.
  - Tạo `ipc-contract.ts` với một kênh mẫu; preload dùng contextBridge.
  - Cấu hình electron-builder (chưa ký số).
  - GitHub Actions: typecheck, lint, test, build trên ubuntu/windows/macos.
  - Viết CLAUDE.md của dự án nếu chưa có (đã có sẵn ở thư mục gốc).
- **AT-C00:** `npm run dev` mở cửa sổ có tiêu đề tiếng Việt; 1 test unit + 1 test E2E mẫu xanh; CI xanh trên 3 OS.
- **Ước tính:** 1 ngày.

### C01: Thu âm đa nền tảng (spike rủi ro cao nhất)
- **Mục tiêu:** lấy được PCM 16 kHz mono từ micro, âm thanh hệ thống, và cả hai, trên 3 OS.
- **Yêu cầu:** FR-AUD-001, 002, 003, 004, 007; NFR-COMP-001, NFR-COMP-002 (phần thu âm).
- **Việc cần làm:**
  - Interface `AudioSource` (start/stop/onFrame/onLevel/onDeviceLost).
  - Micro qua getUserMedia + AudioWorklet.
  - Âm thanh hệ thống theo bảng ADR-002: làm Linux trước (máy dev), rồi Windows, rồi macOS. Nếu Electron không thu được trên macOS thì viết helper Swift ScreenCaptureKit.
  - Màn hình debug tạm: chọn thiết bị, thanh mức âm, nút ghi 10 giây ra file WAV để nghe lại.
  - Phát hiện thiếu quyền micro / Screen Recording và hiện hướng dẫn (FR-AUD-007).
- **AT-C01:**
  - Unit: resample 48k → 16k đúng độ dài.
  - Test tay trên mỗi OS: ghi được tiếng micro; ghi được tiếng YouTube/Zoom đang phát; chế độ "cả hai" ra 2 luồng riêng; từ chối quyền thì hiện hướng dẫn.
  - Ghi kết quả vào `docs/test-log.md`.
- **Lưu ý cho AI:**
  - Không có máy Windows/macOS thật thì không test được âm thanh. Bạn cần mượn máy hoặc dùng máy thật; máy ảo thường không có âm thanh hệ thống.
  - Chunk này cho phép AI thử nhiều cách; quyết định cuối ghi vào ADR-002.
- **Ước tính:** 3 ngày (có thể kéo dài nếu macOS khó).

### C02: PoC nhận dạng giọng nói + bộ đo
- **Mục tiêu:** chọn nhà cung cấp STT bằng số liệu.
- **Yêu cầu:** FR-TRN-001..004, FR-SPK-001, 005, FR-TRN-013 (độ tin cậy), FR-TRN-009 (nhận diện ngôn ngữ); NFR-ACC-003, NFR-ACC-004, NFR-PERF-001, NFR-SEC-004.
- **Việc cần làm** (sửa v1.2: tra cứu cho thấy Azure F0 không đáp ứng, người dùng chọn Soniox, USER-P4-7):
  - Interface `SttProvider` (ADR-003); `FakeSttProvider` đọc kịch bản JSON.
  - `SonioxSttProvider` (WebSocket, `stt-rt-v6`, nhận diện ngôn ngữ, phân biệt người nói, `context.terms`, dịch bật/tắt được) + `SonioxSegmenter` ghép token thành câu.
  - `scripts/eval-stt.ts`: chạy file WAV mẫu + transcript chuẩn → CER/WER, độ chính xác người nói, nhận diện ngôn ngữ, độ trễ chữ đầu tiên; `--probe` thử key và 2 phiên đồng thời. `scripts/make-stt-sample.ts` ghép đoạn ghi âm ngắn thành hội thoại mẫu có thời gian chuẩn.
  - Chuẩn bị bộ mẫu theo TBD-02 đề xuất. Âm thanh mẫu không commit lên git (`tests/fixtures/stt/` đã gitignore).
  - Đọc điều khoản dữ liệu của nhà cung cấp, ghi kết luận vào ADR-003 (CON-03).
  - Ghi chi phí vào architecture §5.
- **AT-C02:**
  - Unit: FakeStt phát đúng chuỗi partial → final; SonioxSegmenter, SonioxSttProvider (socket giả), bộ đo CER/WER / người nói.
  - Báo cáo `docs/poc-stt.md` có bảng số liệu và kết luận chọn nhà cung cấp.
- **NT-02:** đạt ngưỡng TBD-04 đề xuất; nếu không đạt thì ghi số đo được và quyết định.
- **Ước tính:** 2 ngày.

### C03: Ghép bản dịch Soniox theo câu + bộ đo dịch
- **Mục tiêu:** mỗi câu chốt có bản dịch trong ≤ 3 giây, áp đúng từ điển.
- **Yêu cầu:** FR-TRN-005, 006, 008, 009; NFR-PERF-002, NFR-SEC-004.
- **Việc cần làm** (sửa v1.2):
  - Đọc kết quả chạy thật của C02 với `--translate` (`tests/fixtures/stt/out/*.result.json`) để biết thứ tự token dịch so với lời gốc; chọn quy tắc ghép bản dịch vào từng câu, ghi vào ADR-004.
  - Module M-MT: nhận `SttEvent` (câu + bản dịch), phát `{segmentId, translation, final}`; câu khác cặp ngôn ngữ thì "Không dịch (khác ngôn ngữ nguồn)" (FR-TRN-009).
  - Từ điển qua `context.translation_terms` (FR-TRN-008).
  - Interface `Translator` + `FakeTranslator` (cho test và cho phương án dự phòng Azure Translator; chưa viết bản Azure trừ khi cần).
  - `scripts/eval-mt.ts`: xuất CSV chấm điểm (nguồn, bản dịch, cột "đúng ý / sai nhẹ / sai ý") để người chấm điền. Đây là tỷ lệ **bản dịch máy**, chỉ báo cáo.
  - Đo từ lúc dứt câu tới lúc có bản dịch (mở rộng `eval-stt`).
- **AT-C03:**
  - Unit: ghép bản dịch đúng câu theo các kịch bản token ghi từ dữ liệu thật; câu khác cặp ngôn ngữ không có bản dịch (FR-TRN-009).
  - Thuật ngữ trong từ điển nằm đúng trong `translation_terms` của cấu hình gửi Soniox.
- **NT-03:** ≥ 90% câu ≤ 3 giây. Ghi `docs/poc-mt.md` kèm tỷ lệ đúng ý của bản dịch máy và chi phí/giờ thực đo.
- **Ước tính:** 1,5 ngày.

### C04: Lưu trữ mã hóa
- **Mục tiêu:** CSDL SQLite mã hóa, repository, ghi từng câu ngay.
- **Yêu cầu:** FR-MEET-015, FR-TRN-010; NFR-SEC-001, NFR-REL-001.
- **Việc cần làm:**
  - `better-sqlite3-multiple-ciphers`, WAL; khóa bọc bằng `safeStorage`.
  - Migration v1 theo schema ADR-005; FTS5 cho segments/notes/memos.
  - Repository có kiểu cho mọi bảng.
- **AT-C04:**
  - Unit: CRUD từng repository.
  - Chép file DB sang thư mục khác và mở bằng khóa khác → không đọc được.
  - Kill tiến trình giữa lúc ghi → mở lại, mất ≤ 1 câu.
- **Ước tính:** 1 ngày.

### C05: Cài đặt, key Soniox, trạng thái Claude Code
- **Mục tiêu:** nhập và kiểm tra key Soniox; biết Claude Code có sẵn sàng không.
- **Yêu cầu:** FR-CFG-001..005, FR-CFG-007; NFR-SEC-002, NFR-SEC-004.
- **Việc cần làm:**
  - Màn Cài đặt: key Soniox, kiểm tra bằng một phiên ngắn, hiển thị che 4 ký tự cuối.
  - Mục "Claude Code": trạng thái đã cài / đã đăng nhập (dùng bộ kiểm tra của M-CCRUNNER; nếu C19 chưa làm thì tạm kiểm tra bằng lệnh xem phiên bản); nhắc tắt cài đặt dùng dữ liệu để cải thiện mô hình.
  - Hiển thị số giờ âm thanh đã dùng trong tháng và chi phí ước tính (đề xuất, chưa có trong SRS; bỏ được nếu muốn nhanh).
  - Chặn bắt đầu họp khi thiếu key Soniox; thiếu Claude Code thì chỉ cảnh báo.
- **AT-C05:**
  - Unit: key không hợp lệ không được lưu; key lưu đã mã hóa; không xuất hiện trong log.
  - E2E: chưa có key Soniox → nút Bắt đầu bị chặn kèm hướng dẫn; không có Claude Code → vẫn bắt đầu được, có cảnh báo.
- **Ước tính:** 1 ngày.

### C06: Màn hình tạo cuộc họp
- **Yêu cầu:** FR-MEET-001..007, FR-MEET-017, FR-GLO-006, FR-GLO-007 (chọn bộ từ điển; quản lý bộ ở C10), FR-AUD-001 (UI chọn thiết bị).
- **Việc cần làm:**
  - Form: tên mặc định ngày giờ; khách, người tham gia, chủ đề; nguồn/đích; nguồn âm; thiết bị; bộ từ điển.
  - Nhớ lần trước; lần đầu mặc định Nhật → Việt.
  - Hộp nhắc thông báo ghi lại.
- **AT-C06:**
  - Unit/E2E: nguồn = đích bị chặn; điền sẵn lần trước; hủy ở hộp nhắc không bắt đầu; đang có cuộc họp chưa kết thúc thì không tạo được.
- **Ước tính:** 1 ngày.

### C07: Pipeline họp realtime và máy trạng thái
- **Mục tiêu:** nối audio → STT → dịch → lưu → phát sự kiện UI; quản lý trạng thái cuộc họp.
- **Yêu cầu:** FR-MEET-008..014, FR-MEET-018, FR-TRN-001..006, FR-TRN-008..010 (tích hợp), FR-TRN-013, FR-SPK-001, 004, 005, FR-GLO-008; NFR-PERF-002.
- **Việc cần làm:**
  - `MeetingSession`: máy trạng thái Đang họp ⇄ Tạm dừng → Đã kết thúc, có Gián đoạn.
  - Tạm dừng thì dừng gửi âm thanh.
  - Đảo chiều dịch: ghi sự kiện; câu sau dùng chiều mới.
  - Đổi nguồn âm không ngắt cuộc họp.
  - Kết thúc cần xác nhận; đóng cửa sổ khi đang họp thì hỏi lại.
  - Sửa từ điển khi họp → áp dụng cho câu sau.
- **AT-C07:**
  - Unit máy trạng thái: mọi chuyển trạng thái hợp lệ/không hợp lệ.
  - E2E với FakeStt + FakeTranslator: kịch bản 20 câu → đủ 20 segment trong DB, đúng người nói, đúng nguồn âm, câu khác ngôn ngữ được đánh "Không dịch".
- **Ước tính:** 2 ngày.

### C08: Giao diện hai khung
- **Yêu cầu:** FR-DSP-001..010, FR-DSP-013, 014, 015, FR-SPK-002, 003, FR-MEET-010.
- **Việc cần làm:**
  - Hai khung đồng bộ theo hàng câu; chữ tạm khác kiểu; giờ + người nói.
  - Tự cuộn, nút "Về câu mới nhất".
  - Cỡ chữ, bố cục trái-phải / trên-dưới, nhớ lại lần sau.
  - Đánh dấu quan trọng; ghi chú tay; sao chép.
  - Đổi tên người nói (toàn bộ / một câu).
  - Trạng thái "Đang nghe…", "Tạm dừng".
  - Dùng virtualized list để họp 4 giờ (~2.000 câu) vẫn mượt.
- **AT-C08:**
  - E2E: kịch bản giả 200 câu cuộn mượt; cuộn lên thì dừng tự cuộn; đổi tên người nói áp dụng toàn bộ; đánh dấu và ghi chú lưu vào DB.
- **Ước tính:** 2 ngày.

### C19: Claude Code chạy nền: kiểm tra bản dịch theo ngữ cảnh
- **Mục tiêu:** trong lúc họp, Claude kiểm tra bản dịch theo lô và sửa trực tiếp trong ô dịch.
- **Yêu cầu:** FR-TRN-007, FR-TRN-018..022, FR-CFG-007; NFR-PERF-005, NFR-ACC-001 (bản sau kiểm tra), NFR-SEC-004.
- **Việc cần làm:**
  - Đọc tài liệu Claude Code hiện hành về chế độ không tương tác (headless): cờ đầu vào/ra JSON, phiên chạy liên tục, tắt công cụ, chọn model. **Không viết cờ theo trí nhớ.**
  - `ClaudeCodeRunner` (M-CCRUNNER):
    - kiểm tra cài đặt và đăng nhập;
    - gửi prompt và nhận JSON, có timeout và kiểm tra schema bằng zod;
    - chạy trong thư mục tạm rỗng, không cho dùng công cụ;
    - phát hiện hết hạn mức / chưa đăng nhập.
  - `FakeClaudeCodeRunner`: trả JSON định sẵn, giả lập chậm, hết hạn mức, sai định dạng.
  - `VerifyQueue` (M-VERIFY):
    - gom câu chưa kiểm tra mỗi 20 giây / 8 câu;
    - ghép ngữ cảnh (chủ đề, từ điển, 10–20 câu trước);
    - áp kết quả: "ok" thì đánh dấu "Đã kiểm tra"; "fixed" thì thay bản dịch trong DB và đẩy sự kiện cập nhật UI.
  - UI:
    - nhãn trạng thái từng câu;
    - câu bị sửa được thay text ngay trong ô dịch, làm nổi bật 5 giây;
    - xem được bản dịch máy ban đầu;
    - cửa sổ nhỏ cũng cập nhật.
  - Không ghi đè bản dịch đã sửa tay.
  - Lỗi thì giữ "chưa kiểm tra" và báo một lần. Khi kết thúc họp, kiểm tra bù toàn bộ câu chưa kiểm tra trước khi tạo memo.
  - Thêm prompt kiểm tra vào `src/main/prompts/verify.md`. Prompt phải yêu cầu:
    - giữ nguyên câu đúng;
    - chỉ sửa khi sai ý, sai thuật ngữ, sai kính ngữ / xưng hô;
    - tuân thủ từ điển;
    - trả đúng JSON.
- **AT-C19:**
  - Unit với Fake: lô 8 câu → đúng 8 kết quả; câu "fixed" đổi text trong DB và phát sự kiện UI.
  - Câu đã sửa tay không bị đổi.
  - Hết hạn mức → mọi câu sau giữ "chưa kiểm tra", cuộc họp vẫn chạy.
  - Kết thúc họp → kiểm tra bù xong mới gọi memo.
  - Test thật 1 lần: kịch bản 50 câu Nhật→Việt, đo độ trễ kiểm tra (NT-11) và số lượt dùng.
- **NT-01:** chấm tỷ lệ đúng ý của bản sau kiểm tra trên bộ mẫu, so với bản dịch máy (C03).
- **Ước tính:** 2 ngày.

### C12: Memo tự động
- **Yêu cầu:** FR-MEMO-001..013, FR-TRN-016 (chờ dịch bù xong mới tạo memo); NFR-PERF-003.
- **Phụ thuộc:** C19 (dùng lại `ClaudeCodeRunner`).
- **Việc cần làm:**
  - `ClaudeCodeMemoGenerator` qua `ClaudeCodeRunner`. Prompt trong `src/main/prompts/memo.md`, yêu cầu trả JSON theo schema (header, summary[], decisions[], action_items[{owner, task, due}], open_issues[]; mỗi ý có `source_times[]`), kiểm tra bằng zod.
  - Dự phòng FR-MEMO-013: nút "Sao chép prompt + bản ghi", ô dán kết quả (nhận JSON hoặc markdown).
  - Tiếng Việt; phần trống thì "Không có"; ưu tiên câu đánh dấu và ghi chú; dùng nội dung đã sửa tay.
  - Tự tạo khi kết thúc; nút tạo lại có cảnh báo; sửa memo; lỗi thì thử lại.
  - Bấm mốc thời gian → nhảy tới câu.
- **AT-C12:**
  - Unit với FakeMemo: schema hợp lệ; tạo lại cần xác nhận; lỗi giữ memo cũ.
  - Không có Claude Code → hiện nút sao chép prompt; dán kết quả → thành memo.
  - Test thật 1 lần với bản ghi mẫu 1 giờ, đo thời gian.
- **Ước tính:** 1 ngày.
- **→ Qua mốc M1:** dùng thử trong 1 cuộc họp thật.

### C09: Chống lỗi: mất mạng, thiết bị, dịch thất bại
- **Yêu cầu:** FR-TRN-011, 012, 014..017, FR-AUD-005, 006, FR-CFG-006; NFR-REL-002, NFR-SEC-005.
- **Việc cần làm:**
  - `AudioBuffer` giữ tạm tối đa 10 phút (file tạm mã hóa); dịch bù và chèn đúng thời gian; xóa file tạm.
  - Quá 10 phút thì ghi khoảng trống.
  - Câu "Chưa dịch" tự dịch lại; cảnh báo im lặng 30 giây; micro bị rút.
  - Key bị từ chối / hết hạn mức.
  - Lọc câu trùng giữa micro và âm thanh hệ thống (ADR-002).
- **AT-C09:**
  - Unit/E2E với Fake có chế độ "mất mạng": mất 2 phút → đủ câu sau khi có mạng; mất 12 phút → có khoảng trống đúng thời lượng; file tạm bị xóa.
  - Lỗi 401 từ provider → thông báo đúng.
- **Ước tính:** 2 ngày.

### C13: Lịch sử và sửa bản ghi
- **Yêu cầu:** FR-HIS-001..012, FR-SPK-002, 003 (sau họp), FR-DSP-010 (sau họp).
- **Việc cần làm:**
  - Danh sách + tìm kiếm FTS5 (tên, khách, khoảng ngày, từ khóa).
  - Chi tiết cuộc họp; sửa lời gốc (hỏi dịch lại), sửa bản dịch, đánh dấu "đã sửa".
  - Sửa thông tin cuộc họp; xóa nhiều có xác nhận; trạng thái Gián đoạn.
- **AT-C13:**
  - E2E: tìm từ khóa ra đúng cuộc họp; sửa câu → đánh dấu "đã sửa" và memo tạo lại dùng nội dung mới; không xóa được cuộc họp đang họp.
- **Ước tính:** 2 ngày.

### C14: Xuất Word
- **Yêu cầu:** FR-EXP-001..007; NFR-L10N-001.
- **Việc cần làm:**
  - Thư viện `docx`: thông tin cuộc họp, memo, bản ghi dạng bảng (giờ, người nói, gốc, dịch); câu quan trọng in đậm/tô màu; ghi chú.
  - Font hỗ trợ tiếng Việt và tiếng Nhật.
  - Lỗi lưu file thì chọn lại.
- **AT-C14:**
  - Unit: file sinh ra mở được, đọc lại bằng thư viện có đủ số câu.
  - Test tay: mở bằng Word/LibreOffice, chữ Nhật và tiếng Việt hiển thị đúng.
- **Ước tính:** 1 ngày.

### C10: Từ điển thuật ngữ
- **Yêu cầu:** FR-GLO-001..005, FR-GLO-008..013; NFR-ACC-005.
- **Việc cần làm:**
  - Quản lý bộ và thuật ngữ; báo trùng.
  - File Excel mẫu (`exceljs`); nhập có báo dòng lỗi, sai mẫu thì không nhập dòng nào; xuất đúng mẫu.
  - Bôi đen trong bản ghi → thêm vào từ điển.
  - Đưa từ điển vào phrase list của STT và prompt dịch.
- **AT-C10:**
  - Unit: nhập file có 3 dòng lỗi → báo đúng 3 dòng; xuất rồi nhập lại ra cùng dữ liệu.
  - Eval: thuật ngữ được dịch đúng 100% trên bộ mẫu (NT-04).
- **Ước tính:** 2 ngày.

### C11: Cửa sổ nhỏ luôn nổi
- **Yêu cầu:** FR-DSP-011, 012.
- **Việc cần làm:** BrowserWindow `alwaysOnTop`, kéo thả, hiện bản dịch 3 câu gần nhất; bật/tắt không gián đoạn cuộc họp.
- **AT-C11:** test tay khi Zoom/Teams toàn màn hình trên cả 3 OS (macOS cần mức `screen-saver` / `floating`).
- **Ước tính:** 1 ngày.

### C15: Kiểm tra thiết bị và khôi phục cuộc họp gián đoạn
- **Yêu cầu:** FR-SYS-006, 007, FR-MEET-016, FR-HIS-011 (luồng mở app).
- **Việc cần làm:**
  - Màn Kiểm tra thiết bị (thu thử, mức âm, nhận dạng thử, kiểm tra mạng + key).
  - Khi mở app có cuộc họp Gián đoạn → hỏi Tiếp tục / Kết thúc.
- **AT-C15:** E2E: giết tiến trình giữa cuộc họp → mở lại có hộp hỏi; chọn Tiếp tục thì ghi tiếp cùng cuộc họp.
- **Ước tính:** 1 ngày.

### C16: Đóng gói, cập nhật, gỡ cài đặt
- **Yêu cầu:** FR-SYS-001..005, FR-SYS-009; NFR-SEC-003, NFR-COMP-001.
- **Việc cần làm:**
  - electron-builder: NSIS, DMG (x64 + arm64), AppImage + deb.
  - `electron-updater` qua GitHub Releases; không cài cập nhật khi đang họp; cập nhật lỗi thì giữ bản cũ.
  - Hỏi xóa dữ liệu khi gỡ cài (NSIS custom script; macOS/Linux: nút "Xóa toàn bộ dữ liệu" trong Cài đặt vì DMG/AppImage không có trình gỡ).
  - Workflow phát hành khi tạo tag.
- **AT-C16:** cài mới trên 3 OS; phát hành v0.1.1 → app v0.1.0 báo có bản mới và cập nhật, dữ liệu còn nguyên.
- **Lưu ý:**
  - Trên macOS không ký số thì auto-update có thể không chạy. Chấp nhận báo bản mới + tải tay, hoặc mua Apple Developer ID.
  - FR-SYS-009 trên macOS/Linux được hiện thực bằng nút trong Cài đặt: cần bạn chấp nhận lệch này (TBD-13).
- **Ước tính:** 2 ngày.

### C17: Kiểm thử phi chức năng và hoàn thiện
- **Yêu cầu:** NFR-CAP-001, NFR-PERF-004, NFR-PERF-005, NFR-COMP-001, 002, NFR-OBS-001, NFR-USE-001, NFR-ACC-001, 002 (chạy lại trên bản hoàn chỉnh).
- **Việc cần làm:**
  - `scripts/soak.ts`: phát lại âm thanh 4 giờ, đo CPU/RAM/độ trễ theo thời gian, độ trễ kiểm tra theo ngữ cảnh và mức tiêu hao hạn mức gói Claude (có chạm giới hạn không).
  - Ma trận tương thích 3 OS × Zoom/Teams/Meet.
  - Kiểm tra log không chứa nội dung họp/key.
  - Rà lại chữ tiếng Việt trên giao diện.
- **NT:** NT-05..NT-11 (mục 5).
- **Ước tính:** 2 ngày.

### C18: Dùng thật (UAT cá nhân)
- **Việc cần làm:**
  - Dùng trong 3–5 cuộc họp thật (có thông báo cho người tham gia).
  - Ghi lỗi vào `docs/test-log.md`; sửa lỗi chặn; điều chỉnh prompt dịch/memo theo lỗi thực tế.
- **Điều kiện xong:** không còn lỗi chặn; memo dùng được với sửa ít.
- **Ước tính:** 3 ngày (rải theo lịch họp).

## 4. Rủi ro và phương án

| ID | Rủi ro | Khả năng / ảnh hưởng | Phương án |
|---|---|---|---|
| R-01 | Không thu được âm thanh hệ thống trên macOS/Linux | Trung bình / Cao | Helper Swift ScreenCaptureKit; Linux dùng `parec`. Cùng lắm: macOS bản đầu chỉ hỗ trợ micro (cần bạn đồng ý đổi phạm vi) |
| R-02 | STT tiếng Việt / phân biệt người nói chưa đủ tốt | Trung bình / Cao | Đo Soniox bằng `eval-stt` ở C02; thử tắt endpoint detection (`--no-endpoint`) nếu người nói kém; `context.terms` từ từ điển; khuyến nghị micro tốt; adapter cho phép đổi nhà cung cấp |
| R-03 | Bản dịch máy (Soniox) sai nhiều (kính ngữ Nhật, đại từ), người dùng đọc nhầm trước khi Claude sửa | Trung bình / Trung bình | Nhãn "chưa kiểm tra" rõ ràng; kiểm tra theo lô nhỏ; câu bị sửa được làm nổi bật |
| R-04 | Hết hạn mức gói Claude giữa cuộc họp dài | Trung bình / Trung bình | Giữ bản dịch máy, kiểm tra bù sau họp (FR-TRN-021, 022); đo mức tiêu hao ở C17; tăng kích thước lô nếu cần |
| R-05 | CON-03 "không lưu" không đạt với tài khoản cá nhân | Cao / Trung bình | TBD-12: nới CON-03 hoặc tránh dùng với cuộc họp mật |
| R-06 | Không có máy Windows/macOS để test âm thanh | Trung bình / Cao | Mượn máy thật cho C01, C11, C16, C17; CI chỉ build và test unit |
| R-07 | Micro thu lại tiếng loa → câu trùng | Cao / Thấp | Tai nghe; echoCancellation; lọc trùng ở C09 |
| R-08 | Code AI viết thiếu kiểm soát, lỗi tích tụ | Trung bình / Trung bình | Test bắt buộc mỗi chunk, Fake provider, CI, review cuối mỗi mốc |
| R-09 | Pháp lý khi ghi họp với khách (TBD-06) | Trung bình / Cao | Luôn thông báo; hỏi trước với khách có NDA; không dùng nếu khách từ chối |
| R-10 | Không ký số → cảnh báo bảo mật, auto-update macOS không chạy | Cao / Thấp | Chấp nhận cho dùng cá nhân; mua chứng chỉ khi cần |
| R-11 | Chi phí Soniox cao hơn ước tính (giá dịch chưa rõ, chế độ "cả hai" gấp đôi) | Trung bình / Thấp (~$0,18/giờ/nguồn) | Hiển thị giờ đã dùng (C05); tắt chế độ "cả hai" khi không cần; đối chiếu hóa đơn tháng đầu; dự phòng Azure Translator cho phần dịch |
| R-14 | Soniox đổi giao thức / model (vd `stt-rt-v5` tự chuyển sang v6 từ 2026-12-15; trường `api_key` bị từ chối từ 2027-01-15) | Trung bình / Trung bình | Bọc trong `SonioxSttProvider`; ghi phiên bản đã kiểm chứng; test socket giả bám tài liệu |
| R-12 | Claude Code đổi cờ dòng lệnh hoặc hành vi sau khi cập nhật | Trung bình / Trung bình | Bọc trong `ClaudeCodeRunner`; test kiểm tra trên phiên bản đang cài; ghi phiên bản đã kiểm chứng |
| R-13 | Dùng gói Claude cho việc gọi tự động bị giới hạn chặt hơn hoặc điều khoản thay đổi | Thấp–Trung bình / Trung bình | Chỉ dùng cá nhân; interface `Translator` / `MemoGenerator` cho phép chuyển sang Claude API khi cần |

## 5. Kiểm thử phi chức năng (NT)

| NT | NFR | Cách đo | Ngưỡng (tạm, theo SRS v1.1) | Chunk |
|---|---|---|---|---|
| NT-01 | NFR-ACC-001, 002 | Chấm CSV trên bộ mẫu TBD-02: bản dịch máy (C03) và bản sau kiểm tra (C19) | Bản sau kiểm tra ≥ 90% câu đúng ý (âm thanh rõ); bản dịch máy và phòng ồn chỉ báo cáo | C03, C19, C17 |
| NT-02 | NFR-ACC-003, 004 | `eval-stt` | JA CER ≤ 10%, EN WER ≤ 10%, VI WER ≤ 15%; người nói đúng ≥ 85% câu | C02 |
| NT-03 | NFR-PERF-001, 002 | `eval-latency` | Chữ tạm đầu ≤ 1,5 giây; ≥ 90% câu dịch ≤ 3 giây, ≥ 99% ≤ 5 giây | C02, C03, C17 |
| NT-04 | NFR-ACC-005 | `eval-mt` với từ điển | 100% thuật ngữ nhận dạng đúng thì dịch đúng | C10 |
| NT-05 | NFR-CAP-001, NFR-PERF-004 | `soak` 4 giờ | Không treo/thoát; NT-03 vẫn đạt; CPU TB ≤ 15%, RAM ≤ 600 MB | C17 |
| NT-06 | NFR-REL-001, 002 | Giết tiến trình; giả lập mất mạng | Mất ≤ 10 giây; dịch bù đủ trong 10 phút | C04, C09 |
| NT-07 | NFR-SEC-001, 002, 003, 005, NFR-OBS-001 | Chép DB sang máy khác; grep log; kiểm tra file tạm; kiểm tra kết nối HTTPS | Không đọc được; log sạch; file tạm bị xóa; mọi kết nối mã hóa | C04, C05, C09, C16, C17 |
| NT-08 | NFR-COMP-001, 002 | Ma trận 3 OS × Zoom/Teams/Meet | Thu được âm thanh ở mọi ô | C01, C17 |
| NT-09 | NFR-L10N-001 | Xem giao diện và file Word | Không lỗi font Việt/Nhật | C14, C17 |
| NT-11 | NFR-PERF-005 | Đo thời gian từ lúc câu chốt tới lúc có trạng thái kiểm tra | ≥ 90% câu ≤ 30 giây khi Claude Code khả dụng | C19, C17 |
| NT-10 | NFR-SEC-004, NFR-PERF-003, NFR-USE-001 | Rà điều khoản; đo thời gian memo; rà giao diện | Ghi kết luận; memo 1 giờ ≤ 60 giây, 4 giờ ≤ 3 phút; giao diện 100% tiếng Việt | C02, C03, C12, C17 |
