# Nhật ký test tay

Ghi kết quả test tay theo từng chunk (xem tiêu chí AT-Cxx trong [implementation-plan.md](implementation-plan.md)). File âm thanh ghi thử nằm trong thư mục dữ liệu của app trên máy, **không** đưa lên git.

## C01: Thu âm đa nền tảng

### Cách test

1. Chạy app:
   - **Linux:** chạy `npm run dev`.
   - **Windows / macOS:** chạy `npm run dist:dir` rồi mở app trong thư mục `release/`. Trên macOS nên test bằng bản đóng gói: khi chạy `npm run dev`, quyền và khóa Info.plist lấy theo Terminal chứ không theo app.
2. Bấm **Kiểm tra âm thanh (tạm)**.
3. Chạy từng ca bên dưới. Muốn nghe lại thì bấm **Ghi thử 10 giây**, sau đó **Mở thư mục bản ghi**.

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| T1 | Liệt kê micro (FR-AUD-001) | Chọn "Micro", mở danh sách thiết bị | Thấy đủ micro đang cắm, tên đọc được |
| T2 | Thu micro | Chọn "Micro", Bắt đầu thu, nói | Thanh mức âm micro nhảy theo giọng; file `…-mic.wav` nghe rõ |
| T3 | Âm thanh hệ thống (FR-AUD-002) | Chọn "Âm thanh hệ thống", phát YouTube | Thanh mức âm hệ thống nhảy; file `…-system.wav` nghe rõ tiếng YouTube |
| T4 | App họp (NFR-COMP-002) | Như T3 nhưng nghe một cuộc gọi Zoom / Teams / Google Meet (bản desktop và bản trình duyệt) | Nghe rõ tiếng người bên kia |
| T5 | Cả hai (FR-AUD-003) | Chọn "Cả hai", đeo tai nghe, vừa nói vừa phát YouTube | Ra 2 file riêng: file micro chỉ có giọng mình, file hệ thống chỉ có YouTube |
| T6 | Từ chối quyền (FR-AUD-007) | macOS: tắt quyền Micro / Ghi màn hình & âm thanh hệ thống cho app. Windows: tắt quyền micro trong Privacy | Không bắt đầu thu; hiện hướng dẫn cấp quyền đúng hệ điều hành |
| T7 | Rút micro | Đang thu thì rút micro USB / tai nghe | Hiện cảnh báo mất kết nối micro |

### Kết quả

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu, PulseAudio, Electron 45.6.1 (AI chạy tự động) | T3 | Đạt | Phát tiếng bíp 440 Hz bằng `paplay`. File hệ thống có RMS 0,09–0,16 trong lúc phát |
| 2026-12-07 | Ubuntu (AI chạy tự động) | T5 | Đạt | 2 file riêng 3,0 giây. Tiếng bíp chỉ có ở file hệ thống; file micro ~0,001 (dùng tai nghe) |
| 2026-12-07 | Ubuntu (AI chạy tự động) | Cảnh báo monitor | Đạt | Monitor của máy đang ở 8% (−66 dB) thì app cảnh báo; bấm "Đặt về 100%" thì hết cảnh báo. Sau test đã trả lại 8% |
| 2026-12-07 | E2E (micro giả của Chromium) | T2 | Đạt | Có mức âm; ghi 1 giây ra đúng 32.044 byte (16 kHz mono 16-bit) |
| | Ubuntu (người dùng) | T1, T2, T4, T7 | Chưa test | |
| | Windows 10/11 | T1–T7 | Chưa test | Cần máy thật (máy ảo thường không có âm thanh hệ thống) |
| | macOS 14.2+ | T1–T7 | Chưa test | Nếu T3 không ra tiếng: kiểm tra quyền "Ghi màn hình & âm thanh hệ thống" |
| | macOS 13–14.1 | T3 | Chưa test | Có thể không chạy được, khi đó phải viết helper Swift (ADR-002) |

## C04: Lưu trữ mã hóa

Phần tự động (unit + E2E) chạy trong `npm test` và `npm run test:e2e`. Test tay chỉ cần cho kho khóa thật của từng hệ điều hành, vì test tự động dùng kho khóa giả.

