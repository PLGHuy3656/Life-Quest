# INT-01C.V.1 — Manual UAT Guide (Owner Review Gate)

**Primary Web:** http://127.0.0.1:45531/login  
**Primary Backend Health:** http://127.0.0.1:45532/api/v1/health  
**pgAdmin:** http://127.0.0.1:45535/login  
**Deployed Web Bundle:** `assets/index-C4A30nfV.js` / `assets/index-Bx7diZSi.css`

---

## Quick 5-Minute Manual Verification Checklist

1. **Profile Edit & Avatar (`V-01`):**
   - Sign in → `/profile` → click **Chỉnh sửa hồ sơ**.
   - Confirm your current live avatar appears inside the circular preview (not initials) and format text says `JPEG, PNG, WebP (tối đa 8 MB · tự động cắt tròn)`.
   - Click **Gỡ ảnh cá nhân** → confirm the inline confirmation bar appears → click **Xác nhận gỡ** → close with **X** (Cancel) and confirm your avatar is **still intact** → repeat and click **Lưu thay đổi** → press **F5** and confirm removal persisted.
2. **Task Mandatory Photo Proof (`V-02`, `V-03`, `V-04`):**
   - Open an active Task → click **Bắt đầu**.
   - Confirm **Hoàn thành** is disabled until a photo is saved, copy says `Lưu ảnh minh chứng bên dưới, sau đó chọn Hoàn thành.`, and **Chọn ảnh** is a rounded Warm Companion teal pill with camera icon.
   - Select an image → preview, **Đổi ảnh**, **Gỡ ảnh**, then **Lưu ảnh minh chứng** → click **Hoàn thành**.
   - Confirm **exactly one** proof card (`Ảnh minh chứng đã nộp`) appears directly below completion status (no duplicate card below) → press **F5** and confirm both completion & proof image persist.
3. **Quest Terminology (`V-05`):**
   - Open `/work/quests/:id` → confirm filter chips read `Tất cả chặng` and `Chưa gắn chặng` (zero `"Epic"` labels).
4. **Social Composer & Calendar Day View (`V-06` & Calendar):**
   - On `/`, confirm the attach photo button has no `"INT-02F"` label.
   - On `/calendar`, switch to **Ngày** (Day View) → confirm today's submitted Task proof image renders under **Ảnh minh chứng hôm nay**.
