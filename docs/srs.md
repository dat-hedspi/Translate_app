# Đặc tả yêu cầu phần mềm (SRS): Ứng dụng dịch realtime cho cuộc họp

> Phiên bản: 1.3 · Trạng thái: Finalized (sửa đổi) · Cập nhật: 2026-12-07
> Cú pháp yêu cầu: EARS-VI

## Lịch sử thay đổi
| Phiên bản | Ngày | Người viết | Thay đổi |
|---|---|---|---|
| 1.0 | 2026-12-07 | BA (Claude) cùng người dùng | Bản đặc tả đầu tiên từ brief B1–B8 và phỏng vấn yêu cầu: 121 FR / 11 vùng, 22 NFR, 15 use case, 11 TBD. |
| 1.1 | 2026-12-07 | BA (Claude) cùng người dùng | Bối cảnh đổi thành dự án cá nhân, code bằng AI (USER-P4-1..4). Sửa FR-CFG-001, 005, 006 (key của người dùng, 2 dịch vụ); DEP-01. Điền giá trị đề xuất áp dụng tạm cho NFR-ACC-003/004, NFR-PERF-001..004 và TBD-01..11; thêm TBD-12, TBD-13. Không xóa ID nào. |
| 1.2 | 2026-12-07 | BA (Claude) cùng người dùng | Đổi cách dịch và memo để giảm chi phí (USER-P4-5, USER-P4-6): dịch realtime bằng Azure Translator; Claude Code chạy nền (gói Claude của người dùng) kiểm tra bản dịch theo ngữ cảnh và tạo memo. Sửa FR-TRN-007, FR-CFG-001, FR-CFG-005, NFR-ACC-001, NFR-SEC-004, DEP-01, USER-P4-4. Thêm FR-TRN-018..022, FR-MEMO-013, FR-CFG-007, NFR-PERF-005. |
| 1.3 | 2026-12-07 | BA (Claude) cùng người dùng | Đổi nhà cung cấp sau tra cứu ở C02 (USER-P4-7): **Soniox** nhận dạng giọng nói và dịch trong cùng một luồng, thay Azure AI Speech + Azure AI Translator. Lý do: gói miễn phí F0 của Azure Speech chỉ cho 1 phiên đồng thời (không chạy được chế độ "Cả hai") và không có phân biệt người nói realtime. Sửa USER-P4-4, USER-P4-6, DEP-01, FR-CFG-001, FR-CFG-005, IF-SW-01, IF-SW-02, NFR-SEC-004, TBD-05. Thêm USER-P4-7. |

## 1. Giới thiệu
### 1.1 Mục đích tài liệu
Tài liệu đặc tả đầy đủ yêu cầu của ứng dụng dịch realtime dùng trong cuộc họp. Đây là nguồn chuẩn cho các bước sau: thiết kế kiến trúc, danh sách màn hình, estimate, kiểm thử. Người đọc: chủ sản phẩm, BA, PM, kiến trúc sư, dev, QA.

Mọi yêu cầu có cột **Nguồn**: `B<n>` là mục trong brief gốc (mục 1.5), `USER-P1-<n>` là quyết định của người dùng trong buổi phỏng vấn yêu cầu ngày 2026-12-07.

### 1.2 Tầm nhìn và phạm vi sản phẩm
**Vấn đề.** Trong các cuộc họp với khách hàng nói tiếng Nhật hoặc tiếng Anh, nhân viên phụ thuộc hoàn toàn vào phiên dịch viên: khó kiểm tra bản dịch có đúng không, không có bản ghi để xem lại, và phải tự ghi chép các thông tin chính.

**Tầm nhìn.** Một ứng dụng desktop cài trên máy nhân viên, nghe cuộc họp (trực tiếp hoặc online), hiển thị realtime lời nói gốc và bản dịch thành hai khung song song, lưu lại toàn bộ cuộc họp và tạo memo tổng hợp các thông tin chính sau họp.

**Các quyết định phạm vi (Phase 1):**

| Mã | Quyết định | Nguồn |
|---|---|---|
| USER-P1-1 | Công cụ **nội bộ công ty**. Không bán ra ngoài, không tính phí, không quản lý nhiều tổ chức. | Người dùng, 2026-12-07 |
| USER-P1-2 | Dùng cho cả **họp trực tiếp** (nghe qua micro) và **họp online** (Zoom/Teams/Meet chạy trên cùng máy). | Người dùng, 2026-12-07 |
| USER-P1-3 | Dùng được **cả khi có và khi không có phiên dịch viên**, tùy cuộc họp. | Người dùng, 2026-12-07 |
| USER-P1-4 | Màn hình 2 khung chỉ hiển thị **trên máy người dùng**. Không chiếu cho cả phòng, không chia sẻ cho thiết bị khác. | Người dùng, 2026-12-07 |
| USER-P1-5 | Lịch sử và memo lưu **trên máy người dùng**; chia sẻ bằng cách **xuất file**. Không có máy chủ trung tâm, không đăng nhập. | Người dùng, 2026-12-07 |
| USER-P1-6 | Được gửi âm thanh/nội dung lên dịch vụ đám mây bên thứ 3, **chỉ với dịch vụ cam kết không lưu và không dùng dữ liệu để huấn luyện**. | Người dùng, 2026-12-07 |
| USER-P1-7 | **MVP gồm đủ 8 ý B1–B8**, chạy trên cả Windows, macOS, Linux. | Người dùng, 2026-12-07 |
| USER-P4-1 | **Sửa đổi v1.1:** đây là **dự án cá nhân**, dùng trong các cuộc họp công việc của người dùng. Thay cho phần "công cụ nội bộ công ty" ở USER-P1-1; các phần còn lại của USER-P1-1 giữ nguyên. Không có IT cấp key: người dùng tự có tài khoản dịch vụ. | Người dùng, 2026-12-07 |
| USER-P4-2 | Toàn bộ code do AI viết (vibe code), làm theo chunk trong `docs/implementation-plan.md`; ưu tiên ra bản dùng được sớm nhất. | Người dùng, 2026-12-07 |
| USER-P4-3 | Người dùng giao BA/kiến trúc đề xuất công nghệ và giá trị cho các TBD; giá trị đề xuất được áp dụng tạm để triển khai, chốt lại sau PoC (C02, C03). | Người dùng, 2026-12-07 |
| USER-P4-4 | Nhà cung cấp (sửa v1.3, chờ số đo NT-02): **Soniox** (API realtime) cho nhận dạng giọng nói và dịch realtime trong cùng một luồng; Azure AI Translator là phương án dự phòng cho phần dịch; **Claude Code chạy nền** (đăng nhập bằng gói Claude của người dùng) cho kiểm tra bản dịch theo ngữ cảnh và memo. Không dùng Claude API. Xem docs/architecture.md ADR-003, ADR-004. | Người dùng, 2026-12-07 |
| USER-P4-5 | Memo tạo bằng **Claude Code chạy nền** (gói của người dùng), tự tạo khi kết thúc họp; không có Claude Code thì sao chép prompt để tạo memo ở ứng dụng Claude khác. Chỉ dùng cá nhân. | Người dùng, 2026-12-07 |
| USER-P4-6 | Dịch realtime bằng **Soniox** ngay trong luồng nhận dạng (sửa v1.3; trước đó: Azure Translator); ngay sau đó **Claude Code chạy nền kiểm tra và sửa bản dịch theo ngữ cảnh** trong lúc họp. BA đề xuất kiểm tra theo lô (mỗi 20 giây hoặc 8 câu) vì gọi từng câu không khả thi về tốc độ và hạn mức gói. | Người dùng + BA đề xuất, 2026-12-07 |
| USER-P4-7 | Chọn **Soniox làm cả nhận dạng và dịch** (thay Azure). Chấp nhận chi phí theo mức dùng: ~$0,12/giờ âm thanh cho nhận dạng (đã gồm phân biệt người nói, nhận diện ngôn ngữ), phần dịch tính thêm theo token (BA ước tính ~$0,06/giờ, chưa xác nhận); nạp tiền trước, không phí tháng. Phần dịch bật/tắt được bằng cấu hình để có thể chuyển sang Azure Translator. | Người dùng, 2026-12-07 |

**Trong phạm vi:** thu âm từ micro và âm thanh hệ thống; nhận dạng giọng nói và dịch realtime giữa Việt, Anh, Nhật; hiển thị 2 khung; quản lý phiên họp; lịch sử; memo; xuất file; cấu hình dịch vụ bên thứ 3; cài đặt trên 3 hệ điều hành.

**Ngoài phạm vi (bản này):** máy chủ trung tâm, đăng nhập, phân quyền; chia sẻ màn hình dịch cho người tham gia khác; chiếu cho cả phòng; tích hợp trực tiếp làm bot trong Zoom/Teams/Meet; app mobile/web; tính phí; ngôn ngữ ngoài Việt, Anh, Nhật.

### 1.3 Mục tiêu và chỉ số thành công
| Mã | Mục tiêu | Chỉ số |
|---|---|---|
| G-1 | Người dùng hiểu được nội dung khách nói gần như ngay lập tức | Độ trễ hiển thị bản dịch: xem NFR-PERF |
| G-2 | Bản dịch đủ chính xác để người dùng tin và đối chiếu với phiên dịch viên (B6) | Độ chính xác: xem NFR-ACC |
| G-3 | Không mất thông tin sau họp | 100% cuộc họp đã kết thúc có bản ghi đầy đủ và memo xem lại được |
| G-4 | Giảm thời gian viết biên bản họp | Chưa có số liệu hiện trạng → TBD-01 |

### 1.4 Thuật ngữ
Xem Phụ lục A.
### 1.5 Tài liệu tham chiếu
| Mã | Tài liệu | Ngày | Ghi chú |
|---|---|---|---|
| B | Brief yêu cầu của người dùng (mục B1–B8) | 2026-12-07 | Nguồn gốc của yêu cầu |

