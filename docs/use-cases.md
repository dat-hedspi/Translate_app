# Đặc tả use case: Ứng dụng dịch realtime cho cuộc họp

> Nguồn: docs/srs.md v1.2 · Cập nhật: 2026-12-07
> Tác nhân: **Người dùng** (nhân viên hoặc phiên dịch viên cài app, ROLE-01/02), **Dịch vụ bên thứ 3**: Azure AI Speech, Azure AI Translator (IF-SW-01, 02) và Claude Code chạy nền trên máy (IF-SW-03, kiểm tra bản dịch theo ngữ cảnh và tạo memo). Khách hàng chỉ là người nói, không thao tác trên app.

## Sơ đồ use case

### Trong cuộc họp
```mermaid
graph LR
    user(["Người dùng"])
    svc(["Dịch vụ bên thứ 3"])
    subgraph system["Ứng dụng dịch họp"]
        uc01(("UC-01 Kiểm tra thiết bị"))
        uc02(("UC-02 Tạo và bắt đầu cuộc họp"))
        uc03(("UC-03 Theo dõi bản dịch realtime"))
        uc04(("UC-04 Điều khiển cuộc họp"))
        uc05(("UC-05 Thao tác trên nội dung khi họp"))
        uc06(("UC-06 Xử lý mất kết nối"))
        uc07(("UC-07 Kết thúc họp và tạo memo"))
        uc08(("UC-08 Khôi phục cuộc họp gián đoạn"))
    end
    user --> uc01
    user --> uc02
    user --> uc03
    user --> uc04
    user --> uc05
    user --> uc07
    user --> uc08
    uc03 --> svc
    uc06 --> svc
    uc07 --> svc
    uc03 -.->|"«extend»"| uc06
```

### Sau cuộc họp và quản trị
```mermaid
graph LR
    user(["Người dùng"])
    svc(["Dịch vụ bên thứ 3"])
    subgraph system["Ứng dụng dịch họp"]
        uc09(("UC-09 Tra cứu và xem lại"))
        uc10(("UC-10 Sửa bản ghi và memo"))
        uc11(("UC-11 Xuất ra Word"))
        uc12(("UC-12 Xóa cuộc họp"))
        uc13(("UC-13 Quản lý từ điển"))
        uc14(("UC-14 Cấu hình API key"))
        uc15(("UC-15 Cài đặt và cập nhật app"))
    end
    user --> uc09
    user --> uc10
    user --> uc11
    user --> uc12
    user --> uc13
    user --> uc14
    user --> uc15
    uc10 --> svc
    uc14 --> svc
    uc09 -.->|"«extend»"| uc10
```

---

### UC-01: Kiểm tra thiết bị trước họp

- **Tác nhân:** Người dùng (chính), Dịch vụ bên thứ 3
- **Mô tả:** Người dùng thử micro, âm thanh hệ thống và kết nối dịch vụ trước khi họp để tránh lỗi giữa chừng.
- **Tiền điều kiện:** App đã cài.
- **Hậu điều kiện:** Người dùng biết từng mục đạt hay không.
- **Truy vết:** FR-SYS-006, FR-SYS-007, FR-AUD-001, FR-AUD-007, FR-CFG-005, FR-CFG-007

**Luồng chính**
1. Người dùng mở Kiểm tra thiết bị và chọn nguồn âm, thiết bị micro.
2. Hệ thống thu thử, hiển thị mức âm và lời nhận dạng thử.
3. Hệ thống kiểm tra Internet, key Azure và trạng thái Claude Code (đã cài, đã đăng nhập), báo kết quả từng mục.

**Luồng ngoại lệ**
- 2a. Hệ điều hành chưa cấp quyền micro/thu âm hệ thống → hệ thống báo và hướng dẫn cấp quyền (FR-AUD-007).
- 3a. Không có mạng hoặc key không hợp lệ → báo mục không đạt và hướng dẫn (nhập key: UC-14).

