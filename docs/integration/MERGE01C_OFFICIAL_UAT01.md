# MERGE-01C — Nghiệm thu UAT-01 chính thức

**Trạng thái: CHỜ OWNER NGHIỆM THU.** Đây là runtime của `D:/Development/LifeQuest_Integration`, sau [PR #31](https://github.com/PLGHuy3656/Life-Quest/pull/31). Kết quả tự động hoặc smoke ở checkpoint trước không thay phiếu Owner.

Mở [đăng nhập Primary](http://127.0.0.1:45531/login). Dùng hai hồ sơ trình duyệt độc lập, hoặc hồ sơ thường và cửa sổ ẩn danh. Hai tài khoản tổng hợp đã tạo ở `D:/Development/LifeQuest_UAT01/accounts.local.json` vẫn dùng được trên volume đã chuyển. Có thể đăng ký thêm bằng dữ liệu giả. Không đăng nhập profile demo/contributor từ môi trường này.

| Ca | Trạng thái chức năng | Owner kiểm |
| --- | --- | --- |
| UAT-01 Auth/session/Profile | LIVE | Login A/B, thử sai mật khẩu, reload, logout. Sửa tên/bio ở A và xác nhận B vẫn độc lập. Quên/đặt lại mật khẩu chưa hoàn chỉnh. |
| UAT-02 Friends/block | LIVE | A tìm và gửi/huỷ lời mời. B chấp nhận/từ chối. A block B, kiểm danh sách blocked riêng rồi unblock. Kiểm B không thể thao tác thay A. |
| UAT-03 Task/Quest/Chặng | LIVE | Tạo, sửa Task, ghim/lưu trữ. Tạo Quest, Chặng (Epic/Milestone), nối Task. Sau reload vẫn thấy liên kết. |
| UAT-04 Habit/Calendar/Today | LIVE | Tạo Habit, check-in ngày hiện tại, thử trùng, kiểm Today và Calendar ngày/tuần/tháng. |
| UAT-05 Personal Streak và XP/Coin/Level | PARTIAL | Các luồng cá nhân và hoàn thành đủ điều kiện đã kiểm live. Xem reward sau reload. Backfill Habit chưa chốt policy, Duo/social streak chưa đủ. |
| UAT-06 Text Social Feed | LIVE | A và B kết bạn. Đăng text FRIENDS, reaction/comment, kiểm lại quyền khi block/unfriend. |
| UAT-07 Notification V1 | LIVE | Kiểm lời mời, Poke, comment/reaction qua bell/Center, mark-read/all, reload và preferences. Polling có thể đến một nhịp 45 giây. |
| Messenger/Group, Shared Quest, Habit Duel, Album/Moments | MOCK | Một số màn chỉ dùng dữ liệu mẫu, không nghiệm thu persistence hoặc gửi tới người thật. |
| Media binary/Photo Proof, Duo Proof, AI Studio, FCM/APNs | NOT_IMPLEMENTED | Chưa nối live trong scope. Required-proof guard là luồng riêng đã kiểm. |

Mỗi dòng báo **PASS / FAIL / BLOCKED**, viewport, tài khoản A/B, bước làm, mong đợi, thực tế và ảnh nếu có. Phân loại UI, UX, chức năng, hợp đồng API, bảo mật, thiếu SRS hoặc cải tiến tùy chọn. Giữ credential khỏi ảnh và log.

### Khởi động hoặc dừng Primary

```powershell
Set-Location D:/Development/LifeQuest_Integration
$volumeUsers = @(docker ps --filter volume=lifequest-uat01_uat01_pgdata --format '{{.Names}}')
if ($LASTEXITCODE -or ($volumeUsers | Where-Object { $_ -ne 'lifequest-primary-postgres-1' })) {
  throw 'Shared UAT volume is mounted by another running container. Stop it before starting Primary.'
}
docker compose -p lifequest-primary --env-file .env.docker.local -f docker-compose.primary.yml up -d --wait
docker compose -p lifequest-primary --env-file .env.docker.local -f docker-compose.primary.yml ps
Invoke-RestMethod 'http://127.0.0.1:45531/api/v1/health'
docker compose -p lifequest-primary --env-file .env.docker.local -f docker-compose.primary.yml stop
```

Chỉ một PostgreSQL được mở volume UAT. Không khởi động project `lifequest-uat01` cũ khi Primary đang dùng volume. Stop không xoá volume. Xem [chính sách DB](MERGE01C_LOCAL_DATABASE_POLICY.md).