**Brief gốc (trích nguyên văn):**
- B1: Hiển thị realtime ngôn ngữ dịch khi khách hàng và người phiên dịch trao đổi
- B2: Ngôn ngữ dự kiến: Tiếng anh, tiếng Việt và tiếng Nhật
- B3: Có thể chọn ngôn ngữ nguồn và ngôn ngữ muốn dịch
- B4: Làm app để cài đặt được ở window, linux và MAC
- B5: Hiển thị trong màn hình 2 khung: khách nói gì, dịch thành gì?
- B6: Đảm bảo độ chính xác cao
- B7: Có lưu trữ lịch sử cuộc họp và có tính năng memo (tổng hợp) các thông tin chính
- B8: Có thể sử dụng API bên thứ 3 để đảm bảo tính chính xác khi dịch

## 2. Mô tả tổng quan
### 2.1 Bối cảnh và ranh giới hệ thống
Ứng dụng chạy độc lập trên máy người dùng. Bên ngoài ranh giới có: người nói trong cuộc họp (khách, phiên dịch viên, nhân viên), ứng dụng họp online (nguồn âm thanh), dịch vụ đám mây bên thứ 3 (nhận dạng giọng nói, dịch, tổng hợp), và nơi nhận file xuất ra.

```mermaid
graph LR
    kh(["Khách hàng (người nói)"])
    pdv(["Phiên dịch viên (người nói)"])
    nv(["Người dùng (nhân viên)"])
    mtg["Ứng dụng họp online"]
    subgraph app["Ứng dụng dịch họp (trên máy người dùng)"]
        core["Thu âm · Nhận dạng · Dịch · Hiển thị · Lịch sử · Memo"]
    end
    cloud["Dịch vụ đám mây bên thứ 3 (STT / dịch / tổng hợp)"]
    file["File xuất (chia sẻ)"]
    kh -- "giọng nói qua micro" --> core
    pdv -- "giọng nói qua micro" --> core
    mtg -- "âm thanh hệ thống" --> core
    nv -- "thao tác, xem màn hình" --> core
    core <-- "âm thanh / văn bản ↔ kết quả" --> cloud
    core --> file
```

### 2.2 Chức năng tổng quan
| Vùng | Mã | Nội dung chính | Số FR |
|---|---|---|---|
| Phiên họp | MEET | Tạo, bắt đầu, tạm dừng, đảo chiều dịch, kết thúc, khôi phục | 18 |
| Thu âm | AUD | Micro, âm thanh hệ thống, cả hai; mức âm; cảnh báo | 7 |
| Nhận dạng & dịch | TRN | Chữ tạm, chốt câu, dịch realtime, kiểm tra theo ngữ cảnh, từ điển, mất mạng | 22 |
| Phân biệt người nói | SPK | Nhãn tự động, đổi tên | 5 |
| Hiển thị hai khung | DSP | Hai khung ngang hàng, tự cuộn, đánh dấu, ghi chú, cửa sổ nhỏ | 15 |
| Từ điển thuật ngữ | GLO | Nhiều bộ, thêm/sửa/xóa, nhập/xuất Excel | 13 |
| Lịch sử | HIS | Danh sách, tìm kiếm, xem, sửa, xóa | 12 |
| Memo | MEMO | Tự tạo khi kết thúc, 4 phần, tiếng Việt, sửa, tạo lại, sao chép prompt dự phòng | 13 |
| Xuất file | EXP | Word (.docx): memo / bản ghi | 7 |
| Cấu hình dịch vụ | CFG | Key Soniox, trạng thái Claude Code | 7 |
| Cài đặt & thiết lập chung | SYS | Bộ cài 3 OS, cập nhật, kiểm tra thiết bị | 9 |

### 2.3 Nhóm người dùng và đặc điểm
| ID | Nhóm | Mô tả | Nguồn |
|---|---|---|---|
| ROLE-01 | Người dùng (nhân viên) | Nhân viên công ty cài app, điều khiển phiên họp, đọc bản dịch, xem lịch sử, tạo và xuất memo. Có thể không biết tiếng của khách. | B1, USER-P1-1, USER-P1-4 |
| ROLE-02 | Phiên dịch viên | Có thể là người cài và dùng app để theo dõi, đối chiếu bản dịch của mình. Với app, phiên dịch viên dùng chung chức năng với ROLE-01. | B1, USER-P1-3 |
| EXT-01 | Khách hàng | Người nói trong cuộc họp, không thao tác trên app, không xem màn hình. | B1, USER-P1-4 |

Vì app chạy trên máy cá nhân và không có đăng nhập, app **không phân quyền**: ai mở được app trên máy thì dùng được mọi chức năng.

### 2.4 Môi trường vận hành
- Máy tính cá nhân chạy Windows, macOS hoặc Linux (phiên bản cụ thể: NFR-COMP). (B4)
- Phòng họp có tiếng ồn nền, nhiều người nói; hoặc cuộc họp online qua Zoom/Teams/Meet trên cùng máy. (USER-P1-2)
- Cần kết nối Internet để dùng dịch vụ bên thứ 3. (B8, USER-P1-6)
- Ngôn ngữ cuộc họp: Việt, Anh, Nhật. (B2)

### 2.5 Ràng buộc
| ID | Ràng buộc | Nguồn |
|---|---|---|
| CON-01 | Ứng dụng desktop cài đặt được trên Windows, macOS, Linux. | B4 |
| CON-02 | Chỉ hỗ trợ ba ngôn ngữ Việt, Anh, Nhật trong bản này. | B2 |
| CON-03 | Chỉ dùng dịch vụ bên thứ 3 có cam kết không lưu và không dùng dữ liệu khách để huấn luyện. | USER-P1-6 |
| CON-04 | Không có máy chủ trung tâm; dữ liệu nằm trên máy người dùng. | USER-P1-5 |

### 2.6 Giả định và phụ thuộc
| ID | Giả định / phụ thuộc | Người chấp nhận | Nguồn |
|---|---|---|---|
| DEP-01 | **Phụ thuộc:** người dùng có tài khoản Soniox đã nạp tiền (trả theo mức dùng, xem USER-P4-7; sửa v1.3) và Claude Code đã cài, đăng nhập bằng gói Claude của người dùng. Kiểm tra theo ngữ cảnh và memo dùng hạn mức của gói. | Người dùng, 2026-12-07 | B8, USER-P4-4..7 |
| DEP-02 | **Phụ thuộc:** có kết nối Internet trong cuộc họp; mất mạng thì chỉ dịch bù được trong 10 phút (NFR-REL-002). | Người dùng, 2026-12-07 | USER-P3-4 |

## 3. Yêu cầu cụ thể
### 3.1 Yêu cầu chức năng

Quy ước: Ưu tiên theo MoSCoW (Must/Should/Could). Mọi mục trong brief B1–B8 và mọi mục người dùng đã chọn trong MVP (USER-P1-7) là **Must**, trừ khi ghi khác. `USER-P2-<n>` là quyết định của người dùng ở Phase 2 (2026-12-07). Các yêu cầu có nguồn `USER-P2-18` do BA đề xuất và đã được người dùng duyệt cả lô ngày 2026-12-07. Giá trị ghi "(tham số)" là tham số cấu hình được, giá trị ghi là mặc định. Toàn bộ FR thuộc MVP (USER-P1-7); mức Should/Could là BA gợi ý để ưu tiên khi lịch bị ép, **chưa được người dùng xác nhận** (TBD-11).

**Quyết định của người dùng ở Phase 2:**

| Mã | Quyết định |
|---|---|
| USER-P2-1 | Thêm vùng **Từ điển thuật ngữ** và **Phân biệt người nói** vào MVP. Không lưu file ghi âm gốc, không đọc to bản dịch (TTS). |
| USER-P2-2 | Dịch **một chiều cố định**: chọn một ngôn ngữ nguồn và một ngôn ngữ đích. |
| USER-P2-3 | Khi không có phiên dịch viên, nhân viên tự nói ngôn ngữ chung; app chỉ giúp nhân viên hiểu khách và lưu nội dung. |
| USER-P2-4 | Phiên họp: có tên, thông tin khách/người tham gia/chủ đề, nhớ cài đặt lần trước, nhắc thông báo ghi lại; trong lúc họp có tạm dừng/tiếp tục, đảo chiều dịch, đổi nguồn âm, tự lưu và khôi phục. |
| USER-P2-5 | Thu âm: chọn micro, thu micro + âm thanh máy cùng lúc, hiện mức âm, cảnh báo không có tiếng / mất thiết bị. |
| USER-P2-6 | Câu nói không phải ngôn ngữ nguồn: hiện lời gốc, không dịch. |
| USER-P2-7 | Nhận dạng & dịch: hiện chữ tạm khi đang nói, tự ngắt câu và thêm dấu câu, dịch theo ngữ cảnh các câu trước, sửa lời gốc / bản dịch sau họp. |
| USER-P2-8 | Phân biệt người nói: tự động "Người nói N", người dùng đổi tên được. |
| USER-P2-9 | Hiển thị: câu gốc và câu dịch ngang hàng, tự cuộn và dừng khi xem lại, chỉnh cỡ chữ và bố cục, hiện giờ và người nói từng câu. |
| USER-P2-10 | Thao tác trong lúc họp: đánh dấu câu quan trọng, cửa sổ nhỏ luôn nổi, ghi chú tay, sao chép văn bản. |
| USER-P2-11 | Từ điển thuật ngữ: thêm/sửa/xóa thuật ngữ, nhiều bộ từ điển, nhập/xuất Excel, thêm nhanh từ bản ghi. |
| USER-P2-12 | Lịch sử: danh sách + tìm kiếm, xóa cuộc họp. **Không** tự xóa cuộc họp cũ, **không** dịch lại cả cuộc họp sang ngôn ngữ khác. |
| USER-P2-13 | Memo gồm 4 phần: tóm tắt, quyết định/điểm thống nhất, việc cần làm, vấn đề còn mở. Memo **luôn viết bằng tiếng Việt**. |
| USER-P2-14 | Memo **tự tạo khi kết thúc cuộc họp**; sửa và tạo lại được. Không có memo tạm giữa cuộc họp. |
| USER-P2-15 | Xuất file chỉ định dạng **Word (.docx)**; người dùng chọn xuất memo, bản ghi hoặc cả hai. |
| USER-P2-16 | Dịch vụ bên thứ 3: **một nhà cung cấp do dự án chọn**; IT cấp API key của công ty, người dùng nhập một lần trong Cài đặt; app kiểm tra key. |
| USER-P2-17 | Thiết lập chung: tự kiểm tra bản cập nhật, kiểm tra thiết bị trước họp. **Giao diện chỉ tiếng Việt.** Không có thống kê thời lượng sử dụng. |
| USER-P2-18 | Duyệt toàn bộ lô "Đề xuất của BA" (34 mục: xử lý lỗi, giá trị mặc định, tham số). |
| USER-P2-19 | Khi mất mạng giữa cuộc họp: giữ tạm âm thanh trên máy, nhận dạng và dịch bù khi có mạng lại, sau đó xóa âm thanh tạm. |
| USER-P2-20 | Danh sách 11 vùng chức năng đã đủ, không thêm vùng nào. |

