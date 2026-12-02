# INT-00R.2 — Cổng bảo mật Media

**SECURITY_BLOCKED theo rà mã.** `origin/be_api_social:backend/src/app.js:14` mount `/uploads` qua Express static trước API. `mediaStorageAdapter.js` ghi vào cùng root. Khi file có trong thư mục, đường đọc static không có bước kiểm tra Bearer, owner, friendship, Duo, block hay visibility. Tên sinh ngẫu nhiên không thực thi quyền đọc. Compose có volume `lifequest_uploads:/app/uploads`; chưa thử recreate.

`/api/v1/media/upload` là multipart có Bearer. Multer kiểm MIME khai báo và giới hạn dung lượng. Chưa xác minh đầy đủ nội dung, active content, file mất, lifecycle xóa, filename/path và quyền gắn media giữa các tài khoản. `api_fe_be` có upload raw và route đọc theo owner cùng route đọc theo bài đăng, là hướng tái sử dụng sau khi duyệt contract và quyền truy cập. Proof metadata của ứng viên vẫn dùng execution và media ID có kiểm owner; ứng viên chưa có bước upload byte.

Không bật static mount hoặc gửi ảnh qua nhánh chưa duyệt. Ma trận runtime ảnh của owner, anonymous, stranger, friend, Duo participant và blocked đều chưa chạy. TV1 đề xuất giữ storage private, thực hiện đọc qua API có kiểm media/quan hệ theo ngữ cảnh, rồi dùng ảnh tổng hợp kiểm ma trận, content validation, cleanup và volume trên hạ tầng cô lập.
