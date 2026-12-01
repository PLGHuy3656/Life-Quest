# INT-00R.3 — Shared file manifest

Audit và hợp đồng trong checkpoint này không thay schema.prisma, migrations, package/lock, compose dùng chung, auth middleware, bootstrap, route registration hoặc Social. `docker-compose.codex-qa.yml` tồn tại sẵn ở worktree và giữ nguyên. INT-01E dự kiến cần phối hợp schema/migration cho outbox, bootstrap worker và API contract; chỉ xác định nhu cầu, chưa thực hiện.

Continuation bổ sung riêng `infra/nifi-poc` và docs Track B. Compose dùng project/network/volume mới, không sửa các file Compose chung. Các processor và script restart chưa được xác minh với NiFi runtime.
