import { Link } from 'react-router-dom'
import {
  Bell,
  Check,
  CheckCircle2,
  Coins,
  Flame,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Shield,
  Swords,
  UserPlus,
} from 'lucide-react'
import { useChallengesStore } from '@/stores/challengesStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import type { NotificationCategory, UiNotificationItem } from '@/stores/notificationsStore'
import styles from './NotificationsPage.module.css'

const CATEGORY_VISUAL: Record<
  NotificationCategory,
  { icon: typeof Bell; toneClass: string; label: string }
> = {
  FRIENDS: { icon: UserPlus, toneClass: styles.tone_friends, label: 'Bạn bè' },
  TASK_HABIT: { icon: CheckCircle2, toneClass: styles.tone_task, label: 'Nhiệm vụ' },
  QUEST_REWARD: { icon: Coins, toneClass: styles.tone_quest, label: 'Quest & Thưởng' },
  FOX_STREAK: { icon: Flame, toneClass: styles.tone_streak, label: 'Fox & Streak' },
  SOCIAL: { icon: Heart, toneClass: styles.tone_social, label: 'Social' },
  CHALLENGES: { icon: Swords, toneClass: styles.tone_challenges, label: 'Thử thách' },
  MESSENGER: { icon: MessageCircle, toneClass: styles.tone_messenger, label: 'Tin nhắn' },
  SYSTEM: { icon: Shield, toneClass: styles.tone_system, label: 'Hệ thống' },
}

export interface NotificationCardRowProps {
  item: UiNotificationItem
  compact?: boolean
  onOpenDestination: (item: UiNotificationItem) => void
  onMarkRead: (id: string) => void
  onToggleRead?: (id: string) => void
  onOpenMobileSheet?: (item: UiNotificationItem) => void
}

