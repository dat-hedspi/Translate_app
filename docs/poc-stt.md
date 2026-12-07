# PoC nhận dạng giọng nói (C02)

> Ngày: 2026-12-07 · Liên quan: ADR-003, ADR-004 ([architecture.md](architecture.md)), USER-P4-7 ([srs.md](srs.md) v1.3), NT-02
> Trạng thái: **đã chọn nhà cung cấp (Soniox); `--probe` đạt (2026-12-07); chưa có số đo độ chính xác.** Số đo cần bộ mẫu thật (mục 4).

## 1. Kết luận

- **Chọn Soniox** (`stt-rt-v6`, WebSocket realtime) cho cả nhận dạng giọng nói và dịch trong cùng một luồng. Người dùng chốt ngày 2026-12-07 (USER-P4-7).
- **Loại Azure AI Speech.** Gói miễn phí F0 không đáp ứng hai yêu cầu Must:
  - chế độ "Cả hai" (FR-AUD-003) cần 2 phiên cùng lúc, F0 chỉ cho 1;
  - phân biệt người nói realtime (FR-SPK-001): F0 ghi "Not applicable".
  
  Lên gói S0 thì phân biệt người nói tính phí riêng theo giờ, và vẫn phải gọi thêm một dịch vụ dịch.
- Kết luận trên **dựa trên tài liệu chính thức, chưa có số đo độ chính xác.** NT-02 chốt sau khi chạy `eval-stt` trên bộ mẫu (mục 4). Nếu Soniox không đạt ngưỡng thì ghi số đo vào đây và quyết định lại. Adapter `SttProvider` cho phép đổi nhà cung cấp.

## 2. So sánh (tài liệu chính thức, đọc ngày 2026-12-07)

| Tiêu chí (ADR-003) | Azure AI Speech | Soniox |
|---|---|---|
| Tiếng Việt, Nhật, Anh; streaming; câu tạm | Có | Có (transcription "available in every supported language") |
| Nhận diện ngôn ngữ liên tục (FR-TRN-009) | Có, tối đa 10 ngôn ngữ, chế độ `Continuous` | Có, theo từng token; nhãn realtime có thể được sửa lại |
| Phân biệt người nói realtime (FR-SPK-001) | Qua `ConversationTranscriber`. Bảng giới hạn: F0 "Not applicable", S0 240 phút/phiên | Có, tối đa 15 người/phiên. Tài liệu ghi realtime kém chính xác hơn batch, và bật endpoint detection làm giảm độ chính xác |
| Số phiên realtime đồng thời | F0: **1, không nâng được**; S0: 100 | 10 (xin nâng trong Console) |
| Custom vocabulary (FR-TRN-008) | Phrase list | `context.terms`, `context.translation_terms` (tối đa 8.000 token) |
| Dịch trong cùng luồng | Có `TranslationRecognizer` nhưng không kèm nhãn người nói (theo trả lời trên Microsoft Q&A, chưa thấy tài liệu chính thức) | Có: `one_way` / `two_way` theo một cặp ngôn ngữ; ngôn ngữ thứ ba chỉ được ghi lời gốc |
| Độ tin cậy (FR-TRN-013) | `NBest[0].Confidence` (định dạng Detailed) | `confidence` 0..1 trên từng token |
| Không huấn luyện bằng dữ liệu khách (CON-03) | "Microsoft does not use customer data to improve its Speech models" | "your audio and transcripts are never used to improve Soniox models or services" |
| Lưu dữ liệu | Realtime: "no data is stored at rest"; ghi log âm thanh tắt sẵn | Realtime: không lưu; "Logs never contain raw audio or transcript content" |
| Giá | F0: 5 giờ âm thanh/tháng miễn phí. Giá S0 và phí phân biệt người nói: trang giá không hiện số khi tra | $0,12/giờ (đã gồm người nói, ngôn ngữ). Dịch tính theo token chữ đầu ra, BA ước tính ~$0,06/giờ (trang giá tự mâu thuẫn). Nạp tiền trước, không phí tháng |
| Giới hạn khác | — | Tối đa 300 phút âm thanh mỗi luồng; tối đa ~2 MB mỗi tin |