### Cách test

Mở app (bản `npm run dev` hoặc bản đóng gói), rồi đóng app. Thư mục dữ liệu:
- Windows: `%APPDATA%\translate-app\data\`
- macOS: `~/Library/Application Support/translate-app/data/`
- Linux: `~/.config/translate-app/data/`

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| S1 | Tạo CSDL mã hóa (NFR-SEC-001) | Mở app lần đầu | Có `app.db` và `db.key`. 16 byte đầu của `app.db` không phải chữ "SQLite format 3" |
| S2 | Mở lại | Đóng rồi mở app | Không báo lỗi. macOS có thể hỏi quyền Keychain một lần: chọn "Always Allow" |
| S3 | Sang tài khoản khác (NFR-SEC-001) | Chép thư mục `data` sang tài khoản hệ điều hành khác (hoặc máy khác), mở app ở đó | App không đọc được dữ liệu cũ (hiện ở log là `storage:key-unreadable`; màn báo lỗi làm ở C15) |

### Kết quả

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu GNOME, Electron 45.6.1 (AI chạy tự động) | S1 | Đạt | `safeStorage` dùng `gnome_libsecret`. Bản đóng gói (`electron-builder --dir`) tạo được `app.db` mã hóa |
| 2026-12-07 | Unit test (kho khóa giả) | S3, tắt đột ngột | Đạt | Chép sang "tài khoản" khác → `key-unreadable`; kill -9 khi đang ghi 200 câu → mở lại được, không mất câu đã ghi xong |
| | Windows 10/11 | S1–S3 | Chưa test | DPAPI |
| | macOS | S1–S3 | Chưa test | Keychain; bản chưa ký số có thể hỏi quyền mỗi lần build lại |

## C05: Cài đặt, key Soniox, Claude Code

Phần tự động (unit + E2E) dùng bộ kiểm tra key giả và Claude Code giả. Test tay để thử với Soniox và Claude Code thật. Kiểm tra key chỉ gọi `GET https://api.soniox.com/v1/models`, không gửi âm thanh.

### Cách test

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| K1 | Key đúng (FR-CFG-001, 003) | Cài đặt → dán key Soniox thật → Kiểm tra và lưu | "Key hợp lệ, đã lưu."; chỉ thấy 4 ký tự cuối; màn Trước khi họp cho bấm Bắt đầu |
| K2 | Key sai (FR-CFG-002) | Sửa 1 ký tự của key rồi lưu | Báo Soniox từ chối, có mã 401; key cũ vẫn giữ nguyên |
| K3 | Mất mạng (FR-CFG-001) | Tắt mạng, lưu key | Báo "chưa kiểm tra được", key vẫn được lưu |
| K4 | Xóa key (FR-CFG-004, 005) | Xóa key → Trước khi họp | Nút Bắt đầu bị khóa, có hướng dẫn nhập key |
| K5 | Claude Code (FR-CFG-007) | Mở Cài đặt khi đã cài + đăng nhập; rồi `claude auth logout` → Kiểm tra lại | Lần 1 "Sẵn sàng · bản x.y.z"; lần 2 "Chưa đăng nhập" kèm lệnh `claude auth login` |
| K6 | App mở từ menu/Dock (FR-CFG-007) | Mở bản đóng gói từ menu ứng dụng (không mở từ Terminal) | Vẫn thấy Claude Code (app tự tìm trong `~/.local/bin`, `/opt/homebrew/bin`...) |
| K7 | Key không vào log (NFR-SEC-002) | Chạy `npm run dev`, làm K1–K4, xem output Terminal | Không có key trong output |
| K8 | Phóng to / thu nhỏ cửa sổ | Kéo cửa sổ to hết màn hình rồi thu về nhỏ nhất | Bảng giãn theo cửa sổ; không vỡ ở cỡ nhỏ nhất (900×600) |

### Kết quả

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu, AI chạy tự động (Fake) | K1–K5, K8 | Đạt | E2E + ảnh chụp ở 900×700, 1440×900 và cửa sổ rộng |
| | Linux (key thật) | K1–K3, K5–K7 | Chưa test | |
| | Windows 10/11 | K1–K8 | Chưa test | Bản npm của Claude Code là `claude.cmd`, app có xử lý riêng |
| | macOS | K1–K8 | Chưa test | K6 quan trọng: app mở từ Dock không có PATH của shell |

