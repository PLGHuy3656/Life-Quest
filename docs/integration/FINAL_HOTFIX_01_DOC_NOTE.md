# GHI CHÚ CẬP NHẬT TÀI LIỆU & DEMO CHO `FINAL-HOTFIX-01`

**Nhánh:** `hotfix/final-hotfix-01-share-proof-social` (tách từ `origin/main` `d788e6574dcc5164eadced417ca4ff5b6ad2a90e`)  
**Trạng thái:** Chờ chủ dự án UAT và phê duyệt trước khi merge vào `main` và cập nhật bộ tài liệu Demo.

---

## 1. Ảnh hưởng đến Báo cáo học thuật 99 trang (`LIFEQUEST_FINAL_REPORT.docx/.pdf`)
- **KHÔNG cần tái tạo báo cáo 99 trang hoặc bộ học 264 trang.**
- Báo cáo học thuật hiện tại tại **Mục 5.7.3 ("Chia sẻ minh chứng và lưu bài viết")** đã mô tả chính xác: *"Người sở hữu có thể chủ động chia sẻ minh chứng theo luồng được xác thực. Việc ghi một minh chứng trong lịch sử công việc vẫn giữ mặc định riêng tư."*
- `FINAL-HOTFIX-01` chỉ bổ sung lối vào UI trực tiếp trên giao diện Task/Habit để gọi đúng hợp đồng Backend `POST /api/v1/posts` (`sourceType: 'EXECUTION_PROOF'`, `sourceId: executionId`) đã tồn tại từ trước.

## 2. Lối vào UI mới (Direct UI Entry)
- **Sau khi hoàn thành Task (`TaskDetailPage.tsx`):** Thanh phản hồi thưởng hiển thị nút tùy chọn **"Chia sẻ thành quả"** và **"Để sau"**.
- **Trên Task đã hoàn thành trước đó (`TaskDetailPage.tsx` → `completed-proof-card`):** Hiển thị nút **"Chia sẻ thành quả"** gắn với đúng `completedExecution.id`.
- **Sau khi check-in Habit hôm nay (`HabitsPage.tsx`):** Thanh phản hồi thưởng hiển thị **"Chia sẻ thành quả"** và **"Để sau"**.
- **Trên lịch sử Habit (`HabitDetailModal.tsx` → `habit-date-detail-card`):** Khi bấm vào bất kỳ ngày đã hoàn thành nào trên lưới 4 tuần, hiển thị nút **"Chia sẻ thành quả"** sử dụng đúng `detail.executionId` và `detail.proofUrl` của ngày được chọn.
- **Hộp thoại soạn bài tái sử dụng (`ShareProofToSocialModal.tsx`):** Đính kèm sẵn ảnh minh chứng riêng tư (không tải lại ảnh), mặc định quyền **`FRIENDS`**, cho sửa nội dung, chống gửi trùng khi double-click, và có liên kết **"Xem bài viết"** (`/posts/:postId`) sau khi đăng.

## 3. Cập nhật dự kiến cho Demo 5 phút (Chỉ áp dụng SAU khi chủ dự án duyệt UAT)
- **`KICH_BAN_DEMO_LIFEQUEST_5_PHUT` & `LOI_THUYET_MINH_DEMO_5_PHUT`:** Tại cuối Chặng 2 (`00:25–01:30`), sau khi nộp ảnh minh chứng hoàn thành Task, có thể bấm trực tiếp **"Chia sẻ thành quả"** → **"Đăng lên Social"** (tốn ~10 giây, giảm thao tác điều hướng và không phải tải lại ảnh) rồi nối mượt sang Chặng 3 (`01:30–02:25`), tổng thời lượng vẫn nằm gọn trong **300 giây**.
- **Tham chiếu Frontend/API:** Bổ sung `ShareProofToSocialModal.tsx` và các điểm gọi `POST /api/v1/posts` (`sourceType: 'EXECUTION_PROOF'`) trong `TaskDetailPage.tsx`, `HabitDetailModal.tsx`, `HabitsPage.tsx`.
