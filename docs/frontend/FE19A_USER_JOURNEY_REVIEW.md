# FE-19A — User Journey Review

**Ratings**

| Rating | Meaning |
|---|---|
| ✅ | Smooth |
| ⚠️ | Works, with friction |
| ⛔ | Blocked or dead end |
| BE | Blocked by a documented Backend dependency (FE18L B-xx), not a UI defect |

**Evidence codes**

| Code | Meaning |
|---|---|
| R1 | FE-19A render with no Backend |
| R2 | FE-19A render with mocked `/api/v1` |
| C | Code inspection |
| U | Not executed |

---

## A. First visit → Onboarding → Register/Login → Dashboard — ⚠️

1. **Landing** `/welcome` (R1). Clear hero, a single orange CTA "BẮT ĐẦU HÀNH TRÌNH" and a secondary "Đăng nhập" link. ✅
2. **Register wizard** `/register` (R1). Step 1/7 has the Fox speech bubble and "Bỏ qua khảo sát". Steps 2–7 are **U**. Seven steps before the account exists is long for a first visit; acceptable with "skip".
3. **Login** `/login` (R1). Simple, with the mock QA box. ✅
4. **Redirect after login.** Mock login → `/profile`; credential login (R2 mock) → `/work/tasks`. Neither goes to the Dashboard. ⚠️ Minor inconsistency in the post-login landing (P2-09).
5. **Dashboard** (R1). When the API is down, a raw "HTTP_500" banner is the first thing a new user sees. ⚠️ (P1-08)

**Clicks:** Landing → Register → … → Dashboard takes ≥ 9 actions with the survey, or ~3 with skip.

## B. Create Task → Edit → Complete → Share / Collaborate — ⛔

1. **Create.** Fox Quick Create on Tasks (R2) has entity pill Task/Habit/Quest and quick dates. ✅
2. **Open Task Detail** from the list or the pinned rail (R2). ✅ The "Sửa" edit sheet was **U**.
3. **Complete.** Proof upload and "Nộp ảnh minh chứng để hoàn thành" (R2). Upload is local preview (BE Media API).
4. **Share.** "Chia sẻ / Đồng hành" opens the sheet with tabs **"Chia sẻ" / "Giữ chuỗi"**. Share to Messenger works. ✅
5. **Collaborate (invite).** ⛔ No UI. `inviteTaskCollaboration` is in the store but never called from a component (C). This contradicts FE-18 rule "Share ≠ Invite" → **P0-01**.

**Terminology:** the button label "Chia sẻ / Đồng hành" promises collaboration that the sheet does not offer.

## C. Create Habit → Check-in → Personal Streak → Habit Duel — BE + ⚠️

1. **Habits list** (R1/R2). Clear 7-day dots, per-habit flame counts and the honest banner "PROTOTYPE • PENDING API — check-in locked". **BE (B-01).**
2. **Personal streak** is compact on the Dashboard and own Profile ✅. On Profile it **conflicts** with "Streak hiện tại 12 ngày" and "Chuỗi dài nhất 24 ngày" (P1-04).
3. **Habit Duel sheet** (R2): opponent from friends, 7/14/30 days, common start date, "Chuỗi liên tiếp dài nhất thắng", "Không cược Xu · Hòa = DRAW". ✅ Matches FE-18 final rules.
4. **Result.** Duel result card in Messenger (FE-18L tests). Visual **U** in this audit.

## D. Create Quest → Invite members → Assign → Review → Complete — ⚠️

1. **Quests list** (R2): personal and "Cộng tác (Xem trước)" journey cards. ✅
2. **Quest Detail** (R2): the collaborative quest shows **two models** — "Bản đồ hành trình / Epic / Cần làm ngay" **and**, below, "Dự án chung … Chặng 1/2, Duyệt DONE". Users must reconcile Epic vs Chặng vs Cột mốc. ⚠️ (P1-07)
3. **Invite.** "Thêm Task" and the member stack are visible; the invite sheet (`quest-invite-sheet`) was **U**.
4. **Assign and review.** Assignee selects, "Gửi duyệt" and "Duyệt DONE" work locally (R2 panel). ✅ BE (B-05).
5. **No leaderboard** anywhere in Quest. ✅

