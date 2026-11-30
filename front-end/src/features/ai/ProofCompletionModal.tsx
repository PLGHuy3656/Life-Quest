import { useEffect, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BookOpen, Camera, Globe, Loader2, Upload, Users, X } from 'lucide-react'
import { executionsApi } from '@/services/api/executionsApi'
import { mediaApi, type MediaCategory } from '@/services/api/mediaApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import { proofsApi } from '@/services/api/proofsApi'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { useAuthStore } from '@/stores/authStore'
import { MemoriesCinemaCard } from './MemoriesCinemaCard'
import type { ProofShareTarget } from '@/types/ai'

export interface ProofCompletionModalProps {
  open: boolean
  questId: string
  questTitle: string
  questDescription?: string
  executionId?: string
  category?: 'task' | 'habit' | 'quest'
  onClose: () => void
  onVerifiedComplete: (shareTarget: ProofShareTarget, caption: string) => void
}

interface RealJournalItem {
  id: string
  questTitle: string
  imageUrl: string
  caption: string
  shareLabel: string
}

const SHARE_OPTIONS: Array<{
  target: ProofShareTarget
  title: string
  subtitle: string
  icon: typeof BookOpen
}> = [
  {
    target: 'PRIVATE_JOURNAL',
    title: 'Chỉ lưu vào Nhật ký cá nhân',
    subtitle: 'Riêng tư — lưu ảnh minh chứng trên máy chủ cho nhiệm vụ này.',
    icon: BookOpen
  },
  {
    target: 'GROUP_CHAT',
    title: 'Chia sẻ cho Bạn bè / Nhóm chat',
    subtitle: 'Gửi thẻ thành tích vào phòng chat bạn bè hoặc nhóm đã tham gia.',
    icon: Users
  },
  {
    target: 'SOCIAL_FEED',
    title: 'Đăng lên Bảng tin Social',
    subtitle: 'Chia sẻ công khai lên Bảng tin để bạn bè cổ vũ và tương tác.',
    icon: Globe
  }
]

