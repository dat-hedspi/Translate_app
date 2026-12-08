---
version: 1
slug: "src-renderer-app-tsx"
primary_target: "src/renderer/App.tsx"
related_targets: ["src/renderer/pages/HomePage.tsx","src/renderer/pages/SettingsPage.tsx"]
---

## Scope

Cả app "Dịch họp" (cửa sổ chính Electron). Chế độ: **Operate**. Màn đầu tiên dùng hướng này: Cài đặt + màn chính (C05); các màn sau (tạo họp, hai khung, lịch sử, memo, cửa sổ nhỏ) dùng tiếp.

Người dùng: chủ dự án đang họp với khách Nhật/Anh, liếc màn hình vài giây mỗi lần; khách có thể thấy màn hình. Nền tối theo yêu cầu người dùng (đỡ mỏi mắt), không đổi.

## Direction contract

THESIS: Màn hình là biển chỉ dẫn song ngữ ở ga tàu Nhật: mỗi ngôn ngữ một bảng, mã ngôn ngữ (JA / EN / VI) in như mã tuyến, thông tin đọc được trong một cái liếc. Từ chối kiểu chat bubble có avatar và kiểu dashboard thẻ bo tròn.

OWN-WORLD: Nền xanh than #14181F, bảng #1A2029, đầu bảng #222A35, thanh trên #1E2530 với vạch dưới xanh lá ga #3BA776 dày 3px. Chữ #F2F3F5, phụ #A5AEBB. Mã ngôn ngữ là ô chữ đậm nền sáng bo 3px. Người nói là vạch màu ngắn như màu tuyến. Bo góc 3–4px, không bóng đổ, không gradient. Be Vietnam Pro cho chữ Việt/Anh, font CJK hệ thống cho chữ Nhật, số tabular.

STORY: Người dùng thấy ngay app đã sẵn sàng hay còn thiếu gì (key Soniox, Claude Code), sửa được trong một màn, rồi bắt đầu họp. Trong họp, họ tin bản dịch ở mức đúng với nhãn trạng thái của nó.

FIRST VIEWPORT: Thanh trên 64px (tên app, trạng thái, nút chính bên phải). Màn chính: một bảng "Trước khi họp" liệt kê từng điều kiện như bảng giờ tàu (mã, tên, trạng thái bằng chữ + icon), nút "Bắt đầu cuộc họp" ở cuối bảng. Cài đặt: các bảng xếp dọc, mỗi bảng một đầu bảng có mã.

FORM: Biển chỉ dẫn ga tàu Nhật, vị trí 1 trong danh sách 7 hướng của tôi, seed:b670899f13531585.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Bố cục trái-phải / trên-dưới của màn hai khung: quyết ở C08.
