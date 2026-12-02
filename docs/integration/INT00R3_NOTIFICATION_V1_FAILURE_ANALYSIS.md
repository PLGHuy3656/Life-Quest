# INT-00R.3 — Notification V1 và cửa sổ mất event

Baseline `1d44c48` có PostgreSQL Notification/readAt, API xác thực, user preference, frontend polling và EventBus in-process. Friends ghi transaction trước khi emit `friend.request` hoặc `friend.accepted`. Social emit reaction/comment sau mutation. Listener async gọi notifyUser và bắt lỗi để không làm hỏng mutation. Do emit trong bộ nhớ sau commit, tiến trình dừng giữa commit và emit hoặc listener thất bại có thể làm mất notification. Heart deduction commit rồi gọi notifyUser trực tiếp cũng có cửa sổ tương tự.

Đối với các sự kiện dùng dedupeSince, repository dùng advisory transaction lock theo user/type và tìm notification trong cửa sổ thời gian. Đây là dedupe theo cửa sổ cho các call có opt-in, chưa là receipt idempotency cho mọi occurrence. Việc gửi lại event không có dedupeSince có thể tạo duplicate. Cron có xử lý và điều kiện riêng, không suy ra đảm bảo giao hàng toàn cục.

Chuyển đổi sang outbox phải giữ API V1 và read/unread, chặn tạo hai notification khi V1 listener và V2 cùng xử lý, đồng thời cho phép rollback. Cần thiết kế một điểm materialize idempotent trước khi chuyển producer.