### UC-02: Tạo và bắt đầu cuộc họp

- **Tác nhân:** Người dùng
- **Mô tả:** Người dùng khai báo cuộc họp, chọn ngôn ngữ và nguồn âm, rồi bắt đầu nghe.
- **Tiền điều kiện:** Có API key hợp lệ; không có cuộc họp nào chưa kết thúc.
- **Hậu điều kiện:** Cuộc họp ở trạng thái Đang họp; app đang thu âm, nhận dạng, dịch.
- **Truy vết:** FR-MEET-001..008, FR-MEET-017, FR-AUD-001..003, FR-AUD-007, FR-GLO-006, FR-GLO-007, FR-CFG-005

**Luồng chính**
1. Người dùng chọn Tạo cuộc họp mới.
2. Hệ thống điền sẵn ngôn ngữ, nguồn âm, thiết bị, từ điển của lần gần nhất; tên mặc định là ngày giờ.
3. Người dùng sửa tên, nhập khách hàng/người tham gia/chủ đề (không bắt buộc), chọn ngôn ngữ nguồn, đích, nguồn âm, bộ từ điển.
4. Người dùng bấm Bắt đầu.
5. Hệ thống hiển thị lời nhắc thông báo cho người tham gia rằng cuộc họp được ghi lại và gửi tới dịch vụ dịch.
6. Người dùng xác nhận; hệ thống bắt đầu nghe, chuyển sang Đang họp, hiển thị màn hình hai khung ("Đang nghe…").

**Luồng thay thế**
- 3a. Các bộ từ điển được chọn có thuật ngữ trùng nhưng cách dịch khác → hệ thống cảnh báo, dùng bộ được chọn trước (FR-GLO-007).
- 5a. Người dùng hủy ở lời nhắc → quay lại bước 3, chưa bắt đầu.

**Luồng ngoại lệ**
- 4a. Ngôn ngữ nguồn trùng đích → không cho bắt đầu (FR-MEET-004).
- 4b. Chưa có API key hợp lệ → không cho bắt đầu, hướng dẫn nhập key (FR-CFG-005).
- 4c. Đang có cuộc họp chưa kết thúc (kể cả Gián đoạn) → không cho bắt đầu (FR-MEET-017).
- 4d. Chưa được cấp quyền micro/thu âm hệ thống → không bắt đầu, hướng dẫn cấp quyền (FR-AUD-007).

### UC-03: Theo dõi bản dịch realtime

- **Tác nhân:** Người dùng, Dịch vụ bên thứ 3
- **Mô tả:** Trong lúc họp, hệ thống hiển thị lời gốc và bản dịch ngang hàng, có giờ và người nói.
- **Tiền điều kiện:** Cuộc họp ở trạng thái Đang họp.
- **Hậu điều kiện:** Mọi câu đã chốt được lưu vào bản ghi.
- **Truy vết:** FR-TRN-001..010, FR-TRN-013, FR-TRN-018..021, FR-SPK-001, FR-SPK-004, FR-SPK-005, FR-DSP-001..007, FR-DSP-015, FR-AUD-004, FR-AUD-005, FR-MEET-015, NFR-PERF-005

**Luồng chính**
1. Người nói bắt đầu nói; hệ thống hiển thị chữ tạm ở khung lời gốc và bản dịch tạm ở khung bản dịch.
2. Người nói dứt câu; hệ thống chốt câu, thêm dấu câu, gắn nhãn người nói, nguồn âm, mốc thời gian.
3. Hệ thống dịch câu đã chốt bằng dịch máy (áp từ điển), hiển thị bản dịch ngang hàng câu gốc với nhãn "Dịch máy (chưa kiểm tra)".
4. Hệ thống lưu câu vào bản ghi và tự cuộn tới câu mới nhất.
5. Mỗi 20 giây hoặc khi đủ 8 câu, hệ thống gửi các câu chưa kiểm tra kèm ngữ cảnh (chủ đề, từ điển, các câu trước) cho Claude Code chạy nền.
6. Với câu Claude xác nhận đúng, hệ thống đổi nhãn thành "Đã kiểm tra". Với câu Claude thấy không hợp lý, hệ thống thay text ngay trong ô dịch (cả cửa sổ nhỏ và bản ghi), đổi nhãn "Đã sửa theo ngữ cảnh" và làm nổi bật câu trong 5 giây.
7. Lặp lại từ bước 1 cho tới khi cuộc họp tạm dừng hoặc kết thúc.

