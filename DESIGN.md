---
name: Dịch họp
description: App desktop dịch họp realtime Việt / Anh / Nhật, đọc được trong một cái liếc như biển chỉ dẫn ga tàu Nhật, nền tối.
colors:
  bg: "#14181f"
  panel: "#1a2029"
  panel-head: "#222a35"
  bar: "#1e2530"
  field: "#2a3340"
  line: "#2c3541"
  line-strong: "#3a4554"
  text: "#f2f3f5"
  text-2: "#a5aebb"
  text-3: "#8e99a8"
  rail: "#3ba776"
  on-rail: "#0e1a14"
  ok: "#6fcf9f"
  warn: "#f0b357"
  bad: "#f28b7d"
  info: "#7db4f5"
typography:
  headline:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "-0.015em"
  board-title:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "-0.015em"
  verdict:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.4
  title:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\""
  body-sm:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.5
  code:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.02em"
  caption:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
  meta:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  mono:
    fontFamily: "ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, monospace"
    fontSize: "0.92em"
    fontWeight: 400
rounded:
  radius: "4px"
  radius-s: "3px"
spacing:
  gap-s: "8px"
  gap-m: "12px"
  row: "16px"
  panel-x: "20px"
  section: "28px"
  page-top: "32px"
components:
  topbar:
    backgroundColor: "{colors.bar}"
    textColor: "{colors.text}"
    height: "64px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.text-2}"
    padding: "0 12px"
  tab-active:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    padding: "0 12px"
  plate-ok:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.on-rail}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  plate-warn:
    backgroundColor: "transparent"
    textColor: "{colors.warn}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  plate-bad:
    backgroundColor: "transparent"
    textColor: "{colors.bad}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  plate-muted:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text-2}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  button-primary:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.label}"
    rounded: "{rounded.radius-s}"
    padding: "10px 14px"
  button-primary-hover:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
  button-primary-large:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    rounded: "{rounded.radius-s}"
    padding: "13px 20px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.radius-s}"
    padding: "10px 14px"
  button-secondary-hover:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.bad}"
    rounded: "{rounded.radius-s}"
    padding: "10px 14px"
  button-disabled:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text-3}"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.radius-s}"
    padding: "9px 12px"
  code-chip:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "3px 7px"
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.radius}"
  panel-head:
    backgroundColor: "{colors.panel-head}"
    typography: "{typography.title}"
    padding: "10px 20px"
    height: "48px"
  board-head:
    backgroundColor: "{colors.panel-head}"
    typography: "{typography.board-title}"
    padding: "12px 20px"
    height: "60px"
  board-cols:
    textColor: "{colors.text-3}"
    typography: "{typography.caption}"
    padding: "8px 20px"
  board-row:
    backgroundColor: "{colors.panel}"
    padding: "16px 20px"
  board-foot:
    backgroundColor: "{colors.panel-head}"
    typography: "{typography.verdict}"
    padding: "18px 20px"
  status-ok:
    textColor: "{colors.ok}"
    typography: "{typography.label}"
  status-warn:
    textColor: "{colors.warn}"
    typography: "{typography.label}"
  status-bad:
    textColor: "{colors.bad}"
    typography: "{typography.label}"
  status-muted:
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
  notice:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.radius-s}"
    padding: "11px 14px"
---

# Design System: Dịch họp

## Overview

**Creative North Star: "Bảng chỉ dẫn ga tàu (The Station Board)"**

Màn hình là biển chỉ dẫn song ngữ ở một ga tàu Nhật về đêm: mỗi loại thông tin một bảng phẳng, mỗi bảng có đầu bảng mang mã in như mã tuyến, mỗi dòng đọc xong trong một cái liếc. Người dùng đang nói chuyện với khách, nhìn màn hình vài giây rồi quay lại, nên thứ bậc thị giác phải rõ ngay: bảng sáng hơn nền, đầu bảng sáng hơn bảng, kết luận lớn hơn chi tiết, trạng thái có màu và icon riêng.

