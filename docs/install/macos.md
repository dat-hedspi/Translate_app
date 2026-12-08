# Cài Dịch họp trên macOS

Áp dụng cho **macOS 13 (Ventura) trở lên**. Thu **âm thanh hệ thống** (tiếng của Zoom / Teams / Meet) cần **macOS 14.2 trở lên**; trên macOS 13 – 14.1 chắc chắn dùng được nguồn **Micro**, nguồn âm thanh hệ thống chưa được kiểm chứng. Xem phần chuẩn bị chung (key Soniox, Claude Code) ở [README.md](README.md).

## 1. Chọn đúng file

Menu Apple  → **Giới thiệu về máy Mac này**:
- **Chip: Apple M1 / M2 / M3 / M4…** → tải `translate-app-<phiên bản>-mac-arm64.dmg`
- **Bộ xử lý: Intel** → tải `translate-app-<phiên bản>-mac-x64.dmg`

## 2. Cài

1. Mở file `.dmg` vừa tải.
2. Kéo biểu tượng **Dich hop** vào thư mục **Applications**.
3. Đẩy đĩa cài ra (Eject) trong Finder.

## 3. Mở lần đầu (app chưa ký số Apple)

App chưa có chứng nhận Apple Developer ID nên macOS chặn lần mở đầu tiên. Làm một lần:

- **macOS 15 (Sequoia) trở lên:**
  1. Mở **Applications** → nhấp đúp **Dich hop**. macOS báo không mở được → bấm **Xong**.
  2. Mở **Cài đặt hệ thống** → **Quyền riêng tư & Bảo mật**, kéo xuống mục Bảo mật, thấy dòng "Dich hop đã bị chặn…" → bấm **Vẫn mở**, nhập mật khẩu máy.
  3. Mở lại app → bấm **Mở**.
- **macOS 13 – 14:** trong Applications, **Control + nhấp** (hoặc chuột phải) vào **Dich hop** → **Mở** → **Mở**.

Nếu macOS báo app "**bị hỏng và không thể mở**": mở **Terminal** và chạy (gỡ dấu "tải từ Internet"), rồi mở lại app:

```bash
xattr -dr com.apple.quarantine "/Applications/Dich hop.app"
```

## 4. Cấp quyền

App xin quyền khi cần; bấm **Cho phép**:

| Quyền | Khi nào | Nếu lỡ từ chối |
|---|---|---|
| **Micro** | Lần đầu thu bằng nguồn Micro / Cả hai | Cài đặt hệ thống → Quyền riêng tư & Bảo mật → **Micro** → bật **Dich hop**, mở lại app |
| **Ghi âm thanh hệ thống** (macOS 14.2+) | Lần đầu thu bằng Âm thanh máy / Cả hai | Cài đặt hệ thống → Quyền riêng tư & Bảo mật → **Ghi màn hình & âm thanh hệ thống** → mục **Chỉ âm thanh hệ thống** → bật **Dich hop**, mở lại app |
| **Chuỗi khóa (Keychain)** | Lần đầu mở app, hoặc sau khi cập nhật | Bấm **Luôn cho phép**: app cất khóa mã hóa CSDL trong Keychain |

## 5. Cài và đăng nhập Claude Code (nên có)

Theo tài liệu chính thức <https://code.claude.com/docs/en/setup> (macOS 13.0+, RAM 4 GB+):

1. Mở **Terminal** và chạy một trong hai:

   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   ```

   ```bash
   brew install --cask claude-code
   ```
2. **Mở cửa sổ Terminal mới**, kiểm tra: `claude --version`
3. Đăng nhập: chạy `claude`, đăng nhập claude.ai trong trình duyệt bằng tài khoản Pro / Max (không tự mở thì bấm `c` để chép link). Thấy `Login successful` → Enter → gõ `/exit`.
4. Quay lại app → **Cài đặt** → mục Claude Code → **Kiểm tra lại**.

## 6. Lần đầu dùng

Tab **Cài đặt**: dán key Soniox → **Kiểm tra và lưu**. Rồi làm mục "Sau khi cài: kiểm tra 3 phút" trong [README.md](README.md).

## 7. Cập nhật

Bản chưa ký số không tự cài cập nhật được trên macOS, nên:
1. Khi app báo "Có phiên bản mới", vào **Cài đặt** → **Phiên bản và cập nhật** → **Mở trang tải bản mới**.
2. Tải file `.dmg` mới (đúng loại chip), thoát Dịch họp (⌘Q).
3. Mở `.dmg`, kéo **Dich hop** vào Applications → chọn **Thay thế**.
4. Mở app (có thể phải làm lại bước 3 "Mở lần đầu" và cho phép Keychain).

Dữ liệu (`~/Library/Application Support/translate-app`) giữ nguyên.

## 8. Gỡ cài đặt

1. Muốn xóa cả dữ liệu: trong app → **Cài đặt** → **Xóa toàn bộ dữ liệu** (bộ cài macOS không có bước hỏi).
2. Thoát app, kéo **Dich hop** trong Applications vào Thùng rác.
3. (Tùy chọn) Mở **Truy cập Chuỗi khóa**, tìm và xóa mục có tên kết thúc bằng **Safe Storage** của app (`Dich hop` hoặc `translate-app`).

## 9. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| "Không thể mở vì không xác minh được nhà phát triển" | Làm bước 3. |
| Chọn Âm thanh máy mà không có chữ / app báo chưa có quyền | Kiểm tra quyền "Chỉ âm thanh hệ thống" (bước 4), macOS phải từ 14.2. Tạm thời dùng nguồn Micro. |
| Claude Code hiện "Chưa cài" dù đã cài | Thoát hẳn app (⌘Q) và mở lại; kiểm tra `claude --version` trong Terminal mới. |
| Hỏi mật khẩu Keychain mỗi lần mở | Bấm **Luôn cho phép** thay vì **Cho phép**. |