#### 3.1.1 Phiên họp (MEET)

Vòng đời cuộc họp: `Đang họp` ⇄ `Tạm dừng` → `Đã kết thúc`; `Đang họp`/`Tạm dừng` → `Gián đoạn` (app tắt đột ngột) → `Đang họp` (tiếp tục) hoặc `Đã kết thúc`.

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-MEET-001 | Khi người dùng tạo cuộc họp mới, hệ thống phải cho nhập tên cuộc họp, giá trị mặc định là ngày giờ tạo. | Must | Active | B7, USER-P2-4 | Tên không được để trống. |
| FR-MEET-002 | Khi người dùng tạo cuộc họp mới, hệ thống phải cho nhập các thông tin không bắt buộc: khách hàng/công ty, người tham gia, chủ đề. | Must | Active | USER-P2-4 | Dùng cho tìm kiếm (FR-HIS) và memo (FR-MEMO). |
| FR-MEET-003 | Khi người dùng tạo cuộc họp mới, hệ thống phải yêu cầu chọn một ngôn ngữ nguồn và một ngôn ngữ đích trong {Tiếng Việt, Tiếng Anh, Tiếng Nhật}. | Must | Active | B2, B3, USER-P2-2 | |
| FR-MEET-004 | Nếu ngôn ngữ nguồn trùng ngôn ngữ đích thì hệ thống phải không cho bắt đầu cuộc họp và báo người dùng chọn lại. | Must | Active | B3 | |
| FR-MEET-005 | Khi người dùng tạo cuộc họp mới, hệ thống phải yêu cầu chọn nguồn âm: micro, âm thanh hệ thống, hoặc cả hai. | Must | Active | USER-P1-2, USER-P2-5 | |
| FR-MEET-006 | Khi người dùng mở màn hình tạo cuộc họp, hệ thống phải điền sẵn ngôn ngữ nguồn, ngôn ngữ đích, nguồn âm và thiết bị micro đã dùng ở cuộc họp gần nhất. | Should | Active | USER-P2-4 | Lần đầu dùng: mặc định nguồn Nhật → đích Việt. |
| FR-MEET-007 | Khi người dùng bấm Bắt đầu, hệ thống phải hiển thị lời nhắc thông báo cho người tham gia rằng cuộc họp sẽ được ghi lại và gửi tới dịch vụ dịch bên thứ 3, và chỉ bắt đầu nghe sau khi người dùng xác nhận. | Must | Active | USER-P2-4, USER-P1-6 | |
| FR-MEET-008 | Khi người dùng xác nhận lời nhắc, hệ thống phải bắt đầu thu âm, nhận dạng và dịch, và chuyển cuộc họp sang trạng thái Đang họp. | Must | Active | B1 | |
| FR-MEET-009 | Khi người dùng bấm Tạm dừng, hệ thống phải ngừng thu âm, ngừng gửi âm thanh tới dịch vụ bên thứ 3 và chuyển cuộc họp sang trạng thái Tạm dừng. | Must | Active | USER-P2-4 | Phần thời gian tạm dừng không được ghi. |
| FR-MEET-010 | Trong khi cuộc họp ở trạng thái Tạm dừng, hệ thống phải hiển thị rõ trạng thái tạm dừng trên màn hình họp. | Must | Active | USER-P2-4 | Tránh người dùng tưởng app vẫn đang nghe. |
| FR-MEET-011 | Khi người dùng bấm Tiếp tục, hệ thống phải tiếp tục thu âm, ghi tiếp vào cùng cuộc họp và chuyển về trạng thái Đang họp. | Must | Active | USER-P2-4 | |
| FR-MEET-012 | Khi người dùng bấm Đảo chiều dịch, hệ thống phải hoán đổi ngôn ngữ nguồn và đích cho các câu nói tiếp theo, giữ nguyên các câu đã hiển thị. | Must | Active | USER-P2-2, USER-P2-4 | Thời điểm đảo chiều được ghi vào bản ghi cuộc họp. |
| FR-MEET-013 | Khi người dùng đổi nguồn âm hoặc thiết bị micro trong lúc họp, hệ thống phải tiếp tục ghi vào cùng cuộc họp bằng nguồn âm mới mà không phải kết thúc cuộc họp. | Should | Active | USER-P2-4 | |
| FR-MEET-014 | Khi người dùng bấm Kết thúc, hệ thống phải yêu cầu xác nhận, sau đó ngừng thu âm, lưu cuộc họp vào lịch sử và chuyển sang trạng thái Đã kết thúc. | Must | Active | B7 | |
| FR-MEET-015 | Trong khi cuộc họp ở trạng thái Đang họp hoặc Tạm dừng, hệ thống phải tự lưu liên tục lời gốc và bản dịch đã có xuống máy. | Must | Active | USER-P2-4 | Lượng dữ liệu tối đa có thể mất: NFR-REL-001. |
| FR-MEET-016 | Nếu app bị đóng đột ngột khi cuộc họp chưa kết thúc thì, ở lần mở app kế tiếp, hệ thống phải báo có cuộc họp bị gián đoạn và cho người dùng chọn Tiếp tục cuộc họp hoặc Kết thúc và lưu. | Must | Active | USER-P2-4 | |
| FR-MEET-017 | Trong khi đang có một cuộc họp chưa kết thúc, hệ thống phải không cho bắt đầu cuộc họp khác. | Must | Active | USER-P2-18 | Một máy, một cuộc họp tại một thời điểm. |
| FR-MEET-018 | Khi người dùng đóng cửa sổ app trong khi cuộc họp đang ở trạng thái Đang họp hoặc Tạm dừng, hệ thống phải hỏi người dùng Kết thúc cuộc họp hay Hủy thao tác đóng. | Must | Active | USER-P2-18 | |

#### 3.1.2 Thu âm (AUD)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-AUD-001 | Khi người dùng chọn nguồn âm có micro, hệ thống phải liệt kê các thiết bị micro đang kết nối với máy để người dùng chọn. | Must | Active | USER-P2-5 | |
| FR-AUD-002 | Với nguồn âm "âm thanh hệ thống" được chọn, hệ thống phải thu âm thanh đang phát ra trên máy, bao gồm âm thanh của ứng dụng họp online. | Must | Active | USER-P1-2 | |
| FR-AUD-003 | Với nguồn âm "cả hai" được chọn, hệ thống phải thu đồng thời micro và âm thanh hệ thống trong cùng một cuộc họp. | Must | Active | USER-P2-5 | |
| FR-AUD-004 | Trong khi cuộc họp ở trạng thái Đang họp, hệ thống phải hiển thị mức âm lượng đầu vào của từng nguồn âm đang thu. | Should | Active | USER-P2-5 | |
| FR-AUD-005 | Nếu không có âm thanh đầu vào trong 30 giây liên tục (tham số) khi cuộc họp ở trạng thái Đang họp thì hệ thống phải cảnh báo người dùng kiểm tra nguồn âm. | Should | Active | USER-P2-5 | Cảnh báo không làm dừng cuộc họp. |
| FR-AUD-006 | Nếu thiết bị micro đang dùng bị ngắt kết nối thì hệ thống phải cảnh báo ngay, cho chọn thiết bị khác và giữ nguyên phần đã ghi. | Must | Active | USER-P2-5 | |
| FR-AUD-007 | Nếu hệ điều hành chưa cấp quyền dùng micro hoặc thu âm thanh hệ thống thì hệ thống phải không bắt đầu cuộc họp, báo cho người dùng và hướng dẫn cách cấp quyền. | Must | Active | B4 | Đặc biệt trên macOS. |

#### 3.1.3 Nhận dạng giọng nói và dịch (TRN)

