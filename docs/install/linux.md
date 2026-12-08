# Cài Dịch họp trên Linux

Cam kết chạy trên **Ubuntu 22.04 trở lên (64-bit)**. Các bản Linux khác (Debian, Mint, Fedora…) có thể chạy bằng AppImage nhưng không được kiểm thử. Xem phần chuẩn bị chung (key Soniox, Claude Code) ở [README.md](README.md).

## 1. Chọn kiểu cài

| Kiểu | Nên dùng khi | File |
|---|---|---|
| **.deb** (khuyên dùng) | Ubuntu / Debian / Mint. Tự cài thêm `pulseaudio-utils` (thu âm thanh hệ thống), tự xử lý AppArmor trên Ubuntu 24.04+ | `translate-app-<phiên bản>-linux-amd64.deb` |
| **AppImage** | Không muốn cài vào hệ thống, hoặc bản Linux khác | `translate-app-<phiên bản>-linux-x86_64.AppImage` |

## 2a. Cài bằng .deb

```bash
cd ~/Downloads
sudo apt install ./translate-app-<phiên bản>-linux-amd64.deb
```

Mở app từ menu ứng dụng (**Dịch họp**) hoặc chạy `translate-app` trong Terminal.

## 2b. Chạy bằng AppImage

```bash
cd ~/Downloads
chmod +x translate-app-<phiên bản>-linux-x86_64.AppImage
sudo apt install pulseaudio-utils      # để thu âm thanh hệ thống (lệnh parec)
sudo apt install libfuse2              # Ubuntu 22.04: AppImage cần FUSE 2
# Ubuntu 24.04 trở lên thay bằng: sudo apt install libfuse2t64
./translate-app-<phiên bản>-linux-x86_64.AppImage
```

Ubuntu 24.04+ chặn sandbox của app chạy từ AppImage (báo lỗi `SUID sandbox helper` hoặc không mở được): dùng bản **.deb**, hoặc chạy tạm với `--no-sandbox`.

## 3. Kho khóa (lưu key an toàn)

App cất khóa mã hóa CSDL trong kho khóa của hệ điều hành (GNOME Keyring / KWallet, có sẵn trên Ubuntu desktop). Nếu máy không có kho khóa, app vẫn chạy nhưng tab **Trước khi họp** / **Cài đặt** báo "bảo vệ yếu". Cách sửa trên Ubuntu: `sudo apt install gnome-keyring`, đăng xuất rồi đăng nhập lại.

## 4. Cài và đăng nhập Claude Code (nên có)

Theo tài liệu chính thức <https://code.claude.com/docs/en/setup> (Ubuntu 20.04+, Debian 10+, RAM 4 GB+):

1. Chạy trong Terminal:

   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   ```
2. **Mở Terminal mới**, kiểm tra: `claude --version`
3. Đăng nhập: chạy `claude`, đăng nhập claude.ai trong trình duyệt bằng tài khoản Pro / Max (không tự mở thì bấm `c` để chép link). Thấy `Login successful` → Enter → gõ `/exit`.
4. Quay lại app → **Cài đặt** → mục Claude Code → **Kiểm tra lại**.

## 5. Thu âm thanh của Zoom / Teams / Meet

App dùng lệnh `parec` (gói `pulseaudio-utils`) để thu tiếng phát ra loa / tai nghe, chạy được với PulseAudio và PipeWire (pipewire-pulse, mặc định từ Ubuntu 22.10).

Âm lượng của nguồn "Monitor" đôi khi bị đặt rất thấp, làm app gần như không nghe thấy. Kiểm tra và đặt về 100%:

```bash
pactl get-source-volume @DEFAULT_MONITOR@
pactl set-source-volume @DEFAULT_MONITOR@ 100%
```

Hoặc trong app: **Kiểm tra thiết bị** → **Ghi âm mẫu ra file WAV** → nút **Đặt về 100%** khi app cảnh báo.

## 6. Lần đầu dùng

Tab **Cài đặt**: dán key Soniox → **Kiểm tra và lưu**. Rồi làm mục "Sau khi cài: kiểm tra 3 phút" trong [README.md](README.md).

## 7. Cập nhật

- App báo "Có phiên bản mới" → **Cài đặt** → **Phiên bản và cập nhật** → **Tải bản cập nhật** → **Khởi động lại và cập nhật**.
  - Bản AppImage: file được thay bằng bản mới.
  - Bản .deb: hệ thống hỏi mật khẩu để cài gói mới.
- Không cập nhật được trong lúc họp. Dữ liệu (`~/.config/translate-app`) giữ nguyên.
- Cập nhật tay: tải file mới, với .deb chạy lại lệnh `sudo apt install ./…deb`.

## 8. Gỡ cài đặt

1. Muốn xóa cả dữ liệu: trong app → **Cài đặt** → **Xóa toàn bộ dữ liệu**.
2. Gỡ app:
   - .deb: `sudo apt remove translate-app`
   - AppImage: xóa file `.AppImage`.

## 9. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Báo "Cần lệnh parec…" | `sudo apt install pulseaudio-utils` |
| AppImage không chạy, báo FUSE | Cài `libfuse2` (22.04) / `libfuse2t64` (24.04+), hoặc dùng .deb |
| AppImage báo lỗi sandbox trên Ubuntu 24.04 | Dùng .deb, hoặc chạy với `--no-sandbox` |
| Âm thanh máy thu được nhưng gần như im lặng | Đặt âm lượng nguồn Monitor về 100% (mục 5) |
| "Bảo vệ yếu" | Cài và mở kho khóa (mục 3) |