Nền tối là cam kết của sản phẩm (PRODUCT.md), không có bản nền sáng. Thế giới này kín đáo: không bóng đổ, không gradient, không kính mờ, không thẻ bo tròn kiểu dashboard, không bong bóng chat có avatar. Màu bão hòa chỉ nằm trên thanh trên: vạch ray xanh lá, vạch tab đang mở nối vào ray, và biển trạng thái bên phải. Hành động chính là một biển trắng chữ tối.

Bản build đầu (C05) gồm thanh trên, màn "Trước khi họp" (một bảng giờ tàu liệt kê điều kiện STT / AI / DB, đầu bảng có biển JA / EN / VI) và màn Cài đặt (các bảng xếp dọc). Màn hai khung (C08) dùng lại thế giới này, mô tả ở cuối mục Components.

**Key Characteristics:**
- Bảng phẳng xếp tầng sắc độ trên nền xanh than, không bóng.
- Ô mã chữ đậm nền sáng (STT, AI, DB, JA, EN, VI) như mã tuyến tàu.
- Trạng thái luôn là icon + chữ cùng màu, không bao giờ chỉ có màu.
- Thanh trên là "tuyến": ray xanh lá 3px, tab đang mở là ga có vạch nối vào ray, biển trạng thái ở cuối.
- Bo góc nhỏ 3–4px, viền 1px mảnh, mật độ vừa, số tabular.

## Colors

Bảng màu tối lạnh, gần đơn sắc xanh than, với bốn màu trạng thái dịu và một xanh lá ga làm ray.

### Primary
- **Xanh lá ga (Rail Green)** (`rail`): vạch dưới thanh trên (3px), vạch dưới tab đang mở (6px, nối vào ray), nền biển "Sẵn sàng họp", vòng focus 2px, màu con trỏ nhập, `accent-color` của control hệ thống, nền chọn chữ (pha 35%).
- **Chữ trên ray (On-Rail Ink)** (`on-rail`): chữ và icon trên nền `rail` (biển sẵn sàng; C08: nhãn "ĐANG HỌP").

### Secondary
- **Trắng biển (Sign White)** (`text`): chữ chính, đồng thời là nền của nút chính và ô mã ("biển trắng chữ tối").

### Tertiary (màu trạng thái)
- **Xanh ngọc ổn (Clear Jade)** (`ok`): đã kiểm tra, sẵn sàng, đã mã hóa trong thân trang. C08: "Đã kiểm tra".
- **Hổ phách cảnh báo (Platform Amber)** (`warn`): thiếu tùy chọn, chưa xác minh, lưu trữ yếu; nền biển "Họp được · chưa có Claude Code". C08: "Có thể chưa chính xác".
- **San hô lỗi (Signal Coral)** (`bad`): thiếu key, lỗi dữ liệu, nút xóa; nền biển lỗi. Đỏ dịu, không chói trước mặt khách.
- **Xanh thông tin (Timetable Blue)** (`info`): liên kết, icon thông báo thông tin. C08: "Đã sửa theo ngữ cảnh".

### Neutral
- **Xanh than sân ga (Night Concourse)** (`bg`): nền app, nền ô thông báo, chữ trên biển `warn`/`bad`.
- **Bảng (Board)** (`panel`): thân mỗi bảng.
- **Thanh trên (Top Bar)** (`bar`): nền thanh trên 64px.
- **Đầu bảng (Board Head)** (`panel-head`): đầu bảng và chân bảng.
- **Ô nhập (Field)** (`field`): ô nhập, hover nút thường, nền `code` inline, nút bị vô hiệu, biển đang kiểm tra.
- **Đường kẻ (Line)** (`line`): kẻ ngang giữa các dòng bảng, kẻ dưới hàng "key đang dùng".
- **Đường kẻ đậm (Line Strong)** (`line-strong`): viền nút, ô nhập, ô thông báo.
- **Chữ phụ (Secondary Ink)** (`text-2`): mô tả dòng, gợi ý, tab chưa chọn, trạng thái trung tính.
- **Chữ mờ (Quiet Ink)** (`text-3`): tiêu đề cột, dòng phiên bản, chữ nút bị vô hiệu. Mức chữ mờ nhất được phép (5.7:1 trên `panel`).