Một **câu** là đơn vị nhận dạng và dịch. Câu có hai trạng thái: `Tạm` (đang nói, nội dung còn thay đổi) và `Đã chốt`.

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-TRN-001 | Trong khi cuộc họp ở trạng thái Đang họp, hệ thống phải chuyển lời nói thu được thành văn bản lời gốc theo thời gian thực. | Must | Active | B1 | Độ trễ: NFR-PERF-001. |
| FR-TRN-002 | Trong khi người nói chưa nói hết câu, hệ thống phải hiển thị văn bản tạm của câu đó và cập nhật khi nhận thêm lời nói. | Must | Active | USER-P2-7 | Văn bản tạm hiển thị khác kiểu với câu đã chốt. |
| FR-TRN-003 | Khi một câu được nhận dạng xong, hệ thống phải chốt nội dung câu và thay thế văn bản tạm bằng nội dung đã chốt. | Must | Active | USER-P2-7 | |
| FR-TRN-004 | Khi chốt câu, hệ thống phải tách lời nói thành câu và thêm dấu câu phù hợp với ngôn ngữ của câu. | Must | Active | USER-P2-7 | |
| FR-TRN-005 | Khi một câu thuộc ngôn ngữ nguồn được chốt, hệ thống phải dịch câu đó sang ngôn ngữ đích và hiển thị bản dịch. | Must | Active | B1, B3 | Độ trễ: NFR-PERF-002. |
| FR-TRN-006 | Trong khi câu thuộc ngôn ngữ nguồn còn ở trạng thái Tạm, hệ thống phải hiển thị bản dịch tạm và thay bằng bản dịch của câu đã chốt khi câu được chốt. | Should | Active | USER-P2-18 | Giúp người dùng thấy nội dung sớm hơn. |
| FR-TRN-007 | Khi có câu đã dịch chưa được kiểm tra, hệ thống phải kiểm tra lại bản dịch của các câu đó theo ngữ cảnh (các câu trước trong cùng cuộc họp, chủ đề cuộc họp, từ điển đang chọn) và thay bản dịch khi bản kiểm tra khác bản dịch máy. | Must | Active | B6, USER-P2-7, USER-P4-6 | Sửa v1.2: ngữ cảnh được áp dụng ở bước kiểm tra, không ở bước dịch realtime. Bản dịch được thay **ngay trong ô dịch** của màn hình hai khung, cửa sổ nhỏ (nếu câu đang hiện) và bản ghi lưu trên máy (người dùng xác nhận 2026-12-07). |
| FR-TRN-008 | Khi nhận dạng và dịch, hệ thống phải áp dụng các mục trong từ điển thuật ngữ đang được chọn cho cuộc họp. | Must | Active | B6, USER-P2-1 | Xem FR-GLO. |
| FR-TRN-009 | Nếu câu đã chốt không thuộc ngôn ngữ nguồn thì hệ thống phải hiển thị lời gốc, không dịch, và ghi "Không dịch (khác ngôn ngữ nguồn)" ở khung bản dịch. | Must | Active | USER-P2-6 | |
| FR-TRN-010 | Khi một câu được chốt, hệ thống phải lưu vào bản ghi cuộc họp: lời gốc, ngôn ngữ, bản dịch, mốc thời gian, nhãn người nói, nguồn âm. | Must | Active | B7 | |
| FR-TRN-011 | Nếu dịch một câu thất bại thì hệ thống phải giữ lời gốc, đánh dấu câu "Chưa dịch" và tự dịch lại khi dịch vụ hoạt động trở lại. | Must | Active | USER-P2-18 | |
| FR-TRN-012 | Nếu mất kết nối Internet hoặc dịch vụ bên thứ 3 không phản hồi trong lúc họp thì hệ thống phải hiển thị cảnh báo mất kết nối cho tới khi kết nối lại. | Must | Active | USER-P2-18 | Xử lý phần âm thanh: FR-TRN-014, 015. |
| FR-TRN-013 | Nếu độ tin cậy nhận dạng của một câu thấp hơn ngưỡng (tham số) thì hệ thống phải đánh dấu câu đó là "có thể chưa chính xác". | Should | Active | B6, USER-P2-18 | Giúp người dùng biết câu nào cần hỏi lại. |
| FR-TRN-014 | Trong khi mất kết nối với dịch vụ bên thứ 3 lúc cuộc họp ở trạng thái Đang họp, hệ thống phải tiếp tục thu âm và giữ tạm âm thanh trên máy. | Must | Active | USER-P2-19 | Giới hạn thời lượng giữ tạm: NFR-REL-002. |
| FR-TRN-015 | Khi kết nối được khôi phục, hệ thống phải nhận dạng và dịch bù phần âm thanh đã giữ tạm, chèn các câu vào đúng vị trí theo thời gian, sau đó xóa âm thanh tạm. | Must | Active | USER-P2-19 | Âm thanh tạm không phải file ghi âm (USER-P2-1). |
| FR-TRN-016 | Nếu cuộc họp kết thúc khi vẫn còn âm thanh tạm chưa xử lý thì hệ thống phải xử lý bù ngay khi có kết nối, rồi mới tạo memo cho cuộc họp đó. | Must | Active | USER-P2-19 | |
| FR-TRN-017 | Nếu mất kết nối kéo dài quá 10 phút (tham số) thì hệ thống phải cảnh báo người dùng, ngừng giữ thêm âm thanh và ghi vào bản ghi khoảng thời gian không có nội dung. | Must | Active | USER-P3-4 | Phần đã giữ trong 10 phút đầu vẫn được dịch bù. |
| FR-TRN-018 | Khi hiển thị một bản dịch, hệ thống phải hiển thị trạng thái kiểm tra của câu: "Dịch máy (chưa kiểm tra)", "Đã kiểm tra" hoặc "Đã sửa theo ngữ cảnh". | Must | Active | USER-P4-6 | |
| FR-TRN-019 | Trong khi cuộc họp ở trạng thái Đang họp, hệ thống phải gửi các câu chưa kiểm tra đi kiểm tra theo lô, mỗi 20 giây hoặc khi đủ 8 câu (tham số), tùy điều kiện nào đến trước. | Must | Active | USER-P4-6 | Đề xuất của BA. |
| FR-TRN-020 | Khi bản dịch của một câu được thay sau kiểm tra, hệ thống phải làm nổi bật câu đó trong 5 giây (tham số) và cho người dùng xem bản dịch máy ban đầu. | Should | Active | USER-P4-6 | Đề xuất của BA. |
| FR-TRN-021 | Nếu không kiểm tra được (chưa cài/chưa đăng nhập Claude Code, hết hạn mức gói, lỗi) thì hệ thống phải giữ bản dịch máy với trạng thái "chưa kiểm tra", báo một lần cho người dùng và tiếp tục cuộc họp. | Must | Active | USER-P4-6 | |
| FR-TRN-022 | Khi cuộc họp kết thúc, hệ thống phải kiểm tra bù mọi câu còn "chưa kiểm tra" trước khi tạo memo; bản dịch người dùng đã sửa tay thì không bị ghi đè. | Must | Active | USER-P4-5, USER-P4-6 | |

#### 3.1.4 Phân biệt người nói (SPK)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-SPK-001 | Khi chốt một câu, hệ thống phải gắn nhãn người nói tự động dạng "Người nói N", cùng một giọng trong một cuộc họp có cùng một nhãn. | Must | Active | USER-P2-1, USER-P2-8 | Độ chính xác: NFR-ACC-003. |
| FR-SPK-002 | Khi người dùng đổi tên một nhãn người nói, hệ thống phải áp dụng tên mới cho mọi câu mang nhãn đó trong cuộc họp, gồm cả câu đã có và câu sau đó. | Must | Active | USER-P2-8 | Đổi được trong lúc họp và sau họp. |
| FR-SPK-003 | Khi người dùng đổi nhãn người nói của một câu cụ thể, hệ thống phải chỉ đổi nhãn của câu đó. | Should | Active | USER-P2-18 | Sửa trường hợp app gán nhầm người. |
| FR-SPK-004 | Với nguồn âm "cả hai" được chọn, hệ thống phải ghi nguồn âm (Micro hoặc Online) cho từng câu. | Should | Active | USER-P2-5 | |
| FR-SPK-005 | Nếu không xác định được người nói của một câu thì hệ thống phải gắn nhãn "Không xác định". | Should | Active | USER-P2-18 | |

#### 3.1.5 Hiển thị hai khung (DSP)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-DSP-001 | Trong khi cuộc họp ở trạng thái Đang họp hoặc Tạm dừng, hệ thống phải hiển thị hai khung: khung lời gốc và khung bản dịch. | Must | Active | B5 | |
| FR-DSP-002 | Khi hiển thị một câu, hệ thống phải đặt bản dịch ngang hàng với câu gốc tương ứng. | Must | Active | USER-P2-9 | |
| FR-DSP-003 | Khi hiển thị một câu, hệ thống phải hiển thị kèm mốc thời gian và nhãn người nói. | Must | Active | USER-P2-9 | |
| FR-DSP-004 | Khi có câu mới, hệ thống phải tự cuộn cả hai khung tới câu mới nhất. | Must | Active | USER-P2-9 | |
| FR-DSP-005 | Khi người dùng cuộn lên xem câu cũ, hệ thống phải ngừng tự cuộn và hiển thị nút "Về câu mới nhất". | Must | Active | USER-P2-9 | |
| FR-DSP-006 | Khi người dùng bấm "Về câu mới nhất", hệ thống phải cuộn tới câu mới nhất và bật lại tự cuộn. | Must | Active | USER-P2-9 | |
| FR-DSP-007 | Khi người dùng cuộn một khung, hệ thống phải cuộn khung còn lại tới cùng vị trí câu. | Must | Active | USER-P2-9 | Hệ quả của FR-DSP-002. |
| FR-DSP-008 | Khi người dùng đổi cỡ chữ, hệ thống phải áp dụng ngay cho cả hai khung và giữ cỡ chữ đó cho các lần dùng sau. | Should | Active | USER-P2-9 | |
| FR-DSP-009 | Khi người dùng chọn bố cục trái-phải hoặc trên-dưới, hệ thống phải sắp xếp hai khung theo bố cục đã chọn và giữ cho các lần dùng sau. | Should | Active | USER-P2-9 | |
| FR-DSP-010 | Khi người dùng đánh dấu hoặc bỏ đánh dấu một câu là quan trọng, hệ thống phải lưu trạng thái đánh dấu và hiển thị câu đã đánh dấu khác với câu thường. | Must | Active | USER-P2-10 | Memo ưu tiên câu đã đánh dấu (FR-MEMO). |
| FR-DSP-011 | Khi người dùng bật chế độ cửa sổ nhỏ, hệ thống phải hiển thị một cửa sổ thu gọn luôn nằm trên các cửa sổ khác, chứa bản dịch của 3 câu gần nhất (tham số). | Must | Active | USER-P2-10 | Dùng khi ứng dụng họp đang toàn màn hình. |
| FR-DSP-012 | Khi người dùng tắt chế độ cửa sổ nhỏ, hệ thống phải quay về màn hình hai khung đầy đủ mà không gián đoạn cuộc họp. | Must | Active | USER-P2-10 | |
| FR-DSP-013 | Khi người dùng nhập ghi chú tay trong lúc họp, hệ thống phải lưu ghi chú kèm mốc thời gian vào cuộc họp. | Should | Active | USER-P2-10 | Ghi chú được đưa vào memo. |
| FR-DSP-014 | Khi người dùng chọn văn bản trong khung lời gốc hoặc khung bản dịch và chọn Sao chép, hệ thống phải đưa văn bản đó vào clipboard. | Could | Active | USER-P2-10 | |
| FR-DSP-015 | Trong khi cuộc họp đã bắt đầu nhưng chưa có câu nào, hệ thống phải hiển thị trạng thái "Đang nghe…" ở cả hai khung. | Should | Active | USER-P2-18 | |