## C06: Tạo cuộc họp

Màn họp sau khi bấm Bắt đầu là màn tạm: chưa thu âm. Thu âm và dịch nối ở C07, màn hai khung ở C08.

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| M1 | Danh sách micro (FR-AUD-001) | Cắm / rút micro USB khi đang ở màn Cuộc họp mới | Danh sách Thiết bị micro tự cập nhật, có tên thiết bị |
| M2 | Nhớ lần trước (FR-MEET-006) | Tạo họp EN → VI, Cả hai, chọn micro USB; kết thúc; mở lại màn Cuộc họp mới | Điền sẵn đúng các lựa chọn đó |
| M3 | Hộp nhắc (FR-MEET-007) | Bấm Bắt đầu → Quay lại | Không có cuộc họp nào được tạo |
| M4 | Một cuộc họp một lúc (FR-MEET-017) | Bắt đầu họp, quay về Trước khi họp | Chỉ có nút Mở cuộc họp đang dở |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (E2E) | M2–M4 | Đạt | M1 chỉ có micro giả của Chromium |
| | Windows / macOS / Linux thật | M1–M4 | Chưa test | |

## C07: Pipeline họp realtime

Cần key Soniox thật và nói thật. Màn họp C07 là danh sách câu đơn giản; màn hai khung ở C08.

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| P1 | Nhận dạng + dịch (FR-TRN-001..006) | Họp JA → VI, nói vài câu tiếng Nhật qua micro | Chữ tạm hiện khi đang nói (nghiêng, mờ); câu chốt có bản dịch tiếng Việt trong vài giây |
| P2 | Câu khác ngôn ngữ (FR-TRN-009) | Trong cùng cuộc họp nói một câu tiếng Việt, một câu tiếng Anh | Cả hai câu có lời gốc, ghi "Không dịch" |
| P3 | Bản dịch có khớp đúng câu không (ADR-004, quy tắc tạm) | Nói liền 3–4 câu ngắn không nghỉ | Mỗi bản dịch nằm đúng dưới câu của nó. Lệch câu thì ghi lại để chỉnh quy tắc ở C03 |
| P4 | Tạm dừng / tiếp tục (FR-MEET-009..011) | Bấm Tạm dừng, nói 10 giây, bấm Tiếp tục, nói tiếp | Lúc tạm dừng không có câu nào mới, đèn micro hệ điều hành tắt; sau Tiếp tục ghi tiếp cùng cuộc họp |
| P5 | Đảo chiều (FR-MEET-012) | Bấm Đảo chiều dịch, nói tiếng Việt | Câu tiếng Việt được dịch sang tiếng Nhật; câu cũ giữ nguyên |
| P6 | Đổi nguồn âm (FR-MEET-013, FR-SPK-004) | Họp online (Zoom/Meet phát tiếng), đổi sang Cả hai | Không mất cuộc họp; mỗi câu ghi Micro hoặc Online đúng nguồn |
| P7 | Người nói (FR-SPK-001, 005) | Hai người thay nhau nói | Hai nhãn Người nói 1 / 2 ổn định trong một đoạn họp |
| P8 | Đóng cửa sổ khi họp (FR-MEET-018) | Bấm nút đóng cửa sổ khi đang họp | Hỏi Kết thúc cuộc họp / Hủy; Hủy thì vẫn họp tiếp |
| P9 | Mất mạng (tạm, C09 làm đầy đủ) | Tắt Wi-Fi khi đang họp | Báo mất kết nối, cuộc họp chuyển Gián đoạn; bật mạng rồi bấm Tiếp tục thì nghe lại |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (E2E, FakeStt) | P1, P2, P4, P5, P8 (logic) | Đạt | Không có âm thanh thật, không gọi Soniox |
| | Windows / macOS / Linux thật | P1–P9 | Chưa test | |

