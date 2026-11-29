# LIFEQUEST — FE-19E: Frozen Route & Feature Manifest (UI Baseline v1.0)

**Source of Truth:** [router.tsx](file:///D:/Development/LifeQuest_Repo/front-end/src/app/router.tsx)  
**Baseline Status:** `UI_FROZEN` (v1.0)

---

## 1. Frozen Route Inventory

### 1.1 Public & Auth Routes (Outside `AppShell`)

| Route | Component | Shell / Guard | Mode |
| --- | --- | --- | --- |
| `/welcome`, `/index` | `LandingPage` | Public | `UI_FROZEN` |
| `/login` | `LoginPage` | Public | `UI_FROZEN` / API-ready |
| `/register` | `RegisterPage` | Public | `UI_FROZEN` / API-ready |
| `/forgot-password` | `ForgotPasswordPage` | Public | `UI_FROZEN` / API-ready |
| `/reset-password` | `ResetPasswordPage` | Public | `UI_FROZEN` / API-ready |
| `/loading` | `LoadingPage` | Public | `UI_FROZEN` |

### 1.2 Full-Screen Protected Workspace Route (Outside `AppShell`)

| Route | Component | Guard | Mode |
| --- | --- | --- | --- |
| `/work/tasks/:taskId/focus` | `FocusModePage` | `ProtectedRoute (workspace)` | `UI_FROZEN` |

### 1.3 Primary Protected Workspace Routes (Inside `AppShell`)

| Route | Component | Feature Module | Status |
| --- | --- | --- | --- |
| `/` | `DashboardPage` | Dashboard + Personal Streak + Fox Rail | `UI_FROZEN` (API + DEMO streak) |
| `/work/tasks` | `WorkPage` | Tasks Hub | `UI_FROZEN` (API-ready) |
| `/work/tasks/:taskId` | `TaskDetailPage` | Task Detail + Auto-DONE Evidence + 3-tab Share/Collab/Streak Sheet | `UI_FROZEN` (API + DEMO collab) |
| `/work/habits` | `HabitsPage` | Habits Hub + Habit Duel 1v1 (`HabitDuelStreakSheet`) | `UI_FROZEN` (`PROTOTYPE • PENDING API` + DEMO Duel) |
| `/work/quests` | `QuestsPage` | Quests Hub | `UI_FROZEN` (API-ready) |
| `/work/quests/:questId` | `QuestDetailPage` | Quest Detail (`Chặng` checkpoints + `SharedQuestProjectPanel`) | `UI_FROZEN` (API + DEMO project) |
| `/calendar` | `CalendarPage` | Calendar & Schedule | `UI_FROZEN` (API-ready) |
| `/profile`, `/profile/:userId` | `ProfileBoundaryPage` | Adventure Profile & Cosmetics | `UI_FROZEN` (DEMO/Preview profile) |
| `/friends`, `/friends/requests`, `/friends/suggestions` | `FriendsHubPage` | Friends Hub, Requests, Block/Privacy | `UI_FROZEN` (DEMO/Preview) |
| `/notifications` | `NotificationsPage` | Notifications Center (`ALL`, `TASK_HABIT`, `CHALLENGE`, `SOCIAL`, `SYSTEM`) | `UI_FROZEN` (In-memory sync) |
| `/album`, `/album/gallery`, `/album/timeline`, `/album/shared/:albumId`, `/album/:albumId` | `AlbumPage` | Adventure Journal & Pinboard Timeline | `UI_FROZEN` (DEMO/Preview) |
| `/messages`, `/messages/*` | `MessagesPage` | Messenger + Streak/Collab/Duel Cards + Details Panel | `UI_FROZEN` (In-memory sync) |
| `/wardrobe/*` | `WardrobePage` | Fox Wardrobe & Outfit Preview | `UI_FROZEN` (Fox V2 Gate I) |
| `/shop`, `/shop/wallet`, `/shop/profile` | `ShopHubPage` | Experience Shop, Coin Wallet, Profile Cosmetics | `UI_FROZEN` (DEMO/Preview) |
| `/shop/topup` | `ShopTopUpPage` | Coin Top-Up Checkout Flow | `UI_FROZEN` (DEMO/Preview) |
| `/settings` | `SettingsPage` | App Settings, Preferences, Floating Chat Toggle | `UI_FROZEN` |

### 1.4 Compatibility Redirects (Preserved for Deep-Link Safety)

| Legacy / Alias Route | Redirect Target | Reason |
| --- | --- | --- |
| `/work` | `/work/tasks` | Canonical Work landing |
| `/challenges`, `/challenges/*` | `/work/habits` | FE-18K legacy Challenge Hub removal; Habit Duel 1v1 lives in `/work/habits` |
| `/shop/fox` | `/wardrobe/shop` | Canonical Fox shop tab |
| `/preview/social-first` | `/` | Retired preview alias |
| `*` | `/` | Fallback guard |

---

## 2. Included Feature Modules & Stores

| Domain | Key Files (`front-end/src/`) | State Store(s) |
| --- | --- | --- |
| **Application Shell & Tokens** | `components/shell/AppShell.tsx`, `styles/tokens.css`, `components/ui/{Card,Sheet,StateViews}` | — |
| **Collaboration & Social Streak** | `features/collaboration/{TaskShareCollabSheet,MessengerStreakCard,PersonalStreakCard,SharedQuestProjectPanel,HabitDuelStreakSheet,collaborationTypes}` | `stores/socialCollaborationStore.ts`, `stores/personalStreakStore.ts` |
| **Habit Duel 1v1 Rules & Privacy** | `features/challenges/{challengeTypes,challengePrivacy,challengeFoxBridge}` | `stores/challengesStore.ts`, `stores/socialCollaborationStore.ts` |
| **Messenger & Floating Chat** | `features/messages/{MessagesPage,ChatTimeline,ConversationDetailsPanel,messengerFixtures,floating/FloatingChatHost}` | `stores/messengerStore.ts` |
| **Notifications** | `features/notifications/{NotificationsPage,NotificationCardRow}` | `stores/notificationsStore.ts` |
| **Fox V2 & Cinematic Overlay** | `features/mascot/{FoxCompanionView,FoxEventOverlay,ChibiFoxWidget}` | `stores/foxEventOverlayStore.ts` |
| **Profile, Friends, Album, Shop** | `features/{profile,friends,album,shop,wardrobe,settings}/*` | `stores/mockProfileStore.ts` + feature stores |

---

## 3. Verified Responsive Viewports (6-Viewport Matrix)

All primary workspace routes and overlays are verified with `0` horizontal overflow at:
- Desktop: `1440×900`, `1280×800`, `1024×768`
- Tablet: `834×1112` (nav order synced with mobile, `nowrap`, `FloatingChatHost` & Messenger `ChibiFoxWidget` hidden)
- Mobile: `390×844`, `375×812` (compact header, `44×44` bell touch target, safe-area insets, unobstructed Messenger composer)
