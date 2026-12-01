# LifeQuest — Hướng dẫn Combined Manual UAT (`INT-01C.1` + `INT-01D`)

**Môi trường Primary đã sẵn sàng:**
- Web: `http://127.0.0.1:45531` (`assets/index-DMmqVwWD.js`, `assets/index-B0BfdoeM.css`)
- Backend: `http://127.0.0.1:45532/api/v1/health` (`lifequest-primary-backend:int01d`, `HEART_DEFAULT_BALANCE=3`, `HEART_MAX_BALANCE=3`)
- Database: `lifequest_uat01` (`15` migrations, `0` drift, `9` active proof guards + `3` historical duplicates được bảo toàn)

---

## Phần A — INT-01C.1 (Chống trùng ảnh minh chứng & bảo vệ thưởng)
1. **Task 1 — Ảnh hợp lệ:** Tạo Task mới → Bắt đầu → Chọn Ảnh A → Lưu ảnh → Hoàn thành → Xác nhận +XP/+Xu và `F5` chỉ hiện đúng 1 ảnh minh chứng.
2. **Task 2 — Ảnh trùng tuyệt đối (Exact Duplicate):** Tạo Task thứ 2 → Chọn lại Ảnh A (kể cả đổi tên tệp) → Lưu ảnh → Xác nhận hộp đỏ **"Ảnh minh chứng đã được sử dụng"** kèm tên Task 1, nút Hoàn thành bị khóa, XP/Xu không đổi.
3. **Đổi sang ảnh mới:** Bấm **"Chọn ảnh khác"** → Chọn Ảnh B khác hẳn → Lỗi biến mất → Lưu & Hoàn thành thành công.
4. **Task 3 — Ảnh tương đồng (Similar Photo):** Tải bản resize hoặc nén JPEG lại của Ảnh A → Xác nhận hộp vàng **"Ảnh minh chứng có vẻ tương đồng"** với 2 nút **"Chọn ảnh khác"** và **"Tiếp tục nếu đây là ảnh mới"**, nút Hoàn thành bị khóa cho tới khi xác nhận → Bấm **"Tiếp tục nếu đây là ảnh mới"** → Hoàn thành thành công.
5. **Cross-Task ↔ Habit & Avatar:** Thử dùng Ảnh A cho một Habit check-in → Bị từ chối `"Ảnh minh chứng đã được sử dụng"`, chuỗi giữ nguyên `0`. Thử đổi Avatar bằng Ảnh A trong Hồ sơ → Lưu bình thường (Avatar không bị chặn).

## Phần B — INT-01D (Habit Calendar, Per-Habit Streak, Historical Proof & Heart)
6. **Habit theo thứ trong tuần (T2-T4-T6):** Tạo Habit lặp T2-T4-T6 → Mở Habit Detail → Xác nhận `Chuỗi hiện tại = 0 lượt`, `Kỷ lục = 0 lượt`, `Tuần này = 0/3` (không phải `0/7`). Bấm vào ô không có lịch → Hiển thị `"Không có lịch"`.
7. **Habit hằng ngày & Xem ảnh minh chứng theo ngày:** Tạo Habit hằng ngày → Check-in với ảnh hợp lệ → `F5` → Mở lại Habit Detail → Xác nhận `Chuỗi hiện tại = 1 lượt`, `Kỷ lục = 1 lượt`, `Tuần này = 1/7` → Bấm ô màu xanh hôm nay → Hiển thị `"Đã hoàn thành"`, giờ hoàn thành, `+XP/+Xu` và ảnh minh chứng đã lưu.
8. **Journey Calendar Historical Media & Lightbox:** Mở `/calendar` → Chế độ **Ngày** → Xác nhận thẻ ảnh minh chứng Warm Companion `4:3` có badge `"Thói quen"` / `"Nhiệm vụ"` và giờ hoàn thành → Bấm vào ảnh để mở xem lớn (lightbox). Chọn ngày lịch sử có hoàn thành cũng tải ảnh tương ứng.
9. **Heart Balance `3/3` & Quy tắc:** Mở Dashboard `/` → Xác nhận biểu tượng Trái tim trên `PlayerStatsRail` hiển thị **`3`** (từ `GET /api/v1/gamification/me`), di chuột/bấm xem tooltip giải thích luật thiếu việc bắt buộc 2 ngày liên tiếp trừ 1 tim.
10. **Bằng chứng kiểm thử phạt tim 2 ngày / 4 ngày (cô lập):** Đã kiểm chứng tự động bằng đồng hồ giả lập trong `backend/tests/integration/habitStreakAndHeart.test.mjs` (`32/32 PASS`) — không tác động đồng hồ hệ thống hay trừ tim tài khoản owner trên Primary.