## C08: Giao diện hai khung

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| D1 | Hai khung ngang hàng (FR-DSP-001..004) | Họp thật 10 phút, cả hai bố cục | Câu gốc và bản dịch cùng hàng; tự cuộn tới câu mới; câu hiện tại chữ lớn đọc được từ xa |
| D2 | Cuộn lên (FR-DSP-005..007) | Đang họp, cuộn lên xem câu cũ | Ngừng tự cuộn, hiện "Về câu mới nhất"; bấm thì về câu mới và tự cuộn lại |
| D3 | Cỡ chữ, bố cục (FR-DSP-008, 009) | Đổi cỡ chữ, bố cục; tắt app mở lại | Áp dụng ngay, lần sau giữ nguyên |
| D4 | Đổi tên người nói (FR-SPK-002, 003) | Bấm tên người nói, đặt tên; đổi người nói của một câu bị gán nhầm | Tên mới hiện ở mọi câu của người đó; chỉ câu được đổi mới đổi |
| D5 | Đánh dấu, ghi chú, sao chép (FR-DSP-010, 013, 014) | Bấm cờ; nhập ghi chú, Enter; bôi đen chữ → chuột phải → Sao chép | Câu được đánh dấu khác câu thường; ghi chú có giờ; dán được chữ đã chép |
| D6 | Họp dài (C08, ~2.000 câu) | Họp 2–4 giờ hoặc dùng kịch bản giả dài | Cuộn vẫn mượt, không giật khi có câu mới |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (E2E, FakeStt 200 câu) | D2–D5 (trừ sao chép bằng chuột phải) | Đạt | Danh sách ảo hóa: 200 câu chỉ vẽ dưới 60 hàng |
| | Windows / macOS / Linux thật | D1–D6 | Chưa test | |

## C19: Claude Code kiểm tra bản dịch theo ngữ cảnh

Cần Claude Code đã cài và đăng nhập. Mỗi lô kiểm tra tính vào hạn mức gói Claude của bạn.

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| V1 | Chạy thử runner | `npx tsx scripts/smoke-claude-runner.ts` | In `ok: true`, câu 2 được sửa "ước tính" → "báo giá" |
| V2 | Kiểm tra trong lúc họp (FR-TRN-019, NFR-PERF-005) | Họp thật Nhật → Việt 10 phút | Câu chuyển "Đã kiểm tra" / "Đã sửa theo ngữ cảnh" trong khoảng 30 giây sau khi chốt |
| V3 | Câu bị sửa (FR-TRN-020) | Khi có câu "Đã sửa theo ngữ cảnh" | Ô dịch đổi chữ ngay, viền xanh 5 giây; bấm "Xem bản máy" thấy bản cũ |
| V4 | Chưa đăng nhập / hết hạn mức (FR-TRN-021) | `claude /logout` rồi họp | Báo một lần, cuộc họp vẫn chạy, câu giữ "Dịch máy, chưa kiểm tra" |
| V5 | Kiểm tra bù (FR-TRN-022) | Kết thúc họp khi còn câu chưa kiểm tra | Sau vài giây, mọi câu đã dịch đều được kiểm tra |
| V6 | Đo chất lượng (NT-01, NT-11) | Kịch bản 50 câu Nhật → Việt | Ghi độ trễ kiểm tra và tỷ lệ đúng ý so với bản dịch máy |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, Claude Code 2.1.333 (AI chạy) | V1 | Đạt | 3,9 giây cho lô 2 câu; lần đầu lỗi vì khóa `$schema`, đã sửa |
| 2026-12-08 | Ubuntu, AI chạy tự động (E2E, Claude giả) | V2, V3, V4, V5 (logic) | Đạt | |
| | Windows / macOS / Linux thật | V2–V6 | Chưa test | |

## C12: Memo tự động

