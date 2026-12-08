# Dịch họp (Translate_app)

App máy tính (Windows, macOS, Linux) dịch trực tiếp cuộc họp tiếng Việt / Anh / Nhật: hai khung lời gốc và bản dịch, Claude Code kiểm tra bản dịch theo ngữ cảnh, lưu lịch sử, memo tự động, xuất Word, từ điển thuật ngữ.

- **Cài đặt cho người dùng:** [docs/install/README.md](docs/install/README.md) (Windows, macOS, Linux).
- **Dựng bộ cài, phát hành bản mới:** [docs/install/release.md](docs/install/release.md).
- **Yêu cầu, kiến trúc, kế hoạch:** [docs/srs.md](docs/srs.md), [docs/architecture.md](docs/architecture.md), [docs/implementation-plan.md](docs/implementation-plan.md).
- **Ca test tay và kết quả:** [docs/test-log.md](docs/test-log.md).

## Phát triển

Cần Node.js 24.

```bash
npm ci
npm run dev                      # chạy app từ mã nguồn
npm run typecheck && npm run lint && npm test
npm run test:e2e                 # E2E Playwright (Soniox / Claude giả, không tốn tiền)
npm run dist:linux               # dựng bộ cài Linux để thử
```
