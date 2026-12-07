# Translate_app — hướng dẫn cho AI khi code

App desktop (Electron + TypeScript + React) dịch realtime cuộc họp Việt / Anh / Nhật, hiển thị 2 khung, lưu lịch sử, tạo memo.

## Đọc trước khi làm

- `docs/srs.md`: yêu cầu. Mọi FR/NFR có ID; code và test ghi ID tương ứng trong comment/tên test (vd `it("FR-MEET-004: ...")`).
- `docs/architecture.md`: ADR-001..008, module, schema. Không tự đổi quyết định kiến trúc; nếu bắt buộc phải đổi, cập nhật ADR và báo người dùng.
- `docs/implementation-plan.md`: làm **đúng một chunk** mỗi lần, đúng phạm vi chunk đó.
- `docs/use-cases.md`: luồng chính / thay thế / ngoại lệ, dùng để viết test E2E.

## Quy tắc

- TypeScript strict, không `any` trừ khi có lý do ghi rõ.
- Giao diện 100% tiếng Việt, chuỗi nằm trong `src/renderer/i18n/vi.json`.
- Làm giao diện bằng skill impeccable (`.github/skills/impeccable/SKILL.md`): đọc và làm theo trước khi code bất kỳ màn hình nào. Lần đầu (C05) tạo `PRODUCT.md` + `DESIGN.md`, các màn sau theo đúng hai file đó. Chi tiết: mục 2 của `docs/implementation-plan.md`.
- API key, CSDL, mọi lời gọi mạng chỉ ở main process. Renderer chỉ gọi qua `src/shared/ipc-contract.ts`.
- Không ghi nội dung cuộc họp hay API key vào log.
- Mọi nhà cung cấp ngoài (STT, dịch, Claude Code) đi qua interface (`SttProvider`, `Translator`, `ClaudeCodeRunner`, `MemoGenerator`) và có bản Fake. Test unit/E2E chỉ dùng Fake: không gọi API thật, không tốn tiền.
- App **không dùng Claude API**. Nhận dạng giọng nói và dịch realtime bằng Soniox trong cùng một luồng (ADR-003, ADR-004); kiểm tra bản dịch theo ngữ cảnh và memo gọi CLI Claude Code đã đăng nhập sẵn trên máy, chỉ qua `ClaudeCodeRunner` (ADR-004).
- `ClaudeCodeRunner` chạy trong thư mục tạm rỗng, không cho Claude dùng công cụ, chỉ trao đổi văn bản/JSON, có timeout, kiểm tra schema bằng zod. App không đọc, không lưu token của gói Claude.
- Cờ dòng lệnh của Claude Code lấy từ tài liệu hiện hành, không viết theo trí nhớ.
- Bản dịch Claude thấy không hợp lý phải được thay ngay trong ô dịch (màn hình hai khung, cửa sổ nhỏ, DB); không ghi đè bản dịch người dùng đã sửa tay.
- Viết test trước theo tiêu chí `AT-Cxx` của chunk. Xong chunk khi `npm run typecheck && npm run lint && npm test` sạch.
- Kết thúc chunk: tóm tắt FR đã đáp ứng, việc cần người dùng test tay (nhất là âm thanh trên Windows/macOS), rồi commit với message `Cxx: <mô tả>`.
- Âm thanh mẫu và dữ liệu họp thật không bao giờ commit lên git.