**Luồng thay thế**
- 2a. Câu không thuộc ngôn ngữ nguồn → hiện lời gốc, khung dịch ghi "Không dịch (khác ngôn ngữ nguồn)" (FR-TRN-009).
- 2b. Độ tin cậy nhận dạng thấp → câu được đánh dấu "có thể chưa chính xác" (FR-TRN-013).
- 2c. Không xác định được người nói → nhãn "Không xác định" (FR-SPK-005).
- 4a. Người dùng đang cuộn xem câu cũ → không tự cuộn, hiện nút "Về câu mới nhất" (FR-DSP-005, 006).
- 6a. Người dùng muốn xem bản dịch máy ban đầu của câu đã sửa → hệ thống hiển thị (FR-TRN-020).

**Luồng ngoại lệ**
- 1a. Im lặng quá 30 giây → cảnh báo kiểm tra nguồn âm (FR-AUD-005).
- 3a. Dịch thất bại hoặc mất kết nối → UC-06.
- 5a. Không có Claude Code, chưa đăng nhập, hết hạn mức gói hoặc lỗi → giữ bản dịch máy với nhãn "chưa kiểm tra", báo một lần, cuộc họp tiếp tục; kiểm tra bù khi kết thúc (FR-TRN-021, UC-07).

### UC-04: Điều khiển cuộc họp

- **Tác nhân:** Người dùng
- **Mô tả:** Tạm dừng, tiếp tục, đảo chiều dịch, đổi nguồn âm trong lúc họp.
- **Tiền điều kiện:** Cuộc họp ở trạng thái Đang họp hoặc Tạm dừng.
- **Hậu điều kiện:** Cuộc họp tiếp tục với thiết lập mới; bản ghi liền mạch.
- **Truy vết:** FR-MEET-009..013, FR-AUD-006, FR-GLO-008

**Luồng chính (tạm dừng / tiếp tục)**
1. Người dùng bấm Tạm dừng; hệ thống ngừng thu và gửi âm thanh, hiển thị rõ trạng thái Tạm dừng.
2. Người dùng bấm Tiếp tục; hệ thống thu tiếp vào cùng cuộc họp.

**Luồng thay thế**
- A1. Người dùng bấm Đảo chiều dịch → hoán đổi nguồn/đích cho câu tiếp theo, giữ nguyên câu cũ, ghi mốc đảo chiều (FR-MEET-012).
- A2. Người dùng đổi nguồn âm/thiết bị → ghi tiếp bằng nguồn mới (FR-MEET-013).
- A3. Người dùng sửa từ điển trong lúc họp → áp dụng cho câu sau thời điểm sửa (FR-GLO-008).

**Luồng ngoại lệ**
- E1. Micro bị rút → cảnh báo, cho chọn thiết bị khác, giữ phần đã ghi (FR-AUD-006).

### UC-05: Thao tác trên nội dung khi họp

- **Tác nhân:** Người dùng
- **Mô tả:** Đánh dấu câu quan trọng, ghi chú tay, đổi tên người nói, chỉnh hiển thị, cửa sổ nhỏ, sao chép.
- **Tiền điều kiện:** Cuộc họp ở trạng thái Đang họp hoặc Tạm dừng.
- **Hậu điều kiện:** Đánh dấu, ghi chú, tên người nói được lưu vào cuộc họp.
- **Truy vết:** FR-DSP-008..014, FR-SPK-002, FR-SPK-003