Cần Claude Code đã cài và đăng nhập. Mỗi lần tạo memo tính vào hạn mức gói Claude của bạn.

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| E1 | Chạy thật với bản ghi mẫu 1 giờ (AT-C12, NFR-PERF-003) | `npx tsx --tsconfig tsconfig.node.json scripts/smoke-memo.ts 60` | `ok: true`, memo tiếng Việt đủ 4 phần, mốc thời gian đúng dạng; ghi thời gian |
| E2 | Tự tạo khi kết thúc (FR-MEMO-001, FR-TRN-022) | Họp thật 10–15 phút, đánh dấu 1–2 câu, thêm 1 ghi chú, kết thúc | Sang màn Memo, "Đang tạo memo…", xong có memo; câu đánh dấu và ghi chú có trong memo |
| E3 | Bấm mốc thời gian (FR-MEMO-007) | Bấm vài mốc trong memo | Cột Bản ghi cuộn tới đúng câu |
| E4 | Sửa và tạo lại (FR-MEMO-009, 010) | Sửa memo, Lưu; rồi Tạo lại | Có nhãn "Đã sửa tay"; Tạo lại hỏi xác nhận, xong thì thay bản sửa |
| E5 | Không có Claude Code (FR-MEMO-011, 013) | `claude /logout` rồi kết thúc một cuộc họp | Báo lỗi; Sao chép prompt + bản ghi, dán vào claude.ai, chép kết quả về ô dán → thành memo |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, Claude Code 2.1.333 (AI chạy) | E1 | Đạt | 600 câu (~48 nghìn ký tự) → 10,7 giây; đủ 4 phần, mốc đúng. Claude tự gán người phụ trách khi bản ghi không nói rõ → đã siết prompt |
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E, Claude giả) | E2–E5 (logic) | Đạt | |
| | Windows / macOS / Linux thật | E2–E5 | Chưa test | |

## C09: Chống lỗi: mất mạng, thiết bị, dịch thất bại

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| R1 | Mất mạng ngắn (FR-TRN-012, 014, 015) | Đang họp thật, tắt Wi-Fi 2 phút trong lúc vẫn nói, rồi bật lại | Báo "Mất kết nối…" kèm thời gian đang giữ; có mạng lại thì câu mới hiện ngay, các câu lúc mất mạng được chèn đúng mốc thời gian |
| R2 | Mất mạng quá 10 phút (FR-TRN-017) | Tắt mạng 12 phút | Sau 10 phút báo ngừng giữ âm thanh; có mạng lại chỉ có câu của 10 phút đầu, phần sau là khoảng trống |
| R3 | Kết thúc khi đang mất mạng (FR-TRN-016) | Tắt mạng, nói 1 phút, kết thúc họp, rồi bật mạng | Màn Memo "Đang tạo memo…"; có mạng lại thì dịch bù, kiểm tra bù rồi mới có memo |
| R4 | Rút micro (FR-AUD-006) | Đang họp bằng micro USB / tai nghe, rút ra | Gián đoạn, báo lỗi, ô chọn micro tự mở; chọn micro khác, Áp dụng, Tiếp tục → nghe lại, câu cũ còn nguyên |
| R5 | Im lặng 30 giây (FR-AUD-005) | Tắt tiếng micro 30 giây | Cảnh báo "Không nghe thấy âm thanh…", cuộc họp vẫn chạy; nói lại thì cảnh báo tắt |
| R6 | Key sai / hết hạn mức (FR-CFG-006) | Đổi key Soniox sai trong Cài đặt rồi bắt đầu họp | Báo "Soniox từ chối key…" và hướng dẫn kiểm tra tài khoản |
| R7 | Câu trùng micro – loa (ADR-002) | Họp online dùng loa ngoài, nguồn "Cả hai" | Câu người bên kia nói chỉ hiện một lần (nguồn Online) |
| R8 | Câu "Chưa dịch" (FR-TRN-011) | Khi có câu "Chưa dịch" (thường lúc mất mạng / tạm dừng giữa câu) | Vài giây sau Claude Code dịch lại, câu có bản dịch và "Đã kiểm tra" |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E, Fake) | R1–R8 (logic) | Đạt | Unit: mất 2 phút đủ câu đúng mốc; mất 12 phút có khoảng trống 605–725 giây; âm thanh tạm bị xóa |
| | Windows / macOS / Linux thật | R1–R8 | Chưa test | |

