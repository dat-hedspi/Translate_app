# Ma trận truy vết yêu cầu (RTM)

> Nguồn: docs/srs.md v1.3, docs/use-cases.md, docs/architecture.md, docs/implementation-plan.md · Cập nhật: 2026-12-07
> **Design ref**: ADR và module trong architecture.md. **Plan ref**: chunk trong implementation-plan.md. **Test ref**: `AT-Cxx` = kiểm thử nghiệm thu của chunk, `NT-xx` = kiểm thử phi chức năng (implementation-plan.md §5). Ghi kết quả test thật thì ghi thêm vào cột Test ref, không ghi đè.
> Nguồn yêu cầu: `B<n>` = brief gốc; `USER-P<phase>-<n>` = quyết định của người dùng (SRS §1.2, §3.1, §3.3); `CON-xx` = ràng buộc SRS §2.5.

| Req ID | Yêu cầu (tóm tắt) | Ưu tiên | Trạng thái | Nguồn | Use case | Design ref | Plan ref | Test ref |
| :----- | :---------------- | :------ | :--------- | :---- | :------- | :--------- | :------- | :------- |
| FR-MEET-001 | Khi người dùng tạo cuộc họp mới → cho nhập tên cuộc họp, giá trị mặc định là ngày giờ tạo | Must | Active | B7, USER-P2-4 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-002 | Khi người dùng tạo cuộc họp mới → cho nhập các thông tin không bắt buộc: khách hàng/công ty, người t… | Must | Active | USER-P2-4 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-003 | Khi người dùng tạo cuộc họp mới → yêu cầu chọn một ngôn ngữ nguồn và một ngôn ngữ đích trong {Tiếng … | Must | Active | B2, B3, USER-P2-2 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-004 | Nếu ngôn ngữ nguồn trùng ngôn ngữ đích → không cho bắt đầu cuộc họp và báo người dùng chọn lại | Must | Active | B3 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-005 | Khi người dùng tạo cuộc họp mới → yêu cầu chọn nguồn âm: micro, âm thanh hệ thống, hoặc cả hai | Must | Active | USER-P1-2, USER-P2-5 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-006 | Khi người dùng mở màn hình tạo cuộc họp → điền sẵn ngôn ngữ nguồn, ngôn ngữ đích, nguồn âm và thiết … | Should | Active | USER-P2-4 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-007 | Khi người dùng bấm Bắt đầu → hiển thị lời nhắc thông báo cho người tham gia rằng cuộc họp sẽ được gh… | Must | Active | USER-P2-4, USER-P1-6 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-008 | Khi người dùng xác nhận lời nhắc → bắt đầu thu âm, nhận dạng và dịch, và chuyển cuộc họp sang trạng … | Must | Active | B1 | UC-02 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-009 | Khi người dùng bấm Tạm dừng → ngừng thu âm, ngừng gửi âm thanh tới dịch vụ bên thứ 3 và chuyển cuộc … | Must | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-010 | Trong khi cuộc họp ở trạng thái Tạm dừng → hiển thị rõ trạng thái tạm dừng trên màn hình họp | Must | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07, C08 | AT-C07, AT-C08 |
| FR-MEET-011 | Khi người dùng bấm Tiếp tục → tiếp tục thu âm, ghi tiếp vào cùng cuộc họp và chuyển về trạng thái Đa… | Must | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-012 | Khi người dùng bấm Đảo chiều dịch → hoán đổi ngôn ngữ nguồn và đích cho các câu nói tiếp theo, giữ n… | Must | Active | USER-P2-2, USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-013 | Khi người dùng đổi nguồn âm hoặc thiết bị micro trong lúc họp → tiếp tục ghi vào cùng cuộc họp bằng … | Should | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-014 | Khi người dùng bấm Kết thúc → yêu cầu xác nhận, sau đó ngừng thu âm, lưu cuộc họp vào lịch sử và chu… | Must | Active | B7 | UC-07 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-015 | Trong khi cuộc họp ở trạng thái Đang họp hoặc Tạm dừng → tự lưu liên tục lời gốc và bản dịch đã có x… | Must | Active | USER-P2-4 | UC-03, UC-08 | ADR-007; M-SESSION, UI | C04 | AT-C04 |
| FR-MEET-016 | Nếu app bị đóng đột ngột khi cuộc họp chưa kết thúc thì, ở lần mở app kế tiếp → báo có cuộc họp bị g… | Must | Active | USER-P2-4 | UC-08 | ADR-007; M-SESSION, UI | C15 | AT-C15 |
| FR-MEET-017 | Trong khi đang có một cuộc họp chưa kết thúc → không cho bắt đầu cuộc họp khác | Must | Active | USER-P2-18 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-018 | Khi người dùng đóng cửa sổ app trong khi cuộc họp đang ở trạng thái Đang họp hoặc Tạm dừng → hỏi ngư… | Must | Active | USER-P2-18 | UC-07 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-AUD-001 | Khi người dùng chọn nguồn âm có micro → liệt kê các thiết bị micro đang kết nối với máy để người dùn… | Must | Active | USER-P2-5 | UC-01, UC-02 | ADR-002; M-AUDIO | C01, C06 | AT-C01, AT-C06 |
| FR-AUD-002 | Với nguồn âm "âm thanh hệ thống" được chọn → thu âm thanh đang phát ra trên máy, bao gồm âm thanh củ… | Must | Active | USER-P1-2 | UC-02 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-AUD-003 | Với nguồn âm "cả hai" được chọn → thu đồng thời micro và âm thanh hệ thống trong cùng một cuộc họp | Must | Active | USER-P2-5 | UC-02 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-AUD-004 | Trong khi cuộc họp ở trạng thái Đang họp → hiển thị mức âm lượng đầu vào của từng nguồn âm đang thu | Should | Active | USER-P2-5 | UC-03 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-AUD-005 | Nếu không có âm thanh đầu vào trong 30 giây liên tục (tham số) khi cuộc họp ở trạng thái Đang họp → … | Should | Active | USER-P2-5 | UC-03 | ADR-002; M-AUDIO | C09 | AT-C09 |
| FR-AUD-006 | Nếu thiết bị micro đang dùng bị ngắt kết nối → cảnh báo ngay, cho chọn thiết bị khác và giữ nguyên p… | Must | Active | USER-P2-5 | UC-04 | ADR-002; M-AUDIO | C09 | AT-C09 |
| FR-AUD-007 | Nếu hệ điều hành chưa cấp quyền dùng micro hoặc thu âm thanh hệ thống → không bắt đầu cuộc họp, báo … | Must | Active | B4 | UC-01, UC-02 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-TRN-001 | Trong khi cuộc họp ở trạng thái Đang họp → chuyển lời nói thu được thành văn bản lời gốc theo thời g… | Must | Active | B1 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-002 | Trong khi người nói chưa nói hết câu → hiển thị văn bản tạm của câu đó và cập nhật khi nhận thêm lời… | Must | Active | USER-P2-7 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-003 | Khi một câu được nhận dạng xong → chốt nội dung câu và thay thế văn bản tạm bằng nội dung đã chốt | Must | Active | USER-P2-7 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-004 | Khi chốt câu → tách lời nói thành câu và thêm dấu câu phù hợp với ngôn ngữ của câu | Must | Active | USER-P2-7 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-005 | Khi một câu thuộc ngôn ngữ nguồn được chốt → dịch câu đó sang ngôn ngữ đích và hiển thị bản dịch | Must | Active | B1, B3 | UC-03 | ADR-004; M-MT | C03, C07 | AT-C03, AT-C07 |
| FR-TRN-006 | Trong khi câu thuộc ngôn ngữ nguồn còn ở trạng thái Tạm → hiển thị bản dịch tạm và thay bằng bản dịc… | Should | Active | USER-P2-18 | UC-03 | ADR-004; M-MT | C03, C07 | AT-C03, AT-C07 |
| FR-TRN-007 | Khi có câu đã dịch chưa được kiểm tra → kiểm tra lại bản dịch của các câu đó theo ngữ cảnh (các câu … | Must | Active | B6, USER-P2-7, USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-008 | Khi nhận dạng và dịch → áp dụng các mục trong từ điển thuật ngữ đang được chọn cho cuộc họp | Must | Active | B6, USER-P2-1 | UC-03 | ADR-004; M-MT | C03, C07 | AT-C03, AT-C07 |
| FR-TRN-009 | Nếu câu đã chốt không thuộc ngôn ngữ nguồn → hiển thị lời gốc, không dịch, và ghi "Không dịch (khác … | Must | Active | USER-P2-6 | UC-03 | ADR-004; M-MT | C02, C03, C07 | AT-C02, AT-C03, AT-C07 |
| FR-TRN-010 | Khi một câu được chốt → lưu vào bản ghi cuộc họp: lời gốc, ngôn ngữ, bản dịch, mốc thời gian, nhãn n… | Must | Active | B7 | UC-03 | ADR-005; M-STORE | C04, C07 | AT-C04, AT-C07 |
| FR-TRN-011 | Nếu dịch một câu thất bại → giữ lời gốc, đánh dấu câu "Chưa dịch" và tự dịch lại khi dịch vụ hoạt độ… | Must | Active | USER-P2-18 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-012 | Nếu mất kết nối Internet hoặc dịch vụ bên thứ 3 không phản hồi trong lúc họp → hiển thị cảnh báo mất… | Must | Active | USER-P2-18 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-013 | Nếu độ tin cậy nhận dạng của một câu thấp hơn ngưỡng (tham số) → đánh dấu câu đó là "có thể chưa chí… | Should | Active | B6, USER-P2-18 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-014 | Trong khi mất kết nối với dịch vụ bên thứ 3 lúc cuộc họp ở trạng thái Đang họp → tiếp tục thu âm và … | Must | Active | USER-P2-19 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-015 | Khi kết nối được khôi phục → nhận dạng và dịch bù phần âm thanh đã giữ tạm, chèn các câu vào đúng vị… | Must | Active | USER-P2-19 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-016 | Nếu cuộc họp kết thúc khi vẫn còn âm thanh tạm chưa xử lý → xử lý bù ngay khi có kết nối, rồi mới tạ… | Must | Active | USER-P2-19 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09, C12 | AT-C09, AT-C12 |
| FR-TRN-017 | Nếu mất kết nối kéo dài quá 10 phút (tham số) → cảnh báo người dùng, ngừng giữ thêm âm thanh và ghi … | Must | Active | USER-P3-4 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-018 | Khi hiển thị một bản dịch → hiển thị trạng thái kiểm tra của câu: "Dịch máy (chưa kiểm tra)", "Đã ki… | Must | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-019 | Trong khi cuộc họp ở trạng thái Đang họp → gửi các câu chưa kiểm tra đi kiểm tra theo lô, mỗi 20 giâ… | Must | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-020 | Khi bản dịch của một câu được thay sau kiểm tra → làm nổi bật câu đó trong 5 giây (tham số) và cho n… | Should | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-021 | Nếu không kiểm tra được (chưa cài/chưa đăng nhập Claude Code, hết hạn mức gói, lỗi) → giữ bản dịch m… | Must | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-022 | Khi cuộc họp kết thúc → kiểm tra bù mọi câu còn "chưa kiểm tra" trước khi tạo memo; bản dịch người d… | Must | Active | USER-P4-5, USER-P4-6 | UC-07 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-SPK-001 | Khi chốt một câu → gắn nhãn người nói tự động dạng "Người nói N", cùng một giọng trong một cuộc họp … | Must | Active | USER-P2-1, USER-P2-8 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-SPK-002 | Khi người dùng đổi tên một nhãn người nói → áp dụng tên mới cho mọi câu mang nhãn đó trong cuộc họp,… | Must | Active | USER-P2-8 | UC-05, UC-10 | ADR-001; UI, M-STORE | C08, C13 | AT-C08, AT-C13 |
| FR-SPK-003 | Khi người dùng đổi nhãn người nói của một câu cụ thể → chỉ đổi nhãn của câu đó | Should | Active | USER-P2-18 | UC-05, UC-10 | ADR-001; UI, M-STORE | C08, C13 | AT-C08, AT-C13 |
| FR-SPK-004 | Với nguồn âm "cả hai" được chọn → ghi nguồn âm (Micro hoặc Online) cho từng câu | Should | Active | USER-P2-5 | UC-03 | ADR-003; M-STT | C07 | AT-C07 |
| FR-SPK-005 | Nếu không xác định được người nói của một câu → gắn nhãn "Không xác định" | Should | Active | USER-P2-18 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-DSP-001 | Trong khi cuộc họp ở trạng thái Đang họp hoặc Tạm dừng → hiển thị hai khung: khung lời gốc và khung … | Must | Active | B5 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-002 | Khi hiển thị một câu → đặt bản dịch ngang hàng với câu gốc tương ứng | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-003 | Khi hiển thị một câu → hiển thị kèm mốc thời gian và nhãn người nói | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-004 | Khi có câu mới → tự cuộn cả hai khung tới câu mới nhất | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-005 | Khi người dùng cuộn lên xem câu cũ → ngừng tự cuộn và hiển thị nút "Về câu mới nhất" | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-006 | Khi người dùng bấm "Về câu mới nhất" → cuộn tới câu mới nhất và bật lại tự cuộn | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-007 | Khi người dùng cuộn một khung → cuộn khung còn lại tới cùng vị trí câu | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-008 | Khi người dùng đổi cỡ chữ → áp dụng ngay cho cả hai khung và giữ cỡ chữ đó cho các lần dùng sau | Should | Active | USER-P2-9 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-009 | Khi người dùng chọn bố cục trái-phải hoặc trên-dưới → sắp xếp hai khung theo bố cục đã chọn và giữ c… | Should | Active | USER-P2-9 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-010 | Khi người dùng đánh dấu hoặc bỏ đánh dấu một câu là quan trọng → lưu trạng thái đánh dấu và hiển thị… | Must | Active | USER-P2-10 | UC-05, UC-10 | ADR-001; UI | C08, C13 | AT-C08, AT-C13 |
| FR-DSP-011 | Khi người dùng bật chế độ cửa sổ nhỏ → hiển thị một cửa sổ thu gọn luôn nằm trên các cửa sổ khác, ch… | Must | Active | USER-P2-10 | UC-05 | ADR-001; UI | C11 | AT-C11 |
| FR-DSP-012 | Khi người dùng tắt chế độ cửa sổ nhỏ → quay về màn hình hai khung đầy đủ mà không gián đoạn cuộc họp | Must | Active | USER-P2-10 | UC-05 | ADR-001; UI | C11 | AT-C11 |
| FR-DSP-013 | Khi người dùng nhập ghi chú tay trong lúc họp → lưu ghi chú kèm mốc thời gian vào cuộc họp | Should | Active | USER-P2-10 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-014 | Khi người dùng chọn văn bản trong khung lời gốc hoặc khung bản dịch và chọn Sao chép → đưa văn bản đ… | Could | Active | USER-P2-10 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-015 | Trong khi cuộc họp đã bắt đầu nhưng chưa có câu nào → hiển thị trạng thái "Đang nghe…" ở cả hai khun… | Should | Active | USER-P2-18 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-GLO-001 | Khi người dùng tạo bộ từ điển → yêu cầu nhập tên bộ từ điển | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-002 | Khi người dùng đổi tên hoặc xóa một bộ từ điển → thực hiện thao tác đó; với thao tác xóa → hỏi xác n… | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-003 | Khi người dùng thêm thuật ngữ vào một bộ → cho nhập thuật ngữ gốc, ngôn ngữ của thuật ngữ gốc và các… | Must | Active | B6, USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-004 | Khi người dùng sửa hoặc xóa một thuật ngữ → lưu thay đổi vào bộ từ điển | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-005 | Nếu thuật ngữ gốc đã tồn tại trong cùng bộ với cùng ngôn ngữ → báo trùng và không lưu | Must | Active | USER-P2-18 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-006 | Khi người dùng tạo cuộc họp → cho chọn không, một hoặc nhiều bộ từ điển áp dụng cho cuộc họp | Must | Active | USER-P2-11 | UC-02 | ADR-005; M-GLO | C06 | AT-C06 |
| FR-GLO-007 | Nếu các bộ từ điển được chọn có cùng thuật ngữ gốc nhưng cách dịch khác nhau → cảnh báo khi chọn và … | Should | Active | USER-P2-18 | UC-02 | ADR-005; M-GLO | C06 | AT-C06 |
| FR-GLO-008 | Khi người dùng sửa từ điển trong lúc họp → áp dụng thay đổi cho các câu được nhận dạng sau thời điểm… | Should | Active | USER-P2-18 | UC-04, UC-13 | ADR-005; M-GLO | C07, C10 | AT-C07, AT-C10 |
| FR-GLO-009 | Khi người dùng chọn Tải file mẫu → cung cấp file Excel mẫu để nhập từ điển | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-010 | Khi người dùng nhập file Excel đúng mẫu vào một bộ từ điển → thêm các dòng hợp lệ vào bộ đó | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-011 | Nếu file nhập có dòng không hợp lệ (thiếu thuật ngữ gốc, thiếu cách dịch, trùng) → bỏ qua các dòng đ… | Must | Active | USER-P2-18 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-012 | Khi người dùng xuất một bộ từ điển → tạo file Excel theo đúng mẫu nhập | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-013 | Khi người dùng bôi đen một đoạn trong bản ghi và chọn "Thêm vào từ điển" → mở form thêm thuật ngữ vớ… | Could | Active | USER-P2-11 | UC-10, UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-HIS-001 | Khi người dùng mở Lịch sử → hiển thị danh sách cuộc họp đã lưu trên máy, mới nhất trước, mỗi dòng gồ… | Must | Active | B7, USER-P2-12 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-002 | Khi người dùng tìm kiếm → lọc danh sách theo tên cuộc họp, khách hàng, khoảng ngày và từ khóa có tro… | Must | Active | USER-P2-12 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-003 | Nếu không có cuộc họp nào khớp điều kiện tìm → hiển thị thông báo "Không tìm thấy cuộc họp phù hợp" | Should | Active | USER-P2-18 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-004 | Khi người dùng mở một cuộc họp trong lịch sử → hiển thị thông tin cuộc họp, bản ghi hai khung theo F… | Must | Active | B7 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-005 | Khi người dùng sửa lời gốc của một câu đã thuộc ngôn ngữ nguồn → lưu nội dung mới và cho người dùng … | Must | Active | USER-P2-7 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-006 | Khi người dùng sửa bản dịch của một câu → lưu bản dịch mới | Must | Active | USER-P2-7 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-007 | Khi một câu được sửa tay → đánh dấu câu đó là "đã sửa" | Should | Active | USER-P2-18 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-008 | Khi người dùng sửa thông tin cuộc họp (tên, khách hàng, người tham gia, chủ đề) → lưu thông tin mới | Must | Active | USER-P2-4 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-009 | Khi người dùng mở một cuộc họp đã kết thúc → cho đổi tên người nói và đánh dấu câu quan trọng như tr… | Should | Active | USER-P2-8, USER-P2-10 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-010 | Khi người dùng chọn xóa một hoặc nhiều cuộc họp → hỏi xác nhận, sau đó xóa vĩnh viễn bản ghi, ghi ch… | Must | Active | USER-P2-12 | UC-12 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-011 | Trong khi một cuộc họp ở trạng thái Gián đoạn → hiển thị trạng thái đó trong danh sách và cho người … | Must | Active | USER-P2-4 | UC-08 | ADR-005; M-STORE, UI | C13, C15 | AT-C13, AT-C15 |
| FR-HIS-012 | Trong khi một cuộc họp đang ở trạng thái Đang họp hoặc Tạm dừng → không cho xóa cuộc họp đó | Must | Active | USER-P2-18 | UC-12 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-MEMO-001 | Khi cuộc họp chuyển sang trạng thái Đã kết thúc → tự tạo memo bằng tiếng Việt, bất kể ngôn ngữ nguồn… | Must | Active | B7, USER-P2-13, USER-P2-14 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-002 | Khi tạo memo → đưa vào đầu memo: tên cuộc họp, ngày giờ, thời lượng, khách hàng, người tham gia, chủ… | Must | Active | USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-003 | Khi tạo memo → tạo đủ 4 phần: Tóm tắt nội dung chính, Quyết định / điểm thống nhất, Việc cần làm, Vấ… | Must | Active | USER-P2-13 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-004 | Khi tạo phần Việc cần làm → ghi cho mỗi việc: người phụ trách, nội dung, hạn; thông tin nào cuộc họp… | Must | Active | USER-P2-13 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-005 | Nếu cuộc họp không có nội dung cho một phần của memo → ghi "Không có" ở phần đó | Must | Active | USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-006 | Khi tạo memo → ưu tiên đưa vào nội dung của các câu đã đánh dấu quan trọng và ghi chú tay của người … | Must | Active | USER-P2-10 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-007 | Khi tạo memo → gắn cho mỗi ý trong memo mốc thời gian của câu nguồn trong bản ghi, và khi người dùng… | Should | Active | B6, USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-008 | Khi tạo memo → dùng nội dung đã sửa tay của bản ghi (nếu có) | Must | Active | USER-P2-7 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-009 | Khi người dùng sửa memo → lưu nội dung đã sửa | Must | Active | USER-P2-18 | UC-10 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-010 | Khi người dùng chọn Tạo lại memo → cảnh báo rằng memo hiện tại (kể cả phần đã sửa tay) sẽ bị thay th… | Must | Active | USER-P2-18 | UC-10 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-011 | Nếu tạo memo thất bại → báo lỗi, giữ nguyên memo cũ (nếu có) và cho người dùng thử lại | Must | Active | USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-012 | Khi người dùng chọn Tạo memo cho một cuộc họp Đã kết thúc chưa có memo → tạo memo theo FR-MEMO-001..… | Must | Active | USER-P2-14 | UC-10 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-013 | Nếu không tạo được memo bằng Claude Code → cho người dùng sao chép prompt kèm bản ghi để tạo memo ở … | Must | Active | USER-P4-5 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-EXP-001 | Khi người dùng chọn Xuất cho một cuộc họp Đã kết thúc → cho chọn nội dung xuất: memo, bản ghi, hoặc … | Must | Active | USER-P1-5, USER-P2-15 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-002 | Khi người dùng xác nhận xuất → tạo một file Word (.docx) và cho người dùng chọn nơi lưu | Must | Active | USER-P2-15 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-003 | Khi tạo file xuất → đưa thông tin cuộc họp vào đầu file: tên, ngày giờ, thời lượng, khách hàng, ngườ… | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-004 | Khi xuất bản ghi → ghi mỗi câu gồm: mốc thời gian, người nói, lời gốc, bản dịch; câu đã đánh dấu qua… | Must | Active | USER-P2-9, USER-P2-10 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-005 | Nếu người dùng chọn xuất memo cho cuộc họp chưa có memo → báo và cho người dùng tạo memo trước | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-006 | Nếu không lưu được file (không có quyền ghi, ổ đĩa đầy) → báo lỗi và cho chọn nơi lưu khác | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-007 | Trong khi cuộc họp ở trạng thái Đang họp, Tạm dừng hoặc Gián đoạn → không cho xuất cuộc họp đó | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-CFG-001 | Khi người dùng nhập API key của dịch vụ nhận dạng giọng nói và dịch (Soniox) trong Cài đặt và bấm Lư… | Must | Active | B8, USER-P2-16, USER-P4-4, USER-P4-7 | UC-14 | ADR-003, ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-002 | Nếu key không hợp lệ → không lưu key và báo lý do dịch vụ trả về | Must | Active | USER-P2-16 | UC-14 | ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-003 | Khi hiển thị key đã lưu → che key, chỉ hiện 4 ký tự cuối | Must | Active | USER-P2-18 | UC-14 | ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-004 | Khi người dùng thay hoặc xóa key → áp dụng cho cuộc họp tiếp theo | Must | Active | USER-P2-16 | UC-14 | ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-005 | Trong khi chưa có key hợp lệ cho dịch vụ nhận dạng giọng nói và dịch → không cho bắt đầu cuộc họp và… | Must | Active | USER-P2-16, USER-P4-1 | UC-01, UC-02 | ADR-003, ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-006 | Nếu dịch vụ từ chối key (hết hạn, bị thu hồi) hoặc báo hết hạn mức trong lúc họp → báo rõ dịch vụ nà… | Must | Active | USER-P2-18, USER-P4-1 | UC-06 | ADR-005, ADR-007; M-SETTINGS | C09 | AT-C09 |
| FR-CFG-007 | Khi người dùng mở Cài đặt hoặc Kiểm tra thiết bị → kiểm tra Claude Code đã được cài và đăng nhập trê… | Must | Active | USER-P4-5, USER-P4-6 | UC-01, UC-14 | ADR-004; M-CCRUNNER, M-SETTINGS | C05, C19 | AT-C05, AT-C19 |
| FR-SYS-001 | có bộ cài đặt cho Windows, macOS và Linux | Must | Active | B4, CON-01 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-002 | Khi app khởi động và có kết nối Internet → kiểm tra phiên bản mới và thông báo cho người dùng nếu có | Must | Active | USER-P2-17 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-003 | Khi người dùng chọn Cập nhật → cài phiên bản mới và giữ nguyên lịch sử cuộc họp, từ điển, API key và… | Must | Active | USER-P2-17 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-004 | Trong khi cuộc họp ở trạng thái Đang họp hoặc Tạm dừng → không cài đặt bản cập nhật | Must | Active | USER-P2-17 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-005 | Nếu cập nhật thất bại → giữ phiên bản hiện tại hoạt động bình thường và báo lỗi | Must | Active | USER-P2-18 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-006 | Khi người dùng chọn Kiểm tra thiết bị → cho thu thử từ nguồn âm đã chọn, hiển thị mức âm và lời nhận… | Must | Active | USER-P2-17 | UC-01 | ADR-002, ADR-003; UI | C15 | AT-C15 |
| FR-SYS-007 | Khi người dùng chọn Kiểm tra thiết bị → kiểm tra kết nối Internet và API key, và báo kết quả từng mụ… | Must | Active | USER-P2-17 | UC-01 | ADR-002, ADR-003; UI | C15 | AT-C15 |
| FR-SYS-008 | hiển thị giao diện (menu, nút, thông báo) bằng tiếng Việt | Must | Active | USER-P2-17 | UC-15 | ADR-001; UI i18n | C00 | AT-C00 |
| FR-SYS-009 | Khi người dùng gỡ cài đặt app → hỏi người dùng có xóa dữ liệu (lịch sử, từ điển, API key) hay giữ lạ… | Should | Active | USER-P2-18 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| NFR-ACC-001 | ≥ 90% số câu của bản dịch sau kiểm tra được người biết cả hai ngôn ngữ chấm là "đúng ý", đo trên bộ … | Must | Active | B6, USER-P3-1, USER-P4-6; bộ mẫu: TBD-02 | — | ADR-003, ADR-004 | C17, C19 | NT-01 |
| NFR-ACC-002 | Với phòng họp ồn hoặc nhiều người nói chồng nhau, tỷ lệ câu dịch đúng ý được đo và báo cáo theo cùng… | Should | Active | USER-P3-1 | — | ADR-003, ADR-004 | C17 | NT-01 |
| NFR-ACC-003 | ≥ 85% câu được gắn đúng người nói, cuộc họp ≤ 4 người, âm thanh rõ. (Giá trị đề xuất áp dụng tạm, ch… | Must | Active | USER-P2-8; TBD-04 | — | ADR-003, ADR-004 | C02 | NT-02 |
| NFR-ACC-004 | Âm thanh rõ: tiếng Nhật CER ≤ 10%, tiếng Anh WER ≤ 10%, tiếng Việt WER ≤ 15%. (Đề xuất áp dụng tạm, … | Must | Active | B6; TBD-04 | — | ADR-003, ADR-004 | C02 | NT-02 |
| NFR-ACC-005 | 100% thuật ngữ có trong từ điển đang chọn, khi được nhận dạng đúng, được dịch đúng theo cách dịch cố… | Must | Active | B6, USER-P2-11 | — | ADR-003, ADR-004 | C10 | NT-04 |
| NFR-PERF-001 | Chữ tạm đầu tiên hiển thị trong ≤ 1,5 giây kể từ lúc người nói bắt đầu nói, khi mạng ổn định. (Đề xu… | Should | Active | USER-P2-7; TBD-10 | — | ADR-003, ADR-004 | C02 | NT-03 |
| NFR-PERF-002 | Bản dịch của câu đã chốt hiển thị trong ≤ 3 giây kể từ lúc người nói dứt câu với ≥ 90% số câu, và ≤ … | Must | Active | B1, USER-P3-2; TBD-03 | — | ADR-003, ADR-004 | C03, C07 | NT-03 |
| NFR-PERF-003 | Memo tạo xong trong ≤ 60 giây với cuộc họp 1 giờ, ≤ 3 phút với cuộc họp 4 giờ; nội dung hiển thị dần… | Should | Active | TBD-08 | — | ADR-003, ADR-004 | C12 | NT-10 |
| NFR-PERF-004 | Máy tối thiểu CPU 4 nhân, RAM 8 GB; trong cuộc họp app dùng CPU trung bình ≤ 15% và RAM ≤ 600 MB, kh… | Must | Active | USER-P1-2; TBD-09 | — | ADR-003, ADR-004 | C17 | NT-05 |
| NFR-PERF-005 | Trong khi Claude Code khả dụng, ≥ 90% câu có trạng thái "Đã kiểm tra" hoặc "Đã sửa theo ngữ cảnh" tr… | Should | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY | C17, C19 | NT-11 |
| NFR-CAP-001 | Một cuộc họp liên tục 4 giờ vẫn đạt NFR-PERF-002 và không làm app treo hoặc thoát | Must | Active | USER-P3-3 | — | ADR-005, ADR-007 | C17 | NT-05 |
| NFR-REL-001 | Khi app hoặc máy tắt đột ngột, nội dung đã chốt bị mất không quá 10 giây cuối | Must | Active | USER-P3-7 | UC-08 | ADR-005; M-BUFFER | C04 | NT-06 |
| NFR-REL-002 | Khi mất kết nối, app giữ tạm âm thanh tối đa 10 phút để dịch bù (FR-TRN-014..017) | Must | Active | USER-P3-4 | UC-06 | ADR-005; M-BUFFER | C09 | NT-06 |
| NFR-SEC-001 | Lịch sử cuộc họp, ghi chú, memo, từ điển lưu trên máy ở dạng mã hóa, gắn với tài khoản đăng nhập hệ … | Must | Active | USER-P3-5 | — | ADR-005 | C04 | NT-07 |
| NFR-SEC-002 | API key được lưu mã hóa theo cùng cơ chế NFR-SEC-001, không ghi ra log hay file xuất | Must | Active | USER-P2-16, USER-P2-18 | UC-14 | ADR-005 | C05 | NT-07 |
| NFR-SEC-003 | Mọi dữ liệu gửi tới dịch vụ bên thứ 3 và nơi phát hành cập nhật được mã hóa đường truyền. Chuẩn cụ t… | Must | Active | USER-P1-6 | — | ADR-007 | C16 | NT-07 |
| NFR-SEC-004 | Dịch vụ nhận dạng và dịch dùng cho cuộc họp có điều khoản không dùng nội dung để huấn luyện. Đã xác … | Must | Active | CON-03, USER-P1-6, USER-P4-4; TBD-12 | UC-14 | ADR-003, ADR-004 | C02, C03, C05, C19 | NT-10 |
| NFR-SEC-005 | Âm thanh giữ tạm (FR-TRN-014) được xóa khỏi máy ngay sau khi dịch bù xong hoặc khi cuộc họp bị xóa | Must | Active | USER-P2-1, USER-P2-19 | UC-06, UC-12 | ADR-005; M-BUFFER | C09 | NT-07 |
| NFR-COMP-001 | Chạy được trên Windows 10, Windows 11, macOS 13 trở lên, Ubuntu 22.04 trở lên. Bản Linux khác không … | Must | Active | B4, USER-P3-6 | — | ADR-001, ADR-002 | C01, C16, C17 | NT-08 |
| NFR-COMP-002 | Thu được âm thanh của Zoom, Microsoft Teams, Google Meet (bản desktop và bản chạy trên trình duyệt) … | Must | Active | USER-P1-2 | — | ADR-001, ADR-002 | C01, C17 | NT-08 |
| NFR-L10N-001 | Hiển thị và xuất file đúng tiếng Việt có dấu, chữ Nhật (Kanji, Hiragana, Katakana) và tiếng Anh, khô… | Must | Active | B2 | — | ADR-001 | C14 | NT-09 |
| NFR-USE-001 | Giao diện tiếng Việt (FR-SYS-008). Chỉ tiêu học dùng: chưa có, đề xuất ở Basic Design | Should | Active | USER-P2-17 | — | ADR-001 | C17 | NT-10 |
| NFR-OBS-001 | Ghi log lỗi trên máy để IT hỗ trợ, không chứa nội dung cuộc họp và API key. Chi tiết: Basic Design | Should | Active | NFR-SEC-002 | — | ADR-007 | C17 | NT-07 |

## Thống kê

- FR: 128 · NFR: 23 · Use case: 15 · Chunk: C00–C19
- Yêu cầu chưa gắn chunk: không có
- Mọi FR có ít nhất một use case, một ADR và một chunk; mọi NFR có ít nhất một NT.