export function NotificationCardRow({
  item,
  compact = false,
  onOpenDestination,
  onMarkRead,
  onToggleRead,
  onOpenMobileSheet,
}: NotificationCardRowProps) {
  const friendsPeople = useFriendsStore((s) => s.people)
  const acceptFriendRequest = useFriendsStore((s) => s.acceptRequest)
  const declineFriendRequest = useFriendsStore((s) => s.declineRequest)
  const challenges = useChallengesStore((s) => s.challenges)
  const acceptChallengeInvite = useChallengesStore((s) => s.acceptInvite)
  const declineChallengeInvite = useChallengesStore((s) => s.declineInvite)
  const collabInvitations = useSocialCollaborationStore((s) => s.invitations)
  const acceptCollabInvite = useSocialCollaborationStore((s) => s.acceptInvitation)
  const declineCollabInvite = useSocialCollaborationStore((s) => s.declineInvitation)

  const visual = CATEGORY_VISUAL[item.category]
  const Icon = visual.icon
  const isUnread = item.readAt === null

  // Authoritative FE-16 Friends state bound by stable friendUserId / friendRequestId (never inferred from text)
  const linkedPerson =
    item.friendUserId || item.friendRequestId
      ? friendsPeople.find(
          (p) =>
            (item.friendUserId && p.id === item.friendUserId) ||
            (item.friendRequestId && p.requestId === item.friendRequestId)
        )
      : undefined

  const linkedChallenge = item.challengeId
    ? challenges.find((c) => c.id === item.challengeId)
    : undefined

  const linkedCollabInvitation = item.invitationId
    ? collabInvitations.find((inv) => inv.id === item.invitationId)
    : undefined

  const isFriendRequestEvent = item.eventType === 'friend.request' && Boolean(linkedPerson)
  const isChallengeInviteEvent =
    (item.eventType === 'duo.invite' || item.eventType === 'challenge.invite') &&
    Boolean(linkedChallenge)
  const isCollabInvitationEvent = Boolean(linkedCollabInvitation)

  return (
    <article
      className={`${styles.notifCard} ${isUnread ? styles.notifCardUnread : ''} ${
        compact ? styles.notifCardCompact : ''
      }`.trim()}
      data-testid={`notif-card-${item.id}`}
      data-notification-type={item.eventType}
      data-notification-id={item.id}
      data-unread={isUnread ? '1' : '0'}
      data-source={item.source}
    >
      <span className={`${styles.iconMedallion} ${visual.toneClass}`} aria-hidden="true">
        <Icon size={compact ? 17 : 19} />
      </span>

      <div className={styles.notifBodyCol}>
        <div className={styles.notifHeadRow}>
          <button
            type="button"
            className={styles.notifTitleBtn}
            onClick={() => onOpenDestination(item)}
            data-testid={`notif-open-${item.id}`}
          >
            {isUnread && <span className="sr-only">Chưa đọc: </span>}
            {item.title}
          </button>
        </div>

        <p className={styles.notifText}>{item.body}</p>

        <div className={styles.notifMetaRow}>
          <span>{item.relativeTimeLabel}</span>
          <span>•</span>
          <span className={styles.miniTag}>{visual.label}</span>
          {item.source === 'DEMO' && (
            <span className={`${styles.miniTag} ${styles.miniTagDemo}`}>
              {item.isBackendSupportedEvent ? 'DEMO · Hỗ trợ BE' : 'DEMO · UI-only'}
            </span>
          )}
        </div>

        {/* Contextual Actions (Friends Sync + Destination CTA) */}
        {isFriendRequestEvent && linkedPerson ? (
          <div className={styles.notifActionsRow}>
            {linkedPerson.relation === 'PENDING_IN' ? (
              <>
                <button
                  type="button"
                  className={styles.btnTeal}
                  onClick={() => {
                    acceptFriendRequest(linkedPerson.id)
                    onMarkRead(item.id)
                  }}
                  data-testid={`notif-accept-friend-${linkedPerson.slug}`}
                >
                  <Check size={13} aria-hidden="true" />
                  <span>Chấp nhận</span>
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => {
                    declineFriendRequest(linkedPerson.id)
                    onMarkRead(item.id)
                  }}
                  data-testid={`notif-decline-friend-${linkedPerson.slug}`}
                >
                  Từ chối
                </button>
              </>
            ) : linkedPerson.relation === 'FRIEND' ? (
              <>
                <span className={styles.sourcePillLive} data-testid={`notif-accepted-state-${linkedPerson.slug}`}>
                  <Check size={11} aria-hidden="true" />
                  <span>Đã là bạn bè</span>
                </span>
                <Link
                  to={`/profile/${linkedPerson.slug}`}
                  className={styles.btnSecondary}
                  onClick={() => onMarkRead(item.id)}
                >
                  Xem hồ sơ
                </Link>
              </>
            ) : (
              <span className={styles.miniTag} data-testid={`notif-resolved-state-${linkedPerson.slug}`}>
                Lời mời đã xử lý
              </span>
            )}
          </div>
        ) : isChallengeInviteEvent && linkedChallenge ? (
          <div className={styles.notifActionsRow}>
            {linkedChallenge.viewerMembership === 'INVITED' &&
            linkedChallenge.status !== 'CANCELLED' &&
            linkedChallenge.status !== 'COMPLETED' &&
            linkedChallenge.status !== 'EXPIRED' ? (
              <>
                <button
                  type="button"
                  className={styles.btnTeal}
                  onClick={() => {
                    acceptChallengeInvite(linkedChallenge.id)
                    onMarkRead(item.id)
                  }}
                  data-testid={`notif-accept-challenge-${linkedChallenge.id}`}
                >
                  <Check size={13} aria-hidden="true" />
                  <span>Chấp nhận</span>
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => {
                    declineChallengeInvite(linkedChallenge.id)
                    onMarkRead(item.id)
                  }}
                  data-testid={`notif-decline-challenge-${linkedChallenge.id}`}
                >
                  Từ chối
                </button>
              </>
            ) : linkedChallenge.viewerMembership === 'ACTIVE' ? (
              <>
                <span
                  className={styles.sourcePillLive}
                  data-testid={`notif-challenge-accepted-${linkedChallenge.id}`}
                >
                  <Check size={11} aria-hidden="true" />
                  <span>Đã tham gia</span>
                </span>
                <Link
                  to="/work/habits"
                  className={styles.btnSecondary}
                  onClick={() => onMarkRead(item.id)}
                >
                  Mở Thói quen
                </Link>
              </>
            ) : (
              <span
                className={styles.miniTag}
                data-testid={`notif-challenge-resolved-${linkedChallenge.id}`}
              >
                Lời mời đã xử lý
              </span>
            )}
          </div>
        ) : isCollabInvitationEvent && linkedCollabInvitation ? (
          <div className={styles.notifActionsRow}>
            {linkedCollabInvitation.status === 'PENDING' &&
            linkedCollabInvitation.inviterId !== 'user-self' &&
            linkedCollabInvitation.inviteeIds.includes('user-self') ? (
              <>
                <button
                  type="button"
                  className={styles.btnTeal}
                  onClick={() => {
                    acceptCollabInvite(linkedCollabInvitation.id)
                    onMarkRead(item.id)
                  }}
                  data-testid={`notif-accept-inv-${linkedCollabInvitation.id}`}
                >
                  <Check size={13} aria-hidden="true" />
                  <span>Chấp nhận</span>
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => {
                    declineCollabInvite(linkedCollabInvitation.id)
                    onMarkRead(item.id)
                  }}
                  data-testid={`notif-decline-inv-${linkedCollabInvitation.id}`}
                >
                  Từ chối
                </button>
              </>
            ) : (
              <span
                className={styles.miniTag}
                data-testid={`notif-inv-status-${linkedCollabInvitation.id}`}
              >
                {linkedCollabInvitation.status === 'PENDING'
                  ? 'Đã gửi · Đang chờ phản hồi'
                  : linkedCollabInvitation.status === 'ACCEPTED'
                    ? 'Đã tham gia'
                    : linkedCollabInvitation.status === 'CANCELLED'
                      ? 'Đã hủy lời mời'
                      : linkedCollabInvitation.status === 'EXPIRED'
                        ? 'Đã hết hạn'
                        : 'Đã xử lý'}
              </span>
            )}
          </div>
        ) : !compact && item.destination.label ? (
          <div className={styles.notifActionsRow}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => onOpenDestination(item)}
            >
              {item.destination.label}
            </button>
            {onToggleRead && (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => onToggleRead(item.id)}
                data-testid={`notif-toggle-read-${item.id}`}
              >
                {isUnread ? 'Đánh dấu đã đọc' : 'Đánh dấu chưa đọc'}
              </button>
            )}
          </div>
        ) : null}
      </div>

      <div className={styles.notifRightCol}>
        {isUnread && <span className={styles.unreadDot} aria-hidden="true" />}
        {!compact && onOpenMobileSheet && (
          <button
            type="button"
            className={styles.btnIconGhost}
            aria-label={`Tùy chọn cho thông báo: ${item.title}`}
            onClick={() => onOpenMobileSheet(item)}
            data-testid={`notif-more-btn-${item.id}`}
          >
            <MoreHorizontal size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  )
}