## C13: Lịch sử và sửa bản ghi

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| H1 | Danh sách (FR-HIS-001) | Sau vài cuộc họp thật, mở Lịch sử | Mới nhất trước; đủ tên, khách hàng, giờ bắt đầu, thời lượng, ngôn ngữ, trạng thái, có memo hay chưa |
| H2 | Tìm kiếm (FR-HIS-002, 003) | Gõ từ khóa tiếng Việt không dấu, tiếng Nhật; lọc theo khách hàng, khoảng ngày | Ra đúng cuộc họp; không có thì "Không tìm thấy cuộc họp phù hợp." |
| H3 | Sửa câu, dịch lại (FR-HIS-005..007) | Mở chi tiết, sửa lời gốc một câu, chọn "Lưu và dịch lại" | Câu có nhãn "Đã sửa", bản dịch mới từ Claude Code |
| H4 | Memo dùng nội dung đã sửa (FR-MEMO-008) | Sửa bản dịch câu quan trọng, tab Memo → Tạo lại | Memo mới dùng nội dung đã sửa |
| H5 | Xóa (FR-HIS-010, 012) | Chọn nhiều cuộc họp → Xóa; thử với cuộc họp đang họp | Xác nhận rồi xóa hẳn; cuộc họp đang họp không chọn được |
| H6 | Cuộc họp Gián đoạn (FR-HIS-011) | Đóng app khi đang họp (bấm Hủy ở hộp hỏi không được, dùng kill), mở lại, vào Lịch sử | Dòng "Gián đoạn" có Tiếp tục họp / Kết thúc |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E, Fake) | H1–H5 | Đạt | |
| | Windows / macOS / Linux thật | H1–H6 | Chưa test | |

## C14: Xuất Word

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| W1 | Mở bằng Word (Windows / macOS) | Xuất một cuộc họp Nhật → Việt có câu quan trọng và ghi chú, mở bằng Microsoft Word | Chữ Nhật và tiếng Việt có dấu hiện đúng; câu quan trọng nổi bật; ghi chú đúng chỗ |
| W2 | Mở bằng LibreOffice | Như W1 với LibreOffice | Như W1 |
| W3 | Lưu vào nơi không có quyền ghi (FR-EXP-006) | Chọn thư mục hệ thống / ổ chỉ đọc | Báo lỗi, nút "Chọn nơi khác" |
| W4 | Tên file mặc định (FR-EXP-002) | Cuộc họp tên có ký tự `/ : ?` | Tên file = tên cuộc họp (ký tự cấm thay bằng dấu cách) + ngày |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, LibreOffice (AI chạy) | W2 | Đạt | File mẫu đổi sang PDF bằng `soffice --headless`: tiếng Việt, chữ Nhật, tô nền câu quan trọng, hàng ghi chú hiển thị đúng |
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E) | W3, W4 (logic) | Đạt | |
| | Windows / macOS (Word) | W1, W3 | Chưa test | |

## C10: Từ điển thuật ngữ

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| G1 | Thuật ngữ được dịch đúng (NFR-ACC-005, NT-04) | Tạo bộ có 10–20 thuật ngữ của dự án (vd 見積 → báo giá), chọn bộ khi tạo họp, đọc kịch bản có các từ đó | Bản dịch dùng đúng cách dịch đã nhập (mục tiêu 100%) |
| G2 | Sửa từ điển trong lúc họp (FR-GLO-008) | Đang họp, thêm thuật ngữ vào bộ đang dùng | Câu nói sau đó dùng thuật ngữ mới (phiên nhận dạng mở lại, mất ~1 giây) |
| G3 | Nhập / xuất Excel bằng Excel thật | Tải file mẫu, điền bằng Excel / LibreOffice, nhập; xuất rồi mở lại | Nhập đúng; dòng lỗi được liệt kê; file xuất mở được, đúng mẫu |
| G4 | Thêm từ đoạn bôi đen (FR-GLO-013) | Bôi đen một từ tiếng Nhật trong bản ghi, chuột phải → Thêm vào từ điển | Hộp thêm thuật ngữ có sẵn từ và ngôn ngữ |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E) | G3, G4 (logic) | Đạt | Nhập file 3 dòng lỗi báo đúng 3 dòng; xuất rồi nhập lại cùng dữ liệu |
| | Họp thật với Soniox | G1, G2 | Chưa test | Cần key Soniox, tính phí |

