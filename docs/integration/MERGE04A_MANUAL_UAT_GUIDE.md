# Hướng Dẫn UAT Kết Hợp — MERGE-04A (Albums, Moments, Memories, Shop, Wardrobe, Achievements & Heart Recovery)

**Môi trường Primary Live:** `http://127.0.0.1:45531`  
**API Health:** `http://127.0.0.1:45532/api/v1/health` · **pgAdmin:** `http://127.0.0.1:45535/login`

> **Lưu ý về cơ chế thời gian (72 giờ & 3 ngày kỷ luật):** Cơ chế Hồi phục Kỷ luật 3 ngày và Hồi phục Tự nhiên 72 giờ đã được kiểm chứng tự động đầy đủ (`20/20` kịch bản) bằng đồng hồ cô lập trong QA (`int01h1HeartRecovery.test.mjs`). Trên Primary (`NODE_ENV=production`), tính năng ghi đè thời gian (`x-test-now`) bị khóa hoàn toàn để bảo vệ an toàn dữ liệu — Owner không cần chờ nhiều ngày thực tế mà chỉ cần kiểm tra giao diện trạng thái, đếm ngược và luồng mua 100 Xu.

### A. Album & Thư viện ảnh cá nhân
1. Mở `/profile` → tab **Album**.
2. Kiểm tra 4 phân khu: **Album**, **Thư viện ảnh**, **Ảnh minh chứng**, **Kỷ niệm**.
3. Tạo 1 album giữ mặc định **Riêng tư** (ví dụ `"Nhật ký mật"`) và 1 album `"Hành trình tháng 12"`.
4. Thêm ảnh từ **Thư viện / Ảnh minh chứng**, chọn **Đặt làm bìa**, bấm xem ảnh lớn (Lightbox), rồi bấm **Gỡ khỏi album** và kiểm tra ảnh gốc vẫn nguyên vẹn trong **Ảnh minh chứng** (không đổi XP/Xu).

### B. Quyền riêng tư Album trên Hồ sơ Bạn bè
1. Chuyển `"Hành trình tháng 12"` sang **Bạn bè** và tải lại trang (`F5`) để xác nhận lưu bền vững.
2. Đăng nhập tài khoản bạn bè → mở `/profile/:ownerId` → tab **Album**: xác nhận thấy `"Hành trình tháng 12"`, mở xem ảnh lớn được, **không** thấy `"Nhật ký mật"` (`PRIVATE`) và **không** có nút sửa/xóa của chủ sở hữu.

### C. Chia sẻ Moments
1. Mở `/profile` → tab **Moments** → tải ảnh mới hoặc chọn từ Thư viện cá nhân, viết chú thích, chọn **Bạn bè** → **Gửi Moment**.
2. Trên tài khoản bạn bè, kiểm tra dải **Moments bạn bè mới nhất** trên Trang chủ (`/`) và tab **Moments** trên hồ sơ bạn bè.
3. Thử xóa Moment ở tài khoản chủ → xác nhận ảnh gốc vẫn còn trong **Thư viện ảnh**.

### D. Kỷ niệm (Memories) & Lịch sử minh chứng
1. Mở `/profile` → tab **Album** → **Kỷ niệm**.
2. Kiểm tra số liệu thống kê thực tế và bấm **Xem chi tiết →** trên một nhiệm vụ đã hoàn thành để mở thẳng `/work/tasks/:questId`.

### E. Mua trang phục bằng Xu trong Cửa hàng
1. Mở `/shop` → kiểm tra số dư Xu thật và danh mục 18 vật phẩm Gate I (lọc theo Mũ / Trang phục / Balo / Phụ kiện).
2. Mua 1 vật phẩm đủ Xu → xác nhận trừ đúng giá, hiện **Đã sở hữu**, kiểm tra tab **Lịch sử giao dịch Xu** ghi nhận giao dịch `COSMETIC_PURCHASE`.

### F. Tủ đồ Fox (Wardrobe) & Lưu trang bị
1. Mở `/wardrobe` → bấm **Trang bị cho Fox** trên vật phẩm vừa mua.
2. Nhấn `F5` tải lại trang và mở `/profile` → xác nhận khớp trang bị (ví dụ `HEAD`) vẫn giữ đúng vật phẩm đã lưu từ PostgreSQL.

### G. Huy hiệu & Thành tựu thực tế
1. Mở `/profile` → tab **Huy hiệu**.
2. Xác nhận các thành tựu đã đạt (như `Bước chân đầu tiên`, `Nhà tạo mẫu Fox`) hiển thị ngày mở khóa thật và các thành tựu chưa đạt hiển thị tiến độ thực tế.

### H & I. Hồi phục Trái tim (Kỷ luật, Tự nhiên 72h & Mua 100 Xu)
1. Trên `/shop`, kiểm tra khu vực **Hồi phục Trái tim** hiển thị số tim thật (`X/3`), tiến độ Kỷ luật (`Y/3 ngày`), đếm ngược Tự nhiên 72h (khi tim < 3).
2. Khi tim đang đầy (`3/3`), xác nhận nút **Mua +1 Trái tim (100 Xu)** bị khóa và báo `Trái tim đã đầy`.
3. Khi tim `< 3` và đủ `>= 100 Xu`, bấm mua để nhận `+1` tim, trừ `100 Xu`, và xác nhận lượt mua thứ 2 trong cùng ngày bị chặn (`tối đa 1 lượt/ngày`).

### J. Kiểm tra không hồi quy
- Xác nhận **Đã lưu** (Saved Posts) vẫn riêng tư, Messenger realtime + Social Streak hoạt động bình thường, và Work Hub (`/work`, `/work/habits`, `/work/quests`, `/calendar`) giữ nguyên phân miền đã duyệt ở `MERGE-03B`.
