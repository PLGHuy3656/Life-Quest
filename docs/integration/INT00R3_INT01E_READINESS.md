# INT-00R.3 — INT-01E readiness

Chưa đủ điều kiện triển khai Notification V2. Cần hoàn thành PoC NiFi cách ly, importable flow, xác thực service, queue/restart/recreate, retry/DLQ và idempotency, sau đó review bình thường contributor branch và regression. Cổng runtime đang chờ exclusive heavy QA slot do host chỉ còn khoảng 865 MiB RAM khi kiểm.

Trình tự INT-01E đề xuất gồm outbox schema được duyệt và thử upgrade, ghi event trong domain transaction, claim/lease và consumer idempotent, tích hợp NiFi, giữ REST V1 và read/unread, rồi xác thực Socket.IO cùng REST recovery. FCM/APNs giữ ngoài phạm vi.
