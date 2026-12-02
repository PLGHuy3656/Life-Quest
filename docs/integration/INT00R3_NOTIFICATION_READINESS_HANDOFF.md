# INT-00R.3 — Notification readiness

Owner chấp thuận hướng kiến trúc để tiếp tục thiết kế. Hạ tầng, schema và cutover cần duyệt riêng. PostgreSQL giữ lịch sử/read state; transactional outbox và NiFi phục vụ orchestration; Socket.IO chỉ reuse sau kiểm quyền phòng và thu hồi phiên; FCM dùng cho Android và iOS/APNs; REST và foreground polling phục hồi dữ liệu. Redis chỉ cân nhắc khi có nhu cầu scale.

NiFi Standard 2.13.0 đã được đối chiếu với Apache và OCI image index `sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672`, có linux/amd64 và linux/arm64. Thiết kế đã đối chiếu danh mục processor, còn phải import smoke-test đúng image pin cho ListenHTTP, ValidateRecord, InvokeHTTP, RetryFlowFile và các controller service. Deliverable thực thi phải là flow export versioned có thể import vào image pin, schema/parameter context không chứa secret, và kết quả restart/replay. Giữ một producer theo từng event type.

INT-01B không khởi chạy NiFi, không thêm migration và không gửi FCM. Giai đoạn sau theo [kiến trúc Notification V2](LIFEQUEST_NOTIFICATION_V2_ARCHITECTURE.md) và [thiết kế NiFi](LIFEQUEST_NIFI_PIPELINE_DESIGN.md).

Danh mục Apache xác nhận đúng bản 2.13.0 cho [ListenHTTP](https://nifi.apache.org/components/org.apache.nifi.processors.standard.ListenHTTP/), [InvokeHTTP](https://nifi.apache.org/components/org.apache.nifi.processors.standard.InvokeHTTP/), [ValidateRecord](https://nifi.apache.org/components/org.apache.nifi.processors.standard.ValidateRecord/) và [RetryFlowFile](https://nifi.apache.org/components/org.apache.nifi.processors.standard.RetryFlowFile/). Đây là bằng chứng tương thích phiên bản tài liệu và image có manifest. Deserialization của flow, cấu hình controller service và kiểm restart vẫn là gate của INT-00R.3/INT-01E.
