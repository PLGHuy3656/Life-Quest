import type { NotificationCategory } from '@/stores/notificationsStore'
import type { DialogueCollectionFile, DialogueEventType } from './types'

export const NOTIFICATION_CATEGORY_TO_DIALOGUE_EVENT: Record<
  NotificationCategory,
  DialogueEventType
> = {
  FRIENDS: 'NOTIF_FRIENDS',
  TASK_HABIT: 'NOTIF_TASK_HABIT',
  QUEST_REWARD: 'NOTIF_QUEST_REWARD',
  FOX_STREAK: 'NOTIF_FOX_STREAK',
  SOCIAL: 'NOTIF_SOCIAL',
  CHALLENGES: 'NOTIF_CHALLENGES',
  MESSENGER: 'NOTIF_MESSENGER',
  SYSTEM: 'NOTIF_SYSTEM',
}

export const NOTIFICATION_DIALOGUE_COLLECTION: DialogueCollectionFile = {
  category: 'system',
  version: '1.0.0',
  entries: [
    {
      id: 'notif-friends-1',
      event: 'NOTIF_FRIENDS',
      text: 'Bạn có 1 thông báo mới từ Bạn bè — mở xem lời mời kết nối nhé!',
      emotion: 'happy',
      timeOfDay: 'any',
    },
    {
      id: 'notif-friends-2',
      event: 'NOTIF_FRIENDS',
      text: 'Bạn có 1 thông báo mới về Bạn bè! Có người bạn vừa tương tác với bạn đó.',
      emotion: 'playful',
      timeOfDay: 'any',
    },
    {
      id: 'notif-task-1',
      event: 'NOTIF_TASK_HABIT',
      text: 'Bạn có 1 thông báo mới về Nhiệm vụ — cùng Fox kiểm tra tiến độ hôm nay nhé!',
      emotion: 'alert',
      timeOfDay: 'any',
    },
    {
      id: 'notif-task-2',
      event: 'NOTIF_TASK_HABIT',
      text: 'Bạn có 1 thông báo mới nhắc Nhiệm vụ & Thói quen, đừng bỏ lỡ mốc quan trọng nha.',
      emotion: 'encouraging',
      timeOfDay: 'any',
    },
    {
      id: 'notif-quest-1',
      event: 'NOTIF_QUEST_REWARD',
      text: 'Bạn có 1 thông báo mới từ Quest & Phần thưởng — vào xem hành trình ngay nhé!',
      emotion: 'happy',
      timeOfDay: 'any',
    },
    {
      id: 'notif-quest-2',
      event: 'NOTIF_QUEST_REWARD',
      text: 'Bạn có 1 thông báo mới về cột mốc Quest! Fox đang rất hào hứng cùng bạn.',
      emotion: 'encouraging',
      timeOfDay: 'any',
    },
    {
      id: 'notif-streak-1',
      event: 'NOTIF_FOX_STREAK',
      text: 'Bạn có 1 thông báo mới về Chuỗi Streak — hoàn thành 1 bước nhỏ để giữ lửa nhé!',
      emotion: 'alert',
      timeOfDay: 'any',
    },
    {
      id: 'notif-streak-2',
      event: 'NOTIF_FOX_STREAK',
      text: 'Bạn có 1 thông báo mới từ Fox & Streak! Cùng nhau giữ nhịp thật bền bỉ nào.',
      emotion: 'encouraging',
      timeOfDay: 'any',
    },
    {
      id: 'notif-social-1',
      event: 'NOTIF_SOCIAL',
      text: 'Bạn có 1 thông báo mới trên Social — bạn bè vừa cổ vũ hoặc bình luận đó!',
      emotion: 'happy',
      timeOfDay: 'any',
    },
    {
      id: 'notif-social-2',
      event: 'NOTIF_SOCIAL',
      text: 'Bạn có 1 thông báo mới từ khoảnh khắc Social, mở ra xem ai vừa ghé thăm nhé!',
      emotion: 'curious',
      timeOfDay: 'any',
    },
    {
      id: 'notif-challenges-1',
      event: 'NOTIF_CHALLENGES',
      text: 'Bạn có 1 thông báo mới về Thử thách — có lời mời đồng hành mới kìa!',
      emotion: 'playful',
      timeOfDay: 'any',
    },
    {
      id: 'notif-challenges-2',
      event: 'NOTIF_CHALLENGES',
      text: 'Bạn có 1 thông báo mới từ Thử thách Duo & Nhóm, vào xem chi tiết nhé!',
      emotion: 'encouraging',
      timeOfDay: 'any',
    },
    {
      id: 'notif-messenger-1',
      event: 'NOTIF_MESSENGER',
      text: 'Bạn có 1 thông báo mới ở Tin nhắn — có bạn đồng hành vừa nhắn cho bạn đấy!',
      emotion: 'curious',
      timeOfDay: 'any',
    },
    {
      id: 'notif-messenger-2',
      event: 'NOTIF_MESSENGER',
      text: 'Bạn có 1 thông báo mới từ hộp thư Tin nhắn, mở xem ngay kẻo lỡ nhé!',
      emotion: 'happy',
      timeOfDay: 'any',
    },
    {
      id: 'notif-system-1',
      event: 'NOTIF_SYSTEM',
      text: 'Bạn có 1 thông báo mới từ hệ thống LifeQuest — xem nhanh để luôn cập nhật nhé!',
      emotion: 'calm',
      timeOfDay: 'any',
    },
    {
      id: 'notif-system-2',
      event: 'NOTIF_SYSTEM',
      text: 'Bạn có 1 thông báo mới về tài khoản & cài đặt LifeQuest.',
      emotion: 'neutral',
      timeOfDay: 'any',
    },
  ],
}
