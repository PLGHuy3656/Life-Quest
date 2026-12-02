# Kiểm toán nguồn Mobile TV2

Ngày kiểm tra 02/12/2026. Nguồn tích hợp là [PR #32](https://github.com/PLGHuy3656/Life-Quest/pull/32), thư mục `UI mobile demo/`. Bản Android dùng Capacitor 9 và Android WebView để chạy React 18, TypeScript 5 và Vite 5. Điểm vào là `index.html → src/main.tsx → src/App.tsx`. npm và `package-lock.json` quản lý phụ thuộc. Gradle Wrapper 9.8.2, AGP 9.4.1, min API 26, compile/target API 37. Activity đặt hướng dọc.

App giữ màn hình bằng React state, dock bốn tab và cử chỉ vuốt ngang. `questStore.tsx` dùng Context và localStorage cho dữ liệu mô phỏng. Bản được chọn không có client REST nghiệp vụ, lưu phiên bảo mật hay Socket.IO. Fox Snap có browser media capture; tài sản tĩnh gồm WebP, SVG và GLB dùng Three.js. Cấu hình gốc có OTA tải gói giao diện từ GitHub Release. Bản tích hợp xem trước tải gói đóng trong app.

Primary API trả 200 và báo DB connected; Web trả 200. Docker đang chạy Backend image `lifequest-primary-backend:merge04`, Web, Postgres, pgAdmin và NiFi. Ảnh runtime không đủ để xác định SHA nguồn của image. Published develop có 23 thư mục migration chứa `migration.sql`. Cây local Primary có 17 thư mục migration khi kiểm tra. Truy vấn SELECT trên bảng _prisma_migrations của Primary xác nhận 24 dòng và cả 24 hoàn tất, không rollback. So tên migration, Primary có thêm 20261202200000_int01e_transactional_outbox_notification_v2 so với published develop. Đã dùng [ma trận tuân thủ SRS](INT00R_SRS_COMPLIANCE_MATRIX.md) và route tại published develop làm mốc đối chiếu.

Host có khoảng 1,06–1,11 triệu KiB RAM trống trong các lần đo trên tổng khoảng 13,8 GiB, CPU mẫu 0%, NiFi 1,123 GiB, Antigravity đang chạy. Không thấy tiến trình emulator, ADB hoặc Gradle lúc kiểm kê. Đã dùng lại Chromium và npm trên máy, giữ dịch vụ Primary hoạt động.

Trong lượt build Android giới hạn 1 worker, RAM trống thấp nhất quan sát được là 481.724 KiB và Gradle daemon khoảng 558 MiB working set ở cùng lần đo. Docker thấy Postgres của một QA khác đang chạy trong lượt đo sau; track Mobile không khởi động, dừng hoặc dùng DB đó.

## Trạng thái đóng băng

**IN DEVELOPMENT — FUNCTIONAL UI PROTOTYPE.** Source Mobile tại `UI mobile demo/` được giữ nguyên từ `c6182422a55f9ae344c64fc8b2c720b767aec9bb`. localhost cổng 45591 phục vụ Web Preview của source này. Khi cài APK, Capacitor chạy cùng bundle trong Android WebView. Banner “Bản xem trước · Dữ liệu mô phỏng” đã hiển thị trong ứng dụng.

Hai nhánh TV2 của PR #27 và #32 nằm trong ancestry qua merge thường `38371af`, giữ 49 commit LGH206. Nhánh TV2 `feature/demo-mobile-ui` chứa một commit prototype độc lập và vẫn được bảo toàn trên remote. Web là sản phẩm chính. Xem [báo cáo đóng băng](INT01M_MOBILE_DEVELOPMENT_FREEZE_REPORT.md) để biết phạm vi và trình tự tích hợp.
