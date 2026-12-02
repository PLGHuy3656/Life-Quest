# Minh chứng cho chương 5–7

- Chương 5: [Kiến trúc và môi trường](INT01M_MOBILE_SOURCE_AUDIT.md), [lịch sử LGH206](INT01M_CONTRIBUTOR_REUSE_AND_ANCESTRY.md) và [ma trận API](INT01M_API_COMPATIBILITY_MATRIX.md). Phân biệt React chạy trong Android WebView và Backend Express đã công bố. Session an toàn, client Socket.IO và dữ liệu media riêng tư mới được đối chiếu hợp đồng.
- Chương 6: [19 ảnh nguyên bản](evidence/INT01M/original), [ma trận màn hình](INT01M_MOBILE_SCREEN_MATRIX.md) và [các chỉnh sửa preview](INT01M_MOBILE_UI_REPORT.md). Screenshot Chromium minh họa bố cục, điều hướng và fixture.
- Chương 7: [Kiểm thử](INT01M_MOBILE_QA_RESULTS.md), [build Android](INT01M_APK_BUILD_REPORT.md), [các hợp đồng đang chờ](INT01M_PENDING_BACKEND_CONTRACTS.md). Phạm vi được chứng thực phải theo kết quả từng lần chạy.

## Cách trình bày phạm vi trong báo cáo

- **Chương 5:** Web là sản phẩm chính. Mobile là nguyên mẫu Android sử dụng React, TypeScript, Vite và Capacitor. Mô tả ranh giới của lớp WebView và dữ liệu mô phỏng. Tích hợp nghiệp vụ Backend còn dang dở.
- **Chương 6:** Dùng ảnh gốc và ảnh sau chỉnh sửa để minh họa điều hướng, bố cục và hoạt ảnh Fox. Ghi nhận đúng phạm vi các màn hình hiện hữu và các màn hình còn thiếu.
- **Chương 7:** Ghi nhận build APK debug và kết quả kiểm tra trên Chromium. Cài đặt, chạy trên Android và nghiệm thu luồng Backend vẫn chưa được xác minh.

Trạng thái chính thức là **IN DEVELOPMENT — FUNCTIONAL UI PROTOTYPE**. [Báo cáo đóng băng](INT01M_MOBILE_DEVELOPMENT_FREEZE_REPORT.md)
