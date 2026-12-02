# INT-01I — Kết Quả Bảo Mật & Kiểm Thử Hồi Quy Toàn Hệ Thống

## 1. Tổng Hợp Kết Quả Kiểm Thử (100% PASS)

| Hạng mục | Kết quả | Ghi chú |
|---|---|---|
| Backend `npm run lint` | **PASS** (`0` warning) | ESLint `--max-warnings 0` |
| Backend `npm run build` | **PASS** (`158` files Babel, Prisma `7.10.1`) | Không track `backend/build` |
| Migration #19 Fresh (`0 -> 19`) | **PASS** (`0` drift) | `prisma migrate diff --exit-code` = `0` |
| Migration #19 Upgrade (`11 -> 19`) | **PASS** (`0` drift) | Bản sao chỉ-đọc từ Primary |
| Backend Policy & Socket | **4/4 PASS** | `messagePolicy`, `messagesValidation`, `socketSecurity` |
| Backend `int01jAcceptance` | **7/7 PASS** | Messenger, Group, Recall, Search, Socket security |
| Backend `int01iAcceptance` | **3/3 PASS** (đủ **22/22 kịch bản Social Streak** + Proof ACL + Collab + 0-Xu Challenge + Group Quest) | Dùng `x-test-now`, không đổi giờ máy |
| Backend Full Integration | **33/33 PASS** | Bảo toàn 100% baseline MERGE-03 (`47/47` tổng Backend) |
| Frontend `typecheck` & `lint` | **PASS** (`0` warning) | `tsc -b --noEmit` + ESLint |
| Fox Gate I Assets | **32/32 PASS** | Xác thực đủ SHA-256 |
| Frontend Vitest | **172/172 PASS** (`39/39` files) | Không hồi quy |
| Frontend Playwright Mocked | **47/47 PASS** | `33.8s`, 0 lỗi |
| Frontend Playwright Live | **27/27 PASS** (`0 retries`, `9.8m`) | **1 lượt chạy sạch duy nhất** gồm `int01i-collaboration-streak.live.spec.ts` |

## 2. Kiểm Chứng Bảo Mật Cốt Lõi
- **Proof ACL (`GET /api/v1/media/proofs/:mediaId?messageId=`):** Thành viên hợp lệ `200`, người ngoài `404`, sau khi `recall` lập tức `404`, không nhân bản byte ảnh.
- **Zero-Wagering & Zero Social Inflation:** Chia sẻ hoạt động, Chuỗi đồng hành (kể cả khi `LOST`), Thách đấu Duo/Nhóm và Quest nhóm không cộng/trừ bất kỳ XP, Xu hay Trái tim nào.
- **Cô lập Primary:** Toàn bộ kiểm thử chạy trên `lifequest-codex-qa-postgres-1` (`127.0.0.1:45733`) với DB tạm `int01b_*` / `int01i_*`; Primary (`127.0.0.1:45531`) hoàn toàn không bị tác động.