export function ProofCompletionModal({
  open,
  questId,
  questTitle,
  questDescription: _questDescription,
  executionId,
  category = 'quest',
  onClose,
  onVerifiedComplete
}: ProofCompletionModalProps) {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))

  const [tab, setTab] = useState<'verify' | 'journal'>('verify')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [imageDataUrl, setImageDataUrl] = useState<string>('')
  const [userNote, setUserNote] = useState<string>('')
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  const [shareTarget, setShareTarget] = useState<ProofShareTarget>('PRIVATE_JOURNAL')
  const [caption, setCaption] = useState<string>('')
  const [conversations, setConversations] = useState<ConversationDto[]>([])
  const [selectedConvId, setSelectedConvId] = useState<string>('')
  const [journalEntries, setJournalEntries] = useState<RealJournalItem[]>([])
  const [journalFilter, setJournalFilter] = useState<'all' | 'task' | 'habit' | 'quest'>('all')

  useEffect(() => {
    if (!open) return
    setTab('verify')
    setUserNote('')
    setSelectedFile(null)
    setImageDataUrl('')
    setShareTarget('PRIVATE_JOURNAL')
    setCaption('')
    setPublishError(null)
  }, [open, questId])

  useEffect(() => {
    if (!open || !isAuthenticated) return
    let active = true

    const loadData = async () => {
      try {
        const mediaFilter: MediaCategory | undefined =
          journalFilter === 'all' ? undefined : journalFilter
        const [convs, mediaList, execProofs] = await Promise.all([
          messagesApi.getConversations().catch(() => [] as ConversationDto[]),
          mediaApi.listByCategory(mediaFilter).catch(() => []),
          executionId ? proofsApi.listByExecution(executionId).catch(() => []) : Promise.resolve([])
        ])
        if (!active) return
        setConversations(convs)
        if (convs.length > 0 && !selectedConvId) {
          setSelectedConvId(convs[0].id)
        }

        const items: RealJournalItem[] = []
        if (journalFilter === 'all') {
          for (const p of execProofs) {
            if (p.media?.url) {
              items.push({
                id: p.id,
                questTitle,
                imageUrl: p.media.url,
                caption: `Minh chứng (${p.visibility})`,
                shareLabel: p.visibility === 'PRIVATE' ? '📓 Nhật ký riêng tư' : '🌐 Đã chia sẻ'
              })
            }
          }
        }
        for (const m of mediaList) {
          if (
            m.url &&
            (journalFilter !== 'all' ||
              m.category === 'task' ||
              m.category === 'habit' ||
              m.category === 'quest') &&
            !items.some((i) => i.imageUrl === m.url)
          ) {
            items.push({
              id: m.id,
              questTitle: m.originalName || `Ảnh ${m.category}`,
              imageUrl: m.url,
              caption: `Lưu trữ thật (${m.category.toUpperCase()})`,
              shareLabel: `📁 ${m.category.toUpperCase()}`
            })
          }
        }
        setJournalEntries(items)
      } catch {
        // ignore background fetch failure
      }
    }

    void loadData()
    return () => {
      active = false
    }
  }, [open, isAuthenticated, executionId, questTitle, currentUser?.id, selectedConvId, journalFilter])

  if (!open) return null

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    setPublishError(null)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleConfirmPublish = async () => {
    if (!selectedFile || publishing) return
    if (!isAuthenticated) {
      setPublishError('Vui lòng đăng nhập để tải ảnh minh chứng lên máy chủ.')
      return
    }
    if (shareTarget === 'GROUP_CHAT' && !selectedConvId) {
      setPublishError('Vui lòng chọn một cuộc hội thoại để chia sẻ.')
      return
    }

    const finalCaption =
      caption.trim() || userNote.trim() || `Đã hoàn thành "${questTitle}"`
    setPublishing(true)
    setPublishError(null)

    try {
      // 1. Nén & upload ảnh thật lên POST /api/v1/media/upload kèm category
      const uploaded = await mediaApi.uploadImage(selectedFile, category)

      // 2. Xác định executionId thật
      let targetExecutionId = executionId
      if (!targetExecutionId) {
        const createdExec = await executionsApi.create({ questId, startImmediately: true })
        targetExecutionId = createdExec.id
      }

      // 3. Tạo bản ghi QuestProof gắn với mediaId thật
      const createdProof = await proofsApi.createProof(targetExecutionId!, {
        mediaId: uploaded.mediaId,
        visibility: shareTarget === 'PRIVATE_JOURNAL' ? 'PRIVATE' : 'FRIENDS'
      })

      // 4. Chốt hoàn thành execution để kích hoạt cập nhật Streak & XP/Coin thật trên Backend
      let rewardsSummaryText = ''
      try {
        const completedRes = await executionsApi.complete(targetExecutionId!)
        const r = completedRes?.rewardsEarned
        if (r && (r.xp > 0 || r.coin > 0)) {
          const bonusPart =
            typeof r.currentStreak === 'number' && r.currentStreak > 0
              ? ` • Chuỗi ${r.currentStreak} ngày (+${r.streakBonusPct ?? 0}%)`
              : ''
          rewardsSummaryText = ` (+${r.xp} XP • +${r.coin} Coin${bonusPart})`
        }
      } catch {
        // Ignore if execution was already completed or still planned -> try start then complete
        try {
          await executionsApi.start(targetExecutionId!)
          const completedRes = await executionsApi.complete(targetExecutionId!)
          const r = completedRes?.rewardsEarned
          if (r && (r.xp > 0 || r.coin > 0)) {
            const bonusPart =
              typeof r.currentStreak === 'number' && r.currentStreak > 0
                ? ` • Chuỗi ${r.currentStreak} ngày (+${r.streakBonusPct ?? 0}%)`
                : ''
            rewardsSummaryText = ` (+${r.xp} XP • +${r.coin} Coin${bonusPart})`
          }
        } catch {
          // Ignore if already completed (409/400)
        }
      }

      // 5. Chia sẻ theo lựa chọn
      if (shareTarget === 'SOCIAL_FEED') {
        await proofsApi.shareProof(createdProof.id, {
          visibility: 'PUBLIC',
          caption: finalCaption
        })
      } else if (shareTarget === 'GROUP_CHAT' && selectedConvId) {
        await messagesApi.sendMessage(selectedConvId, {
          type: 'PROOF_SHARE',
          content: finalCaption,
          metadata: {
            postId: null,
            mediaUrl: uploaded.url,
            caption: finalCaption,
            authorName: currentUser?.username || 'Bạn'
          },
          mediaIds: [uploaded.mediaId]
        })
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['work', 'executions'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'quests'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'quest'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', 'userMe'] }),
        queryClient.invalidateQueries({ queryKey: ['task-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['social-feed'] }),
        queryClient.invalidateQueries({ queryKey: ['execution-proofs'] }),
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['gamification'] }),
        queryClient.invalidateQueries({ queryKey: ['streaks'] }),
        queryClient.invalidateQueries({ queryKey: ['today'] }),
        queryClient.invalidateQueries({ queryKey: ['quests'] }),
        queryClient.invalidateQueries({ queryKey: ['executions'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] })
      ])

      const targetLabel =
        shareTarget === 'SOCIAL_FEED'
          ? 'Bảng tin Social'
          : shareTarget === 'GROUP_CHAT'
            ? 'Nhóm chat bạn bè'
            : 'Nhật ký cá nhân'

      aiNotificationBus.push({
        title: `📷 Đã lưu ảnh xác thực vào ${targetLabel}${rewardsSummaryText}`,
        body: `Nhiệm vụ "${questTitle}" — ${finalCaption}`,
        category: shareTarget === 'GROUP_CHAT' ? 'GROUP_STREAK' : 'PROGRESS',
        priority: 'NORMAL'
      })
      onVerifiedComplete(shareTarget, finalCaption)
      onClose()
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Không thể tải ảnh minh chứng lên máy chủ.')
    } finally {
      setPublishing(false)
    }
  }

  const getConvLabel = (conv: ConversationDto) => {
    if (conv.type === 'GROUP') return conv.name || 'Nhóm chat'
    const other = conv.members.find((m) => m.userId !== currentUser?.id)
    return other?.user?.profile?.displayName || other?.user?.username || 'Cuộc trò chuyện 1-1'
  }

  return (
    <div
      role="dialog"
      aria-label="Xác thực ảnh hoàn thành nhiệm vụ"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1160,
        background: 'rgba(15, 23, 42, 0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(540px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#fffaf4',
          borderRadius: 22,
          padding: 20,
          boxShadow: '0 24px 60px rgba(15,23,42,0.3)',
          border: '1.5px solid #f0dfd0',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Camera size={20} color="#f26733" />
            <div>
              <h3 style={{ margin: 0, fontSize: 16.5, color: '#182640' }}>
                Xác thực hoàn thành nhiệm vụ
              </h3>
              <div style={{ fontSize: 12, color: '#64748b' }}>{questTitle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ xác thực"
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              border: '1px solid #e5d8c8',
              background: '#fff',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={() => setTab('verify')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: 10,
              border: tab === 'verify' ? '1.5px solid #f26733' : '1px solid #e5d8c8',
              background: tab === 'verify' ? '#fff2e8' : '#fff',
              fontWeight: 700,
              fontSize: 12.5,
              cursor: 'pointer'
            }}
          >
            📷 Gửi ảnh xác thực
          </button>
          <button
            type="button"
            onClick={() => setTab('journal')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: 10,
              border: tab === 'journal' ? '1.5px solid #0f6a5b' : '1px solid #e5d8c8',
              background: tab === 'journal' ? '#ecfdf5' : '#fff',
              fontWeight: 700,
              fontSize: 12.5,
              cursor: 'pointer'
            }}
          >
            📓 Nhật ký &amp; Thước phim ({journalEntries.length})
          </button>
        </div>

        {tab === 'journal' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  ['all', 'Tất cả'],
                  ['task', 'Task'],
                  ['habit', 'Habit'],
                  ['quest', 'Quest']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setJournalFilter(key)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 8,
                    border: journalFilter === key ? '1.5px solid #0f6a5b' : '1px solid #e5d8c8',
                    background: journalFilter === key ? '#ecfdf5' : '#fff',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer'
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <MemoriesCinemaCard />
            {journalEntries.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                Chưa có ảnh hoàn thành nào được lưu. Hãy gửi ảnh xác thực nhiệm vụ đầu tiên nhé!
              </div>
            ) : (
              journalEntries.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: '#fff',
                    borderRadius: 14,
                    padding: 12,
                    border: '1px solid #eadfd2',
                    display: 'flex',
                    gap: 12
                  }}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.questTitle}
                    style={{
                      width: 72,
                      height: 72,
                      objectFit: 'cover',
                      borderRadius: 10,
                      flexShrink: 0
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#182640' }}>
                      {item.questTitle}
                    </div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>{item.caption}</div>
                    <div style={{ fontSize: 11, color: '#0f6a5b', fontWeight: 700, marginTop: 4 }}>
                      {item.shareLabel}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label
              style={{
                border: '2px dashed #dfbda0',
                borderRadius: 14,
                padding: 16,
                background: '#fff',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer'
              }}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              {imageDataUrl ? (
                <img
                  src={imageDataUrl}
                  alt="Ảnh xác thực"
                  style={{ maxHeight: 190, maxWidth: '100%', borderRadius: 12, objectFit: 'contain' }}
                />
              ) : (
                <>
                  <Upload size={24} color="#f26733" />
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#182640' }}>
                    Chọn hoặc chụp ảnh xác thực hoàn thành
                  </span>
                  <span style={{ fontSize: 11.5, color: '#64748b' }}>
                    Hỗ trợ JPG, PNG, WEBP — Ảnh sẽ được nén &amp; lưu thật lên máy chủ
                  </span>
                </>
              )}
            </label>

            <input
              type="text"
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              placeholder="Ghi chú ngắn (tùy chọn)..."
              style={{
                padding: '9px 12px',
                borderRadius: 12,
                border: '1.5px solid #e5d8c8',
                fontSize: 13,
                background: '#fff'
              }}
            />

            {selectedFile && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#182640' }}>
                  Chọn nơi lưu hoặc chia sẻ thành tích:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SHARE_OPTIONS.map((opt) => {
                    const Icon = opt.icon
                    const active = shareTarget === opt.target
                    return (
                      <button
                        key={opt.target}
                        type="button"
                        onClick={() => setShareTarget(opt.target)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 12,
                          border: active ? '2px solid #f26733' : '1px solid #e5d8c8',
                          background: active ? '#fff4eb' : '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          cursor: 'pointer'
                        }}
                      >
                        <Icon size={17} color={active ? '#f26733' : '#64748b'} />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#182640' }}>
                            {opt.title}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>{opt.subtitle}</div>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {shareTarget === 'GROUP_CHAT' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label htmlFor="proof-group-select" style={{ fontSize: 12, fontWeight: 700, color: '#182640' }}>
                      Chọn cuộc trò chuyện / nhóm nhận ảnh:
                    </label>
                    <select
                      id="proof-group-select"
                      value={selectedConvId}
                      onChange={(e) => setSelectedConvId(e.target.value)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        border: '1.5px solid #e5d8c8',
                        fontSize: 12.5,
                        background: '#fff'
                      }}
                    >
                      {conversations.length === 0 ? (
                        <option value="">Chưa có phòng chat nào — hãy tạo ở trang Tin nhắn</option>
                      ) : (
                        conversations.map((conv) => (
                          <option key={conv.id} value={conv.id}>
                            {conv.type === 'GROUP' ? '👥 ' : '💬 '}
                            {getConvLabel(conv)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Thêm cảm nghĩ..."
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: '1.5px solid #e5d8c8',
                    fontSize: 12.5,
                    fontFamily: 'inherit'
                  }}
                />

                {publishError && (
                  <div style={{ color: '#dc2626', fontSize: 12, fontWeight: 600 }} role="alert">
                    {publishError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleConfirmPublish()}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#059669',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 13.5,
                    cursor: publishing ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8
                  }}
                >
                  {publishing && <Loader2 size={15} />}
                  <span>{publishing ? 'Đang tải ảnh & hoàn thành...' : 'Xác nhận'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
