# LifeQuest Notification V2 — Thiết kế pipeline NiFi

**Mục tiêu import:** Flow Definition tên `lifequest-notification-v1` trên Apache NiFi Standard **2.13.0**. Container `apache/nifi:2.13.0@sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672`. Manifest index đã đối chiếu registry. Checkpoint này giao đặc tả có bindings, relationships và test import, chưa xuất JSON NiFi hoặc tuyên bố đã import. INT-01E.2 sẽ lưu flow definition được NiFi export, schema và parameter context mẫu trong Git, không chứa secret.

```mermaid
flowchart LR
  I["PG-01 Ingestion"] --> V["PG-02 Validation"]
  V --> P["PG-03 Backend policy"]
  P --> R["PG-04 Route"]
  R --> T["PG-05 Transform"]
  T --> D["PG-06 Dispatch"]
  D --> K["PG-07 Tracking/ack"]
  D --> X["PG-08 Retry/DLQ"]
  V --> X
  P --> X
  X --> D
  X --> K
```

| PG | Processor hoặc controller service | Hợp đồng và quan hệ |
| --- | --- | --- |
| PG-01 | ListenHTTP với SSL context và client auth bắt buộc | POST một envelope, chỉ relay identity, giới hạn request; HTTP success là nhận queue, relay giữ trạng thái submitted với deadline. |
| PG-02 | RouteOnAttribute, ValidateRecord, JsonTreeReader/JsonRecordSetWriter, EvaluateJsonPath | Kiểm size, JSON bao một record và schema version; valid sang policy, invalid/failure đi quarantine đã rút gọn. Schema reader và schema version pin cùng flow. |
| PG-03 | InvokeHTTP | Backend `POST /internal/notification/v1/policy`, gửi eventId/version/correlation. Backend tra envelope và authoritative state, trả opaque approved delivery references hoặc suppressed. |
| PG-04 | EvaluateJsonPath, RouteOnAttribute | Các channel từ Backend mới được route. Suppressed/expired sang tracking. Empty/unknown channel vào DLQ hoặc suppressed theo reason code. |
| PG-05 | UpdateRecord, UpdateAttribute | Chỉ trường hợp đồng dispatch gồm eventId, deliveryId, channel, version. Không ghi token hay nội dung riêng vào provenance. |
| PG-06 | InvokeHTTP | Backend `POST /internal/notification/v1/dispatch`; 2xx receipt (duplicate cũng có receipt cũ), 429/5xx/timeout retry; auth/schema sai đi terminal với alarm. Backend re-check quyền. Không gọi FCM trực tiếp. |
| PG-07 | InvokeHTTP | `POST /internal/notification/v1/result` ghi kết quả theo eventId và fenced attempt. Backend reconcile từng delivery; chỉ đóng event khi các channel terminal. |
| PG-08 | RetryFlowFile hoặc retry theo relationship trên bản pin, RouteOnAttribute, InvokeHTTP | Bounded retries; 429 tôn trọng Retry-After. Quá hạn ghi reason/attempt/correlation đã rút gọn vào DLQ Backend, không replay tự động. Retry hỏng callback riêng, tránh gọi gửi lại nếu receipt còn hiệu lực. |

Relay xử lý gửi lại khi mất handoff/ACK hoặc NiFi outage. NiFi thử ngắn theo channel, đề xuất 3 lần với backoff có jitter và upper bound. Backend giữ retry deadline tổng, trạng thái terminal và chống chạy song song. Sau sự cố, operator replay theo eventId qua endpoint có RBAC, kiểm expiry và quyền hiện tại. Nếu provider gửi thành công nhưng response mất, delivery có thể lặp; client dedup bằng notificationId.

Parameter names đề xuất gồm `backendBaseUrl`, `ingestPort`, `schemaVersion`, `queueObjectLimit`, `queueByteLimit`, `retryLimit`, `tlsContext`, `backendServiceCredential`; secret parameter bind tại runtime. Kiểm tra import đúng component bundle/version, processor validate không còn relationship rơi, schema service có sẵn, test invalid/duplicate/restart/DLQ trước khi start. Lưu version flow, schema, digest và hướng dẫn rollback. Bản pin cần smoke-test RetryFlowFile, ListenHTTP và controller service cùng phiên bản, vì một số trang component hiện dẫn bản trước.

Tài liệu: [Apache NiFi download](https://nifi.apache.org/download/), [User Guide](https://nifi.apache.org/nifi-docs/user-guide.html), [ListenHTTP](https://nifi.apache.org/components/org.apache.nifi.processors.standard.ListenHTTP/), [ValidateRecord](https://nifi.apache.org/components/org.apache.nifi.processors.standard.ValidateRecord/), [InvokeHTTP](https://nifi.apache.org/components/org.apache.nifi.processors.standard.InvokeHTTP/), [RetryFlowFile](https://nifi.apache.org/components/org.apache.nifi.processors.standard.RetryFlowFile/).
