import {
  ArrowUpRight,
  Bell,
  BellOff,
  Compass,
  Flame,
  Image as ImageIcon,
  Lock,
  Plus,
  Swords,
  UserPlus,
  Users,
  X
} from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { MessengerStreakCard } from '@/features/collaboration/MessengerStreakCard'
import { computeRequiredSocialStreakMembers } from '@/features/collaboration/collaborationTypes'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { resolveProfileRouteForConversation } from '@/stores/friendsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import type { ChatImageItem, Conversation } from './messengerTypes'
import styles from './MessagesPage.module.css'

export interface ConversationDetailsPanelProps {
  conversation: Conversation
  sharedImages: ChatImageItem[]
  onClose: () => void
  onToggleMute: (conversationId: string) => void
  onOpenImage: (images: ChatImageItem[], index: number) => void
  onNavigate: (route: string) => void
}

export function ConversationDetailsPanel({
  conversation,
  sharedImages,
  onClose,
  onToggleMute,
  onOpenImage,
  onNavigate
}: ConversationDetailsPanelProps) {
  const isGroup = conversation.type === 'GROUP'
  const allHabitDuels = useSocialCollaborationStore((s) => s.habitDuels)
  const linkedDuels = allHabitDuels.filter((d) => d.conversationId === conversation.id)
  const socialStreak = useSocialCollaborationStore((s) =>
    s.socialStreaks.find((st) => st.conversationId === conversation.id)
  )
  const socialStreakReq = socialStreak
    ? computeRequiredSocialStreakMembers(
        socialStreak.kind,
        socialStreak.activeEligibleMemberIds.length
      )
    : 0
  const socialStreakTodayCount =
    socialStreak?.dailyHistory.find((d) => d.businessDayKey === DEMO_TODAY_KEY)?.qualifiedMemberIds
      .length ?? 0

  return (
    <aside
      className={styles.detailsPanel}
      aria-label="Chi tiết cuộc trò chuyện"
      data-testid="messenger-details-panel"
    >
      <div className={styles.detailsTopBar}>
        <h2 className={styles.detailsHeading}>Chi tiết</h2>
        <button
          type="button"
          className={styles.iconActionBtn}
          onClick={onClose}
          aria-label="Đóng bảng chi tiết"
          data-testid="messenger-close-details-btn"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.detailsScroll}>
        {/* Identity Summary */}
        <div className={styles.detailsIdentity}>
          {isGroup && conversation.groupBadges ? (
            <span className={styles.groupAvatarLg} aria-hidden="true">
              <span className={`${styles.groupAvatarPrimary} ${styles[`tone_${conversation.avatarTone}`]}`}>
                {conversation.groupBadges[0]}
              </span>
              <span className={styles.groupAvatarSecondary}>{conversation.groupBadges[1]}</span>
            </span>
          ) : (
            <span
              className={`${styles.avatarCircleLg} ${styles[`tone_${conversation.avatarTone}`]}`}
              aria-hidden="true"
            >
              {conversation.avatarInitials}
            </span>
          )}
          <h3 className={styles.detailsTitle}>{conversation.title}</h3>
          <p className={styles.detailsSub}>{conversation.subtitle}</p>

          <div className={styles.detailsQuickRow}>
            <button
              type="button"
              className={styles.detailsQuickBtn}
              onClick={() => onToggleMute(conversation.id)}
              aria-pressed={conversation.muted}
              data-testid="messenger-mute-btn"
            >
              {conversation.muted ? (
                <>
                  <BellOff size={15} aria-hidden="true" />
                  <span>Đang tắt</span>
                </>
              ) : (
                <>
                  <Bell size={15} aria-hidden="true" />
                  <span>Thông báo</span>
                </>
              )}
            </button>

            {isGroup ? (
              <button
                type="button"
                className={styles.detailsQuickBtnDisabled}
                disabled
                title="Thêm thành viên vào nhóm đang chờ Backend Group API (FE-06B)"
              >
                <UserPlus size={15} aria-hidden="true" />
                <span>Thêm (Chờ API)</span>
              </button>
            ) : (
              <button
                type="button"
                className={styles.detailsQuickBtn}
                onClick={() => {
                  const peerMember = conversation.members.find((m) => m.id !== 'u-self')
                  onNavigate(resolveProfileRouteForConversation(conversation.id, peerMember?.id))
                }}
                data-testid="messenger-profile-shortcut-btn"
              >
                <ArrowUpRight size={15} aria-hidden="true" />
                <span>Hồ sơ</span>
              </button>
            )}
          </div>
        </div>

        {/* Streak Status Card (FE-18C synced preview + PROVISIONAL boundary) */}
        <section className={styles.detailsSection} aria-label="Trạng thái chuỗi" data-testid="messenger-streak-status-card">
          <div className={styles.detailsSecHead}>
            <Flame size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>{isGroup ? 'Chuỗi nhóm' : 'Chuỗi Duo'}</span>
            <Chip tone="neutral">
              {socialStreak?.isProvisional ? 'PROVISIONAL' : 'DEMO'}
            </Chip>
          </div>
          {socialStreak ? (
            <>
              <MessengerStreakCard conversationId={conversation.id} compact />
              <p className={styles.detailsNote} data-testid="messenger-social-streak-summary" style={{ marginTop: 8 }}>
                <strong>{socialStreak.currentDays} ngày liên tiếp</strong> · Hôm nay:{' '}
                <strong>
                  {socialStreakTodayCount}/{socialStreakReq}
                </strong>{' '}
                thành viên đã chia sẻ Task hoàn thành (
                {socialStreak.kind === 'GROUP' ? 'Nhóm ≥ 50% · ceil(N/2)' : 'Duo 2/2'} · Mô phỏng cục
                bộ).
              </p>
            </>
          ) : (
            <p className={styles.detailsNote}>
              {conversation.streakLabel}. Số ngày chuỗi và hiệu ứng Fox chỉ cập nhật từ Backend Streak
              API — không tự cộng từ tin nhắn cục bộ.
            </p>
          )}
        </section>

        {/* Linked Habit Duel 1v1 in this Conversation (FE-18J/K: only supported Challenge MVP mode) */}
        <section className={styles.detailsSection} aria-label="Habit Duel 1v1 trong hội thoại" data-testid="messenger-linked-challenges">
          <div className={styles.detailsSecHead}>
            <Swords size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>Habit Duel 1v1 ({linkedDuels.length})</span>
          </div>
          {linkedDuels.length > 0 && (
            <div className={styles.sharedQuestList}>
              {linkedDuels.map((duel) => (
                <button
                  key={duel.id}
                  type="button"
                  className={styles.sharedQuestItem}
                  onClick={() => onNavigate('/work/habits')}
                  data-testid={`messenger-details-duel-${duel.id}`}
                >
                  <span className={styles.sharedQuestTitle}>{duel.habitTitle}</span>
                  <span className={styles.sharedQuestMeta}>
                    <Flame size={11} aria-hidden="true" />
                    <span>{duel.durationDays} ngày · {duel.status}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className={styles.detailsQuickBtn}
            style={{ width: '100%', marginTop: 8 }}
            onClick={() => onNavigate('/work/habits')}
            data-testid="messenger-create-challenge-btn"
          >
            <Plus size={14} aria-hidden="true" />
            <span>Thách đấu Habit 1v1</span>
          </button>
        </section>

        {/* Group Members List */}
        {isGroup && (
          <section className={styles.detailsSection} aria-label="Thành viên nhóm">
            <div className={styles.detailsSecHead}>
              <Users size={14} className={styles.accentIcon} aria-hidden="true" />
              <span>Thành viên ({conversation.members.length})</span>
            </div>
            <ul className={styles.memberList}>
              {conversation.members.map((m) => (
                <li key={m.id} className={styles.memberRow}>
                  <span
                    className={`${styles.miniAvatar} ${styles[`tone_${m.tone}`]}`}
                    aria-hidden="true"
                  >
                    {m.initials}
                  </span>
                  <div className={styles.memberInfo}>
                    <span className={styles.memberName}>{m.name}</span>
                    <span className={styles.memberTag}>{m.tagline}</span>
                  </div>
                  {m.role === 'OWNER' && <span className={styles.ownerBadge}>Trưởng nhóm</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Shared Photos Gallery */}
        <section className={styles.detailsSection} aria-label="Ảnh đã chia sẻ">
          <div className={styles.detailsSecHead}>
            <ImageIcon size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>Ảnh chia sẻ ({sharedImages.length})</span>
          </div>
          {sharedImages.length === 0 ? (
            <p className={styles.detailsNote}>Chưa có ảnh nào trong cuộc trò chuyện này.</p>
          ) : (
            <div className={styles.sharedMediaGrid} data-testid="messenger-shared-media-grid">
              {sharedImages.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  className={styles.sharedMediaBtn}
                  onClick={() => onOpenImage(sharedImages, i)}
                  aria-label={`Mở ảnh chia sẻ: ${img.alt}`}
                >
                  <img src={img.src} alt={img.alt} className={styles.sharedMediaImg} />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Shared Quests Preview */}
        <section className={styles.detailsSection} aria-label="Quest chung">
          <div className={styles.detailsSecHead}>
            <Compass size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>Quest đồng hành ({conversation.sharedQuests.length})</span>
          </div>
          {conversation.sharedQuests.length === 0 ? (
            <p className={styles.detailsNote}>Chưa có Quest chung nào.</p>
          ) : (
            <div className={styles.sharedQuestList}>
              {conversation.sharedQuests.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={styles.sharedQuestItem}
                  onClick={() => onNavigate(q.route)}
                >
                  <span className={styles.sharedQuestTitle}>{q.title}</span>
                  <span className={styles.sharedQuestMeta}>
                    <Lock size={11} aria-hidden="true" />
                    <span>{q.statusLabel}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  )
}