## C11: Cửa sổ nhỏ luôn nổi

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| S1 | Nổi trên Zoom toàn màn hình (Windows) | Đang họp, bật Cửa sổ nhỏ, mở Zoom / Teams toàn màn hình | Cửa sổ nhỏ vẫn nằm trên, chữ cập nhật |
| S2 | Như S1 trên macOS (cả Space toàn màn hình riêng) | Như S1 | Như S1 (mức `screen-saver`, hiện trên mọi Space) |
| S3 | Như S1 trên Linux (GNOME / KDE) | Như S1 | Như S1; ghi lại nếu trình quản lý cửa sổ chặn |
| S4 | Kéo, giãn cửa sổ | Kéo phần đầu, kéo góc | Di chuyển / giãn được, nút không bị kéo theo |
| S5 | Tắt cửa sổ nhỏ (FR-DSP-012) | Bấm "Mở lại cửa sổ lớn" | Cửa sổ chính hiện lại, cuộc họp chạy liên tục, không mất câu |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (E2E) | S5 (logic), luôn nổi | Đạt | Một cửa sổ `isAlwaysOnTop`; tắt thì cuộc họp vẫn Đang họp, số câu tăng tiếp |
| | Windows / macOS / Linux thật | S1–S4 | Chưa test | |

## C15: Kiểm tra thiết bị và khôi phục cuộc họp gián đoạn

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| K1 | Kết nối và tài khoản (FR-SYS-007) | Kiểm tra thiết bị → Kiểm tra; thử lại khi tắt Wi-Fi | Có mạng: 3 mục đúng; tắt mạng: "Không có mạng" / "Không kết nối được Soniox" |
| K2 | Thu thử + nhận dạng thử (FR-SYS-006) | Nói vài câu tiếng Việt / Nhật; thử "Âm thanh máy" khi phát video | Có mức âm, lời nhận dạng đúng; tự dừng sau 20 giây |
| K3 | Tắt đột ngột (FR-MEET-016) | Đang họp, tắt app bằng Task Manager / `kill -9` / rút nguồn máy, mở lại | Hộp "Có cuộc họp bị gián đoạn"; Tiếp tục thì ghi tiếp cùng cuộc họp, mất tối đa ~10 giây cuối |
| K4 | Kết thúc và lưu / Để sau | Như K3, chọn từng nút | Kết thúc → màn Memo; Để sau → cuộc họp ở Lịch sử với trạng thái Gián đoạn |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E, Fake) | K1–K4 (logic) | Đạt | E2E giết tiến trình bằng SIGKILL rồi mở lại |
| | Windows / macOS / Linux thật | K1–K4 | Chưa test | |

## C16: Đóng gói, cập nhật, gỡ cài đặt

