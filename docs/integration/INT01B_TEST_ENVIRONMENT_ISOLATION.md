# INT-01B — Cách ly môi trường kiểm thử

Hai test Node cũ có `docker compose exec` hardcode stack demo. Nhiều spec cũ có mặc định API cổng 3000/3005 và đường dẫn ảnh báo cáo trong workspace. Ngoài Playwright webServer, không tìm thấy global setup/teardown legacy hay client DB khác trong tập test áp dụng. Vite dev vẫn có default cho chế độ phát triển thường, nhưng Playwright live ghi đè bằng origin đã kiểm; không dùng fallback này.

## Cơ chế fail-closed

- `backend/tests/support/liveIsolation.mjs` yêu cầu nonce 32 ký tự hex, API loopback cổng cao và đường dẫn `/api/v1`. DB cũng phải loopback cổng cao, tên `int01b_<8 hex>`, không chấp nhận query options thay schema. Kết nối kiểm `current_database()` và nonce trong `test_guard.identity`.
- `disposableServer.mjs` kiểm DB trước khi import ứng dụng build. Endpoint chỉ tồn tại trong test wrapper, yêu cầu nonce và trả identity sau khi kiểm lại DB. Node test chạy kiểm tra trước mutation. Direct reward fixture dùng client vừa attested, SQL parameterized và yêu cầu đúng một row. Notification dedupe dùng chính backend build kết nối DB attested, không gọi Docker demo.
- `playwright.live.config.ts` chỉ chấp nhận API được khai báo, dùng proxy tới origin này và giữ API client ở đường dẫn tương đối. Global setup so sánh cả proof trực tiếp, DB và proof đi qua proxy. Context chặn HTTP(S) ngoài origin kiểm thử và service worker. Spec dùng API base đã validate; ảnh và output đặt dưới temp. Context thứ hai ở test Friends cũng chặn origin ngoài.
- Server test không khởi chạy cron tự động. Job/reliability hiện có được kiểm qua test thích hợp. Cấu hình không có teardown tác động dữ liệu demo.

## Lần chạy hiện tại

`lifequest-int01b-609c1bf4` là container PostgreSQL 18 tmpfs mới, bind loopback `57446`, DB `int01b_609c1bf4`. API wrapper dùng `127.0.0.1:45411`, proxy dùng `127.0.0.1:5175`. DB nhận 13 migration đã có. Schema test_guard chỉ được tạo trong DB disposable. Không lưu nonce hoặc JWT vào báo cáo.

Attestation hợp lệ đạt. Năm kiểm tra âm đạt: thiếu URL, URL cổng demo, sai tên DB, nonce sai trên HTTP và nonce sai trong kiểm DB. Cổng demo bị loại khi phân tích URL, trước khi gửi request. Thư mục backup không chứa credential, database hoặc token.

Quy trình lặp lại: tạo container PostgreSQL tạm bind random loopback, chọn hậu tố ngẫu nhiên cho tên DB; tạo schema/table marker trực tiếp trong container mới và chèn nonce dùng một lần; kiểm tên và marker qua kết nối loopback rồi deploy migration hiện có chỉ vào DB đó; build backend trong thư mục tạm; chạy wrapper với `DATABASE_URL`, `LQ_TEST_API`, `LQ_TEST_NONCE` và secret test. Dùng cùng env cho Node và Playwright. Chỉ dừng container đã tạo cho lần thử.

Playwright --list với cấu hình trỏ cổng demo cũng trả exit 1 ngay khi load config, trước khi khởi Vite hoặc gửi request.

Bản kiểm thử đầu phát hiện UI tải CSS font từ Google. Harness sau đó trả CSS rỗng cho đúng yêu cầu GET stylesheet này ngay trong Playwright. Không gửi request ra ngoài, và vẫn chặn mọi HTTP(S) origin ngoài origin test.
