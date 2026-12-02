# MERGE-03B — Kết Quả Kiểm Thử Bảo Mật & Hồi Quy Tổng Hợp

## 1. Bảng Kết Quả Đầy Đủ Trên Nhánh Ứng Viên `integration/merge03b-collaboration-streak`
| Hạng mục | Thực chạy / Tổng | Kết quả |
|---|---|---|
| Backend `npm run lint` | `0` warnings | **PASS** |
| Backend `npm run build` | `159` Babel files, Prisma `7.10.1` | **PASS** |
| Migration #19 Fresh (`0 -> 19`) | `prisma migrate diff --exit-code` = `0` | **PASS (`0` drift)** |
| Migration #19 Primary Clone (`lifequest_uat01`, `18 -> 19`) | `prisma migrate diff --exit-code` = `0` | **PASS (`0` drift)** |
| Backend Policy & Socket | **4/4** | **PASS** |
| Backend `int01iAcceptance` (22 Social Streak + Proof ACL + Collab + 0-Xu Challenge + Group Quest + **Test-Clock Negative Suite & Daily Reconciliation**) | **4/4** | **PASS** |
| Backend `int01jAcceptance` | **7/7** | **PASS** |
| Backend Full Integration | **33/33** | **PASS** (**48/48** tổng Backend) |
| Frontend `typecheck` & `lint` | `0` warnings | **PASS** |
| Fox Gate I Assets | **32/32** SHA-256 verified | **PASS** |
| Frontend Vitest | **172/172** (`39/39` files) | **PASS** |
| Frontend Playwright Mocked | **47/47** (`26.9s`) | **PASS** |
| Frontend Playwright Live (**1 lượt chạy sạch duy nhất, `0 retries`**) | **27/27** (`7.5m`) | **PASS** |

## 2. Lỗ Hổng Đã Phát Hiện & Khắc Phục Trong MERGE-03B
1. **Test-Clock Hardening:** Chuẩn hóa `resolveTestClock(req)` trong `backend/src/common/utils/testClock.js` — chỉ bật khi `NODE_ENV === 'test' && ALLOW_TEST_CLOCK === 'true'` kèm `x-test-clock-secret`. Tắt tuyệt đối trên Primary (`NODE_ENV=production`).
2. **Challenge Premature Finalize Guard:** Bổ sung `if (now < challenge.endAt) throw 400 CHALLENGE_NOT_ENDED` trong `finalizeChallenge` để chặn chốt thách đấu trước hạn.
3. **Social Streak Scheduled & Startup Reconciliation:** Đăng ký `socialStreakDailyReconcile` (`00:20`) và `socialStreakStartupReconcile` trong `backend/src/jobs/index.js`.
4. **Challenge Member Count UI Fix:** Sửa `LiveActivityCard.tsx` đếm đúng `ACCEPTED`/`JOINED` (hiển thị `Tham gia: 2/2` thay vì `0/2`).
