import { Flame, Play, ShieldCheck } from 'lucide-react'
import { FoxStage } from '@/features/journal/JournalPrimitives'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { computeRequiredSocialStreakMembers } from './collaborationTypes'
import styles from './Collaboration.module.css'

export interface MessengerStreakCardProps {
  conversationId: string
  compact?: boolean
}

/**
 * FE-18I — TikTok-inspired Conversation Social Streak Card.
 * - Displayed inside Messenger conversations (ChatTimeline header & ConversationDetailsPanel).
 * - TASK-only qualification: Duo 2/2, Group ceil(N/2).
 * - Click/tap explicitly replays Fox animation via replayEvent (zero store mutation, zero auto-trigger on open).
 */
export function MessengerStreakCard({
  conversationId,
  compact = false,
}: MessengerStreakCardProps) {
  const streak = useSocialCollaborationStore((s) =>
    s.socialStreaks.find((st) => st.conversationId === conversationId)
  )
  const sharedEvents = useSocialCollaborationStore((s) => s.sharedCompletedEvents)
  const replayEvent = useFoxEventOverlayStore((s) => s.replayEvent)

  if (!streak) return null

  const requiredCount = computeRequiredSocialStreakMembers(
    streak.kind,
    streak.activeEligibleMemberIds.length
  )
  const todayRec = streak.dailyHistory.find((d) => d.businessDayKey === DEMO_TODAY_KEY)
  const qualifiedTodayCount = todayRec?.qualifiedMemberIds.length ?? 0
  const recentSharedTasks = sharedEvents
    .filter((e) => e.conversationId === conversationId && e.sourceType === 'TASK')
    .slice(0, 2)

  const isLost = streak.state === 'BROKEN'
  const isMaintained = streak.state === 'MAINTAINED_TODAY'
  const isNeutral = streak.state === 'NEUTRAL'

  const handleReplayFox = () => {
    const isGroup = streak.kind === 'GROUP'
    replayEvent({
      eventId: `replay-${streak.id}-${Date.now()}`,
      kind: isLost ? 'STREAK_LOST' : 'STREAK_MAINTAINED',
      foxEventName: isLost
        ? isGroup
          ? 'GROUP_STREAK_LOST'
          : 'STREAK_LOST'
        : isGroup
          ? 'GROUP_STREAK_ACTIVE'
          : 'STREAK_UPDATED',
      clipId: isLost
        ? isGroup
          ? 'group_streak_lost'
          : 'streak_lost'
        : isGroup
          ? 'group_streak_active'
          : 'streak_active',
      dialogueVi: isLost
        ? isGroup
          ? 'Chuỗi nhóm tạm nghỉ — chia sẻ Task hoàn thành để thắp lại ngọn lửa nhé!'
          : 'Ngọn lửa Duo vừa tạm tắt — cùng Fox bắt đầu lại từ Ngày 1 nhé!'
        : isMaintained
          ? isGroup
            ? `Chuỗi nhóm ${streak.currentDays} ngày đã giữ vững hôm nay (${qualifiedTodayCount}/${requiredCount} người)!`
            : `Ngọn lửa Duo ${streak.currentDays} ngày đã giữ vững hôm nay (2/2 người)!`
          : isGroup
            ? `Cả nhóm cần thêm ${Math.max(1, requiredCount - qualifiedTodayCount)} người chia sẻ Task hoàn thành hôm nay (${qualifiedTodayCount}/${requiredCount}) để giữ chuỗi ${streak.currentDays} ngày!`
            : `Cần thêm ${Math.max(1, 2 - qualifiedTodayCount)} người chia sẻ Task hoàn thành hôm nay (${qualifiedTodayCount}/2) để giữ chuỗi Duo ${streak.currentDays} ngày!`,
      contextTitle: streak.title,
      durationMs: 3500,
    })
  }

  return (
    <div
      style={{
        background: isLost ? '#fff5f2' : 'linear-gradient(135deg, #fffaf2 0%, #ffffff 100%)',
        border: `1px solid ${isLost ? '#f4c2b8' : '#edd9bf'}`,
        borderRadius: 16,
        padding: compact ? '10px 12px' : '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        marginBottom: compact ? 0 : 10,
      }}
      data-testid={compact ? 'messenger-details-streak-card' : 'messenger-chat-streak-card'}
      data-streak-state={streak.state}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <button
            type="button"
            onClick={handleReplayFox}
            aria-label="Chạm Fox để xem lại hoạt ảnh chuỗi"
            data-testid={compact ? 'messenger-details-fox-tap' : 'messenger-chat-fox-tap'}
            style={{
              width: 44,
              height: 44,
              flexShrink: 0,
              overflow: 'hidden',
              borderRadius: 12,
              border: 'none',
              padding: 0,
              background: 'transparent',
              cursor: 'pointer',
            }}
          >
            <FoxStage mood={isLost ? 'camp' : isMaintained ? 'celebrate' : 'cheer'} compact />
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Flame size={14} color={isLost || isNeutral ? '#94a3b8' : '#f26b3a'} aria-hidden="true" />
              <strong style={{ fontSize: 13.5, color: '#16324a' }}>
                {streak.currentDays} ngày · {streak.kind === 'GROUP' ? 'Chuỗi Nhóm' : 'Chuỗi Duo'}
              </strong>
              <span
                className={`${styles.statusPill} ${
                  isLost
                    ? styles.status_IN_PROGRESS
                    : isNeutral
                      ? styles.status_TODO
                      : isMaintained
                        ? styles.status_DONE
                        : styles.status_REVIEW
                }`}
              >
                {isLost
                  ? 'Đã ngắt'
                  : isNeutral
                    ? 'Trung tính'
                    : isMaintained
                      ? 'Đã giữ hôm nay'
                      : 'Đang chờ hôm nay'}
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#5b6d82', marginTop: 2 }}>
              Hôm nay: <strong>{qualifiedTodayCount}/{requiredCount}</strong> thành viên đã chia sẻ{' '}
              <strong>Task hoàn thành</strong> (
              {streak.kind === 'GROUP'
                ? `≥ 50% · ${streak.activeEligibleMemberIds.length} người`
                : '2/2 người'}
              · DEMO)
            </div>
          </div>
        </div>

        <button
          type="button"
          className={styles.btnSecondary}
          style={{ minHeight: 36, padding: '0 10px', flexShrink: 0 }}
          onClick={handleReplayFox}
          aria-label="Xem lại hoạt ảnh Fox chuỗi đồng hành"
          data-testid={compact ? 'messenger-details-replay-fox-btn' : 'messenger-chat-replay-fox-btn'}
        >
          <Play size={13} aria-hidden="true" />
          <span>Xem Fox</span>
        </button>
      </div>

      {recentSharedTasks.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {recentSharedTasks.map((ev) => (
            <span key={ev.eventId} className={styles.rolePill}>
              <ShieldCheck size={11} color="#168c78" aria-hidden="true" />
              <span>
                {ev.ownerDisplayName}: {ev.publicSummaryTitle}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