### Named Rules
**The Rail Rule.** Xanh lá ga chỉ sống trên thanh trên (ray, tab đang mở, biển sẵn sàng) và trong focus, con trỏ. Không tô nút, không tô nền bảng; "ổn" trong thân trang dùng `ok`, không dùng `rail`.

**The Four Signals Rule.** Trạng thái chỉ dùng `ok`, `warn`, `bad`, `info` và `text-2` cho trung tính; ngoại lệ duy nhất là biển sẵn sàng trên thanh trên dùng `rail`. Không thêm sắc thứ năm cho trạng thái.

## Typography

**Font chính:** Be Vietnam Pro 400/500/600/700, tự đóng gói (subset vietnamese, latin-ext, latin; `font-display: block`), không tải từ mạng.
**Chữ Nhật:** font CJK của hệ thống qua stack dự phòng (Noto Sans JP, Hiragino Sans, Yu Gothic UI, Meiryo).
**Mono:** `ui-monospace` stack, chỉ cho `code` inline (lệnh đăng nhập Claude Code). Key đã che dùng font chính 600, giãn chữ 0.04em.

**Character:** Một họ sans hình học hiện đại, đọc tốt dấu tiếng Việt ở cỡ nhỏ, đứng cạnh chữ Nhật hệ thống. Số luôn tabular để giờ, phiên bản, đồng hồ họp không nhảy.

### Hierarchy
- **Headline** (700, 22px, -0.015em): tiêu đề trang Cài đặt.
- **Board title** (700, 20px, -0.015em): tên bảng khi bảng chính là cả trang ("Trước khi họp").
- **Verdict** (600, 17px, 1.4): câu kết luận ở chân bảng, icon 20px. Lớn hơn từng dòng vì là thứ cần đọc nhất.
- **Title** (700, 15px): tên app, tiêu đề đầu bảng Cài đặt. Tên dòng trong bảng cùng cỡ ở 600.
- **Body** (400, 14px, 1.5): chữ mặc định, ô nhập. Đoạn dẫn, gợi ý, thông báo giới hạn 68ch.
- **Body-sm** (400, 13px): mô tả dòng, gợi ý, phụ đề đầu bảng, nội dung thông báo; tab dùng 500.
- **Label** (600, 13px): nút, nhãn trạng thái, nhãn ô nhập, tab đang mở. Nút lớn 15px.
- **Code** (700, 12px, +0.02em): chữ trong ô mã và biển trạng thái. Viết hoa chỉ khi là mã (STT, JA); không dùng kiểu này làm kicker.
- **Caption** (600, 12px): tiêu đề cột của bảng giờ tàu, màu `text-3`.
- **Meta** (400, 12px): dòng phiên bản.

### Named Rules
**The Glance Ramp Rule.** Cỡ chữ giao diện nằm trong 12–22px, và chữ to nhất trong một bảng là kết luận người dùng cần đọc (verdict), không phải nhãn trang trí. Ở C08 câu đang nói được phép vượt thang này (xem Components).

## Layout

Trang giãn theo cửa sổ, không có container giới hạn bề rộng; chỉ dòng chữ dài giới hạn 68ch và ô nhập tối đa 520px. Lề ngang trang `clamp(20px, 3vw, 48px)`, dùng chung cho thanh trên và nội dung; lề trên 32px, dưới 48px. Trang Cài đặt có tiêu đề + đoạn dẫn (cách bảng 28px), các bảng xếp dọc cách nhau 20px. Màn chính không có tiêu đề trang riêng: bảng chính là trang, tên nằm trong đầu bảng.

