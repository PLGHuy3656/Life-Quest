# Giao diện TV2 và các sửa đổi

19 ảnh [gốc](evidence/INT01M/original) được chụp từ source TV2 trước sửa đổi. 18 màn hình được mở qua danh sách của trình mô phỏng desktop và Fox Snap mở bằng nút cạnh màn hình. Ảnh thu bằng Chromium, phần khung khoảng 395 px, chứa dữ liệu mẫu. UI gốc có cá tính rõ qua Fox Room, dock nổi, thẻ kem/cam, thao tác vuốt và phụ kiện 3D. Chủ dự án chưa duyệt thiết kế.

- Thêm nhãn xem trước ở phần đầu app, bỏ tuyên bố các màn hình đã hoàn chỉnh, bỏ tài khoản/mật khẩu điền sẵn ở Login. Login và Register vẫn là mô phỏng.
- Dock thu theo chiều rộng để các nút và nút tạo có chỗ trên điện thoại hẹp. Calendar cuộn được và content chừa inset điều hướng dưới. Sheet tạo mới có vùng cuộn riêng. Viewport cho phép phóng to.
- Sheet và quick composer phân loại Task, Habit và Quest đúng danh sách preview.
- Fox Snap đóng camera stream khi ẩn và loại nút ẩn khỏi thứ tự focus. Vuốt ngang tránh tranh điều khiển với nút, form và dialog tạo mới.
- Bản preview đóng gói không đăng ký OTA TV2, không yêu cầu quyền thông báo Android và bỏ cờ mixed content/WebView debugging bật toàn cục. Vite mặc định chỉ bind loopback.
- Các trang detail mẫu, lịch mẫu và phần thưởng cục bộ vẫn cần thay bằng dữ liệu thật. Xem [kiểm thử](INT01M_MOBILE_QA_RESULTS.md) và [handoff thiết kế](INT01M_RESPONSIVE_DESIGN_HANDOFF.md).
