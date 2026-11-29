import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Flame,
  Globe,
  Lock,
  MessageCircle,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import styles from './Collaboration.module.css'

export type TaskSocialActionTab = 'share' | 'collaborate' | 'completed'

export interface TaskShareCollabSheetProps {
  open: boolean
  taskId: string
  taskTitle: string
  isTaskCompleted: boolean
  initialTab?: TaskSocialActionTab
  onClose: () => void
}

const CONV_AVATAR_BG = ['#168c78', '#f26b3a', '#16324a', '#d99b1e', '#5b6d82']

function getInitials(title: string): string {
  const parts = title.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function TaskShareCollabSheet({
  open,
  taskId,
  taskTitle,
  isTaskCompleted,
  initialTab = 'share',
  onClose,
}: TaskShareCollabSheetProps) {
  const [tab, setTab] = useState<TaskSocialActionTab>(initialTab)
  const [selectedConvId, setSelectedConvId] = useState<string>('conv-minh-anh')
  const [selectedGroupConvId, setSelectedGroupConvId] = useState<string>('')
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [caption, setCaption] = useState<string>('')
  const [audience, setAudience] = useState<'FRIENDS' | 'PUBLIC' | 'ONLY_ME'>('FRIENDS')
  const [copiedLink, setCopiedLink] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const conversations = useMessengerStore((s) => s.conversations)
  const groupConversations = useMemo(
    () => conversations.filter((c) => c.type === 'GROUP'),
    [conversations]
  )
  const allPeople = useFriendsStore((s) => s.people)
  // P0-01 Privacy: exclude BLOCKED users from collaboration invite picker
  const eligiblePeers = useMemo(
    () => allPeople.filter((p) => p.relation !== 'BLOCKED'),
    [allPeople]
  )
  const socialStreaks = useSocialCollaborationStore((s) => s.socialStreaks)
  const shareTaskReference = useSocialCollaborationStore((s) => s.shareTaskReference)
  const inviteTaskCollaboration = useSocialCollaborationStore((s) => s.inviteTaskCollaboration)
  const shareCompletedActivity = useSocialCollaborationStore((s) => s.shareCompletedActivity)

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setSelectedUserIds([])
    setSelectedGroupConvId('')
    setCaption('')
    setCopiedLink(false)
    setFeedback(null)
    const convs = useMessengerStore.getState().conversations
    const preferredConvId =
      initialTab === 'completed'
        ? convs.find((c) => c.type === 'GROUP')?.id ?? convs[0]?.id
        : convs[0]?.id
    if (preferredConvId) setSelectedConvId(preferredConvId)
  }, [open, initialTab])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const cycleAudience = () => {
    setAudience((prev) =>
      prev === 'FRIENDS' ? 'PUBLIC' : prev === 'PUBLIC' ? 'ONLY_ME' : 'FRIENDS'
    )
  }

  const audienceLabel =
    audience === 'FRIENDS' ? 'Bạn bè' : audience === 'PUBLIC' ? 'Công khai' : 'Chỉ mình tôi'

  const handleShareFeedNow = () => {
    setFeedback({
      kind: 'success',
      text: `Đã chuẩn bị bài chia sẻ “${taskTitle}” lên Bảng tin (${audienceLabel}${
        caption.trim() ? ` · “${caption.trim()}”` : ''
      }) — đang chờ Backend Social Feed Publish API (DEMO).`,
    })
  }

  const togglePeer = (userId: string) => {
    setFeedback(null)
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  const handleInviteCollaborate = () => {
    // F-02: For Group (2+ invitees), require explicit group conversation choice (never silently fall back)
    if (selectedUserIds.length >= 2 && !selectedGroupConvId) {
      setFeedback({
        kind: 'error',
        text: 'Vui lòng chọn nhóm chat đích cho lời mời đồng hành Nhóm.',
      })
      return
    }
    // For Duo (1 invitee), pass undefined so store resolves exact 1:1 conversation for that peer
    const res = inviteTaskCollaboration({
      taskId,
      title: taskTitle,
      inviteeUserIds: selectedUserIds,
      conversationId: selectedUserIds.length >= 2 ? selectedGroupConvId : undefined,
    })
    setFeedback(
      res.ok
        ? {
            kind: 'success',
            text:
              selectedUserIds.length === 1
                ? 'Đã gửi lời mời đồng hành Duo vào cuộc trò chuyện 1:1 của đối phương (Đang chờ chấp nhận · Xem trước).'
                : `Đã gửi lời mời đồng hành Nhóm (${selectedUserIds.length} người · đã gửi vào nhóm chat đã chọn · Xem trước).`,
          }
        : { kind: 'error', text: res.message }
    )
  }

  const handleShareForward = () => {
    const res = shareTaskReference({
      taskId,
      title: taskTitle,
      conversationId: selectedConvId,
    })
    setFeedback(
      res.ok
        ? {
            kind: 'success',
            text: 'Đã gửi thẻ tham chiếu vào Messenger (chỉ xem / lưu bản sao · không tạo nhóm đồng hành, không tính chuỗi).',
          }
        : { kind: 'error', text: res.message }
    )
  }

  const handleShareCompleted = () => {
    const res = shareCompletedActivity({
      sourceActivityId: taskId,
      sourceType: 'TASK',
      publicSummaryTitle: `Hoàn thành: ${taskTitle}`,
      conversationId: selectedConvId,
      activityCompleted: isTaskCompleted,
      verificationStatus: 'LOCAL_DEMO_SIMULATED',
    })
    setFeedback(
      res.ok
        ? {
            kind: 'success',
            text: res.data?.streakMaintainedToday
              ? 'Đã chia sẻ hoàn thành vào nhóm & đạt đủ ngưỡng giữ Chuỗi hôm nay (Mô phỏng cục bộ · Chưa xác minh máy chủ)!'
              : 'Đã chia sẻ hoàn thành vào hội thoại để đóng góp Chuỗi hôm nay (Mô phỏng cục bộ · Chưa xác minh máy chủ).',
          }
        : { kind: 'error', text: res.message }
    )
  }

  const handleCopyLink = () => {
    const url = `${window.location.origin}/work/tasks/${taskId}`
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url)
    }
    setCopiedLink(true)
    setFeedback({ kind: 'success', text: `Đã sao chép liên kết nhiệm vụ: /work/tasks/${taskId}` })
  }

  const messengerList = tab === 'completed' ? conversations.slice(0, 3) : conversations
  const selectedConv = messengerList.find((c) => c.id === selectedConvId) ?? messengerList[0]

  return (
    <div
      className={styles.sheetBackdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={styles.sheetDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-social-sheet-title"
        data-testid="task-share-collab-sheet"
      >
        {/* Facebook-style Centered Header */}
        <div className={styles.fbShareHeader}>
          <h2 id="task-social-sheet-title" className={styles.fbShareTitle}>
            Chia sẻ
          </h2>
          <button
            type="button"
            className={styles.fbCloseBtn}
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.sheetBody}>
          {/* Mode Switcher: Chia sẻ | Mời đồng hành | Giữ chuỗi */}
          <div className={styles.modeTabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'share'}
              className={`${styles.modeTab} ${tab === 'share' ? styles.modeTabActive : ''}`.trim()}
              onClick={() => {
                setTab('share')
                setFeedback(null)
              }}
              data-testid="task-tab-share"
            >
              Chia sẻ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'collaborate'}
              className={`${styles.modeTab} ${
                tab === 'collaborate' ? styles.modeTabActive : ''
              }`.trim()}
              onClick={() => {
                setTab('collaborate')
                setFeedback(null)
              }}
              data-testid="task-tab-collaborate"
            >
              Mời đồng hành
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'completed'}
              className={`${styles.modeTab} ${
                tab === 'completed' ? styles.modeTabActive : ''
              }`.trim()}
              onClick={() => {
                setTab('completed')
                setFeedback(null)
              }}
              data-testid="task-tab-completed"
            >
              Giữ chuỗi
            </button>
          </div>

          {/* Facebook-style Composer Block (Share Tab) */}
          {tab === 'share' && (
            <div className={styles.fbComposerCard}>
              <div className={styles.fbComposerHead}>
                <span className={styles.fbUserAvatar}>LQ</span>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>Bạn</div>
                  <div className={styles.fbPillGroup}>
                    <span className={styles.fbMetaPill}>Bảng tin</span>
                    <button
                      type="button"
                      className={styles.fbMetaPill}
                      onClick={cycleAudience}
                      aria-label="Đổi đối tượng xem"
                    >
                      {audience === 'PUBLIC' ? (
                        <Globe size={11} aria-hidden="true" />
                      ) : audience === 'ONLY_ME' ? (
                        <Lock size={11} aria-hidden="true" />
                      ) : (
                        <Users size={11} aria-hidden="true" />
                      )}
                      <span>{audienceLabel}</span>
                      <ChevronDown size={11} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <textarea
                className={styles.fbTextarea}
                placeholder="Hãy nói gì đó về nhiệm vụ này..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={2}
              />

              <div className={styles.fbTaskPreviewChip}>
                <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {taskTitle}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: isTaskCompleted ? '#168c78' : '#64748b',
                    flexShrink: 0,
                  }}
                >
                  {isTaskCompleted ? '✓ Đã hoàn thành' : 'Đang thực hiện'}
                </span>
              </div>

              <div className={styles.fbComposerFooter}>
                <span style={{ fontSize: 11, color: '#64748b' }}>
                  Không tính vào Chuỗi đồng hành
                </span>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  style={{ minHeight: 36, padding: '0 16px' }}
                  onClick={handleShareFeedNow}
                >
                  Chia sẻ ngay
                </button>
              </div>
            </div>
          )}

          {/* P0-01: Mời đồng hành (Duo 1 người / Nhóm 2+ người, loại bỏ người bị chặn) */}
          {tab === 'collaborate' && (
            <>
              <div className={styles.fbComposerCard}>
                <div className={styles.fbComposerHead}>
                  <span
                    className={styles.fbUserAvatar}
                    style={{ background: 'linear-gradient(135deg, #168c78 0%, #0f6d5d 100%)' }}
                  >
                    <UserPlus size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>
                      Mời đồng hành nhiệm vụ
                    </div>
                    <div className={styles.fbPillGroup}>
                      <span className={styles.fbMetaPill}>
                        {selectedUserIds.length >= 2
                          ? `Nhóm (${selectedUserIds.length} người)`
                          : 'Duo (1 người)'}
                      </span>
                      <span className={styles.fbMetaPill}>Chờ chấp nhận</span>
                      <span className={styles.fbMetaPill}>Minh chứng riêng tư</span>
                    </div>
                  </div>
                </div>
                <div className={styles.fbTaskPreviewChip}>
                  <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {taskTitle}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#168c78', flexShrink: 0 }}>
                    Hợp tác · Không thi đấu
                  </span>
                </div>
              </div>

              <div>
                <div className={styles.fbSectionTitle}>
                  <span>Chọn người đồng hành</span>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>
                    Đã chọn: {selectedUserIds.length}
                  </span>
                </div>
                <div className={styles.fbAvatarStrip}>
                  {eligiblePeers.map((p, idx) => {
                    const selected = selectedUserIds.includes(p.id)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={styles.fbAvatarItem}
                        onClick={() => togglePeer(p.id)}
                        data-testid={`task-collab-peer-${p.slug}`}
                      >
                        <span
                          className={`${styles.fbAvatarCircleWrap} ${
                            selected ? styles.fbAvatarCircleWrapSelected : ''
                          }`.trim()}
                        >
                          <span
                            className={styles.fbAvatarCircle}
                            style={{ background: CONV_AVATAR_BG[idx % CONV_AVATAR_BG.length] }}
                          >
                            {p.initials}
                          </span>
                          {selected && (
                            <span className={styles.fbAvatarCheckBadge} aria-hidden="true">
                              <Check size={11} />
                            </span>
                          )}
                        </span>
                        <span className={styles.fbAvatarName}>{p.displayName}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {selectedUserIds.length >= 2 && (
                <div>
                  <div className={styles.fbSectionTitle}>
                    <span>Chọn nhóm chat đích (bắt buộc cho Nhóm)</span>
                  </div>
                  <div className={styles.fbAvatarStrip}>
                    {groupConversations.map((g, idx) => {
                      const selected = selectedGroupConvId === g.id
                      return (
                        <button
                          key={g.id}
                          type="button"
                          className={styles.fbAvatarItem}
                          onClick={() => {
                            setSelectedGroupConvId(g.id)
                            setFeedback(null)
                          }}
                          data-testid={`task-collab-group-${g.id}`}
                        >
                          <span
                            className={`${styles.fbAvatarCircleWrap} ${
                              selected ? styles.fbAvatarCircleWrapSelected : ''
                            }`.trim()}
                          >
                            <span
                              className={styles.fbAvatarCircle}
                              style={{ background: CONV_AVATAR_BG[idx % CONV_AVATAR_BG.length] }}
                            >
                              <Users size={20} aria-hidden="true" />
                            </span>
                            {selected && (
                              <span className={styles.fbAvatarCheckBadge} aria-hidden="true">
                                <Check size={11} />
                              </span>
                            )}
                          </span>
                          <span className={styles.fbAvatarName}>{g.title}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Synced Facebook-style Streak Card (Giữ chuỗi tab) */}
          {tab === 'completed' && !isTaskCompleted && (
            <div className={styles.fbComposerCard} data-testid="task-completed-locked-notice">
              <div className={styles.fbComposerHead}>
                <span
                  className={styles.fbUserAvatar}
                  style={{ background: 'linear-gradient(135deg, #94a3b8 0%, #64748b 100%)' }}
                >
                  <Lock size={17} aria-hidden="true" />
                </span>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>
                    Chưa thể giữ chuỗi
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    Nộp ảnh minh chứng để hoàn thành nhiệm vụ trước khi gửi giữ chuỗi nhóm / Duo.
                  </div>
                </div>
              </div>
              <div className={styles.fbTaskPreviewChip}>
                <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {taskTitle}
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', flexShrink: 0 }}>
                  Chưa hoàn thành
                </span>
              </div>
            </div>
          )}

          {tab === 'completed' && isTaskCompleted && (
            <div className={styles.fbComposerCard}>
              <div className={styles.fbComposerHead}>
                <span
                  className={styles.fbUserAvatar}
                  style={{ background: 'linear-gradient(135deg, #f26b3a 0%, #e15224 100%)' }}
                >
                  <Flame size={18} aria-hidden="true" />
                </span>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>
                    Gửi minh chứng giữ chuỗi
                  </div>
                  <div className={styles.fbPillGroup}>
                    <span className={styles.fbMetaPill}>Nhóm ≥ 50%</span>
                    <span className={styles.fbMetaPill}>Duo 2/2</span>
                    <span className={styles.fbMetaPill}>Mô phỏng cục bộ</span>
                  </div>
                </div>
              </div>
              <div className={styles.fbTaskPreviewChip}>
                <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {taskTitle}
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#168c78', flexShrink: 0 }}>
                  ✓ Đã hoàn thành
                </span>
              </div>
            </div>
          )}

          {/* Facebook-style Horizontal "Gửi bằng Messenger" Avatar Strip */}
          {(tab === 'share' || isTaskCompleted) && (
            <div>
              <div className={styles.fbSectionTitle}>
                <span>
                  {tab === 'completed'
                    ? 'Gửi minh chứng vào Messenger'
                    : 'Gửi bằng Messenger'}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>
                  {selectedConv ? `Đang chọn: ${selectedConv.title}` : ''}
                </span>
              </div>

              <div className={styles.fbAvatarStrip}>
                {messengerList.map((conv, idx) => {
                  const selected = selectedConvId === conv.id
                  const st = socialStreaks.find((s) => s.conversationId === conv.id)
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      className={styles.fbAvatarItem}
                      onClick={() => setSelectedConvId(conv.id)}
                      data-testid={
                        tab === 'completed'
                          ? `task-completed-conv-${conv.id}`
                          : `task-share-conv-${conv.id}`
                      }
                    >
                      <span
                        className={`${styles.fbAvatarCircleWrap} ${
                          selected ? styles.fbAvatarCircleWrapSelected : ''
                        }`.trim()}
                      >
                        <span
                          className={styles.fbAvatarCircle}
                          style={{ background: CONV_AVATAR_BG[idx % CONV_AVATAR_BG.length] }}
                        >
                          {conv.type === 'GROUP' ? (
                            <Users size={20} aria-hidden="true" />
                          ) : (
                            getInitials(conv.title)
                          )}
                        </span>
                        {selected && (
                          <span className={styles.fbAvatarCheckBadge} aria-hidden="true">
                            <Check size={11} />
                          </span>
                        )}
                      </span>
                      <span className={styles.fbAvatarName}>{conv.title}</span>
                      {tab === 'completed' && st && (
                        <span className={styles.fbAvatarSub}>🔥 {st.currentDays} ngày</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Facebook-style Bottom "Chia sẻ lên" Quick Action Strip */}
          {tab === 'share' && (
            <div>
              <div className={styles.fbSectionTitle} style={{ marginBottom: 4 }}>
                <span>Chia sẻ lên</span>
              </div>
              <div className={styles.fbQuickRow}>
                <button
                  type="button"
                  className={styles.fbQuickAction}
                  onClick={handleCopyLink}
                >
                  <span className={styles.fbQuickIconCircle}>
                    {copiedLink ? <Check size={18} color="#168c78" /> : <Copy size={18} />}
                  </span>
                  <span>{copiedLink ? 'Đã chép' : 'Sao chép link'}</span>
                </button>
                <button
                  type="button"
                  className={styles.fbQuickAction}
                  onClick={() => {
                    setTab('completed')
                    setFeedback(null)
                  }}
                >
                  <span className={styles.fbQuickIconCircle} style={{ background: '#fff1eb', color: '#f26b3a' }}>
                    <Flame size={18} />
                  </span>
                  <span>Giữ Chuỗi</span>
                </button>
                <button
                  type="button"
                  className={styles.fbQuickAction}
                  onClick={handleShareForward}
                >
                  <span className={styles.fbQuickIconCircle} style={{ background: '#e8f7f4', color: '#168c78' }}>
                    <MessageCircle size={18} />
                  </span>
                  <span>Gửi nhanh</span>
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={feedback.kind === 'success' ? styles.successBox : styles.errorBox}
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              data-testid="task-social-sheet-feedback"
            >
              {feedback.text}
            </div>
          )}
        </div>

        <div className={styles.sheetFooter}>
          <button type="button" className={styles.btnSecondary} onClick={onClose}>
            Đóng
          </button>
          {tab === 'share' && (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleShareForward}
              data-testid="task-share-submit-btn"
            >
              <Send size={14} aria-hidden="true" />
              <span>Gửi qua Messenger</span>
            </button>
          )}
          {tab === 'collaborate' && (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleInviteCollaborate}
              disabled={selectedUserIds.length === 0}
              data-testid="task-collab-submit-btn"
            >
              <UserPlus size={14} aria-hidden="true" />
              <span>Gửi lời mời đồng hành</span>
            </button>
          )}
          {tab === 'completed' && (
            <button
              type="button"
              className={styles.btnTeal}
              onClick={handleShareCompleted}
              disabled={!isTaskCompleted}
              data-testid="task-completed-submit-btn"
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Gửi giữ chuỗi</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
