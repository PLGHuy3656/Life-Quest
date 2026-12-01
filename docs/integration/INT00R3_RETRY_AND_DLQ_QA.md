# INT-00R.3 — Retry và DLQ

RUNTIME_UNVERIFIED. Flow draft nối lỗi socket/5xx vào RetryFlowFile với 3 retries và penalization, 4xx và retry exhausted đến DLQ. Cần xác minh chính xác relationship/property sau import, đo khoảng chờ, kiểm 429 vì InvokeHTTP xếp 4xx vào No Retry, xác minh PutFile failure và replay idempotent. 429 cần phân loại riêng trước khi dùng trong production. Không có tuyên bố delivery hoặc retry thành công.