Trong bảng, mọi thứ thẳng theo lề trong 20px. Bảng giờ tàu là lưới bốn cột dùng chung cho hàng tiêu đề cột và các dòng: ô mã 52px, tên + mô tả `minmax(220px, 400px)`, trạng thái `1fr`, hành động 150px căn phải; dòng cách nhau bằng kẻ 1px `line`, đệm 16px trên dưới. Hàng nút và ô nhập dùng flex-wrap (ô nhập tối thiểu 260px).

Breakpoint duy nhất: từ 1200px, thân bảng Cài đặt chia hai cột bằng nhau cách 40px (trái: trạng thái và thao tác, phải: hướng dẫn); hẹp hơn thì xếp dọc.

## Elevation & Depth

Phẳng hoàn toàn. Độ sâu chỉ bằng tầng sắc độ: `bg` < `panel` < `bar` < `panel-head` < `field`. Không có `box-shadow`, không gradient, không kính mờ (backdrop-filter).

Chuyển động duy nhất của thế giới là "lật biển": khi trạng thái đổi, nhãn trạng thái và biển trên thanh trên hiện lại trong 220ms từ mờ 35% và nhòe 2px về rõ (`cubic-bezier(0.16, 1, 0.3, 1)`). Hover nút đổi nền/viền trong 120ms cùng đường cong. Tất cả tắt khi `prefers-reduced-motion`.

### Named Rules
**The Flat Board Rule.** Bảng không nổi, không đổ bóng. Muốn tách lớp thì nâng một bậc sắc độ hoặc thêm kẻ 1px. Nhòe chỉ xuất hiện thoáng qua trong chuyển động lật biển, không bao giờ là vật liệu đứng yên.

## Shapes

Góc gần vuông như biển kim loại: bảng 4px (`radius`), nút, ô nhập, ô mã, biển trạng thái, thông báo 3px (`radius-s`). Viền 1px mảnh; vạch dày chỉ có trên thanh trên (ray 3px, vạch tab 6px). Ngoại lệ tròn hơn chỉ có thanh cuộn (6px) và vạch màu người nói ở C08 (2px trên vạch cao 4px).

## Components

### Buttons
- **Shape:** góc gần vuông (3px), icon lucide 15–16px đứng trước chữ, cách 8px.
- **Primary (biển trắng):** nền `text`, chữ `bg`, 600 13px, đệm 10px 14px. Mỗi màn một nút chính (màn chính: "Bắt đầu cuộc họp", bản lớn 15px đệm 13px 20px; Cài đặt: "Kiểm tra và lưu").
- **Hover / Focus:** nút chính sáng thêm 6% (`filter: brightness(1.06)`); nút thường lên nền `field`. Focus là vòng `rail` 2px cách 2px.
- **Secondary:** nền trong suốt, viền `line-strong`, chữ `text`.
- **Danger:** như Secondary nhưng chữ `bad`; xóa luôn qua bước xác nhận tại chỗ (ô thông báo `warn` có hai nút), không hộp thoại nổi.
- **Disabled:** nền và viền `field`, chữ `text-3`. Nút chính bị chặn luôn có câu kết luận nói lý do bên cạnh (`aria-describedby`).

### Chips (ô mã)
- **Style:** ô chữ đậm 12px nền `text`, chữ `bg`, bo 3px, rộng tối thiểu 38px (34px khi xếp thành dãy JA / EN / VI cách 6px). Đứng đầu dòng bảng giờ tàu, đầu mỗi bảng Cài đặt, và thành dãy ngôn ngữ ở đầu bảng "Trước khi họp".
- **State:** không có trạng thái chọn; ô mã là nhãn, không phải nút lọc.

### Cards / Containers (bảng)
- **Corner Style:** 4px, `overflow: hidden` để đầu bảng và chân bảng ăn theo góc.
- **Background:** thân `panel`, đầu và chân bảng `panel-head`.
- **Shadow Strategy:** không (xem Elevation & Depth).
- **Border:** không viền ngoài; kẻ 1px `line` giữa các dòng.
- **Internal Padding:** đầu bảng 10px 20px (cao tối thiểu 48px); đầu bảng chính 12px 20px (cao tối thiểu 60px); thân 18px 20px 20px; dòng 16px 20px; hàng tiêu đề cột 8px 20px; chân bảng 18px 20px.

