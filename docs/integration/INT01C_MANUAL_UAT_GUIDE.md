# INT-01C — Kiểm thử thủ công trên Primary

- [Web đăng nhập](http://127.0.0.1:45531/login)
- [Backend health](http://127.0.0.1:45532/api/v1/health)
- [pgAdmin](http://127.0.0.1:45535/login)

| Ca | Bước và kết quả mong đợi |
| --- | --- |
| Task độc lập | Tạo một Task có tên nhận diện, sửa tiêu đề/ưu tiên trước khi bắt đầu, đặt lịch hôm nay. Mở Task Detail và bắt đầu. Hoàn thành bị khóa khi thiếu ảnh. |
| Chọn và lưu ảnh | Kiểm nút Chọn ảnh, ảnh xem trước, Đổi ảnh, Gỡ ảnh. Thử tệp sai định dạng. Chọn lại ảnh hợp lệ, lưu rồi F5. Ảnh còn, Hoàn thành bật. Hoàn thành một lần, đối chiếu XP/Coin/Level và Today. |
| Quest và Epic | Tạo hoặc mở Quest, thêm Epic và Task trực thuộc. Thực hiện Task con bằng ảnh thật, quay lại Quest và kiểm tiến độ sau F5. |
| Habit | Mở Habit đủ điều kiện hôm nay. Giữ kiểm tra lịch bốn tuần. Check-in với ảnh hợp lệ, đối chiếu thưởng và tiến độ. |
| Calendar | Mở Lịch, bấm Hôm nay rồi Ngày. Kiểm ảnh vừa hoàn thành, tiêu đề và ngày tương ứng. Chuyển sang tài khoản B để đối chiếu cách ly. |
| Avatar | Ở A, thay ảnh và kiểm Profile, Header, Composer và bài đăng sau F5. Ở B là bạn của A, kiểm Friends Hub và Profile Friends. Dùng một tài khoản ngoài quan hệ hoặc tài khoản A ở chế độ riêng tư để kiểm fallback. |

Dùng dữ liệu kiểm thử hiện có hoặc mục test nhận diện được. Chốt gate bằng kết quả từng bước và ảnh lỗi nếu có. Các việc thuộc INT-01D, INT-01F, INT-01G và INT-01J giữ theo [trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).
