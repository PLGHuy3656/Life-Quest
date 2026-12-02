# INT-01G Manual UAT Guide

**Scope:** Albums, Personal Media & Proof Photo Library, Moments, Memories & Saved Posts Isolation  
**Precondition:** After a future integration checkpoint deploys `integration/albums-moments-memories` (migration #21) to Primary.

## Test Accounts
- **Account A (Owner):** Has at least 1 completed Task or Habit with a proof photo, plus 1 accepted friend (**Account B**).
- **Account B (Friend):** Accepted friend of Account A.
- **Account C (Non-Friend / Unfriended):** Not friends with Account A.

## Step-by-Step Verification Checklist

1. **Personal Media Library & Proof Photo Library (Account A):**
   - Open `/profile` -> **Album** tab.
   - Switch to **Thư viện ảnh** and **Ảnh minh chứng**.
   - Verify completed Task/Habit proof photos appear with their activity titles.
   - Verify your avatar, Messenger photos, and other users' Saved Posts do **not** appear here.
2. **Album Creation, Privacy Default & Cover Selection (Account A):**
   - Switch to **Album** -> click **Tạo album mới**.
   - Confirm default privacy is **Riêng tư (Mặc định)**. Create album `"Nhật ký mật"` (keep `PRIVATE`) and album `"Hành trình tháng 12"`.
   - Open `"Hành trình tháng 12"` -> click **Thêm từ Thư viện / Ảnh minh chứng** -> add an existing proof photo and a second photo.
   - Verify already-added photos show **✓ Đã có** (cannot duplicate).
   - Click **Đặt làm bìa** on a photo -> confirm `★ Ảnh bìa` badge appears.
   - Click any photo -> verify full-size Lightbox opens cleanly and closes cleanly.
3. **Safe Non-Cascading Removal (Account A):**
   - Click **Gỡ khỏi album** on the proof photo inside `"Hành trình tháng 12"`.
   - Switch to **Ảnh minh chứng** -> confirm the removed proof photo is still completely intact and clickable.
   - Confirm XP and Coin balances did not change.
4. **Explicit Friend Sharing & ACL Verification (Account A -> Account B):**
   - Inside `"Hành trình tháng 12"`, click **Đang Riêng tư (Chia sẻ với Bạn bè)**.
   - Reload the page (`F5`) -> confirm Album, cover, and `Bạn bè` badge persist from PostgreSQL.
   - Log in as **Account B** -> open Account A's Friend Profile (`/profile/:idA`) -> **Album** tab.
   - Verify `"Hành trình tháng 12"` is visible and openable with Lightbox and **no** owner edit/delete/upload controls.
   - Verify `"Nhật ký mật"` (`PRIVATE`) is **not** visible.
5. **Moments End-to-End (Account A -> Account B):**
   - As **Account A**, open `/profile` -> **Moments** tab.
   - Upload a new photo or pick from **Chọn từ Thư viện cá nhân**, enter a caption, choose **Bạn bè**, and click **Gửi Moment**.
   - Switch to **Lịch sử Moments của tôi** -> verify the Moment persists.
   - As **Account B**, check Dashboard (`/`) -> verify **Moments bạn bè mới nhất** strip displays Account A's Moment; open Account A's Friend Profile -> **Moments** tab and verify the Moment opens in Lightbox.
   - As **Account A**, delete the Moment -> verify it disappears from Account B's view while the original photo still exists in Account A's **Thư viện ảnh**.
6. **Memories Retrospective Timeline (Account A):**
   - Open `/profile` -> **Album** tab -> **Kỷ niệm**.
   - Verify real counts (completed activities, proofs, moments, albums) and chronological entries.
   - Click **Xem chi tiết →** on a completed Task entry -> verify navigation to `/work/tasks/:questId`.
7. **Saved Posts Preservation (Account A):**
   - Open `/profile` -> **Đã lưu** tab -> verify saved posts remain private and intact.
