# INT-01K — Domain Event to Mascot Mapping Report

## 1. Mapping Principle
All mascot reactions are strictly driven by **committed backend state** or verified Notification V2 / Socket.IO events (`server:notification_new` -> `lifequest:notification_new`). Unverified optimistic client state never triggers permanent celebration reactions. Every mapped event targets an existing verified key in `FoxEventMap.ts`.

## 2. Priority Tiers
| Priority | Value | Usage |
|---|---:|---|
| `CRITICAL` | 60 | Heart loss (`gamification.heart_lost`) |
| `MAJOR` | 50 | Level up, Achievement unlocked, Challenge victory |
| `IMPORTANT` | 30 | Heart recovery, Social streak formed/lost, Challenge invite |
| `NORMAL` | 20 | Task/Habit/Quest completion |
| `AMBIENT` | 10 | Session greeting (`APP_GREETING`), Night sleep (`SLEEP_ENTERED`) |

## 3. Committed Domain Event Mapping Table
| Backend / Runtime Event | Verified `FoxEventMap` Target | Priority | Deduplication Key |
|---|---|---:|---|
| `achievement.unlocked` | `ACHIEVEMENT_UNLOCKED` | 50 | `notif.eventId \|\| notif.id` |
| `gamification.heart_lost` | `QUEST_EXPIRED` | 60 | `notif.eventId \|\| notif.id` |
| `gamification.heart_recovered_discipline` | `TASK_COMPLETED` | 30 | `notif.eventId \|\| notif.id` |
| `gamification.heart_recovered_natural` | `TASK_COMPLETED` | 30 | `notif.eventId \|\| notif.id` |
| `gamification.heart_recovered_coin` | `TASK_COMPLETED` | 30 | `notif.eventId \|\| notif.id` |
| `social_streak.formed` | `GROUP_STREAK_ACTIVE` | 30 | `notif.eventId \|\| notif.id` |
| `social_streak.lost` | `GROUP_STREAK_LOST` | 30 | `notif.eventId \|\| notif.id` |
| `challenge.completed` | `CHALLENGE_WON` | 50 | `notif.eventId \|\| notif.id` |
| `challenge.invite` | `CHALLENGE_INVITED` | 30 | `notif.eventId \|\| notif.id` |
| `authoritativeLevel` increase (`GET /api/v1/today`) | `LEVEL_UP` | 50 | `level_up:<newLevel>` |
| Session mount (`Asia/Ho_Chi_Minh`) | `APP_GREETING` (+ `SLEEP_ENTERED` 22:00–04:59) | 10 | `lq.mascot.greeted.<YYYY-MM-DD>:<phase>` |
