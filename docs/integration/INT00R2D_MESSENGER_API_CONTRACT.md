# INT00R2D MESSENGER API CONTRACT

INT-01J dự kiến REST xác thực cho direct/group, messages, read và membership. PostgreSQL là nguồn lịch sử và unread. Socket báo sự kiện sau commit, reconnect phục hồi bằng REST cursor. Message cần idempotency key và constraint. Attachment dùng Media service hiện có và ACL. Group invite/leave/remove kiểm role, membership, block và thu hồi room. NiFi độc lập.
