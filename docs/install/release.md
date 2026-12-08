# Dựng bộ cài và phát hành bản mới

Dành cho người duy trì app. Bộ cài cho cả 3 hệ điều hành được dựng bằng GitHub Actions; máy Linux tự dựng được bản Linux để thử.

## 1. Chuẩn bị một lần

1. Tạo repo trên GitHub (vd `translate-app`).
   - **Public:** app tự kiểm tra và tải bản cập nhật không cần đăng nhập.
   - **Private:** người dùng không tự cập nhật được (electron-updater cần token để đọc Release của repo private). Khi đó nên tạo thêm một repo public chỉ để chứa Release, hoặc gửi file cài bằng tay.
2. Đẩy code lên:

   ```bash
   git remote add origin https://github.com/<tài-khoản>/translate-app.git
   git push -u origin main
   ```
3. Kiểm tra repo → **Settings** → **Actions** → **General**: cho phép chạy Actions. Workflow đã khai báo quyền `contents: write` để đăng Release.

Không commit âm thanh mẫu, dữ liệu họp thật, key (đã chặn trong `.gitignore`).

## 2. Phát hành một bản

1. Chạy kiểm tra trên máy: `npm run typecheck && npm run lint && npm test && npm run test:e2e`.
2. Tăng phiên bản và tạo tag (lệnh tạo commit và tag `v0.1.1`):

   ```bash
   npm version 0.1.1
   git push --follow-tags
   ```
3. Tab **Actions** của repo: workflow **Release** chạy kiểm tra rồi dựng trên Windows, macOS, Ubuntu (khoảng 15–30 phút).
4. Xong, trang **Releases** có bản `v0.1.1` với các file:
   - `translate-app-0.1.1-win-x64.exe`
   - `translate-app-0.1.1-mac-arm64.dmg`, `translate-app-0.1.1-mac-x64.dmg` (và `.zip` dùng cho cập nhật)
   - `translate-app-0.1.1-linux-amd64.deb`, `translate-app-0.1.1-linux-x86_64.AppImage`
   - `latest.yml`, `latest-mac.yml`, `latest-linux.yml` (app đọc các file này để biết có bản mới, **không xóa**).
5. Gửi link trang Releases cùng [README.md](README.md) cho người dùng. Người đang dùng bản cũ sẽ thấy thông báo cập nhật khi mở app.

Phiên bản trong `package.json` phải khớp tag; `npm version` lo việc này.

## 3. Dựng bộ cài trên máy (không phát hành)

| Hệ điều hành dựng | Lệnh | Ra file |
|---|---|---|
| Linux | `npm ci && npm run dist:linux` | `release/*.AppImage`, `release/*.deb` |
| Windows (trên máy Windows) | `npm ci && npm run build && npx electron-builder --win --publish never` | `release/*.exe` |
| Windows (trên máy Linux có Docker) | `npm ci && npm run dist:win` (dùng image `electronuserland/builder:wine`, lần đầu tải vài GB) | `release/*.exe` |
| macOS | `npm ci && npm run build && npx electron-builder --mac --publish never` | `release/*.dmg`, `release/*.zip` |

Bộ cài dựng trên máy cũng trỏ về GitHub Releases của repo (lấy từ `repository` trong `package.json`), nên tự cập nhật được khi repo có bản mới hơn. Bộ cài macOS phải dựng trên máy Mac.

## 4. Ký số (khi cần)

Hiện chưa ký số: Windows hiện SmartScreen, macOS ký ad-hoc và người dùng phải mở lần đầu bằng tay, macOS không tự cài cập nhật.

- **Windows:** mua chứng chỉ ký mã, thêm secrets `CSC_LINK` (file .pfx dạng base64) và `CSC_KEY_PASSWORD` vào repo, rồi bỏ `CSC_IDENTITY_AUTO_DISCOVERY: 'false'` trong workflow cho job Windows.
- **macOS:** cần Apple Developer ID (trả phí hằng năm) và notarize. Khi có: bỏ `identity: '-'` và `hardenedRuntime: false` trong `electron-builder.yml`, thêm cấu hình notarize, và đổi `manualOnly` trong `src/main/index.ts` để macOS tự cài cập nhật như Windows / Linux.
