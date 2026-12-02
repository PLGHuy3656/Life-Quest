# MERGE-05 — Owner Manual UAT Guide

**Primary URL:** `http://127.0.0.1:45531`

## 1. INT-01K — Mascot Runtime & Live Wardrobe Sync
1. Đăng nhập tài khoản trên `http://127.0.0.1:45531` và mở **Trang chủ (`/`)**.
2. Kiểm tra Fox V2 3D hiển thị bình thường, mượt mà, không chặn thao tác trên Dashboard.
3. Mở **Tủ đồ Fox (`/wardrobe`)**, trang bị (Equip) hoặc tháo (Unequip) một phụ kiện 3D (ví dụ mũ/kính/áo/balo) đã sở hữu -> quay lại Trang chủ kiểm tra Fox tự động đồng bộ phụ kiện mới ngay lập tức mà không cần tải lại trang.
4. Kiểm tra bật/tắt **Giảm chuyển động (Reduced Motion)** trong Cài đặt -> Fox tôn trọng chế độ giảm chuyển động.

## 2. INT-01L — AI Studio (`/ai-studio`)
1. Trên thanh điều hướng trên cùng, bấm **AI Studio (`/ai-studio`)**.
2. Kiểm tra trạng thái trung thực: vì máy chủ Primary hiện chưa cấu hình `GEMINI_API_KEY` / `OPENAI_API_KEY`, giao diện hiển thị rõ banner **CONFIG_REQUIRED** và badge **Kiểm duyệt ảnh AI: Tạm hoãn (Chỉ tham khảo)** — tuyệt đối không giả lập kết quả AI.
3. Thử bấm **Sinh lộ trình AI** với mục tiêu bất kỳ -> kiểm tra máy chủ trả thông báo lỗi trung thực (`503 AI_PROVIDER_NOT_CONFIGURED`) và không sinh dữ liệu giả.
4. *(Tùy chọn nếu Owner muốn thử sinh kế hoạch LLM thật trên Primary)*: Thêm `GEMINI_API_KEY=<key>` vào `D:\Development\LifeQuest_Integration\.env.docker.local` và chạy `docker compose -f docker-compose.primary.yml --env-file .env.docker.local up -d backend`, sau đó tải lại `/ai-studio` để kiểm tra luồng Sinh lộ trình → Chỉnh sửa → Xác nhận Áp dụng → kiểm tra Goal/Milestone/Quest/Habit/Calendar vừa tạo.

## 3. Regression Smoke Check
- Kiểm tra nhanh **Công việc (Tasks / Habits / Quests)**, **Lịch**, **Album**, **Shop / Tủ đồ**, **Tin nhắn**, và **Chuông thông báo** hoạt động ổn định.
