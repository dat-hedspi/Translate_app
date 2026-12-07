# Nhật ký test tay

Ghi kết quả test tay theo từng chunk (xem tiêu chí AT-Cxx trong [implementation-plan.md](implementation-plan.md)). File âm thanh ghi thử nằm trong thư mục dữ liệu của app trên máy, **không** đưa lên git.

## C01: Thu âm đa nền tảng

### Cách test

1. Chạy app:
   - **Linux:** chạy `npm run dev`.
   - **Windows / macOS:** chạy `npm run dist:dir` rồi mở app trong thư mục `release/`. Trên macOS nên test bằng bản đóng gói: khi chạy `npm run dev`, quyền và khóa Info.plist lấy theo Terminal chứ không theo app.
2. Bấm **Kiểm tra âm thanh (tạm)**.
3. Chạy từng ca bên dưới. Muốn nghe lại thì bấm **Ghi thử 10 giây**, sau đó **Mở thư mục bản ghi**.

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| T1 | Liệt kê micro (FR-AUD-001) | Chọn "Micro", mở danh sách thiết bị | Thấy đủ micro đang cắm, tên đọc được |
| T2 | Thu micro | Chọn "Micro", Bắt đầu thu, nói | Thanh mức âm micro nhảy theo giọng; file `…-mic.wav` nghe rõ |
| T3 | Âm thanh hệ thống (FR-AUD-002) | Chọn "Âm thanh hệ thống", phát YouTube | Thanh mức âm hệ thống nhảy; file `…-system.wav` nghe rõ tiếng YouTube |
| T4 | App họp (NFR-COMP-002) | Như T3 nhưng nghe một cuộc gọi Zoom / Teams / Google Meet (bản desktop và bản trình duyệt) | Nghe rõ tiếng người bên kia |
| T5 | Cả hai (FR-AUD-003) | Chọn "Cả hai", đeo tai nghe, vừa nói vừa phát YouTube | Ra 2 file riêng: file micro chỉ có giọng mình, file hệ thống chỉ có YouTube |
| T6 | Từ chối quyền (FR-AUD-007) | macOS: tắt quyền Micro / Ghi màn hình & âm thanh hệ thống cho app. Windows: tắt quyền micro trong Privacy | Không bắt đầu thu; hiện hướng dẫn cấp quyền đúng hệ điều hành |
| T7 | Rút micro | Đang thu thì rút micro USB / tai nghe | Hiện cảnh báo mất kết nối micro |

### Kết quả

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu, PulseAudio, Electron 45.6.1 (AI chạy tự động) | T3 | Đạt | Phát tiếng bíp 440 Hz bằng `paplay`. File hệ thống có RMS 0,09–0,16 trong lúc phát |
| 2026-12-07 | Ubuntu (AI chạy tự động) | T5 | Đạt | 2 file riêng 3,0 giây. Tiếng bíp chỉ có ở file hệ thống; file micro ~0,001 (dùng tai nghe) |
| 2026-12-07 | Ubuntu (AI chạy tự động) | Cảnh báo monitor | Đạt | Monitor của máy đang ở 8% (−66 dB) thì app cảnh báo; bấm "Đặt về 100%" thì hết cảnh báo. Sau test đã trả lại 8% |
| 2026-12-07 | E2E (micro giả của Chromium) | T2 | Đạt | Có mức âm; ghi 1 giây ra đúng 32.044 byte (16 kHz mono 16-bit) |
| | Ubuntu (người dùng) | T1, T2, T4, T7 | Chưa test | |
| | Windows 10/11 | T1–T7 | Chưa test | Cần máy thật (máy ảo thường không có âm thanh hệ thống) |
| | macOS 14.2+ | T1–T7 | Chưa test | Nếu T3 không ra tiếng: kiểm tra quyền "Ghi màn hình & âm thanh hệ thống" |
| | macOS 13–14.1 | T3 | Chưa test | Có thể không chạy được, khi đó phải viết helper Swift (ADR-002) |