#### 3.1.6 Từ điển thuật ngữ (GLO)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-GLO-001 | Khi người dùng tạo bộ từ điển, hệ thống phải yêu cầu nhập tên bộ từ điển. | Must | Active | USER-P2-11 | Tên không trùng với bộ khác. |
| FR-GLO-002 | Khi người dùng đổi tên hoặc xóa một bộ từ điển, hệ thống phải thực hiện thao tác đó; với thao tác xóa, hệ thống phải hỏi xác nhận trước. | Must | Active | USER-P2-11 | Xóa bộ không ảnh hưởng bản ghi các cuộc họp đã có. |
| FR-GLO-003 | Khi người dùng thêm thuật ngữ vào một bộ, hệ thống phải cho nhập thuật ngữ gốc, ngôn ngữ của thuật ngữ gốc và cách dịch cố định sang ít nhất một trong hai ngôn ngữ còn lại. | Must | Active | B6, USER-P2-11 | |
| FR-GLO-004 | Khi người dùng sửa hoặc xóa một thuật ngữ, hệ thống phải lưu thay đổi vào bộ từ điển. | Must | Active | USER-P2-11 | |
| FR-GLO-005 | Nếu thuật ngữ gốc đã tồn tại trong cùng bộ với cùng ngôn ngữ thì hệ thống phải báo trùng và không lưu. | Must | Active | USER-P2-18 | |
| FR-GLO-006 | Khi người dùng tạo cuộc họp, hệ thống phải cho chọn không, một hoặc nhiều bộ từ điển áp dụng cho cuộc họp. | Must | Active | USER-P2-11 | Nhớ lựa chọn lần trước theo FR-MEET-006. |
| FR-GLO-007 | Nếu các bộ từ điển được chọn có cùng thuật ngữ gốc nhưng cách dịch khác nhau thì hệ thống phải cảnh báo khi chọn và dùng cách dịch của bộ được chọn trước. | Should | Active | USER-P2-18 | |
| FR-GLO-008 | Khi người dùng sửa từ điển trong lúc họp, hệ thống phải áp dụng thay đổi cho các câu được nhận dạng sau thời điểm sửa. | Should | Active | USER-P2-18 | Câu cũ không tự dịch lại. |
| FR-GLO-009 | Khi người dùng chọn Tải file mẫu, hệ thống phải cung cấp file Excel mẫu để nhập từ điển. | Must | Active | USER-P2-11 | |
| FR-GLO-010 | Khi người dùng nhập file Excel đúng mẫu vào một bộ từ điển, hệ thống phải thêm các dòng hợp lệ vào bộ đó. | Must | Active | USER-P2-11 | |
| FR-GLO-011 | Nếu file nhập có dòng không hợp lệ (thiếu thuật ngữ gốc, thiếu cách dịch, trùng) thì hệ thống phải bỏ qua các dòng đó và hiển thị danh sách dòng lỗi kèm lý do. | Must | Active | USER-P2-18 | Sai mẫu cả file thì không nhập dòng nào. |
| FR-GLO-012 | Khi người dùng xuất một bộ từ điển, hệ thống phải tạo file Excel theo đúng mẫu nhập. | Must | Active | USER-P2-11 | Dùng để chia sẻ với đồng nghiệp (USER-P1-5). |
| FR-GLO-013 | Khi người dùng bôi đen một đoạn trong bản ghi và chọn "Thêm vào từ điển", hệ thống phải mở form thêm thuật ngữ với thuật ngữ gốc và ngôn ngữ đã điền sẵn. | Could | Active | USER-P2-11 | |

#### 3.1.7 Lịch sử cuộc họp (HIS)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-HIS-001 | Khi người dùng mở Lịch sử, hệ thống phải hiển thị danh sách cuộc họp đã lưu trên máy, mới nhất trước, mỗi dòng gồm: tên, khách hàng, ngày giờ bắt đầu, thời lượng, ngôn ngữ nguồn → đích, trạng thái, đã có memo hay chưa. | Must | Active | B7, USER-P2-12 | |
| FR-HIS-002 | Khi người dùng tìm kiếm, hệ thống phải lọc danh sách theo tên cuộc họp, khách hàng, khoảng ngày và từ khóa có trong lời gốc, bản dịch, ghi chú hoặc memo. | Must | Active | USER-P2-12 | |
| FR-HIS-003 | Nếu không có cuộc họp nào khớp điều kiện tìm thì hệ thống phải hiển thị thông báo "Không tìm thấy cuộc họp phù hợp". | Should | Active | USER-P2-18 | |
| FR-HIS-004 | Khi người dùng mở một cuộc họp trong lịch sử, hệ thống phải hiển thị thông tin cuộc họp, bản ghi hai khung theo FR-DSP-002/003, các câu đã đánh dấu, ghi chú tay và memo (nếu có). | Must | Active | B7 | |
| FR-HIS-005 | Khi người dùng sửa lời gốc của một câu đã thuộc ngôn ngữ nguồn, hệ thống phải lưu nội dung mới và cho người dùng chọn dịch lại câu đó. | Must | Active | USER-P2-7 | |
| FR-HIS-006 | Khi người dùng sửa bản dịch của một câu, hệ thống phải lưu bản dịch mới. | Must | Active | USER-P2-7 | |
| FR-HIS-007 | Khi một câu được sửa tay, hệ thống phải đánh dấu câu đó là "đã sửa". | Should | Active | USER-P2-18 | Phân biệt nội dung máy tạo và người sửa. |
| FR-HIS-008 | Khi người dùng sửa thông tin cuộc họp (tên, khách hàng, người tham gia, chủ đề), hệ thống phải lưu thông tin mới. | Must | Active | USER-P2-4 | |
| FR-HIS-009 | Khi người dùng mở một cuộc họp đã kết thúc, hệ thống phải cho đổi tên người nói và đánh dấu câu quan trọng như trong lúc họp. | Should | Active | USER-P2-8, USER-P2-10 | |
| FR-HIS-010 | Khi người dùng chọn xóa một hoặc nhiều cuộc họp, hệ thống phải hỏi xác nhận, sau đó xóa vĩnh viễn bản ghi, ghi chú và memo của các cuộc họp đó. | Must | Active | USER-P2-12 | Không có thùng rác. |
| FR-HIS-011 | Trong khi một cuộc họp ở trạng thái Gián đoạn, hệ thống phải hiển thị trạng thái đó trong danh sách và cho người dùng Tiếp tục hoặc Kết thúc cuộc họp. | Must | Active | USER-P2-4 | Liên quan FR-MEET-016. |
| FR-HIS-012 | Trong khi một cuộc họp đang ở trạng thái Đang họp hoặc Tạm dừng, hệ thống phải không cho xóa cuộc họp đó. | Must | Active | USER-P2-18 | |

#### 3.1.8 Memo tổng hợp (MEMO)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-MEMO-001 | Khi cuộc họp chuyển sang trạng thái Đã kết thúc, hệ thống phải tự tạo memo bằng tiếng Việt, bất kể ngôn ngữ nguồn và đích của cuộc họp. | Must | Active | B7, USER-P2-13, USER-P2-14 | |
| FR-MEMO-002 | Khi tạo memo, hệ thống phải đưa vào đầu memo: tên cuộc họp, ngày giờ, thời lượng, khách hàng, người tham gia, chủ đề. | Must | Active | USER-P2-18 | |
| FR-MEMO-003 | Khi tạo memo, hệ thống phải tạo đủ 4 phần: Tóm tắt nội dung chính, Quyết định / điểm thống nhất, Việc cần làm, Vấn đề còn mở. | Must | Active | USER-P2-13 | |
| FR-MEMO-004 | Khi tạo phần Việc cần làm, hệ thống phải ghi cho mỗi việc: người phụ trách, nội dung, hạn; thông tin nào cuộc họp không nhắc tới thì ghi "chưa rõ". | Must | Active | USER-P2-13 | |
| FR-MEMO-005 | Nếu cuộc họp không có nội dung cho một phần của memo thì hệ thống phải ghi "Không có" ở phần đó. | Must | Active | USER-P2-18 | Không bịa nội dung. |
| FR-MEMO-006 | Khi tạo memo, hệ thống phải ưu tiên đưa vào nội dung của các câu đã đánh dấu quan trọng và ghi chú tay của người dùng. | Must | Active | USER-P2-10 | |
| FR-MEMO-007 | Khi tạo memo, hệ thống phải gắn cho mỗi ý trong memo mốc thời gian của câu nguồn trong bản ghi, và khi người dùng bấm vào mốc đó thì chuyển tới câu tương ứng. | Should | Active | B6, USER-P2-18 | Để kiểm chứng memo với lời nói thật. |
| FR-MEMO-008 | Khi tạo memo, hệ thống phải dùng nội dung đã sửa tay của bản ghi (nếu có). | Must | Active | USER-P2-7 | |
| FR-MEMO-009 | Khi người dùng sửa memo, hệ thống phải lưu nội dung đã sửa. | Must | Active | USER-P2-18 | |
| FR-MEMO-010 | Khi người dùng chọn Tạo lại memo, hệ thống phải cảnh báo rằng memo hiện tại (kể cả phần đã sửa tay) sẽ bị thay thế, và chỉ tạo lại sau khi người dùng xác nhận. | Must | Active | USER-P2-18 | |
| FR-MEMO-011 | Nếu tạo memo thất bại thì hệ thống phải báo lỗi, giữ nguyên memo cũ (nếu có) và cho người dùng thử lại. | Must | Active | USER-P2-18 | |
| FR-MEMO-012 | Khi người dùng chọn Tạo memo cho một cuộc họp Đã kết thúc chưa có memo, hệ thống phải tạo memo theo FR-MEMO-001..008. | Must | Active | USER-P2-14 | Trường hợp tạo tự động thất bại hoặc cuộc họp gián đoạn được kết thúc khi đang offline. |
| FR-MEMO-013 | Nếu không tạo được memo bằng Claude Code thì hệ thống phải cho người dùng sao chép prompt kèm bản ghi để tạo memo ở ứng dụng Claude khác, và dán kết quả vào làm memo của cuộc họp. | Must | Active | USER-P4-5 | |

