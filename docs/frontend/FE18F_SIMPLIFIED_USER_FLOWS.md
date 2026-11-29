# LIFEQUEST — FE-18F: SIMPLIFIED USER FLOWS & NAVIGATION ARCHITECTURE

**Date:** 2026-11-29  
**Scope:** Simplified contextual entry points replacing the standalone Challenge Hub as the primary experience (zero new top-level navigation tabs).

---

## 1. Navigation Comparison (Existing FE-18C vs Proposed FE-18F)

| Aspect | Existing FE-18C/E | Proposed FE-18F/G/H |
| :--- | :--- | :--- |
| **Top-level Nav Tabs** | 6 tabs (no Challenges tab) | **Unchanged (6 tabs — zero new top-level nav)** |
| **Primary Entry Points** | Direct `/challenges` URL, Friends/Profile/Messenger shortcuts | **Contextual actions directly inside:**<br>1. Task Create / Task Detail (`/work/tasks/:taskId`)<br>2. Quest Create / Quest Detail (`/work/quests/:questId`)<br>3. Habit Page (`/work/habits`)<br>4. Messenger 1:1 & Group (`/messages`)<br>5. Notifications (`/notifications`) |
| **Creation UX** | Generic 5-step Challenge Wizard | **Lightweight contextual sheets/dialogs** tailored to the object (Task Share/Collab Sheet, Quest Share/Collab Sheet, Habit Duel/Streak Sheet) |
| **Existing `/challenges/*` Routes** | Primary Hub & Detail | **Preserved as compatibility paths** until later approved deprecation |

---

## 2. Core User Flows

### Flow A: Task Collaboration (Share/Forward vs Invite to Collaborate)
```mermaid
flowchart LR
    T["Task Create / Detail (/work/tasks/:taskId)"] --> A1["A. Chia sẻ / Chuyển tiếp (Share/Forward)"]
    T --> A2["B. Mời đồng hành (Invite to Collaborate)"]
    A1 --> M1["Chọn bạn / hội thoại Messenger"] --> C1["Thẻ tham chiếu Task (Chỉ xem / Lưu bản sao · KHÔNG tạo tiến độ chung / KHÔNG tạo Challenge)"]
    A2 --> M2["Chọn 1 bạn (Duo) hoặc 2+ / Nhóm chat (Group)"] --> INV["Tạo CollaborationInvitation (PENDING)"]
    INV --> MC["Hiện thẻ lời mời trong Messenger + Notifications"]
    MC --> ACC["Người nhận bấm Chấp nhận"] --> FOX["Full-Screen Fox Event Overlay (challenge_accept)"]
    FOX --> COL["TaskCollaboration ACTIVE (Chỉ hiện tiến độ tổng hợp · Ảnh bằng chứng giữ PRIVATE)"]
```

- **Key Distinctions:**
  - **Share / Forward:** Receiver sees title/summary and may click `Lưu bản sao vào Việc của tôi` (demo/preview). Zero shared progress, zero Challenge created.
  - **Invite to Collaborate:** 2 participants = **Duo Collaboration**; 3+ participants = **Group Collaboration**. Each invitee must accept before joining.

### Flow B: Quest Collaboration
```mermaid
flowchart LR
    Q["Quest Create / Detail (/work/quests/:questId)"] --> Q1["Chia sẻ / Chuyển tiếp vào Messenger"]
    Q --> Q2["Mời tham gia Quest (1 người / Nhóm)"]
    Q2 --> QINV["CollaborationInvitation (PENDING) trong Messenger & Notifications"]
    QINV --> QACC["Chấp nhận → Fox Event Overlay (challenge_accept)"]
    QACC --> QMVP["MVP: Mỗi thành viên tiến hành trên bản sao Quest của mình · Thanh tiến độ hiển thị số chặng tổng hợp đã cấp quyền"]
```

- **MVP Recommendation:** Shared template with individual private executions + authorized aggregate milestone progress (`3/5 chặng`). Full single-row co-editing deferred to Phase 2.

### Flow C: Habit Duel & Duo/Group Streak (Primary Competitive & Streak Source)
```mermaid
flowchart LR
    H["Habit Page (/work/habits) hoặc Messenger"] --> H1["Thách đấu Habit 1v1 (Habit Duel)"]
    H --> H2["Giữ chuỗi Duo (Cooperative Duo Streak)"]
    H --> H3["Giữ chuỗi Nhóm (Cooperative Group Streak)"]
    H1 --> HINV["Lời mời (Ngày bắt đầu chung · Chỉ tính từ ngày bắt đầu, KHÔNG so chuỗi cũ)"]
    HINV --> HACC["Chấp nhận → Fox Event Overlay (challenge_accept)"]
    HACC --> DAY["Điểm danh hợp lệ mỗi ngày (tối đa 1 lần/người/ngày · Asia/Ho_Chi_Minh)"]
    DAY --> MAINTAIN["Cả hai / Cả nhóm đạt hôm nay → Fox Event Overlay (streak_active / streak_cheer)"]
    DAY --> MISS["Bỏ lỡ hạn ngày → Fox Event Overlay (streak_lost / group_streak_lost)"]
    DAY --> END["Hết thời hạn Duel → Tổng kết Thắng / Hòa / Động viên (không cược Xu)"]
```

- **Strict Habit Challenge Rules:**
  1. **Common start date:** Never compare historical streaks accumulated before the challenge started.
  2. **Group Streak is cooperative by default** — no competitive leaderboard unless explicitly an opt-in challenge.
  3. **Idempotent daily qualification:** Duplicate daily actions never inflate `currentValue` or `streak.days`.

---

## 3. Unified Invitation Lifecycle (Task, Quest & Habit)

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SENT : Inviter submits contextual sheet
    SENT --> PENDING : Delivered to Messenger card & Notification (same stable ID)
    PENDING --> ACCEPTED : Invitee accepts from Messenger OR Notifications
    PENDING --> DECLINED : Invitee declines from Messenger OR Notifications
    PENDING --> CANCELLED : Inviter cancels before acceptance
    PENDING --> EXPIRED : Expiry window / start deadline elapsed
```

- **Single Source of Truth:** Accepting or declining from **either** Messenger or Notifications updates the **exact same** `CollaborationInvitation` record (stable ID, zero duplicate cards/notifications).
- **Honest Demo Boundary:** Demo cards in local Zustand state are explicitly badged `DEMO · Xem trước cục bộ` and never claim real delivery to another account.
