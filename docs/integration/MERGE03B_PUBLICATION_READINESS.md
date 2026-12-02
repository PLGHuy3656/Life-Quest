# MERGE-03B — Đánh Giá Sẵn Sàng Công Bố (Publication Readiness)

- **Trạng thái hiện tại:** **OWNER UAT ACCEPTED — READY FOR NORMAL MERGE TO `develop`**
- **Quyết định của Owner:** Owner đã kiểm tra thủ công phiên bản `MERGE-03B-UAT-R2` mới nhất (bao gồm bố cục thẻ ngang full-width cho Habit Collaboration và Thách đấu ở commit `34a0c775988ccbbbf792fa67a194694b6d22b1ec`), đánh giá đạt yêu cầu và phê duyệt công bố lên nhánh `develop` (không merge `main`).
- **Nhánh ứng viên:** `integration/merge03b-collaboration-streak` (commit mã nguồn được kiểm thử cuối cùng: `34a0c775988ccbbbf792fa67a194694b6d22b1ec`)
- **Cổng kỹ thuật trên commit `34a0c775988ccbbbf792fa67a194694b6d22b1ec`:**
  - Backend (nguồn không đổi so với `2a806ab9`, chỉ sửa bố cục CSS/JSX ở `HabitCollaborationAndChallengesSection.tsx`): `lint` (`0` warnings), `build` (`160` files), `48/48 PASS` (`4/4` Policy/Socket, `4/4` INT-01I gồm `22/22` Social Streak + test-clock + daily reconciliation, `7/7` INT-01J, `33/33` Integration).
  - Frontend (chạy lại đầy đủ trên `34a0c775`): `typecheck` (`0` errors), `lint` (`0` warnings), `build` + Fox Gate I (`32/32`), Vitest **`172/172`** (`39/39` files), Playwright Mocked **`47/47`** (`0 retries`), Playwright Live **`29/29`** (`10.1m`, một lần chạy liên tục `0 retries`).
  - Migration: bảo toàn nguyên vẹn **20 canonical migrations** (`0 -> 20` và `19 -> 20`, `0` drift).
- **Trạng thái Primary:** Hoạt động ổn định (`http://127.0.0.1:45531`, `lifequest-primary-backend:merge03b-uat-r2`, `NODE_ENV=production`, không test-clock, `20` migrations, 100% dữ liệu & `43/43` Media SHA-256 nguyên vẹn, NiFi & QA Postgres dừng).
- **Hạn chế đã được chấp nhận:** Phân công Task/Chặng chéo trong Group Quest chưa triển khai; hiệu ứng Mascot cho Social Streak thuộc `INT-01K`; Transactional Outbox / NiFi production / Notification V2 thuộc `INT-01E`; đặt cược Xu & audio chưa duyệt giữ tắt; tích hợp Mobile (TV2) thực hiện ở track riêng.
- **Chi tiết báo cáo:** `docs/integration/MERGE03B_UAT_R1_REPORT.md`, `docs/integration/MERGE03B_UAT_R2_REPORT.md`, `docs/integration/MERGE03B_ACADEMIC_EVIDENCE.md`.