#### 3.1.9 Xuất file (EXP)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-EXP-001 | Khi người dùng chọn Xuất cho một cuộc họp Đã kết thúc, hệ thống phải cho chọn nội dung xuất: memo, bản ghi, hoặc cả hai. | Must | Active | USER-P1-5, USER-P2-15 | |
| FR-EXP-002 | Khi người dùng xác nhận xuất, hệ thống phải tạo một file Word (.docx) và cho người dùng chọn nơi lưu. | Must | Active | USER-P2-15 | Tên file mặc định: tên cuộc họp + ngày. |
| FR-EXP-003 | Khi tạo file xuất, hệ thống phải đưa thông tin cuộc họp vào đầu file: tên, ngày giờ, thời lượng, khách hàng, người tham gia, chủ đề, ngôn ngữ nguồn → đích. | Must | Active | USER-P2-18 | |
| FR-EXP-004 | Khi xuất bản ghi, hệ thống phải ghi mỗi câu gồm: mốc thời gian, người nói, lời gốc, bản dịch; câu đã đánh dấu quan trọng được làm nổi bật; ghi chú tay được đưa vào theo mốc thời gian. | Must | Active | USER-P2-9, USER-P2-10 | |
| FR-EXP-005 | Nếu người dùng chọn xuất memo cho cuộc họp chưa có memo thì hệ thống phải báo và cho người dùng tạo memo trước. | Must | Active | USER-P2-18 | |
| FR-EXP-006 | Nếu không lưu được file (không có quyền ghi, ổ đĩa đầy) thì hệ thống phải báo lỗi và cho chọn nơi lưu khác. | Must | Active | USER-P2-18 | |
| FR-EXP-007 | Trong khi cuộc họp ở trạng thái Đang họp, Tạm dừng hoặc Gián đoạn, hệ thống phải không cho xuất cuộc họp đó. | Must | Active | USER-P2-18 | |

#### 3.1.10 Cấu hình dịch vụ bên thứ 3 (CFG)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-CFG-001 | Khi người dùng nhập API key của dịch vụ nhận dạng giọng nói và dịch (Soniox) trong Cài đặt và bấm Lưu, hệ thống phải kiểm tra key với dịch vụ tương ứng và báo key hợp lệ hay không hợp lệ. | Must | Active | B8, USER-P2-16, USER-P4-4, USER-P4-7 | Sửa v1.3. Không có mạng thì báo "chưa kiểm tra được". |
| FR-CFG-002 | Nếu key không hợp lệ thì hệ thống phải không lưu key và báo lý do dịch vụ trả về. | Must | Active | USER-P2-16 | |
| FR-CFG-003 | Khi hiển thị key đã lưu, hệ thống phải che key, chỉ hiện 4 ký tự cuối. | Must | Active | USER-P2-18 | Lưu trữ an toàn: NFR-SEC-002. |
| FR-CFG-004 | Khi người dùng thay hoặc xóa key, hệ thống phải áp dụng cho cuộc họp tiếp theo. | Must | Active | USER-P2-16 | |
| FR-CFG-005 | Trong khi chưa có key hợp lệ cho dịch vụ nhận dạng giọng nói và dịch, hệ thống phải không cho bắt đầu cuộc họp và hướng dẫn người dùng nhập key còn thiếu. | Must | Active | USER-P2-16, USER-P4-1 | Sửa v1.3. Thiếu Claude Code không chặn cuộc họp (FR-TRN-021). |
| FR-CFG-006 | Nếu dịch vụ từ chối key (hết hạn, bị thu hồi) hoặc báo hết hạn mức trong lúc họp thì hệ thống phải báo rõ dịch vụ nào và lý do, hướng dẫn người dùng kiểm tra tài khoản dịch vụ, và giữ nguyên phần đã ghi. | Must | Active | USER-P2-18, USER-P4-1 | Sửa v1.1. |
| FR-CFG-007 | Khi người dùng mở Cài đặt hoặc Kiểm tra thiết bị, hệ thống phải kiểm tra Claude Code đã được cài và đăng nhập trên máy hay chưa, báo trạng thái và hướng dẫn cài đặt/đăng nhập. | Must | Active | USER-P4-5, USER-P4-6 | |

#### 3.1.11 Cài đặt, cập nhật và thiết lập chung (SYS)

| ID | Yêu cầu | Ưu tiên | Trạng thái | Nguồn | Ghi chú / quy tắc |
|---|---|---|---|---|---|
| FR-SYS-001 | Hệ thống phải có bộ cài đặt cho Windows, macOS và Linux. | Must | Active | B4, CON-01 | Phiên bản hệ điều hành: NFR-COMP-001. |
| FR-SYS-002 | Khi app khởi động và có kết nối Internet, hệ thống phải kiểm tra phiên bản mới và thông báo cho người dùng nếu có. | Must | Active | USER-P2-17 | |
| FR-SYS-003 | Khi người dùng chọn Cập nhật, hệ thống phải cài phiên bản mới và giữ nguyên lịch sử cuộc họp, từ điển, API key và cài đặt. | Must | Active | USER-P2-17 | |
| FR-SYS-004 | Trong khi cuộc họp ở trạng thái Đang họp hoặc Tạm dừng, hệ thống phải không cài đặt bản cập nhật. | Must | Active | USER-P2-17 | |
| FR-SYS-005 | Nếu cập nhật thất bại thì hệ thống phải giữ phiên bản hiện tại hoạt động bình thường và báo lỗi. | Must | Active | USER-P2-18 | |
| FR-SYS-006 | Khi người dùng chọn Kiểm tra thiết bị, hệ thống phải cho thu thử từ nguồn âm đã chọn, hiển thị mức âm và lời nhận dạng thử. | Must | Active | USER-P2-17 | |
| FR-SYS-007 | Khi người dùng chọn Kiểm tra thiết bị, hệ thống phải kiểm tra kết nối Internet và API key, và báo kết quả từng mục. | Must | Active | USER-P2-17 | |
| FR-SYS-008 | Hệ thống phải hiển thị giao diện (menu, nút, thông báo) bằng tiếng Việt. | Must | Active | USER-P2-17 | |
| FR-SYS-009 | Khi người dùng gỡ cài đặt app, hệ thống phải hỏi người dùng có xóa dữ liệu (lịch sử, từ điển, API key) hay giữ lại. | Should | Active | USER-P2-18 | |
### 3.2 Yêu cầu giao tiếp ngoài

Mức yêu cầu. Cách kết nối cụ thể do Design đề xuất (Phụ lục C).

#### 3.2.1 Giao diện người dùng (mức yêu cầu)
| ID | Màn hình / thành phần | Mục đích | FR liên quan |
|---|---|---|---|
| IF-UI-01 | Tạo cuộc họp | Nhập thông tin, chọn ngôn ngữ, nguồn âm, từ điển | FR-MEET-001..007, FR-GLO-006 |
| IF-UI-02 | Màn hình họp hai khung | Theo dõi lời gốc và bản dịch, điều khiển cuộc họp | FR-DSP, FR-TRN, FR-MEET-009..014 |
| IF-UI-03 | Cửa sổ nhỏ luôn nổi | Đọc bản dịch khi ứng dụng họp toàn màn hình | FR-DSP-011, 012 |
| IF-UI-04 | Lịch sử cuộc họp | Danh sách, tìm kiếm, xóa | FR-HIS-001..003, 010 |
| IF-UI-05 | Chi tiết cuộc họp | Xem/sửa bản ghi, memo, xuất file | FR-HIS-004..009, FR-MEMO, FR-EXP |
| IF-UI-06 | Từ điển thuật ngữ | Quản lý bộ từ điển và thuật ngữ, nhập/xuất Excel | FR-GLO |
| IF-UI-07 | Cài đặt | API key, cập nhật | FR-CFG, FR-SYS-002..005 |
| IF-UI-08 | Kiểm tra thiết bị | Thử micro, âm thanh hệ thống, kết nối | FR-SYS-006, 007 |

Danh sách màn hình chi tiết và luồng màn hình: dùng skill `myself-screen-sitemap` với SRS này làm đầu vào.

#### 3.2.2 Giao tiếp phần cứng
| ID | Thiết bị | Chiều | Yêu cầu | Nguồn |
|---|---|---|---|---|
| IF-HW-01 | Micro (tích hợp, rời, tai nghe) | Vào | Thu giọng nói; chọn được thiết bị | USER-P2-5 |
| IF-HW-02 | Đầu ra âm thanh của máy | Vào | Thu âm thanh hệ thống (ứng dụng họp online) | USER-P1-2 |

