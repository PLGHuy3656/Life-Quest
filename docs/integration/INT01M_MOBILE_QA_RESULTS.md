# Kết quả kiểm thử Mobile

| Lần chạy | Kết quả |
| --- | --- |
| `npm ci --no-audit --no-fund` với Node 24.21.0 / npm 11.19.0 | Thành công, 176 package. npm ghi cảnh báo esbuild postinstall. |
| `npm run build` | Chạy TypeScript và Vite. 1.608 module, cảnh báo JS bundle khoảng 1.012 kB. |
| Chromium gốc | 18 màn hình trong bộ chọn và Fox Snap, 19 ảnh. Đây là kiểm tra render, không phải 19 luồng nghiệp vụ. |
| Chromium portrait 640 px cao | 5/5 kích thước 320/360/390/412/430 px. Mỗi kích thước bấm dashboard → tin nhắn → lịch → tuần → công việc → sheet tạo, kiểm tra dock trong bounds và không chồng nút, sheet trong vùng hiển thị và document không cuộn ngang. Không có exception JS trong các lần chạy đạt. |
| Profile và thử đồ | 1/1 lượt Chromium đi từ Dashboard tới Profile, Wardrobe và tab Cửa hàng, có 2 ảnh minh chứng. |
| Tạo hoạt động trong preview | 4/4 lượt Chromium. Tạo Task, Habit và Quest từ sheet, tạo Habit từ Dashboard. Xác minh mục xuất hiện đúng tab; sheet được kiểm tra thêm qua localStorage. |
| Test framework | TV2 không khai báo lệnh lint, unit, component hay API test cho bundle này. Có 1 Java unit test và 1 Android instrumented test mẫu. Unit test Java mẫu đã chạy 1/1, đạt. Instrumented test chạy 0/1. |
| Android back, soft keyboard, real safe-area, quyền camera, picker | Chưa chạy trên Android. Chromium không thay được phép thử WebView/native. |
| Primary đọc an toàn | `GET /health` 200, DB connected; `GET /users/me` không token 401; Web, pgAdmin và NiFi 200. Không dùng Primary cho QA ghi. |

Ảnh sau chỉnh sửa ở [preview](evidence/INT01M/preview), ảnh ban đầu ở [original](evidence/INT01M/original). Kết quả layout chỉ bao phủ các assertions và route nêu trong bảng. Một lỗi locator trên lượt đo đầu do badge đứng trước tên accessible của tab; đã sửa và chạy lại.

## Hành trình với dữ liệu Backend

**0/16** hành trình A–P được xác minh end-to-end. A–B đăng nhập và khôi phục phiên, C–H Task/proof/thưởng/Habit/Quest/lịch, I–J Social ảnh và Messenger hai tài khoản, K–L Profile và Album/proof, M–O mua Coin/Inventory/equip, P thông báo in-app đều chưa chạy. Bundle hiện là preview không kết nối API nghiệp vụ. Track Mobile không khởi động Backend QA hoặc ghi vào dữ liệu QA của track khác. Việc nối ổn định và kiểm tra dữ liệu thật còn mở. Những phần Challenge/assignment phụ thuộc phát hành được ghi riêng trong [handoff Backend](INT01M_PENDING_BACKEND_CONTRACTS.md).

Để duyệt **giao diện preview** trên máy phát triển, từ `UI mobile demo` chạy `npm ci`, rồi `npm run dev -- --host 127.0.0.1 --port 45591 --strictPort`. Mở [preview local](http://127.0.0.1:45591). Trình duyệt desktop có bộ chọn màn hình; bật viewport phone để dùng điều hướng thật của preview. Form dùng dữ liệu thử. Đánh giá màu, chữ, bố cục và ưu tiên màn hình thiếu qua các ảnh và [handoff](INT01M_RESPONSIVE_DESIGN_HANDOFF.md). Duyệt Android và nghiệm thu Mobile cần một checkpoint sau.

## Xác minh khi đóng băng

Preview loopback trả HTTP 200. 19 ảnh gốc và 7 ảnh preview vẫn được track. Bản debug hiện có đã build và xác minh chữ ký ở lượt trước. Đối chiếu SHA-256 giữ nguyên APK và bản sao lưu. Không chạy lại Gradle hay bộ kiểm thử nặng. Kết quả chạy trước đây có giá trị trong phạm vi từng lần chạy.

APK dùng dữ liệu mô phỏng. Chưa cài, chưa xác minh chạy trên điện thoại hoặc emulator, chưa nghiệm thu các hành trình Backend. Các mục này được hoãn. [Báo cáo APK](INT01M_APK_BUILD_REPORT.md) · [Báo cáo đóng băng](INT01M_MOBILE_DEVELOPMENT_FREEZE_REPORT.md)
