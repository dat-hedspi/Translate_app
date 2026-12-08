# Cài đặt Dịch họp

Dịch họp là app máy tính dịch trực tiếp cuộc họp tiếng Việt, tiếng Anh và tiếng Nhật. App hiện lời gốc và bản dịch trong hai khung, lưu lịch sử và tự tạo memo sau mỗi cuộc họp.

## Chọn hướng dẫn theo máy của bạn

| Máy | Hướng dẫn | File cài |
|---|---|---|
| Windows 10 / 11 (64-bit) | [windows.md](windows.md) | `translate-app-<phiên bản>-win-x64.exe` |
| macOS 13 trở lên (chip Apple hoặc Intel) | [macos.md](macos.md) | `translate-app-<phiên bản>-mac-arm64.dmg` hoặc `…-mac-x64.dmg` |
| Ubuntu 22.04 trở lên (64-bit) | [linux.md](linux.md) | `translate-app-<phiên bản>-linux-amd64.deb` hoặc `…-linux-x86_64.AppImage` |

File cài tải ở trang **Releases** của repo GitHub chứa app (người phát hành gửi link cho bạn). Người phát hành xem thêm [release.md](release.md) để dựng bộ cài và phát hành bản mới.

## Cần chuẩn bị trước (mọi hệ điều hành)

1. **Key Soniox (bắt buộc).** Soniox nhận dạng giọng nói và dịch trực tiếp. Không có key thì không bắt đầu họp được.
   - Đăng ký tại <https://console.soniox.com>, nạp tiền (trả theo thời lượng dùng), tạo **API key**.
   - Sau khi cài app: mở tab **Cài đặt**, dán key, bấm **Kiểm tra và lưu**. Key được lưu mã hóa trên máy, app chỉ hiện 4 ký tự cuối.
2. **Claude Code (nên có).** App dùng Claude Code đã đăng nhập trên máy để kiểm tra lại bản dịch theo ngữ cảnh và tạo memo. Không cần Claude API, tính vào hạn mức gói Claude (Pro / Max) của bạn.
   - Không có Claude Code: vẫn họp được với bản dịch máy, nhưng không có kiểm tra bản dịch và memo tự động (vẫn tạo memo được bằng cách sao chép prompt sang ứng dụng Claude khác).
   - Lệnh cài và đăng nhập cho từng hệ điều hành có trong từng hướng dẫn (theo tài liệu chính thức <https://code.claude.com/docs/en/setup>).
   - Dùng gói cá nhân (Free, Pro, Max): nên tắt mục cho phép Anthropic dùng dữ liệu để cải thiện mô hình tại <https://claude.ai/settings/data-privacy-controls>, vì nội dung cuộc họp được gửi cho Claude.
3. **Micro hoặc tai nghe có micro.** Họp online qua loa ngoài dễ bị micro thu lại tiếng loa; app có lọc câu trùng nhưng dùng tai nghe vẫn chính xác hơn.

## Sau khi cài: kiểm tra 3 phút

1. Mở app → tab **Cài đặt**: dán key Soniox → **Kiểm tra và lưu**. Mục Claude Code hiện "Sẵn sàng" nếu đã cài và đăng nhập.
2. Tab **Kiểm tra thiết bị** → **Kiểm tra**: cả ba mục Internet, Key Soniox, Claude Code có dấu tích xanh.
3. Cùng trang, **Bắt đầu thu thử**: nói vài câu, thấy thanh mức âm chạy và lời nhận dạng hiện ra. Thử cả nguồn **Âm thanh máy** khi đang phát một video có tiếng.
4. Tab **Trước khi họp** hiện "Sẵn sàng họp" → bấm **Bắt đầu cuộc họp**.

## Thông báo cho người tham gia

App thu âm cuộc họp để dịch (âm thanh không được lưu lại, chỉ lưu chữ). Mỗi lần bắt đầu họp, app nhắc bạn thông báo cho người tham gia. Hãy làm theo quy định của công ty và khách hàng.

## Dữ liệu nằm ở đâu

Lịch sử họp, memo, từ điển, key và cài đặt nằm trong một CSDL mã hóa trên máy, không gửi lên máy chủ nào ngoài Soniox (âm thanh khi đang họp) và Claude Code (chữ của cuộc họp, để kiểm tra bản dịch và tạo memo).

| Hệ điều hành | Thư mục dữ liệu |
|---|---|
| Windows | `%APPDATA%\translate-app` |
| macOS | `~/Library/Application Support/translate-app` |
| Linux | `~/.config/translate-app` |

Cập nhật app giữ nguyên dữ liệu. Muốn xóa sạch: tab **Cài đặt** → **Xóa toàn bộ dữ liệu** (Windows còn hỏi khi gỡ cài).