#### 3.2.3 Giao tiếp phần mềm / bên thứ 3
| ID | Hệ thống / bên ngoài | Chiều | Thông tin | Thời điểm | Nguồn |
|---|---|---|---|---|---|
| IF-SW-01 | Dịch vụ nhận dạng giọng nói (Soniox) | Gửi âm thanh → nhận văn bản, ngôn ngữ, người nói, độ tin cậy; kèm bản dịch nếu bật (sửa v1.3) | Âm thanh cuộc họp | Liên tục khi Đang họp; dịch bù sau mất mạng | B8, USER-P2-16 |
| IF-SW-02 | Dịch realtime: Soniox (trong luồng IF-SW-01, từ điển qua `translation_terms`); dự phòng Azure AI Translator (sửa v1.3) | Âm thanh (Soniox) hoặc câu + từ điển (Azure) → nhận bản dịch | Âm thanh / văn bản câu | Liên tục khi Đang họp | B8, USER-P4-6 |
| IF-SW-03 | Claude Code chạy nền trên máy (gói Claude của người dùng) | Gửi lô câu + ngữ cảnh → nhận bản dịch đã kiểm tra; gửi bản ghi → nhận memo | Văn bản câu, bản ghi | Mỗi 20 giây / 8 câu khi họp; khi kết thúc họp | B7, B8, USER-P4-5, USER-P4-6 |
| IF-SW-04 | Ứng dụng họp online (Zoom, Teams, Meet) | Vào | Chỉ âm thanh phát ra trên máy; **không tích hợp trực tiếp** | Khi Đang họp | USER-P1-2 |
| IF-SW-05 | Microsoft Word (.docx) | Ra | File memo / bản ghi | Khi xuất | USER-P2-15 |
| IF-SW-06 | Microsoft Excel (.xlsx) | Vào / ra | File từ điển theo mẫu | Khi nhập/xuất từ điển | USER-P2-11 |
| IF-SW-07 | Nơi phát hành bản cập nhật | Vào | Thông tin phiên bản mới, bộ cài | Khi khởi động app | USER-P2-17; vị trí: TBD-07 |

IF-SW-01, 02 dùng chung một tài khoản Soniox (sửa v1.3); IF-SW-03 dùng Claude Code đã cài trên máy (USER-P4-4).

#### 3.2.4 Giao tiếp truyền thông
| ID | Yêu cầu | Nguồn |
|---|---|---|
| IF-COM-01 | Kết nối Internet tới dịch vụ bên thứ 3 và nơi phát hành bản cập nhật, có mã hóa đường truyền (NFR-SEC-003). | B8, USER-P1-6 |

### 3.3 Yêu cầu phi chức năng

`USER-P3-<n>` là quyết định của người dùng ở Phase 3 (2026-12-07):

| Mã | Quyết định |
|---|---|
| USER-P3-1 | Độ chính xác dịch: ≥ 90% câu dịch đúng ý; bắt buộc với âm thanh rõ, phòng ồn chỉ đo và báo cáo. |
| USER-P3-2 | Độ trễ: ≤ 3 giây từ lúc dứt câu tới lúc bản dịch hiển thị. |
| USER-P3-3 | Cuộc họp dài nhất cần chạy ổn định: 4 giờ. |
| USER-P3-4 | Giữ tạm âm thanh khi mất mạng tối đa 10 phút. |
| USER-P3-5 | Dữ liệu trên máy được mã hóa, gắn với tài khoản đăng nhập máy, không cần PIN riêng. |
| USER-P3-6 | Hệ điều hành: Windows 10/11, macOS 13 trở lên, Ubuntu 22.04 trở lên. |
| USER-P3-7 | Sập / tắt đột ngột: mất tối đa 10 giây nội dung cuối. |

| ID | Nhóm | Yêu cầu (chỉ số, ngưỡng, điều kiện) | Ưu tiên | Nguồn |
|---|---|---|---|---|
| NFR-ACC-001 | Độ chính xác dịch | ≥ 90% số câu của **bản dịch sau kiểm tra** được người biết cả hai ngôn ngữ chấm là "đúng ý", đo trên bộ mẫu họp thật cho từng chiều dịch trong {Nhật→Việt, Việt→Nhật, Anh→Việt, Việt→Anh, Nhật→Anh, Anh→Nhật}, điều kiện âm thanh rõ: họp online hoặc họp trực tiếp có micro tốt, một người nói tại một thời điểm. Tỷ lệ của bản dịch máy (trước kiểm tra) được đo và báo cáo, không có ngưỡng. | Must | B6, USER-P3-1, USER-P4-6; bộ mẫu: TBD-02 |
| NFR-ACC-002 | Độ chính xác dịch | Với phòng họp ồn hoặc nhiều người nói chồng nhau, tỷ lệ câu dịch đúng ý được đo và báo cáo theo cùng phương pháp NFR-ACC-001; không có ngưỡng bắt buộc. | Should | USER-P3-1 |
| NFR-ACC-003 | Độ chính xác phân biệt người nói | ≥ 85% câu được gắn đúng người nói, cuộc họp ≤ 4 người, âm thanh rõ. *(Giá trị đề xuất áp dụng tạm, chốt sau C02.)* | Must | USER-P2-8; TBD-04 |
| NFR-ACC-004 | Độ chính xác nhận dạng giọng nói | Âm thanh rõ: tiếng Nhật CER ≤ 10%, tiếng Anh WER ≤ 10%, tiếng Việt WER ≤ 15%. *(Đề xuất áp dụng tạm, chốt sau C02.)* | Must | B6; TBD-04 |
| NFR-ACC-005 | Thuật ngữ | 100% thuật ngữ có trong từ điển đang chọn, khi được nhận dạng đúng, được dịch đúng theo cách dịch cố định trong từ điển, đo trên bộ mẫu. | Must | B6, USER-P2-11 |
| NFR-PERF-001 | Hiệu năng | Chữ tạm đầu tiên hiển thị trong ≤ 1,5 giây kể từ lúc người nói bắt đầu nói, khi mạng ổn định. *(Đề xuất áp dụng tạm.)* | Should | USER-P2-7; TBD-10 |
| NFR-PERF-002 | Hiệu năng | Bản dịch của câu đã chốt hiển thị trong ≤ 3 giây kể từ lúc người nói dứt câu với ≥ 90% số câu, và ≤ 5 giây với ≥ 99% số câu, khi mạng ổn định. *(Tỷ lệ là đề xuất áp dụng tạm.)* | Must | B1, USER-P3-2; TBD-03 |
| NFR-PERF-003 | Hiệu năng | Memo tạo xong trong ≤ 60 giây với cuộc họp 1 giờ, ≤ 3 phút với cuộc họp 4 giờ; nội dung hiển thị dần trong lúc tạo. *(Đề xuất áp dụng tạm.)* | Should | TBD-08 |
| NFR-PERF-004 | Hiệu năng | Máy tối thiểu CPU 4 nhân, RAM 8 GB; trong cuộc họp app dùng CPU trung bình ≤ 15% và RAM ≤ 600 MB, không làm giật ứng dụng họp chạy cùng lúc. *(Đề xuất áp dụng tạm.)* | Must | USER-P1-2; TBD-09 |
| NFR-PERF-005 | Hiệu năng | Trong khi Claude Code khả dụng, ≥ 90% câu có trạng thái "Đã kiểm tra" hoặc "Đã sửa theo ngữ cảnh" trong ≤ 30 giây kể từ khi câu được chốt. *(Đề xuất áp dụng tạm.)* | Should | USER-P4-6 |
| NFR-CAP-001 | Năng lực | Một cuộc họp liên tục 4 giờ vẫn đạt NFR-PERF-002 và không làm app treo hoặc thoát. | Must | USER-P3-3 |
| NFR-REL-001 | Tin cậy | Khi app hoặc máy tắt đột ngột, nội dung đã chốt bị mất không quá 10 giây cuối. | Must | USER-P3-7 |
| NFR-REL-002 | Tin cậy | Khi mất kết nối, app giữ tạm âm thanh tối đa 10 phút để dịch bù (FR-TRN-014..017). | Must | USER-P3-4 |
| NFR-SEC-001 | Bảo mật | Lịch sử cuộc họp, ghi chú, memo, từ điển lưu trên máy ở dạng mã hóa, gắn với tài khoản đăng nhập hệ điều hành; chép file dữ liệu sang máy hoặc tài khoản khác thì không đọc được. | Must | USER-P3-5 |
| NFR-SEC-002 | Bảo mật | API key được lưu mã hóa theo cùng cơ chế NFR-SEC-001, không ghi ra log hay file xuất. | Must | USER-P2-16, USER-P2-18 |
| NFR-SEC-003 | Bảo mật | Mọi dữ liệu gửi tới dịch vụ bên thứ 3 và nơi phát hành cập nhật được mã hóa đường truyền. Chuẩn cụ thể: Basic Design. | Must | USER-P1-6 |
| NFR-SEC-004 | Bảo mật | Dịch vụ nhận dạng và dịch dùng cho cuộc họp có điều khoản không dùng nội dung để huấn luyện. Đã xác minh ở C02 (sửa v1.3): Soniox ghi "never used to improve Soniox models", chế độ realtime không lưu âm thanh và văn bản (docs.soniox.com/security-and-privacy). Với Claude Code dùng gói cá nhân, cài đặt cho phép Anthropic dùng dữ liệu để cải thiện mô hình phải được tắt; app nhắc người dùng kiểm tra cài đặt này khi thiết lập (FR-CFG-007). | Must | CON-03, USER-P1-6, USER-P4-4; TBD-12 |
| NFR-SEC-005 | Bảo mật | Âm thanh giữ tạm (FR-TRN-014) được xóa khỏi máy ngay sau khi dịch bù xong hoặc khi cuộc họp bị xóa. | Must | USER-P2-1, USER-P2-19 |
| NFR-COMP-001 | Tương thích | Chạy được trên Windows 10, Windows 11, macOS 13 trở lên, Ubuntu 22.04 trở lên. Bản Linux khác không cam kết, không kiểm thử. | Must | B4, USER-P3-6 |
| NFR-COMP-002 | Tương thích | Thu được âm thanh của Zoom, Microsoft Teams, Google Meet (bản desktop và bản chạy trên trình duyệt) trên cả ba hệ điều hành. | Must | USER-P1-2 |
| NFR-L10N-001 | Bản địa hóa | Hiển thị và xuất file đúng tiếng Việt có dấu, chữ Nhật (Kanji, Hiragana, Katakana) và tiếng Anh, không lỗi font. | Must | B2 |
| NFR-USE-001 | Dễ dùng | Giao diện tiếng Việt (FR-SYS-008). Chỉ tiêu học dùng: chưa có, đề xuất ở Basic Design. | Should | USER-P2-17 |
| NFR-OBS-001 | Vận hành | Ghi log lỗi trên máy để IT hỗ trợ, không chứa nội dung cuộc họp và API key. Chi tiết: Basic Design. | Should | NFR-SEC-002 |

