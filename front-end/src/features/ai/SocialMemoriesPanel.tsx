import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  Camera,
  Coins,
  Flag,
  Plus,
  RefreshCw,
  ThumbsUp,
  Users
} from 'lucide-react'
import { apiRequest } from '@/services/api/httpClient'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import {
  socialApi,
  type DuoDto,
  type FriendItemDto,
  type SocialPostDto
} from '@/services/api/socialApi'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { MemoriesCinemaCard } from './MemoriesCinemaCard'

type SocialSubTab = 'DUO_GROUP' | 'FEED_CINEMA'
type PhotoShape = 'RECTANGLE' | 'SQUARE' | 'CIRCLE' | 'TRIANGLE'

const PHOTO_SHAPE_OPTIONS: Array<{ value: PhotoShape; label: string }> = [
  { value: 'RECTANGLE', label: 'Chữ nhật' },
  { value: 'SQUARE', label: 'Vuông' },
  { value: 'CIRCLE', label: 'Tròn' },
  { value: 'TRIANGLE', label: 'Tam giác' }
]

export function SocialMemoriesPanel() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const currentUser = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))

  const [subTab, setSubTab] = useState<SocialSubTab>('DUO_GROUP')
  const [loading, setLoading] = useState(false)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [xp, setXp] = useState(0)
  const [level, setLevel] = useState(1)
  const [coin, setCoin] = useState(0)

  const [friends, setFriends] = useState<FriendItemDto[]>([])

  const [duos, setDuos] = useState<DuoDto[]>([])
  const [groupConvs, setGroupConvs] = useState<ConversationDto[]>([])
  const [newDuoPartnerId, setNewDuoPartnerId] = useState('')
  const [quickDuoTitle, setQuickDuoTitle] = useState('')
  const [quickDuoDays, setQuickDuoDays] = useState<3 | 7 | 20>(7)
  const [quickDuoStake, setQuickDuoStake] = useState<0 | 20 | 50 | 100>(20)
  const [quickDuoTarget, setQuickDuoTarget] = useState<'PERSONAL' | 'GROUP'>('PERSONAL')
  const [quickDuoGroupId, setQuickDuoGroupId] = useState('')
  const [sendingQuickDuo, setSendingQuickDuo] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([])

  const [feedPosts, setFeedPosts] = useState<SocialPostDto[]>([])
  const [uploadingProofId, setUploadingProofId] = useState<string | null>(null)

  // Quick photo upload to Social Feed
  const [quickPhotoFile, setQuickPhotoFile] = useState<File | null>(null)
  const [quickPhotoCaption, setQuickPhotoCaption] = useState('')
  const [quickPhotoShape, setQuickPhotoShape] = useState<PhotoShape>('RECTANGLE')
  const [uploadingQuickPhoto, setUploadingQuickPhoto] = useState(false)

  const notify = (kind: 'ok' | 'err', text: string) => {
    setBanner({ kind, text })
  }

  const refreshAll = useCallback(async () => {
    if (!isAuthenticated) return
    setLoading(true)
    try {
      const [gamif, friendList, duoList, convList, posts] = await Promise.all([
        apiRequest<{ totalXp: number; level: number; coinBalance: number }>('/gamification/me').catch(() => null),
        socialApi.getFriends().catch(() => [] as FriendItemDto[]),
        socialApi.getDuos().catch(() => [] as DuoDto[]),
        messagesApi.getConversations().catch(() => [] as ConversationDto[]),
        socialApi.getFeed({ page: 1, limit: 20 }).catch(() => [] as SocialPostDto[])
      ])

      if (gamif) {
        setXp(Number(gamif.totalXp ?? 0))
        setLevel(Number(gamif.level ?? 1))
        setCoin(Number(gamif.coinBalance ?? 0))
      }
      setFriends(friendList)
      if (friendList.length > 0 && !newDuoPartnerId) {
        setNewDuoPartnerId(friendList[0].id)
      }
      setDuos(duoList.filter((d) => d.status === 'PENDING' || d.status === 'ACTIVE'))
      const groups = convList.filter((c: ConversationDto) => c.type === 'GROUP')
      setGroupConvs(groups)
      if (groups.length > 0 && !quickDuoGroupId) {
        setQuickDuoGroupId(groups[0].id)
      }
      setFeedPosts(posts)
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, newDuoPartnerId, quickDuoGroupId])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  useEffect(() => {
    if (!isAuthenticated) return
    const unsubNotif = socketClient.subscribeNotifications(() => {
      void refreshAll()
    })
    const unsubDuo = socketClient.on('duo:updated', () => {
      void refreshAll()
    })
    return () => {
      unsubNotif()
      unsubDuo()
    }
  }, [isAuthenticated, refreshAll])

  if (!isAuthenticated) {
    return (
      <div style={{ padding: 16, borderRadius: 14, background: '#fff', border: '1px solid #e5d8c8', fontSize: 13 }}>
        Vui lòng đăng nhập để sử dụng Duo, Nhóm chat và Bảng tin Social.
      </div>
    )
  }

  const handleQuickPostPhoto = async () => {
    if (!quickPhotoFile) {
      notify('err', 'Vui lòng chọn một ảnh từ máy trước khi đăng.')
      return
    }
    setUploadingQuickPhoto(true)
    try {
      const uploaded = await mediaApi.uploadImage(quickPhotoFile, 'social')
      await socialApi.createPost({
        postType: 'MANUAL',
        sourceType: 'MEDIA',
        sourceId: uploaded.mediaId,
        visibility: 'PUBLIC',
        caption: quickPhotoCaption.trim() || undefined,
        imageShape: quickPhotoShape
      })
      setQuickPhotoFile(null)
      setQuickPhotoCaption('')
      await Promise.all([
        refreshAll(),
        queryClient.invalidateQueries({ queryKey: ['social-feed'] })
      ])
      notify('ok', 'Đã đăng ảnh lên Bảng tin Social!')
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể đăng ảnh lên Social.')
    } finally {
      setUploadingQuickPhoto(false)
    }
  }

  const handleSendQuickDuo = async () => {
    const title = quickDuoTitle.trim() || `Thử thách Duo ${quickDuoDays} ngày`
    setSendingQuickDuo(true)
    try {
      if (quickDuoTarget === 'PERSONAL') {
        if (!newDuoPartnerId) {
          notify('err', 'Vui lòng chọn một người bạn để mời Duo.')
          return
        }
        const createdDuo = await socialApi.createDuo(
          newDuoPartnerId,
          title,
          quickDuoDays,
          quickDuoStake
        )
        const invitedMember = createdDuo.members?.find((m) => m.userId === newDuoPartnerId)
        try {
          const directConv = await messagesApi.createDirectConversation(newDuoPartnerId)
          await messagesApi.sendMessage(directConv.id, {
            type: 'HABIT_DUEL_INVITE',
            content: `Mời bạn tham gia thử thách Duo "${title}" (${quickDuoDays} ngày${quickDuoStake > 0 ? ` • Cược ${quickDuoStake} Coin` : ''})!`,
            metadata: {
              duoId: createdDuo.id,
              memberId: invitedMember?.id ?? null,
              title,
              durationDays: quickDuoDays,
              stakeCoins: quickDuoStake,
              inviterName: currentUser?.username || 'Bạn',
              inviterId: currentUser?.id,
              targetRoute: `/work/quests/duo/${createdDuo.id}`
            }
          })
        } catch {
          // Duo created even if direct chat message fails
        }
        setQuickDuoTitle('')
        notify('ok', `Đã gửi kèo Duo "${title}" tới bạn bè!`)
        await refreshAll()
      } else {
        if (!quickDuoGroupId) {
          notify('err', 'Vui lòng chọn một nhóm chat để gửi kèo Duo.')
          return
        }
        await messagesApi.sendMessage(quickDuoGroupId, {
          type: 'HABIT_DUEL_INVITE',
          content: `⚡ Kèo Duo mở: "${title}" (${quickDuoDays} ngày${quickDuoStake > 0 ? ` • Cược ${quickDuoStake} Coin` : ''}) — Ai nhận kèo nào?`,
          metadata: {
            isGroupOpenDuo: true,
            creatorId: currentUser?.id,
            inviterId: currentUser?.id,
            inviterName: currentUser?.username || 'Bạn',
            title,
            durationDays: quickDuoDays,
            stakeCoins: quickDuoStake,
            targetRoute: '/work/quests'
          }
        })
        setQuickDuoTitle('')
        notify('ok', `Đã gửi kèo Duo mở "${title}" vào Nhóm chat!`)
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể gửi kèo Duo.')
    } finally {
      setSendingQuickDuo(false)
    }
  }

  const handleRespondDuo = async (duoId: string, memberId: string, accept: boolean) => {
    try {
      if (accept) {
        await socialApi.acceptDuo(duoId, memberId)
        notify('ok', 'Đã tham gia cặp đôi Duo!')
      } else {
        await socialApi.declineDuo(duoId, memberId)
        notify('ok', 'Đã từ chối lời mời Duo.')
      }
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể xử lý Duo.')
    }
  }

  const handleCreateGroup = async () => {
    const name = newGroupName.trim()
    if (!name || selectedGroupMemberIds.length === 0) {
      notify('err', 'Vui lòng nhập tên nhóm và chọn ít nhất 1 người bạn.')
      return
    }
    try {
      await messagesApi.createGroupConversation({
        name,
        memberIds: selectedGroupMemberIds
      })
      setNewGroupName('')
      setSelectedGroupMemberIds([])
      notify('ok', `Đã tạo nhóm chat "${name}"!`)
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tạo nhóm.')
    }
  }

  const handleUploadDuoProof = async (duoId: string, file: File) => {
    setUploadingProofId(duoId)
    try {
      const uploaded = await mediaApi.uploadImage(file, 'duo')
      await socialApi.submitDuoProof(duoId, { mediaId: uploaded.mediaId })
      notify('ok', 'Đã nộp ảnh minh chứng Duo hôm nay!')
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể nộp ảnh minh chứng Duo.')
    } finally {
      setUploadingProofId(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '10px 12px',
          borderRadius: 14,
          background: '#fff',
          border: '1px solid #e5d8c8'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5, fontWeight: 700 }}>
          <span style={{ color: '#0f766e' }}>Lv.{level} ({xp} XP)</span>
          <span style={{ color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Coins size={14} /> {coin} Coin
          </span>
        </div>
        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={loading}
          style={{
            padding: '5px 10px',
            borderRadius: 9,
            border: '1px solid #cbd5e1',
            background: '#f8fafc',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5
          }}
        >
          <RefreshCw size={12} /> {loading ? 'Đang tải...' : 'Làm mới'}
        </button>
      </div>

      {banner && (
        <div
          role="status"
          style={{
            padding: '8px 12px',
            borderRadius: 10,
            fontSize: 12.5,
            fontWeight: 600,
            background: banner.kind === 'ok' ? '#ecfdf5' : '#fef2f2',
            color: banner.kind === 'ok' ? '#065f46' : '#991b1b',
            border: `1px solid ${banner.kind === 'ok' ? '#a7f3d0' : '#fecaca'}`
          }}
        >
          {banner.text}
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            ['DUO_GROUP', '🔥 Duo & Nhóm chat'],
            ['FEED_CINEMA', '🎬 Ảnh & Thước phim']
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            style={{
              padding: '7px 11px',
              borderRadius: 10,
              border: subTab === key ? '1.5px solid #f26733' : '1px solid #e5d8c8',
              background: subTab === key ? '#fff2e8' : '#fff',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'DUO_GROUP' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Tạo nhanh Thử thách Duo (có cược) gửi Cá nhân hoặc Nhóm */}
          <div style={{ padding: 12, borderRadius: 12, background: '#fff', border: '1px solid #e5d8c8', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#182640' }}>
              ⚡ Tạo nhanh Thử thách Duo
            </div>
            <input
              value={quickDuoTitle}
              onChange={(e) => setQuickDuoTitle(e.target.value)}
              placeholder="Tên thử thách (vd: Chạy bộ 7 ngày, Học IELTS...)"
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 12 }}>
              <span style={{ fontWeight: 700, color: '#475569' }}>Số ngày:</span>
              {([3, 7, 20] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setQuickDuoDays(days)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 999,
                    border: quickDuoDays === days ? '1.5px solid #f26733' : '1px solid #cbd5e1',
                    background: quickDuoDays === days ? '#fff2e8' : '#fff',
                    color: quickDuoDays === days ? '#c2410c' : '#475569',
                    fontWeight: 700,
                    fontSize: 11.5,
                    cursor: 'pointer'
                  }}
                >
                  {days} ngày
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 12 }}>
              <span style={{ fontWeight: 700, color: '#475569' }}>Cược Coin:</span>
              {([0, 20, 50, 100] as const).map((stake) => (
                <button
                  key={stake}
                  type="button"
                  onClick={() => setQuickDuoStake(stake)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 999,
                    border: quickDuoStake === stake ? '1.5px solid #d97706' : '1px solid #cbd5e1',
                    background: quickDuoStake === stake ? '#fef3c7' : '#fff',
                    color: quickDuoStake === stake ? '#92400e' : '#475569',
                    fontWeight: 700,
                    fontSize: 11.5,
                    cursor: 'pointer'
                  }}
                >
                  {stake === 0 ? 'Không cược' : `🪙 ${stake}`}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setQuickDuoTarget('PERSONAL')}
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: 8,
                  border: quickDuoTarget === 'PERSONAL' ? '1.5px solid #f26733' : '1px solid #cbd5e1',
                  background: quickDuoTarget === 'PERSONAL' ? '#fff2e8' : '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                👤 Gửi Cá nhân
              </button>
              <button
                type="button"
                onClick={() => setQuickDuoTarget('GROUP')}
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: 8,
                  border: quickDuoTarget === 'GROUP' ? '1.5px solid #f26733' : '1px solid #cbd5e1',
                  background: quickDuoTarget === 'GROUP' ? '#fff2e8' : '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                👥 Gửi Nhóm chat
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {quickDuoTarget === 'PERSONAL' ? (
                <select
                  value={newDuoPartnerId}
                  onChange={(e) => setNewDuoPartnerId(e.target.value)}
                  style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  {friends.length === 0 ? (
                    <option value="">Chưa có bạn bè</option>
                  ) : (
                    friends.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.profile?.displayName || f.username}
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <select
                  value={quickDuoGroupId}
                  onChange={(e) => setQuickDuoGroupId(e.target.value)}
                  style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  {groupConvs.length === 0 ? (
                    <option value="">Chưa có nhóm chat</option>
                  ) : (
                    groupConvs.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name || 'Nhóm chat'} ({g.members.length} tv)
                      </option>
                    ))
                  )}
                </select>
              )}
              <button
                type="button"
                disabled={sendingQuickDuo}
                onClick={() => void handleSendQuickDuo()}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#f26733',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: sendingQuickDuo ? 'wait' : 'pointer'
                }}
              >
                {sendingQuickDuo ? 'Đang gửi...' : 'Gửi kèo Duo'}
              </button>
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 12, background: '#fff', border: '1px solid #e5d8c8' }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
              🔥 Cặp đôi đồng hành Duo ({duos.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {duos.map((d) => {
                const myMember = d.members?.find((m) => m.userId === currentUser?.id)
                const partner = d.members?.find((m) => m.userId !== currentUser?.id)
                const partnerName = partner?.user?.profile?.displayName || partner?.user?.username || 'Đối tác'
                return (
                  <div
                    key={d.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>
                        {d.title ? `${d.title} • ` : ''}Duo với {partnerName}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        Trạng thái: {d.status} • Chuỗi: {d.currentStreak} ngày
                        {d.stakeCoins && d.stakeCoins > 0 ? ` • Cược ${d.stakeCoins} Coin` : ''}
                      </div>
                    </div>
                    {myMember?.status === 'INVITED' && d.createdBy !== currentUser?.id ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => void handleRespondDuo(d.id, myMember.id, true)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: 8,
                            border: 'none',
                            background: '#059669',
                            color: '#fff',
                            fontSize: 12,
                            cursor: 'pointer'
                          }}
                        >
                          Chấp nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespondDuo(d.id, myMember.id, false)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            background: '#fff',
                            fontSize: 12,
                            cursor: 'pointer'
                          }}
                        >
                          Từ chối
                        </button>
                      </div>
                    ) : d.status === 'ACTIVE' ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <label
                          style={{
                            padding: '5px 9px',
                            borderRadius: 8,
                            border: 'none',
                            background: '#0f766e',
                            color: '#fff',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          {uploadingProofId === d.id ? 'Đang tải...' : '📷 Nộp ảnh'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) void handleUploadDuoProof(d.id, f)
                              e.target.value = ''
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => navigate(`/work/quests/duo/${d.id}`)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: 8,
                            border: '1px solid #f26733',
                            background: '#fff2e8',
                            color: '#c2410c',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Mở chi tiết Duo →
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
                        Đang chờ đối tác
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 12, background: '#fff', border: '1px solid #e5d8c8' }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
              <Users size={14} style={{ verticalAlign: 'middle' }} /> Nhóm chat ({groupConvs.length})
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Tên nhóm mới..."
                style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
              />
              <button
                type="button"
                onClick={() => void handleCreateGroup()}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0f766e',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <Plus size={13} /> Tạo nhóm
              </button>
            </div>
            {friends.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {friends.map((f) => {
                  const checked = selectedGroupMemberIds.includes(f.id)
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setSelectedGroupMemberIds((prev) =>
                          checked ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                        )
                      }
                      style={{
                        padding: '4px 8px',
                        borderRadius: 8,
                        border: checked ? '1.5px solid #0f766e' : '1px solid #cbd5e1',
                        background: checked ? '#ecfdf5' : '#fff',
                        fontSize: 11.5,
                        cursor: 'pointer'
                      }}
                    >
                      {checked ? '✓ ' : '+ '}
                      {f.profile?.displayName || f.username}
                    </button>
                  )
                })}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {groupConvs.map((g) => (
                <div
                  key={g.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{g.name || 'Nhóm chat'}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>{g.members.length} thành viên</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/messages?conv=${encodeURIComponent(g.id)}`)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Mở chat
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'FEED_CINEMA' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Gửi ảnh nhanh lên Social */}
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: '#fff',
              border: '1px solid #e5d8c8',
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: '#182640' }}>
              <Camera size={15} color="#f26733" />
              <span>📷 Gửi ảnh nhanh lên Social</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px dashed #cbd5e1',
                  background: '#f8fafc',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {quickPhotoFile ? quickPhotoFile.name : 'Chọn ảnh từ máy...'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => setQuickPhotoFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {PHOTO_SHAPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setQuickPhotoShape(opt.value)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 999,
                      border: quickPhotoShape === opt.value ? '1.5px solid #f26733' : '1px solid #cbd5e1',
                      background: quickPhotoShape === opt.value ? '#fff2e8' : '#fff',
                      color: quickPhotoShape === opt.value ? '#c2410c' : '#475569',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={quickPhotoCaption}
                onChange={(e) => setQuickPhotoCaption(e.target.value)}
                placeholder="Viết chú thích ngắn..."
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 12.5
                }}
              />
              <button
                type="button"
                disabled={uploadingQuickPhoto || !quickPhotoFile}
                onClick={() => void handleQuickPostPhoto()}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: uploadingQuickPhoto || !quickPhotoFile ? '#cbd5e1' : '#f26733',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: uploadingQuickPhoto || !quickPhotoFile ? 'not-allowed' : 'pointer'
                }}
              >
                {uploadingQuickPhoto ? 'Đang đăng...' : 'Đăng ảnh'}
              </button>
            </div>
          </div>

          <MemoriesCinemaCard />

          {feedPosts.map((post) => {
            const mediaUrl = post.mediaUrl || post.media?.url
            return (
              <div
                key={post.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: '#fff',
                  border: '1px solid #e5d8c8',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <strong>{post.user?.profile?.displayName || post.user?.username || 'LifeQuest'}</strong>
                  <span style={{ color: '#64748b' }}>{post.visibility}</span>
                </div>
                {post.caption && <div style={{ fontSize: 13 }}>{post.caption}</div>}
                {mediaUrl && (
                  <img
                    src={mediaUrl}
                    alt={post.caption || 'Proof'}
                    style={{ width: '100%', maxHeight: 240, objectFit: 'cover', borderRadius: 10 }}
                  />
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={async () => {
                      await socialApi.toggleReaction(post.id, 'LIKE')
                      await refreshAll()
                    }}
                    style={{
                      padding: '5px 9px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      fontSize: 12,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <ThumbsUp size={12} /> {post._count?.reactions ?? 0} Cổ vũ
                  </button>
                  {post.userId !== currentUser?.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await socialApi.reportPost(post.id, { reason: 'Ảnh không đúng chủ đề / gian lận' })
                          aiNotificationBus.push({
                            title: 'Đã gửi báo cáo vi phạm',
                            body: 'Hệ thống đã ghi nhận báo cáo của bạn.',
                            category: 'SYSTEM',
                            priority: 'NORMAL'
                          })
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Không thể báo cáo.')
                        }
                      }}
                      style={{
                        padding: '5px 9px',
                        borderRadius: 8,
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#991b1b',
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Flag size={12} /> Báo cáo
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