## E. Messenger → Invite/Accept → Share Task completion → Social Streak — ⚠️

1. **Conversation list and chat** (R1). Self-conversation "Minh Anh" for the mock user (P1-05).
2. **Legacy cards** in the timeline: "Lời mời Quest • Xem trước (FE-06B)", "Thử thách Đôi • DEMO", "Thử thách Nhóm • DEMO — Nhóm tích lũy 20 buổi…". These contradict "Habit Duel 1v1 only". ⛔ Confusing → **P0-02**.
3. **Streak card** (R2 group): "5 ngày · Chuỗi Nhóm · Đang chờ hôm nay · 1/2 thành viên đã chia sẻ Task hoàn thành (≥ 50% · 4 người)" with "Xem Fox". ✅ Rule-conformant.
4. **Fox replay.** The overlay says "Chuỗi nhóm 5 ngày đang rực sáng (1/2 người hôm nay)!", which praises an unmet day. ⚠️ (P1-10)
5. **Share Task completion.** Task Detail "Giữ chuỗi" tab and "Chia sẻ vào nhóm (Giữ Chuỗi)". End-to-end **U**.

## F. Notifications → correct contextual screen — ⚠️

1. **Bell dropdown** (R2) and **Center** (R1): categories, unread, inline Chấp nhận / Từ chối. ✅
2. **Friend request** → `/friends/requests`. ✅ (fe17c)
3. **Duel / challenge notifications.** Title "Gia Huy mời bạn tham gia **Duo Challenge**". The route `/challenges/ch-duo-reading` redirects to the generic `/work/habits` and loses the specific duel (`notificationsStore.ts` L251–266, L139–152). ⚠️ (P1-06)

## G. Profile → Friends → Messenger — ✅ / ⚠️

1. Own Profile: the "3 bạn bè" chip leads to Friends (R1). ✅
2. Friends card "Nhắn tin" (teal primary). ✅ The list includes the mock user themself (P1-05) and shows "N bạn chung" (P1-11).
3. Messenger opens the conversation. ✅ (fe16c / FE-18L tests)

## H. Album → Upload → Gallery → Sharing — ⚠️ (partly U)

1. `/album` overview, gallery filters and timeline pinboard (R1): ✅ distinctive and consistent.
2. Upload ("Thêm ảnh"), photo detail and the privacy / share dialog: **U** in the current tree (older fe13c screenshot only).

## I. Shop → Wallet → Wardrobe → Cosmetic preview — ✅

1. Shop catalogue, "Mặc thử / Chi tiết", Fox Atelier quick try-on (R1). ✅
2. Wallet history marked "Mẫu xem trước" and Top-up with illustrative VND prices and a disabled "Thanh toán (Chờ Payment API)" (R1). ✅
3. Wardrobe: 3D Fox stage with "Thử ngay" (R1). ✅ 3D appearance **U** (software GL).
4. Shop shows "Tin nhắn · Sắp ra mắt" and "Album · Sắp ra mắt" tabs: small dead ends (P2-07).

## J. Settings → update preference → verify — ⚠️

1. Preferences toggles (sound, animation, Fox encouragement, Fox follow cursor, floating chat) with "LIVE API" (R1/R2). ✅
2. With the API down, an error card sits inside "Giao diện & Ngôn ngữ" (P1-08 / P2-05).
3. **Effect of toggles.** Verifying that "Bong bóng chat nổi" hides chat heads, or that "Hiệu ứng hoạt ảnh" reduces motion, was **U**.
4. **Logout on mobile** is only reachable from Settings → "Phiên đăng nhập" because the header button is off-canvas (P1-01).

---

## Cross-journey friction summary

| Issue | Journeys | Item |
|---|---|---|
| Collaboration invite missing on Task | B, E | P0-01 |
| Superseded Challenge content | E, F | P0-02, P1-06 |
| Identity / fixture collisions | E, G | P1-05 |
| Conflicting streak numbers | C, G | P1-04 |
| Raw API error copy | A, B, D, J | P1-08 |
| Mobile shell overlap and off-canvas | all mobile journeys | P1-01, P1-02 |
| Quest vocabulary / dual model | D | P1-07 |