### 3.4 Yêu cầu khác
| ID | Nhóm | Yêu cầu | Nguồn |
|---|---|---|---|
| OR-01 | Lưu trữ dữ liệu | Cuộc họp được giữ đến khi người dùng tự xóa; không tự xóa theo thời hạn. | USER-P2-12 |
| OR-02 | Pháp lý | Việc ghi lại và gửi nội dung họp (giọng nói, thông tin cá nhân của khách) tới dịch vụ đặt ở nước ngoài phải được bộ phận pháp chế/bảo mật công ty xác nhận phù hợp quy định bảo vệ dữ liệu cá nhân (Việt Nam: Nghị định 13/2023/NĐ-CP; khách Nhật: Luật APPI) và hợp đồng/NDA với khách. | TBD-06 |
| OR-03 | Thông báo ghi lại | Người dùng được nhắc thông báo cho người tham gia trước mỗi cuộc họp (FR-MEET-007). Có cần đồng ý bằng văn bản hay không: TBD-06. | USER-P2-4 |

## Phụ lục A — Thuật ngữ
| Thuật ngữ | Nghĩa |
|---|---|
| Cuộc họp | Một phiên dùng app từ lúc Bắt đầu tới lúc Kết thúc, gồm bản ghi, ghi chú, memo. |
| Ngôn ngữ nguồn / đích | Ngôn ngữ được dịch / ngôn ngữ bản dịch. Dịch một chiều nguồn → đích. |
| Câu tạm / câu đã chốt | Câu đang nói, nội dung còn thay đổi / câu đã nói xong, nội dung cố định. |
| Bản ghi | Toàn bộ câu đã chốt của cuộc họp: lời gốc, bản dịch, giờ, người nói. |
| Memo | Bản tổng hợp tiếng Việt: tóm tắt, quyết định, việc cần làm, vấn đề còn mở. |
| Âm thanh hệ thống | Âm thanh phát ra trên máy (vd tiếng của ứng dụng họp online). |
| Từ điển thuật ngữ | Danh sách từ gốc và cách dịch cố định, giúp nhận dạng và dịch đúng. |
| API key | Mã truy cập dịch vụ bên thứ 3 do IT cấp. |
| PoC | Thử nghiệm nhanh để đo độ chính xác, độ trễ thực tế trước khi chốt. |
| STT | Speech-to-text, nhận dạng giọng nói. |

## Phụ lục B — Câu hỏi mở / TBD
| ID | Nội dung | Ảnh hưởng nếu chưa chốt | Người trả lời đề xuất | Đề xuất v1.1 (áp dụng tạm để làm) |
|---|---|---|---|---|
| TBD-01 | Số liệu hiện trạng: thời gian trung bình viết biên bản một cuộc họp hiện nay, để đặt chỉ tiêu cho G-4. | Không đo được lợi ích của memo. | Người dùng / quản lý | Bỏ đo hiện trạng (dự án cá nhân). Chỉ tiêu G-4: từ lúc kết thúc họp tới lúc có biên bản gửi được ≤ 15 phút (gồm thời gian review memo). |
| TBD-02 | Bộ mẫu đo độ chính xác: số cuộc họp/số câu cho mỗi chiều dịch, ai cung cấp, ai chấm "đúng ý". | Không nghiệm thu được NFR-ACC-001. | Người dùng + QA | Tự thu (có sự đồng ý) các đoạn họp/hội thoại mẫu: Nhật→Việt và Anh→Việt mỗi chiều ≥ 200 câu; 4 chiều còn lại mỗi chiều ≥ 50 câu. Người chấm: bạn + 1 người biết tiếng (phiên dịch viên/đồng nghiệp). Thang: đúng ý / sai nhẹ / sai ý; "đúng ý" mới tính đạt. |
| TBD-03 | Tỷ lệ câu phải đạt độ trễ ≤ 3 giây (vd 90% hay 95% số câu). | NFR-PERF-002 chưa kiểm thử được. | Người dùng, sau PoC | ≥ 90% câu ≤ 3 giây, ≥ 99% câu ≤ 5 giây (đã đưa vào NFR-PERF-002). |
| TBD-04 | Chỉ tiêu độ chính xác nhận dạng giọng nói và phân biệt người nói. | Chọn nhà cung cấp chưa có tiêu chí. | PoC | JA CER ≤ 10%, EN WER ≤ 10%, VI WER ≤ 15%; người nói đúng ≥ 85% câu (đã đưa vào NFR-ACC-003/004). Chốt sau C02. |
| TBD-05 | Nhà cung cấp dịch vụ bên thứ 3, ngân sách và bên chi trả chi phí sử dụng. | Chặn PoC và phát triển phần dịch. | Quản lý / IT | Sửa v1.3: Soniox nhận dạng + dịch, trả theo mức dùng (~$0,12–0,18/giờ họp mỗi nguồn âm, xem USER-P4-7) + Claude Code dùng gói Claude sẵn có. Người dùng tự chi trả. Chi tiết: architecture.md §5. |
| TBD-06 | Pháp chế xác nhận: ghi lại và gửi nội dung họp ra dịch vụ nước ngoài (NĐ 13/2023, APPI, NDA với khách); có cần khách đồng ý bằng văn bản không. | Có thể không được dùng app với một số khách. | Pháp chế / bảo mật | Không tự giải được (pháp lý). Tạm áp dụng: luôn thông báo cho người tham gia (FR-MEET-007); với khách có NDA thì hỏi trước; khách từ chối thì không dùng app trong cuộc họp đó. |
| TBD-07 | Nơi phát hành bộ cài và bản cập nhật (máy chủ nội bộ, kho chia sẻ…), ai phát hành. | Chưa làm được FR-SYS-002/003. | IT | GitHub Releases của repo cá nhân + electron-updater (ADR-006). |
| TBD-08 | Thời gian tạo memo tối đa chấp nhận được. | NFR-PERF-003 chưa có số. | Basic Design / người dùng | ≤ 60 giây (họp 1 giờ), ≤ 3 phút (họp 4 giờ) (đã đưa vào NFR-PERF-003). |
| TBD-09 | Cấu hình máy tối thiểu và giới hạn sử dụng CPU/RAM. | NFR-PERF-004 chưa có số. | Basic Design / IT | CPU 4 nhân, RAM 8 GB; app ≤ 15% CPU trung bình, ≤ 600 MB RAM (đã đưa vào NFR-PERF-004). |
| TBD-10 | Thời gian hiển thị chữ tạm đầu tiên. | NFR-PERF-001 chưa có số. | Basic Design | ≤ 1,5 giây (đã đưa vào NFR-PERF-001). |
| TBD-11 | Xác nhận mức ưu tiên Should/Could BA gợi ý cho các FR (mặc định mọi FR đều thuộc MVP). | Khi lịch bị ép chưa có căn cứ cắt giảm. | Người dùng | Giữ nguyên Should/Could như SRS. Nếu cần ra bản sớm hơn, cắt trước: FR-DSP-014, FR-GLO-013, FR-SPK-003, FR-SYS-009, FR-DSP-009. |
| TBD-12 | CON-03 yêu cầu dịch vụ "không lưu" dữ liệu. Với tài khoản cá nhân, Claude API mặc định không dùng dữ liệu để huấn luyện nhưng có lưu tạm theo chính sách; "không lưu" (ZDR) cần thỏa thuận riêng với Anthropic. Azure: xác minh ở C02. | Có thể vi phạm CON-03 nguyên văn. | Người dùng | Áp dụng cho cả Azure và Claude Code dùng gói cá nhân (điều khoản người dùng cá nhân; phải tắt cài đặt cho phép dùng dữ liệu để cải thiện mô hình). Nới CON-03 thành "không dùng dữ liệu để huấn luyện, lưu tạm có thời hạn theo chính sách nhà cung cấp"; không dùng app cho cuộc họp mật. Cần bạn chấp nhận. |
| TBD-13 | FR-SYS-009 (hỏi xóa dữ liệu khi gỡ cài): bộ cài macOS (DMG) và Linux (AppImage) không có trình gỡ cài. | Không đáp ứng FR-SYS-009 trên 2 OS. | Người dùng | Windows hỏi khi gỡ; macOS/Linux có nút "Xóa toàn bộ dữ liệu" trong Cài đặt thay thế. Cần bạn chấp nhận. |

## Phụ lục C — Parking lot (chuyển cho Basic/Detail Design)
| PL-ID | Chủ đề | Lý do chuyển |
|---|---|---|
| PL-01 | Chọn nhà cung cấp STT, dịch máy, tổng hợp (đối chiếu CON-03, NFR-ACC, NFR-PERF, chi phí) | Quyết định kỹ thuật, cần PoC |
| PL-02 | Công nghệ app desktop đa nền tảng | Kỹ thuật |
| PL-03 | Cách thu âm thanh hệ thống trên từng hệ điều hành (macOS có thể cần quyền/driver riêng) | Kỹ thuật, rủi ro cao trên macOS/Linux |
| PL-04 | Cơ chế mã hóa dữ liệu trên máy và lưu API key | Kỹ thuật (NFR-SEC-001/002) |
| PL-05 | Cơ chế cập nhật tự động, ký số bộ cài | Kỹ thuật (FR-SYS-002..005) |
| PL-06 | Mẫu file Excel từ điển, bố cục file Word xuất | Thiết kế chi tiết |
| PL-07 | Ngưỡng độ tin cậy cho FR-TRN-013 | Phụ thuộc nhà cung cấp |