### Inputs / Fields
- **Style:** nền `field`, viền 1px `line-strong`, bo 3px, đệm 9px 12px, chữ 14px; placeholder `text-2`. Nhãn 13px/600 đứng trên.
- **Focus:** viền biến mất, thay bằng vòng `rail` 2px sát ô.
- **Error:** báo bằng ô thông báo `bad` ngay dưới form, không tô đỏ ô nhập.

### Navigation
- **Thanh trên:** cao 64px, nền `bar`, ray `rail` 3px phía dưới. Tên app 15px/700 bên trái, tab cách 28px, biển trạng thái đẩy về cuối bên phải.
- **Tab (ga trên tuyến):** cao hết thanh, 13px/500 `text-2`, đệm ngang 12px, không nền. Hover chỉ sáng chữ. Tab đang mở chữ `text` 600, vạch `rail` 6px phía dưới nối liền vào ray, `aria-current="page"`.

### Readiness plate (biển trạng thái thanh trên)
Chữ 12px/700, icon 14px (nét 2.5), đệm 6px 11px, bo 3px. Chỉ trạng thái sẵn sàng mới là biển đặc (nền `rail`, chữ `on-rail`). Họp được nhưng thiếu Claude Code (`warn`) và thiếu key / lỗi dữ liệu (`bad`) là biển viền 1px cùng màu chữ, nền trong suốt: khách ngồi đối diện có thể thấy màn hình, nên cảnh báo không được là mảng màu đặc (PRODUCT.md, "kín đáo trước mặt khách"). Đang kiểm tra → nền `field` chữ `text-2`. Cùng nội dung kết luận với chân bảng "Trước khi họp", rút gọn.

### Status label
Icon lucide 16px (nét 2.25) + chữ 13px/600, cùng màu tone (`ok` / `warn` / `bad` / `text-2`). Đang kiểm tra dùng icon tải. Đây là mẫu chung cho mọi trạng thái trong app. Bản Verdict ở chân bảng: 17px/600, icon 20px.

### Notice (ô thông báo)
Ô viền đủ bốn cạnh, bo 3px, nền `bg`, đệm 11px 14px, icon 16px bên trái, tối đa 68ch. Viền pha 40% màu tone (`ok` / `warn` / `bad`), icon mang màu tone; loại `info` giữ viền `line-strong`, icon `info`.

