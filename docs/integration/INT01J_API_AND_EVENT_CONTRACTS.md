# INT01J API AND EVENT CONTRACTS

Dự thảo REST conversations list/direct/group, messages GET/POST, membership và read, identity lấy từ session. POST message yêu cầu clientRequestId ổn định, server transaction chống duplicate và kiểm membership/block. Cursor phải ràng buộc conversation và sort (createdAt,id). Socket gửi server:message sau commit, REST hồi phục gap. API chưa được đăng ký.
