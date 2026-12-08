# Cài Dịch họp trên Windows

Áp dụng cho **Windows 10 và Windows 11, bản 64-bit**. Xem phần chuẩn bị chung (key Soniox, Claude Code) ở [README.md](README.md).

## 1. Tải file cài

Tải `translate-app-<phiên bản>-win-x64.exe` từ trang Releases (người phát hành gửi link).

## 2. Chạy file cài

1. Nhấp đúp file vừa tải.
2. Bản cài **chưa ký số**, nên Windows có thể hiện màn xanh "Windows đã bảo vệ PC của bạn" (SmartScreen):
   - bấm **Thông tin thêm** → **Vẫn chạy**.
   - Nếu trình duyệt (Edge / Chrome) báo file "không thường được tải xuống", chọn **Giữ lại** / **Keep**.
3. Trình cài đặt hỏi:
   - **Cài cho ai:** chọn *Chỉ cho tôi* (không cần quyền quản trị).
   - **Thư mục cài:** để mặc định hoặc chọn nơi khác.
4. Bấm **Cài đặt** → **Hoàn tất**. App có lối tắt **Dịch họp** trên màn hình nền và trong menu Start.

## 3. Cài và đăng nhập Claude Code (nên có)

Theo tài liệu chính thức <https://code.claude.com/docs/en/setup> (yêu cầu Windows 10 bản 1809 trở lên, RAM 4 GB trở lên):

1. Mở **PowerShell** (bấm Start, gõ `PowerShell`, Enter) và chạy:

   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```

   Hoặc dùng WinGet: `winget install Anthropic.ClaudeCode`
2. **Mở một cửa sổ PowerShell mới**, kiểm tra:

   ```powershell
   claude --version
   ```

   Thấy số phiên bản (vd `2.1.333 (Claude Code)`) là được.
3. Đăng nhập: chạy `claude`. Trình duyệt mở trang đăng nhập claude.ai, đăng nhập bằng tài khoản có gói Pro / Max.
   - Trình duyệt không tự mở: bấm phím `c` để chép link rồi dán vào trình duyệt.
   - Trang web hiện mã: dán mã vào dòng `Paste code here if prompted`.
   - Thấy `Login successful` → nhấn Enter, rồi gõ `/exit` để thoát.
4. Quay lại app → tab **Cài đặt** → mục Claude Code → **Kiểm tra lại**.

Git for Windows không bắt buộc cho app này.

## 4. Lần đầu mở app

1. Mở **Dịch họp** từ menu Start.
2. Tab **Cài đặt**: dán key Soniox → **Kiểm tra và lưu**.
3. Tab **Kiểm tra thiết bị**: làm theo mục "Sau khi cài: kiểm tra 3 phút" trong [README.md](README.md).

### Quyền micro

Nếu app báo Windows đang chặn micro:
**Cài đặt** → **Quyền riêng tư & bảo mật** → **Micro** → bật **Truy cập micro** và **Cho phép ứng dụng máy tính truy cập micro**.

### Thu âm thanh của Zoom / Teams / Meet

Chọn nguồn **Âm thanh máy** (chỉ tiếng phát ra loa / tai nghe) hoặc **Cả hai** (thêm micro của bạn) khi tạo cuộc họp. Windows không cần cấp quyền riêng. App thu **toàn bộ âm thanh máy đang phát**: tắt nhạc, video khác khi họp.

## 5. Cập nhật

- Khi có bản mới, app hiện dải "Có phiên bản mới …" ở trên cùng.
- Tab **Cài đặt** → **Phiên bản và cập nhật** → **Tải bản cập nhật** → **Khởi động lại và cập nhật**.
- Không cập nhật được trong lúc đang họp; kết thúc cuộc họp trước.
- Lịch sử, từ điển, key và cài đặt giữ nguyên. Cập nhật lỗi thì app vẫn chạy bản cũ.

## 6. Gỡ cài đặt

**Cài đặt** → **Ứng dụng** → **Ứng dụng đã cài đặt** → **Dịch họp** → **Gỡ cài đặt**.

Trình gỡ hỏi **có xóa cả dữ liệu không** (lịch sử, memo, từ điển, API key, cài đặt):
- **Có**: xóa thư mục `%APPDATA%\translate-app`.
- **Không**: giữ lại, cài lại app sẽ thấy dữ liệu cũ.

## 7. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| SmartScreen chặn, không thấy nút "Vẫn chạy" | Bấm **Thông tin thêm** trước. Máy công ty chặn hẳn ứng dụng chưa ký số: nhờ IT cho phép. |
| Claude Code hiện "Chưa cài" dù đã cài | Đóng app, mở lại (app đọc lại PATH khi khởi động). Kiểm tra `claude --version` trong PowerShell mới. |
| Claude Code hiện "Chưa đăng nhập" | Chạy `claude` trong PowerShell, đăng nhập lại; trong Claude Code có thể gõ `/login`. |
| Chọn "Âm thanh máy" mà không có chữ | Kiểm tra âm thanh cuộc họp đang phát ra đúng thiết bị (loa / tai nghe mặc định của Windows). Tab Kiểm tra thiết bị → thu thử với nguồn Âm thanh máy khi đang mở video. |
| Báo "Soniox từ chối key" | Kiểm tra key và số dư trên <https://console.soniox.com>, dán lại key trong Cài đặt. |