### Màn hai khung (C08): đã build
- **Hai khung:** trên nền `bg` (đệm 12px), mỗi khung có đầu khung `panel-head` (ô mã **JA / EN / VI**, tên ngôn ngữ bằng chính chữ của nó 15px/700: 日本語, English, Tiếng Việt; phụ đề "Lời gốc" / "Bản dịch" 13px `text-2`). Ô câu nền `panel`, đệm 12px 20px 14px, kẻ dưới 1px `line`.
- **Bố cục:** trái-phải (mặc định) là một vùng cuộn chung, mỗi hàng hai ô cách 12px nên câu gốc và bản dịch luôn ngang hàng; trên-dưới là hai khung chồng nhau, cuộn khung này thì khung kia về cùng câu. Nút chọn bố cục và cỡ chữ là nút icon (`Columns2`, `Rows2`, `AArrowDown`, `AArrowUp`) ở cuối đầu bảng; nút đang chọn nền `field`.
- **Cỡ chữ** (nhớ cho lần sau): câu thường / câu hiện tại = nhỏ 14/22px, vừa 16/27px, lớn 19/31px, rất lớn 22/36px. Câu thường màu `text-2`, line-height 1.55.
- **Câu hiện tại:** hàng cuối nền `panel-head`, chữ cỡ "câu hiện tại", 600, line-height 1.4, `text`.
- **Dòng meta trên mỗi câu** (12px `text-2`): giờ họp tabular `text-3`, vạch màu người nói 14×4px bo 2px + tên (bấm để đổi), nguồn âm (Micro / Online), nhãn "Có thể chưa chính xác" (`warn`), nút cờ đánh dấu ở cuối.
- **Màu người nói:** `--spk-0..5` = #E8604C, #5B9CF0, #E3B341, #B884F0, #4CC3C9, #E87FB0, theo thứ tự xuất hiện; chỉ dùng cho vạch, tên luôn hiện cùng vạch.
- **Câu quan trọng:** cờ tô đặc + chữ "Quan trọng" trên nền `field`, lời gốc / bản dịch sáng lên `text`.
- **Nhãn trạng thái bản dịch** (icon + chữ 12px): "Dịch máy, chưa kiểm tra" `text-2`; "Không dịch" `text-2`; "Chưa dịch" `warn`; đang dịch: icon tải. Các nhãn C19 ("Đã kiểm tra" `ok`, "Đã sửa theo ngữ cảnh" `info`) theo cùng mẫu.
- **Chữ tạm** (câu đang nói, bản dịch tạm): nghiêng, `text-3`.
- **"Về câu mới nhất":** nút chính biển trắng nổi ở góc dưới phải vùng câu, chỉ hiện khi người dùng cuộn lên.
- **Nhãn đang họp:** biển trạng thái ("Đang họp" nền `rail`; "Tạm dừng" viền `warn`; "Gián đoạn" viền `bad`) cạnh đồng hồ họp 15px/700 tabular.
- **Ghi chú tay:** một hàng dưới hai khung, kẻ trên 1px `line`: icon, ô nhập giãn hết bề ngang, nút "Lưu ghi chú"; danh sách ghi chú gập trong "n ghi chú".
- **Chữ Nhật:** gắn `lang="ja"` cho câu tiếng Nhật để trình duyệt chọn glyph CJK đúng.

### Màn memo (C12): đã build
- **Một bảng cao hết cửa sổ:** đầu bảng có ô mã **MEMO**, tiêu đề "Memo cuộc họp" 20px/700 và tên cuộc họp 15px/600 `text-2`, nút "Về trang chính" ở cuối; chân bảng chứa các nút (Sửa memo bên trái; Tạo lại / Tạo memo / Thử lại bên phải).
- **Hai cột:** trái (3 phần) là memo trên nền `panel`, dòng tối đa 76ch; phải (2 phần, tối thiểu 280px) là bản ghi trên nền `bg`, kẻ trái 1px `line`, mỗi câu một ô `panel` (giờ tabular `text-3`, tên người nói, lời gốc `text-2`, bản dịch `text`).
- **Memo:** tên cuộc họp 20px/700, phần đầu là danh sách nhãn đậm; mỗi mục (Tóm tắt, Quyết định, Việc cần làm, Vấn đề còn mở) là tiêu đề 15px/700 có kẻ trên 1px `line`.
- **Mốc thời gian:** nút nhỏ viền `line-strong` chữ `info` 12px tabular; bấm thì câu tương ứng ở cột phải cuộn vào giữa, nền `field`, nhận focus.
- **Trạng thái:** đang tạo = thông báo `info` có icon tải; lỗi = thông báo `bad` + khối "Tạo memo bằng ứng dụng Claude khác" (nút sao chép, ô dán, nút Dùng làm memo); tạo lại = xác nhận tại chỗ ở chân bảng (thông báo `warn` + hai nút), không hộp thoại nổi.
- **Sửa memo:** ô nhập markdown giãn hết cột trái, chân bảng đổi thành Hủy / Lưu.