**Luồng chính**
1. Người dùng đánh dấu một câu là quan trọng; hệ thống lưu và hiển thị khác câu thường.
2. Người dùng nhập ghi chú tay; hệ thống lưu kèm mốc thời gian.
3. Người dùng đổi tên "Người nói 1" thành tên thật; hệ thống áp dụng cho mọi câu của nhãn đó.

**Luồng thay thế**
- 3a. Người dùng đổi nhãn người nói của một câu cụ thể → chỉ câu đó đổi (FR-SPK-003).
- A1. Người dùng bật cửa sổ nhỏ luôn nổi → hiện bản dịch 3 câu gần nhất; tắt thì về màn hình đầy đủ, cuộc họp không gián đoạn (FR-DSP-011, 012).
- A2. Người dùng đổi cỡ chữ / bố cục → áp dụng ngay và nhớ cho lần sau (FR-DSP-008, 009).
- A3. Người dùng chọn văn bản và Sao chép → văn bản vào clipboard (FR-DSP-014).

### UC-06: Xử lý mất kết nối khi họp

- **Tác nhân:** Hệ thống (tự khởi phát), Dịch vụ bên thứ 3, Người dùng (nhận cảnh báo)
- **Mô tả:** Giữ tạm âm thanh khi mất mạng hoặc dịch vụ lỗi, dịch bù khi có lại.
- **Tiền điều kiện:** Cuộc họp ở trạng thái Đang họp.
- **Hậu điều kiện:** Bản ghi không bị hổng (trong giới hạn 10 phút); âm thanh tạm đã xóa.
- **Truy vết:** FR-TRN-011, FR-TRN-012, FR-TRN-014..017, FR-CFG-006, NFR-REL-002, NFR-SEC-005

**Luồng chính**
1. Hệ thống phát hiện mất kết nối tới dịch vụ; hiển thị cảnh báo mất kết nối.
2. Hệ thống tiếp tục thu và giữ tạm âm thanh trên máy.
3. Kết nối khôi phục; hệ thống nhận dạng và dịch bù, chèn câu đúng vị trí thời gian, xóa âm thanh tạm, ẩn cảnh báo.

**Luồng thay thế**
- 1a. Chỉ một câu dịch thất bại → giữ lời gốc, đánh dấu "Chưa dịch", tự dịch lại khi dịch vụ hoạt động (FR-TRN-011).
- 2a. Mất kết nối quá 10 phút → cảnh báo, ngừng giữ thêm, ghi khoảng không có nội dung vào bản ghi (FR-TRN-017).
- 3a. Cuộc họp đã kết thúc khi còn âm thanh tạm → xử lý bù khi có kết nối rồi mới tạo memo (FR-TRN-016).

**Luồng ngoại lệ**
- 1b. Dịch vụ từ chối key hoặc hết hạn mức → báo lý do, hướng dẫn liên hệ IT, giữ phần đã ghi (FR-CFG-006).

### UC-07: Kết thúc cuộc họp và tạo memo

- **Tác nhân:** Người dùng, Claude Code chạy nền
- **Mô tả:** Người dùng kết thúc cuộc họp; hệ thống kiểm tra bù bản dịch, lưu và tự tạo memo tiếng Việt.
- **Tiền điều kiện:** Cuộc họp ở trạng thái Đang họp hoặc Tạm dừng.
- **Hậu điều kiện:** Cuộc họp Đã kết thúc, có trong lịch sử, có memo (hoặc báo lỗi để tạo lại).
- **Truy vết:** FR-MEET-014, FR-MEET-018, FR-TRN-022, FR-MEMO-001..008, FR-MEMO-011, FR-MEMO-013

