# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Ứng dụng desktop Electron cho Windows, macOS, Linux; giao diện là React chạy trong Chromium. Không có bản web hay mobile.)

## Users

- **Người dùng chính:** chủ dự án, dùng trong các cuộc họp công việc của chính mình với khách nói tiếng Nhật hoặc tiếng Anh. Có thể không hiểu tiếng của khách. Vừa nghe, vừa nói, vừa liếc màn hình để hiểu khách vừa nói gì.
- **Phiên dịch viên** (khi có): dùng cùng chức năng để đối chiếu bản dịch của mình.
- **Khách hàng:** chỉ là người nói, không thao tác và không xem app.

## Product Purpose

Nghe cuộc họp (trực tiếp qua micro, hoặc online qua âm thanh của máy), hiển thị realtime lời gốc và bản dịch thành hai khung song song, lưu toàn bộ cuộc họp trên máy và tạo memo tiếng Việt sau họp.

Thành công là khi người dùng hiểu khách nói gì gần như ngay lập tức, tin được bản dịch đủ để đối chiếu với phiên dịch viên, không mất thông tin nào sau họp, và không phải tự viết biên bản.

## Positioning

Bản dịch máy realtime (Soniox) được Claude Code chạy nền kiểm tra lại theo ngữ cảnh cuộc họp: câu nào dịch chưa hợp lý được thay ngay trong ô dịch, và người dùng thấy rõ câu nào đã được kiểm tra hay đã được sửa. Mọi dữ liệu nằm trên máy người dùng, mã hóa, không có máy chủ trung tâm.

## Operating Context

- **Họp trực tiếp:** laptop đặt trên bàn trước mặt người dùng, đọc ở khoảng 50–70 cm. Khách ngồi đối diện hoặc bên cạnh và **có thể liếc thấy màn hình**.
- **Họp online:** Zoom / Teams / Meet chạy trên cùng máy. Người dùng **thỉnh thoảng chia sẻ màn hình**, nên cửa sổ app phải dễ phân biệt, không dễ bị chia sẻ nhầm. Có cửa sổ nhỏ luôn nổi để vẫn theo dõi được bản dịch.
- Người dùng đọc lướt trong lúc đang trò chuyện: mỗi lần nhìn chỉ vài giây, rồi quay lại nhìn khách.
- Phòng họp có tiếng ồn, nhiều người nói. Cần Internet.
- Sau họp: xem lại lịch sử, sửa bản ghi, sửa memo, xuất Word để chia sẻ.

## Capabilities and Constraints

- Ngôn ngữ: Việt, Anh, Nhật. Mỗi cuộc họp chọn một ngôn ngữ nguồn và một ngôn ngữ đích, đảo chiều được trong lúc họp.
- Nguồn âm: micro, âm thanh hệ thống, hoặc cả hai.
- Trạng thái câu: chữ tạm khi đang nói, câu chốt; bản dịch "Dịch máy (chưa kiểm tra)", "Đã kiểm tra", "Đã sửa theo ngữ cảnh"; câu "có thể chưa chính xác"; câu khác ngôn ngữ nguồn thì không dịch.
- Người nói tự gắn nhãn "Người nói N", đổi tên được.
- Trong lúc họp: tạm dừng / tiếp tục, đảo chiều, đổi nguồn âm, đánh dấu câu quan trọng, ghi chú tay, cửa sổ nhỏ luôn nổi, chỉnh cỡ chữ và bố cục trái-phải / trên-dưới.
- Giao diện **100% tiếng Việt**. Nội dung hiển thị gồm cả chữ Nhật (kanji, kana) và chữ Việt có dấu.
- Dữ liệu trên máy, mã hóa. Cần key Soniox; Claude Code (gói của người dùng) là tùy chọn: thiếu thì app vẫn họp được, chỉ không kiểm tra bản dịch.
- Không có tài khoản, không đăng nhập, không phân quyền, không tính phí.
- Yêu cầu chi tiết có ID: `docs/srs.md`; luồng: `docs/use-cases.md`.

## Brand Commitments

- Tên app: **Dịch họp**. Không có logo hay màu bắt buộc.
- **Nền tối** cho toàn bộ app (người dùng chọn ngày 2026-12-07 để đỡ mỏi mắt khi nhìn lâu trong họp). Không có bản nền sáng.

## Evidence on Hand

- Chưa có ảnh chụp, người dùng thật, số liệu độ chính xác hay lời nhận xét nào. Không được bịa số liệu hay lời khen.
- Số đo độ chính xác sẽ có trong `docs/poc-stt.md` sau khi chạy bộ đo.

## Product Principles

1. **Đọc được trong một cái liếc.** Bản dịch mới nhất luôn dễ tìm và dễ đọc nhất trên màn hình; mọi thứ khác lùi lại phía sau.
2. **Kín đáo trước mặt khách.** Khách có thể nhìn thấy màn hình, nên giao diện không phô trương, không gây chú ý, không hiện cảnh báo ồn ào khi không cần.
3. **Nói thật về độ tin cậy.** Luôn cho thấy câu nào là dịch máy, câu nào đã kiểm tra, câu nào có thể sai. Không làm bản dịch trông chắc chắn hơn thực tế.
4. **Không làm mất gì.** Mọi thứ tự lưu; lỗi mạng hay dịch vụ được báo rõ cách xử lý nhưng không chặn cuộc họp khi không cần.
5. **Ít thao tác trong lúc họp.** Những việc làm trong lúc họp phải bấm được nhanh, không cần đọc kỹ.

## Accessibility & Inclusion

- Cỡ chữ hai khung chỉnh được và được nhớ cho lần sau (FR-DSP-008).
- Chữ Nhật và chữ Việt có dấu phải hiển thị rõ ở cỡ nhỏ nhất cho phép.
- Không dùng chỉ màu sắc để báo trạng thái câu; luôn có chữ hoặc biểu tượng đi kèm.
