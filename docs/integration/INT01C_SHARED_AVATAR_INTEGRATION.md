# INT-01C — Avatar dùng chung

`AvatarFace` dùng một cách render ảnh tròn và chữ cái khi ảnh vắng hoặc giải mã lỗi. `PrivateAvatar` dùng `usePrivatePhoto`. Friends Hub, Profile Friends, Feed author và Composer dùng thành phần này. Header và Profile dùng cùng phần render, với kiểu hiển thị Fox riêng của bề mặt preview được giữ. Profile Edit tiếp tục dùng preview riêng của ảnh đang chọn.

Profile hiện tại và Composer đọc query theo ID tài khoản. Khi lưu hoặc thay avatar, Profile làm mới query chủ sở hữu và Social. Friends và Feed kiểm lại dữ liệu khi focus trở lại. Khi người xem mở lại trang hoặc reload, máy chủ trả tham chiếu avatar hiện tại theo quan hệ và quyền riêng tư.

GET Media xác minh người xem, người sở hữu, tham chiếu avatar hiện tại, chế độ PUBLIC/FRIENDS/PRIVATE và quy tắc block. Tìm kiếm Friends chỉ thêm tham chiếu avatar ở kết quả cho phép; cấu hình privacy dùng nội bộ trong phép chiếu. Browser chỉ nhận đường dẫn Media chuẩn, truyền Bearer qua header, và dùng blob URL trong phiên. Endpoint, access token và session generation ràng buộc việc hiển thị; URL được thu hồi khi nguồn hoặc phiên đổi. Avatar cho Messenger theo checkpoint tương ứng.

Nền Private Media dùng các phần đã đối chiếu từ VKhamNguyen trong INT-00R.2c. Các thay đổi dùng lại route và kho ảnh đó. [Ledger và attribution](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md)