**Luồng chính**
1. Người dùng bấm Kết thúc; hệ thống hỏi xác nhận.
2. Người dùng xác nhận; hệ thống ngừng thu, lưu cuộc họp, chuyển sang Đã kết thúc.
2b. Hệ thống kiểm tra bù mọi câu còn "chưa kiểm tra" theo ngữ cảnh (FR-TRN-022).
3. Hệ thống tự tạo memo tiếng Việt bằng Claude Code chạy nền: thông tin cuộc họp, Tóm tắt, Quyết định, Việc cần làm (người, việc, hạn hoặc "chưa rõ"), Vấn đề còn mở; ưu tiên câu đánh dấu và ghi chú; mỗi ý có mốc thời gian dẫn về câu nguồn.
4. Hệ thống hiển thị chi tiết cuộc họp kèm memo.

**Luồng thay thế**
- 1a. Người dùng đóng cửa sổ app khi đang họp → hệ thống hỏi Kết thúc cuộc họp hay Hủy đóng (FR-MEET-018).
- 3a. Một phần memo không có nội dung → ghi "Không có" (FR-MEMO-005).

**Luồng ngoại lệ**
- 3b. Tạo memo thất bại → báo lỗi, cho thử lại (FR-MEMO-011, UC-10).
- 3c. Không có Claude Code hoặc hết hạn mức → hệ thống cho sao chép prompt + bản ghi; người dùng tạo memo ở ứng dụng Claude khác rồi dán kết quả vào (FR-MEMO-013).

### UC-08: Khôi phục cuộc họp bị gián đoạn

- **Tác nhân:** Người dùng
- **Mô tả:** App hoặc máy tắt đột ngột; lần mở sau người dùng chọn tiếp tục hoặc kết thúc.
- **Tiền điều kiện:** Có cuộc họp ở trạng thái Gián đoạn.
- **Hậu điều kiện:** Cuộc họp về Đang họp hoặc Đã kết thúc; mất tối đa 10 giây nội dung cuối.
- **Truy vết:** FR-MEET-015, FR-MEET-016, FR-HIS-011, NFR-REL-001

**Luồng chính**
1. Người dùng mở app; hệ thống báo có cuộc họp bị gián đoạn.
2. Người dùng chọn Tiếp tục; hệ thống mở lại màn hình họp với nội dung đã lưu và ghi tiếp vào cùng cuộc họp.

**Luồng thay thế**
- 2a. Người dùng chọn Kết thúc và lưu → như UC-07 từ bước 2.
- 1a. Người dùng bỏ qua thông báo → cuộc họp vẫn ở Gián đoạn trong Lịch sử, xử lý sau từ đó (FR-HIS-011).

### UC-09: Tra cứu và xem lại cuộc họp

- **Tác nhân:** Người dùng
- **Mô tả:** Tìm và mở một cuộc họp đã lưu.
- **Tiền điều kiện:** Không.
- **Hậu điều kiện:** Chi tiết cuộc họp được hiển thị.
- **Truy vết:** FR-HIS-001..004

**Luồng chính**
1. Người dùng mở Lịch sử; hệ thống hiện danh sách, mới nhất trước.
2. Người dùng tìm theo tên, khách hàng, khoảng ngày hoặc từ khóa nội dung.
3. Người dùng mở một cuộc họp; hệ thống hiện thông tin, bản ghi hai khung, câu đánh dấu, ghi chú, memo.

**Luồng thay thế**
- 2a. Không có kết quả → "Không tìm thấy cuộc họp phù hợp" (FR-HIS-003).
- 3a. Cuộc họp đang Gián đoạn → cho Tiếp tục hoặc Kết thúc (UC-08).

### UC-10: Sửa bản ghi và memo

- **Tác nhân:** Người dùng, Dịch vụ bên thứ 3
- **Mô tả:** Sửa câu nhận dạng/dịch sai, thông tin cuộc họp, người nói, memo; tạo lại memo.
- **Tiền điều kiện:** Cuộc họp Đã kết thúc.
- **Hậu điều kiện:** Thay đổi được lưu; câu sửa tay được đánh dấu "đã sửa".
- **Truy vết:** FR-HIS-005..009, FR-MEMO-009, FR-MEMO-010, FR-MEMO-012, FR-SPK-002, FR-SPK-003, FR-GLO-013, FR-DSP-010

