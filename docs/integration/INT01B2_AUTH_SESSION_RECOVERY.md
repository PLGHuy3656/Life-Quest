# INT-01B.2 — Khôi phục phiên

Access token được giữ trong bộ nhớ. Refresh token được lưu trong sessionStorage theo tab. Backend hiện trả access token mới khi refresh và tiếp tục dùng refresh token của session hiện hành. Thời hạn và thu hồi Backend giữ nguyên. Mỗi tab đăng nhập riêng có session riêng. Một lần reload có thể hủy request của tài liệu cũ nên tài liệu mới phải có khả năng tiếp tục restore.

`front-end/src/app/providers.tsx` giữ single-flight restore trong một tài liệu, kiểm tra session generation trước và sau mỗi bước bất đồng bộ và cho retry giới hạn khi lỗi tạm thời. Nếu cả ba lần thất bại, UI ở trạng thái thử lại và giữ refresh token. `httpClient.ts` chỉ xóa phiên theo lỗi xác thực thực sự trong nhánh refresh và bỏ phản hồi auth cũ khi đổi thế hệ. `authStore.ts` lưu trạng thái lỗi khôi phục riêng. Logout và lỗi định danh vẫn có thể xóa session.

Playwright bổ sung reload trong lúc refresh pending, một lỗi 503 có chủ đích, các reload tiếp theo và tab thứ hai có session riêng. Kiểm tra logout, chuyển tài khoản và refresh token không hợp lệ được giữ trong spec hiện có. Tham chiếu trạng thái chạy trong [kết quả hồi quy](INT01B2_FULL_REGRESSION_RESULTS.md).
