# MERGE01 — Đề xuất slice đầu tiên vào develop

**LOCAL_ONLY. Đề xuất đã soạn để Owner duyệt; chưa có branch ứng viên hoặc PR.** Source workspace HEAD `73f947ed7988f70852d00483750554ef979e64a9` có phần lớn implementation ở working tree và index. Target `origin/develop@e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` là merge-base của hai HEAD. `origin/main@eebb91325ea724f458979db9f6618cbe275d1d2f` dành cho phát hành sau. Source Friends contributor `api_fe_be@5e21e2a` và source Social mới nằm ở ledger.

## Slice và điều kiện

1. Sau phê duyệt, dựng branch review sạch từ exact develop SHA. Lập danh sách tệp theo Auth/session, Profile, Friends gồm ba API, Notification V1 và test isolation. Kiểm dependency tuyến app/server/jobs, API auth, settings, Prisma fields của session/profile, notification DTO, hooks, package lock và cấu hình build. Snapshot local có built output, screenshots và các thay đổi công việc/Habit đang trộn cần loại khỏi commit slice qua review.
2. Kiểm migration 25–26/11 trước PR. Disposable candidate hiện dùng bản delta local. Develop sạch có DDL trùng. Chưa đủ căn cứ sửa lịch sử đã áp dụng hoặc yêu cầu upgrade dữ liệu thật. Ghi checksum lineage ở DB đại diện và chạy upgrade trên clone an toàn rồi quyết định theo DB owner. Điều kiện độc lập của slice là xác minh các dependency schema và native runtime trên branch sạch.
3. Friends có port thủ công từ `api_fe_be`. Gắn provenance SHA và hunk khi commit ứng viên. Merge toàn ref API ngay sẽ nhập migration/archive, Media và thay đổi UI ngoài slice. Port slice không làm tổ tiên API reachable. Chỉ khi branch nguồn và dependencies được review đầy đủ mới đưa ancestry gốc vào qua normal merge, dùng quyết định xung đột từng tệp và kiểm `--is-ancestor`. Social có merge-base cũ và block Media/Socket nên chờ slice riêng. FE freeze gốc đã reachable qua develop; kiểm lại exact ref khi chuẩn bị.
4. Gate QA trên branch sạch: happy path và account isolation Profile/Friends/Notification, 13 migration hiện được chọn, drift, full suites và Fox SHA. Duyệt diff với checklist secret, drop accidental generated outputs, route exposure và original ancestry. Không gắn nhãn đã mở PR khi chưa có PR.
5. Rollback nếu chưa merge bằng bỏ ứng viên local có bản sao; sau merge dùng revert theo commit/slice và tắt feature khi có cờ. Không rollback schema bằng drop. Nếu có migration đã ghi, cần rollout forward riêng do DB owner duyệt.

## Các ranh giới ngoài slice

Media/Proof binary private, Messenger/Socket, AI/Memory, Mobile, NiFi/Outbox/FCM và thay chính sách XP để checkpoint riêng. Xem [system status](LIFEQUEST_CURRENT_SYSTEM_STATUS.md) và [ledger](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md).