**Luồng chính**
1. Người dùng mở cuộc họp (UC-09), sửa lời gốc một câu.
2. Hệ thống lưu, đánh dấu "đã sửa", hỏi có dịch lại câu đó không; người dùng chọn Có, hệ thống dịch lại.
3. Người dùng sửa memo trực tiếp; hệ thống lưu.

**Luồng thay thế**
- 1a. Sửa bản dịch trực tiếp → lưu, đánh dấu "đã sửa" (FR-HIS-006, 007).
- 1b. Sửa thông tin cuộc họp, đổi tên người nói, đánh dấu câu (FR-HIS-008, 009).
- 1c. Bôi đen từ dịch sai → Thêm vào từ điển (FR-GLO-013, UC-13).
- 3a. Chọn Tạo lại memo → cảnh báo memo hiện tại bị thay thế, tạo lại sau khi xác nhận, dùng nội dung đã sửa (FR-MEMO-010, 008).
- 3b. Cuộc họp chưa có memo → Tạo memo (FR-MEMO-012).

**Luồng ngoại lệ**
- 2a / 3c. Dịch lại hoặc tạo memo thất bại → báo lỗi, giữ nội dung cũ, cho thử lại (FR-MEMO-011, FR-TRN-011).

### UC-11: Xuất cuộc họp ra Word

- **Tác nhân:** Người dùng
- **Mô tả:** Xuất memo, bản ghi hoặc cả hai ra file .docx để chia sẻ.
- **Tiền điều kiện:** Cuộc họp Đã kết thúc.
- **Hậu điều kiện:** File .docx được lưu ở nơi người dùng chọn.
- **Truy vết:** FR-EXP-001..007

**Luồng chính**
1. Người dùng chọn Xuất, chọn nội dung (memo / bản ghi / cả hai).
2. Người dùng chọn nơi lưu (tên mặc định: tên cuộc họp + ngày).
3. Hệ thống tạo file gồm thông tin cuộc họp, memo và/hoặc bản ghi (giờ, người nói, lời gốc, bản dịch; câu quan trọng nổi bật; ghi chú tay).

**Luồng ngoại lệ**
- 1a. Cuộc họp chưa kết thúc → không cho xuất (FR-EXP-007).
- 1b. Chọn memo nhưng chưa có memo → báo, cho tạo memo trước (FR-EXP-005).
- 3a. Không lưu được file → báo lỗi, cho chọn nơi khác (FR-EXP-006).

### UC-12: Xóa cuộc họp

- **Tác nhân:** Người dùng
- **Mô tả:** Xóa vĩnh viễn một hoặc nhiều cuộc họp.
- **Tiền điều kiện:** Cuộc họp không ở trạng thái Đang họp/Tạm dừng.
- **Hậu điều kiện:** Bản ghi, ghi chú, memo, âm thanh tạm (nếu có) bị xóa khỏi máy.
- **Truy vết:** FR-HIS-010, FR-HIS-012, NFR-SEC-005

**Luồng chính**
1. Người dùng chọn một hoặc nhiều cuộc họp trong Lịch sử, chọn Xóa.
2. Hệ thống hỏi xác nhận; người dùng xác nhận; hệ thống xóa vĩnh viễn.

**Luồng ngoại lệ**
- 1a. Cuộc họp đang Đang họp/Tạm dừng → không cho xóa (FR-HIS-012).

### UC-13: Quản lý từ điển thuật ngữ

- **Tác nhân:** Người dùng
- **Mô tả:** Tạo bộ từ điển, thêm/sửa/xóa thuật ngữ, nhập/xuất Excel để chia sẻ.
- **Tiền điều kiện:** Không.
- **Hậu điều kiện:** Bộ từ điển được cập nhật, dùng được cho cuộc họp sau.
- **Truy vết:** FR-GLO-001..005, FR-GLO-008..013