### Lịch sử và chi tiết cuộc họp (C13): đã build
- **Lịch sử:** tiêu đề trang + đoạn dẫn, bảng "Tìm cuộc họp" (lưới 5 ô: từ khóa rộng nhất, tên, khách hàng, từ ngày, đến ngày; lọc ngay khi gõ), bảng danh sách dạng bảng giờ tàu: ô chọn, tên 15px/600 kèm mũi tên + khách hàng 13px `text-2`, giờ bắt đầu và thời lượng tabular, cặp ô mã ngôn ngữ, biển trạng thái (cùng mẫu biển màn họp), "Có memo" `ok` / "Chưa có" `text-2`. Cuộc họp Gián đoạn có thêm hàng nút Tiếp tục họp / Kết thúc. Nút Xóa (n) kiểu Danger ở đầu bảng, xác nhận tại chỗ ở chân bảng. Cuộc họp Đang họp / Tạm dừng không chọn được.
- **Chi tiết:** dùng lại khung màn họp: đầu bảng (biển trạng thái, tên, ô mã ngôn ngữ, nhóm tab Bản ghi / Memo viền `line-strong` với tab đang chọn nền `field`, nút Về danh sách), dải thông tin (nhãn 12px `text-3`, giá trị 14px) có nút Sửa thông tin (form hai cột tại chỗ), hai khung ở chế độ xem lại (không tự cuộn, không tô câu cuối, không có nút "Về câu mới nhất"), mỗi câu có nút bút chì mở hộp sửa; câu đã sửa có nhãn `info` "Đã sửa" (lời gốc) / "Đã sửa tay" (bản dịch).
- **Hộp sửa câu:** hộp thoại 680px, hai ô nhiều dòng (Lời gốc, Bản dịch), gợi ý "để trống để quay về nội dung máy tạo"; sửa lời gốc thì có thêm nút "Lưu và dịch lại".
- **Chromium chạy với `--lang=vi`** để ô chọn ngày và định dạng số theo tiếng Việt (dd/mm/yyyy).

### Xuất Word (C14): đã build
- Nút "Xuất Word" (Secondary, icon `FileDown`) ở đầu bảng màn Chi tiết mở thanh xuất ngay dưới đầu bảng (nền `panel-head`, kẻ dưới): hai ô chọn Memo / Bản ghi, nút chính "Chọn nơi lưu và xuất"; kết quả là nhãn `ok` hoặc thông báo `bad` nằm hàng riêng bên dưới. Chưa có memo thì thông báo có nút "Tạo memo" chuyển sang tab Memo; ghi lỗi thì nút chính đổi thành "Chọn nơi khác".
- File .docx: tiêu đề (Title), mục "Thông tin cuộc họp", "Memo", "Bản ghi" (Heading 2); bảng 4 cột Giờ / Người nói / Lời gốc / Bản dịch, đầu bảng nền `DCE3EC`, câu quan trọng in đậm nền `FFF4CC`, ghi chú tay là hàng nghiêng nền `EEF2F7`. Font Arial (Latin, tiếng Việt) + Yu Gothic (Đông Á, Word/LibreOffice tự thay bằng font Nhật của máy).

### Từ điển (C10): đã build
- Tiêu đề trang + đoạn dẫn, nút "Tải file mẫu" bên phải. Hai cột: bảng "Bộ từ điển" (ô tạo bộ, danh sách bộ: tên 15px/600 + số thuật ngữ, bộ đang chọn nền `field`) và bảng thuật ngữ (đầu bảng: tên bộ, Đổi tên, Xóa bộ kiểu Danger; hàng nút: Thêm thuật ngữ là nút chính, Nhập Excel, Xuất Excel; bảng 4 cột với ô mã ngôn ngữ gốc trước thuật ngữ, nút bút chì / thùng rác).
- Kết quả nhập Excel là thông báo `ok` (đủ) hoặc `warn` (có dòng lỗi, liệt kê "Dòng n: lý do"); sai mẫu là `bad`.
- Hộp thêm / sửa thuật ngữ 640px, lưới hai cột; ô dịch trùng ngôn ngữ gốc được ẩn. Từ đoạn bôi đen (menu chuột phải "Thêm vào từ điển") hộp có thêm ô chọn bộ, thuật ngữ gốc và ngôn ngữ điền sẵn.