Hướng dẫn cài từng hệ điều hành: [docs/install/](install/README.md). Phát hành: [docs/install/release.md](install/release.md).

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| B1 | Cài mới Windows 10 / 11 | Theo [install/windows.md](install/windows.md) | Cài được (qua SmartScreen), mở app, lối tắt "Dịch họp" |
| B2 | Cài mới macOS (arm64 và Intel nếu có) | Theo [install/macos.md](install/macos.md) | Mở được sau bước "Vẫn mở"; xin quyền micro / âm thanh hệ thống |
| B3 | Cài mới Ubuntu 22.04 / 24.04 bằng .deb và AppImage | Theo [install/linux.md](install/linux.md) | Chạy được; .deb kéo theo `pulseaudio-utils` |
| B4 | Cập nhật (AT-C16) | Phát hành v0.1.0, cài; phát hành v0.1.1; mở app v0.1.0 | Báo bản mới; Windows / Linux tải và khởi động lại thành v0.1.1; macOS mở trang tải; dữ liệu còn nguyên |
| B5 | Không cập nhật khi đang họp (FR-SYS-004) | Đang họp, vào Cài đặt bấm Tải / Khởi động lại | Báo phải kết thúc cuộc họp trước |
| B6 | Gỡ cài Windows hỏi xóa dữ liệu (FR-SYS-009) | Gỡ, chọn Có / Không | Có: mất `%APPDATA%\translate-app`; Không: cài lại thấy dữ liệu cũ |
| B7 | Xóa toàn bộ dữ liệu (macOS / Linux, TBD-13) | Cài đặt → Xóa toàn bộ dữ liệu | App khởi động lại như mới cài |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu 22.04 (AI chạy) | B3 (dựng + chạy bản đóng gói) | Đạt | `npm run dist:linux` ra AppImage 150 MB, deb 116 MB; chạy bản `linux-unpacked` bằng Playwright: mở được, CSDL mã hóa tạo ở `~/.config/translate-app`, nhận Claude Code thật. Chưa cài .deb vào hệ thống (cần sudo) |
| 2026-12-08 | Ubuntu, AI chạy tự động (unit + E2E, bộ cập nhật giả) | B4, B5 (logic) | Đạt | |
| 2026-12-08 | Ubuntu 22.04 + Docker `electronuserland/builder:wine` (AI chạy) | Dựng bộ cài Windows | Đạt | `npm run dist:win` ra `translate-app-0.1.0-win-x64.exe` 136 MB (NSIS), module SQLite `win32-x64.node` nằm ngoài asar. Chưa chạy thử trên Windows |
| | Windows / macOS (bộ cài từ GitHub Actions) | B1, B2, B4, B6 | Chưa test | Cần đẩy repo lên GitHub và tạo tag |

## C17: Kiểm thử phi chức năng

| Mã | Ca test | Cách làm | Kết quả mong đợi |
|---|---|---|---|
| N1 | Soak rút gọn (NFR-CAP-001) | `npm run soak` (Soniox / Claude giả, ~2.400 câu trong ~2 phút) | Đủ câu, giao diện phản hồi, memo tạo được, không câu nào "chưa kiểm tra" |
| N2 | Soak 4 giờ thật (NFR-CAP-001, PERF-002, PERF-004) | Phát lại bản ghi âm 4 giờ (hoặc họp thật dài) trên bản cài, mở Task Manager / Activity Monitor | Không treo; CPU trung bình ≤ 15%, RAM ≤ 600 MB; bản dịch vẫn ≤ 3 giây |
| N3 | Ma trận âm thanh (NFR-COMP-002) | Mỗi OS × Zoom / Teams / Google Meet (desktop và trình duyệt), nguồn "Âm thanh máy" | Có chữ và bản dịch |
| N4 | Độ chính xác (NFR-ACC-001..005) | Bộ mẫu họp thật (TBD-02), người biết hai ngôn ngữ chấm | ≥ 90% câu đúng ý sau kiểm tra; thuật ngữ đúng 100% |
| N5 | Kiểm tra theo ngữ cảnh kịp (NFR-PERF-005) | Họp thật 30 phút với Claude Code | ≥ 90% câu được kiểm tra trong 30 giây |
| N6 | Log không chứa nội dung / key (NFR-OBS-001) | Unit `nfr-audit.test.ts` + xem stderr khi họp thật | Chỉ có mã sự kiện |
| N7 | Chữ giao diện tiếng Việt (FR-SYS-008) | Unit `nfr-audit.test.ts` + xem từng màn | Không còn chữ cứng / tiếng Anh |

| Ngày | OS / máy | Ca | Kết quả | Ghi chú |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, AI chạy tự động | N6, N7 | Đạt | Tìm thấy và sửa 3 mã ngôn ngữ viết cứng ở màn Trước khi họp |
| 2026-12-08 | Ubuntu 22.04, bản chạy từ mã nguồn (AI chạy) | N1 | Đạt (RAM cần đo lại) | 2.400 câu trong 122 giây: đủ câu, cuộn về đầu 49 ms, memo 0,2 giây (Claude giả), 0 câu chưa kiểm tra. Tổng CPU mọi tiến trình ~5%. Tổng working set mọi tiến trình Electron 729 MB lúc mở → 872 MB lúc cuối (tăng đều, không thấy rò rỉ); con số này cộng trùng bộ nhớ dùng chung nên **chưa kết luận được NFR-PERF-004 (≤ 600 MB)**: đo lại ở N2 trên bản cài |