**Nguồn:**
- Azure:
  - [Data and privacy for Speech to text](https://learn.microsoft.com/en-us/legal/cognitive-services/speech-service/speech-to-text/data-privacy-security)
  - [Speech encryption of data at rest](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-encryption-of-data-at-rest)
  - [Audio and transcription logging](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/logging-audio-transcription)
  - [Quotas and limits](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits)
  - [Language identification](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-identification)
  - [Configure LID and diarization](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/configure-language-identification-diarization)
  - [Speech pricing](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/)
  - [Microsoft Q&A về speaker ID trong speech translation](https://learn.microsoft.com/en-us/answers/questions/1654426/how-to-get-speaker-identification-in-speech-transl)
- Soniox:
  - [Pricing](https://soniox.com/pricing)
  - [WebSocket API](https://docs.soniox.com/stt/api-reference/websocket-api)
  - [Real-time translation](https://docs.soniox.com/translation/stt-translation)
  - [Speaker diarization](https://docs.soniox.com/stt/concepts/speaker-diarization)
  - [Language identification](https://docs.soniox.com/stt/concepts/language-identification)
  - [Context](https://docs.soniox.com/stt/concepts/context)
  - [Limits and quotas](https://docs.soniox.com/stt/rt/limits-and-quotas)
  - [Security and privacy](https://docs.soniox.com/security-and-privacy)
  - [Models](https://docs.soniox.com/stt/models)

## 3. Những gì đã làm ở C02

- `SttProvider` (interface), `FakeSttProvider` (kịch bản JSON), `SonioxSttProvider` + `SonioxSegmenter` trong `src/main/providers/stt/`. Có unit test với socket giả, không gọi mạng.
- `scripts/eval-stt.ts`: CER (tiếng Nhật) / WER (tiếng Việt, Anh), độ chính xác người nói (ghép nhãn tốt nhất), nhận đúng ngôn ngữ, độ trễ chữ đầu tiên (p50 / p90 / tỉ lệ ≤ 1,5 giây), độ tin cậy trung bình.
- `scripts/make-stt-sample.ts`: ghép các đoạn ghi âm ngắn (mỗi đoạn một người nói) thành một hội thoại mẫu kèm thời gian chuẩn.
- Đã tự kiểm tra script bằng provider giả: các chỉ số khớp kết quả tính tay.
- Adapter Azure viết thử theo typings SDK 1.53 rồi bỏ, vì người dùng đã chọn Soniox và adapter này chưa từng chạy với key thật.

## 4. Cách chạy đo (cần người dùng)

1. Tạo tài khoản tại console.soniox.com, nạp một ít tiền ($5 là thừa cho PoC: 1 giờ âm thanh ~$0,18), tạo API key.
2. Thử key và chế độ "Cả hai" (tốn ~6 giây âm thanh):
   ```
   SONIOX_API_KEY=... npm run eval:stt -- --probe
   ```
3. Chuẩn bị bộ mẫu trong `tests/fixtures/stt/` (thư mục này đã gitignore, không lên git):
   - Cách nhanh: thu từng câu ngắn bằng màn hình "Kiểm tra âm thanh (tạm)" của app (nút Ghi thử 10 giây), hoặc bằng điện thoại. Mỗi đoạn một người nói, ghi lại đúng câu đã nói. Sau đó viết `manifest.json` rồi ghép:
     ```
     npm run make:stt-sample -- tests/fixtures/stt/clips/manifest.json tests/fixtures/stt/hoithoai1
     ```
   - Theo TBD-02: Nhật ↔ Việt và Anh ↔ Việt, mỗi chiều ≥ 200 câu cho chỉ tiêu chính thức. Cho PoC, khoảng 20–30 câu mỗi chiều, 2–3 người nói là đủ để thấy xu hướng.
4. Đo:
   ```
   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt
   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt --translate      # ghi lại token dịch cho C03
   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt --no-endpoint    # so độ chính xác người nói
   ```
5. Chép bảng tổng hợp vào mục 5.

## 5. Số đo (NT-02)

Ngưỡng (TBD-04, NFR-ACC-003, NFR-ACC-004, NFR-PERF-001):
- tiếng Nhật: CER ≤ 10%;
- tiếng Anh: WER ≤ 10%;
- tiếng Việt: WER ≤ 15%;
- người nói đúng ≥ 85% câu;
- chữ tạm đầu tiên ≤ 1,5 giây.

| Ngày | Cấu hình | ja CER | en WER | vi WER | Người nói đúng | Ngôn ngữ đúng | Trễ p50 / p90 | Kết luận |
|---|---|---|---|---|---|---|---|---|
| | Soniox, endpoint bật | chưa có | chưa có | chưa có | chưa có | chưa có | chưa có | |
| | Soniox, endpoint tắt | chưa có | chưa có | chưa có | chưa có | chưa có | chưa có | |
| 2026-12-07 | `--probe`: key + 1 phiên vi-VN/ja-JP + 2 phiên đồng thời | — | — | — | — | — | — | **Đạt**: key hợp lệ, 2 phiên đồng thời không bị từ chối (chế độ "Cả hai" khả thi). Probe chỉ gửi im lặng nên không đo độ chính xác |