### Cửa sổ nhỏ luôn nổi (C11): đã build
- 460×210 (kéo giãn được, tối thiểu 320×140), không khung hệ điều hành, viền 1px `line-strong`, mặc định ở góc dưới phải màn hình chính.
- Đầu cửa sổ là vùng kéo: nền `panel-head`, ray `rail` 3px phía dưới (cùng "tuyến" với thanh trên cửa sổ chính), biển trạng thái nhỏ, tên cuộc họp 13px `text-2`, nút `Maximize2` "Mở lại cửa sổ lớn".
- 3 câu gần nhất xếp dưới cùng, chữ theo cỡ đã chọn (16 / 18 / 21 / 25px): câu mới nhất `text` 600, câu cũ `text-2`, bản dịch tạm nghiêng `text-3`. Câu thuộc ngôn ngữ đích hiện lời gốc.
- Nút "Cửa sổ nhỏ" (`PictureInPicture2`, có chữ) ở đầu bảng màn họp, `aria-pressed` khi đang bật.

### Kiểm tra thiết bị và khôi phục (C15): đã build
- Tab "Kiểm tra thiết bị" thay tab tạm "Kiểm tra âm thanh (tạm)"; công cụ ghi WAV của C01 vẫn mở được bằng liên kết cuối trang.
- Bảng "Kết nối và tài khoản": ba dòng (Internet, Key Soniox, Claude Code), tên 15px/600, kết quả là nhãn trạng thái icon + chữ; nút "Kiểm tra" ở đầu bảng.
- Bảng "Thu thử và nhận dạng thử": chọn nguồn âm (Segmented) và micro, nút chính "Bắt đầu thu thử" / "Dừng"; thanh mức âm từng nguồn; ô lời nhận dạng nền `bg` viền `line`, mỗi câu có ô mã nguồn (Micro / Online), câu tạm nghiêng `text-3`.
- Hộp "Có cuộc họp bị gián đoạn" khi mở app: hộp thoại (`showModal`), ba nút Để sau / Kết thúc và lưu / Tiếp tục cuộc họp (nút chính, được chọn sẵn).
- Hàng nút của mọi hộp thoại (đặt ngay dưới bảng) có đệm 14px 20px 18px, kẻ trên `line`, nền `panel-head`.

## Do's and Don'ts

### Do:
- **Do** đặt mọi màu qua biến `:root` trong `src/renderer/styles.css`; màu mới (màu người nói ở C08) thêm vào đó trước khi dùng.
- **Do** cho mỗi bảng một đầu bảng có ô mã (STT, AI, DB, JA, EN, VI).
- **Do** hiện trạng thái bằng icon lucide + chữ cùng màu tone; trạng thái bản dịch ở C08 cũng vậy.
- **Do** giữ mỗi màn một nút chính biển trắng; nút bị chặn luôn có câu kết luận nói lý do.
- **Do** tách lớp bằng bậc sắc độ `bg` → `panel` → `panel-head` → `field` và kẻ 1px.
- **Do** giới hạn dòng chữ dài 68ch nhưng để bảng giãn theo cửa sổ.

### Don't:
- **Don't** dùng bóng đổ, gradient hay kính mờ.
- **Don't** làm bong bóng chat có avatar hay dashboard thẻ bo tròn lớn; bo góc không quá 4px.
- **Don't** báo trạng thái chỉ bằng màu.
- **Don't** dùng vạch màu một bên (border-left) làm điểm nhấn cho thông báo hay dòng; thông báo viền đủ bốn cạnh. Ray và vạch tab trên thanh trên, vạch màu người nói (C08) là thiết bị riêng của thế giới này, không thuộc lệnh cấm.
- **Don't** tô `rail` cho nút, nền bảng hay trạng thái "ổn" trong thân trang.
- **Don't** dùng ký tự làm icon (★, ⇄ như trong sketch); dùng icon lucide.
- **Don't** tải font từ mạng; mọi font đóng gói kèm app.