**Luồng chính**
1. Người dùng tạo bộ từ điển (tên không trùng).
2. Người dùng thêm thuật ngữ: từ gốc, ngôn ngữ, cách dịch cố định sang ít nhất một ngôn ngữ khác.
3. Hệ thống lưu.

**Luồng thay thế**
- A1. Nhập Excel: tải file mẫu → điền → nhập; hệ thống thêm dòng hợp lệ, liệt kê dòng lỗi kèm lý do (FR-GLO-009..011).
- A2. Xuất bộ từ điển ra Excel theo mẫu để gửi đồng nghiệp (FR-GLO-012).
- A3. Đổi tên / xóa bộ (có xác nhận); sửa / xóa thuật ngữ (FR-GLO-002, 004).

**Luồng ngoại lệ**
- 2a. Thuật ngữ trùng trong cùng bộ, cùng ngôn ngữ → báo trùng, không lưu (FR-GLO-005).
- A1a. File sai mẫu → không nhập dòng nào, báo lỗi.

### UC-14: Cấu hình API key và Claude Code

- **Tác nhân:** Người dùng, Dịch vụ bên thứ 3
- **Mô tả:** Nhập key Azure của người dùng, hệ thống kiểm tra và lưu an toàn; kiểm tra Claude Code sẵn sàng.
- **Tiền điều kiện:** Người dùng có tài khoản Azure (Speech, Translator) và đã cài Claude Code.
- **Hậu điều kiện:** Key hợp lệ được lưu mã hóa, hiển thị che; biết trạng thái Claude Code.
- **Truy vết:** FR-CFG-001..004, FR-CFG-007, NFR-SEC-002, NFR-SEC-004

**Luồng chính**
1. Người dùng mở Cài đặt, nhập key, bấm Lưu.
2. Hệ thống kiểm tra key với dịch vụ; hợp lệ thì lưu và hiển thị che, chỉ còn 4 ký tự cuối.
3. Hệ thống kiểm tra Claude Code đã cài và đăng nhập, hiển thị trạng thái, nhắc tắt cài đặt cho phép dùng dữ liệu để cải thiện mô hình.

**Luồng thay thế**
- 1a. Thay hoặc xóa key → áp dụng cho cuộc họp tiếp theo (FR-CFG-004).

**Luồng ngoại lệ**
- 2a. Key không hợp lệ → không lưu, báo lý do (FR-CFG-002).
- 2b. Không có mạng → báo "chưa kiểm tra được".
- 3a. Chưa cài hoặc chưa đăng nhập Claude Code → hướng dẫn cài/đăng nhập; app vẫn dùng được, chỉ không có kiểm tra theo ngữ cảnh và memo tự động (FR-CFG-007).

### UC-15: Cài đặt và cập nhật app

- **Tác nhân:** Người dùng
- **Mô tả:** Cài app trên Windows/macOS/Linux, nhận và cài bản cập nhật, gỡ cài đặt.
- **Tiền điều kiện:** Máy đạt NFR-COMP-001.
- **Hậu điều kiện:** App ở phiên bản mới nhất, dữ liệu được giữ nguyên.
- **Truy vết:** FR-SYS-001..005, FR-SYS-008, FR-SYS-009

**Luồng chính**
1. Người dùng chạy bộ cài phù hợp hệ điều hành; app mở với giao diện tiếng Việt.
2. Khi khởi động có mạng, hệ thống kiểm tra bản mới và thông báo.
3. Người dùng chọn Cập nhật; hệ thống cài bản mới, giữ lịch sử, từ điển, key, cài đặt.

**Luồng thay thế**
- 3a. Đang có cuộc họp Đang họp/Tạm dừng → không cài cập nhật (FR-SYS-004).
- A1. Gỡ cài đặt → hệ thống hỏi xóa dữ liệu hay giữ lại (FR-SYS-009).

**Luồng ngoại lệ**
- 3b. Cập nhật thất bại → giữ bản hiện tại hoạt động, báo lỗi (FR-SYS-005).
