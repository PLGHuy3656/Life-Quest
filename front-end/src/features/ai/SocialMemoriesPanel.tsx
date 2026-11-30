import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  Coins,
  Flame,
  Flag,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ThumbsUp,
  Trophy,
  UserPlus,
  Users,
  X,
  Zap
} from 'lucide-react'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { apiRequest } from '@/services/api/httpClient'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import {
  socialApi,
  type ActivityProofDayDto,
  type ChallengeDto,
  type DuoDto,
  type FriendItemDto,
  type FriendRequestDto,
  type SocialPostDto,
  type SocialUserSummary
} from '@/services/api/socialApi'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { MemoriesCinemaCard } from './MemoriesCinemaCard'

type SocialSubTab = 'FRIENDS' | 'DUO_GROUP' | 'CHALLENGES' | 'FEED_CINEMA'

export function SocialMemoriesPanel() {
  const navigate = useNavigate()
  const currentUser = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))

  const [subTab, setSubTab] = useState<SocialSubTab>('FRIENDS')
  const [loading, setLoading] = useState(false)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [xp, setXp] = useState(0)
  const [level, setLevel] = useState(1)
  const [coin, setCoin] = useState(0)

  const [friends, setFriends] = useState<FriendItemDto[]>([])
  const [requests, setRequests] = useState<FriendRequestDto[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SocialUserSummary[]>([])

  const [duos, setDuos] = useState<DuoDto[]>([])
  const [groupConvs, setGroupConvs] = useState<ConversationDto[]>([])
  const [newDuoPartnerId, setNewDuoPartnerId] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([])

  const [challenges, setChallenges] = useState<ChallengeDto[]>([])
  const [leaderboards, setLeaderboards] = useState<
    Record<string, Array<{ userId: string; progress: number; rank: number; user?: SocialUserSummary }>>
  >({})
  const [newChallengeName, setNewChallengeName] = useState('')
  const [newChallengeDays, setNewChallengeDays] = useState<3 | 7 | 20>(7)
  const [newChallengeWagerCoin, setNewChallengeWagerCoin] = useState(50)
  const [newChallengeInviteFriendId, setNewChallengeInviteFriendId] = useState('')

  const [feedPosts, setFeedPosts] = useState<SocialPostDto[]>([])
  const [duoProofsMap, setDuoProofsMap] = useState<Record<string, ActivityProofDayDto[]>>({})
  const [challengeProofsMap, setChallengeProofsMap] = useState<Record<string, ActivityProofDayDto[]>>({})
  const [uploadingProofId, setUploadingProofId] = useState<string | null>(null)

  const notify = (kind: 'ok' | 'err', text: string) => {
    setBanner({ kind, text })
  }

  const refreshAll = useCallback(async () => {
    if (!isAuthenticated) return
    setLoading(true)
    try {
      const [gamif, friendList, reqList, duoList, convList, challengeList, posts] =
        await Promise.all([
          apiRequest<{ totalXp: number; level: number; coinBalance: number }>('/gamification/me').catch(() => null),
          socialApi.getFriends().catch(() => [] as FriendItemDto[]),
          socialApi.getFriendRequests().catch(() => [] as FriendRequestDto[]),
          socialApi.getDuos().catch(() => [] as DuoDto[]),
          messagesApi.getConversations().catch(() => [] as ConversationDto[]),
          socialApi.getChallenges().catch(() => [] as ChallengeDto[]),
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
      setRequests(reqList)
      setDuos(duoList.filter((d) => d.status === 'PENDING' || d.status === 'ACTIVE'))
      setGroupConvs(convList.filter((c: ConversationDto) => c.type === 'GROUP'))
      setChallenges(challengeList)
      setFeedPosts(posts)
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, newDuoPartnerId])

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
        Vui lòng đăng nhập để sử dụng Bạn bè, Duo, Thử thách và Bảng tin Social thật từ máy chủ.
      </div>
    )
  }

  const incomingRequests = requests.filter(
    (r) => r.receiverId === currentUser?.id && r.status === 'PENDING'
  )

  const handleSearchUsers = async () => {
    const q = searchQuery.trim()
    if (!q) return
    try {
      const list = await socialApi.searchUsers(q)
      setSearchResults(list.filter((u) => u.id !== currentUser?.id))
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tìm kiếm người dùng.')
    }
  }

  const handleSendFriendRequest = async (receiverId: string) => {
    try {
      await socialApi.sendFriendRequest(receiverId)
      notify('ok', 'Đã gửi lời mời kết bạn!')
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể gửi lời mời kết bạn.')
    }
  }

  const handleRespondFriendRequest = async (reqId: string, accept: boolean) => {
    try {
      if (accept) {
        await socialApi.acceptFriendRequest(reqId)
        notify('ok', 'Đã chấp nhận lời mời kết bạn!')
      } else {
        await socialApi.declineFriendRequest(reqId)
        notify('ok', 'Đã từ chối lời mời kết bạn.')
      }
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể xử lý lời mời.')
    }
  }

  const handlePoke = async (friendId: string, displayName: string) => {
    try {
      await socialApi.sendPoke(friendId)
      notify('ok', `Đã chọc (Poke) ${displayName}! Thông báo realtime đã được gửi.`)
      foxDialogueBus.emitCustomBubble({
        text: `Đã gửi cú chọc (Poke) tới ${displayName} rồi đó!`,
        emotion: 'happy'
      })
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể gửi Poke.')
    }
  }

  const handleRemoveFriend = async (friendId: string, displayName: string) => {
    try {
      await socialApi.removeFriend(friendId)
      notify('ok', `Đã hủy kết bạn với ${displayName}.`)
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể hủy kết bạn.')
    }
  }

  const handleOpenDirectChat = async (friendId: string) => {
    try {
      const conv = await messagesApi.createDirectConversation(friendId)
      navigate(`/messages?conv=${encodeURIComponent(conv.id)}`)
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể mở phòng chat 1-1.')
    }
  }

  const handleCreateDuo = async (partnerId: string) => {
    if (!partnerId) return
    try {
      const createdDuo = await socialApi.createDuo(partnerId)
      const invitedMember = createdDuo.members?.find((m) => m.userId === partnerId)
      try {
        const directConv = await messagesApi.createDirectConversation(partnerId)
        await messagesApi.sendMessage(directConv.id, {
          type: 'HABIT_DUEL_INVITE',
          content: 'Mời bạn tham gia cặp đôi đồng hành Duo!',
          metadata: {
            duoId: createdDuo.id,
            memberId: invitedMember?.id ?? null,
            title: 'Cặp đôi đồng hành Duo',
            inviterName: currentUser?.username || 'Bạn',
            inviterId: currentUser?.id,
            targetRoute: '/work/quests'
          }
        })
      } catch {
        // Duo created even if direct chat message fails
      }
      notify('ok', 'Đã gửi lời mời đồng hành Duo kèm thẻ vào phòng chat 1-1!')
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tạo Duo.')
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

  const handleCreateChallenge = async () => {
    const name = newChallengeName.trim() || `Thử thách ${newChallengeDays} ngày kỷ luật`
    const now = new Date()
    const end = new Date(now.getTime() + newChallengeDays * 24 * 60 * 60 * 1000)
    try {
      const created = await socialApi.createChallenge({
        name,
        description: `Thử thách ${newChallengeDays} ngày • Cược ${newChallengeWagerCoin} Coin`,
        conditionType: 'STREAK_DAYS',
        conditionConfig: { targetDays: newChallengeDays, wagerCoin: newChallengeWagerCoin },
        startAt: now.toISOString(),
        endAt: end.toISOString(),
        rewardConfig: { rewardXp: newChallengeDays * 30, rewardCoin: newChallengeWagerCoin * 2 }
      })
      if (newChallengeInviteFriendId) {
        await socialApi.inviteToChallenge(created.id, newChallengeInviteFriendId).catch(() => undefined)
        try {
          const directConv = await messagesApi.createDirectConversation(newChallengeInviteFriendId)
          await messagesApi.sendMessage(directConv.id, {
            type: 'CHALLENGE',
            content: `Mời bạn tham gia thử thách "${name}" (${newChallengeDays} ngày)!`,
            metadata: {
              challengeId: created.id,
              mode: 'DUO',
              title: name,
              challengerName: currentUser?.username || 'Bạn',
              goalLabel: `Cược ${newChallengeWagerCoin} Coin`,
              durationLabel: `${newChallengeDays} ngày`,
              progressLabel: 'Đang mở tham gia'
            }
          })
        } catch {
          // Challenge created even if chat message fails
        }
      }
      setNewChallengeName('')
      setNewChallengeInviteFriendId('')
      notify('ok', `Đã tạo thử thách "${name}" (${newChallengeDays} ngày)!`)
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tạo thử thách.')
    }
  }

  const handleJoinChallenge = async (challengeId: string) => {
    try {
      await socialApi.joinChallenge(challengeId)
      notify('ok', 'Đã tham gia thử thách!')
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tham gia thử thách.')
    }
  }

  const handleLoadLeaderboard = async (challengeId: string) => {
    try {
      const board = await socialApi.getChallengeLeaderboard(challengeId)
      setLeaderboards((prev) => ({ ...prev, [challengeId]: board }))
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tải bảng xếp hạng.')
    }
  }

  const handleLoadChallengeProofs = async (challengeId: string) => {
    try {
      const res = await socialApi.getChallengeProofs(challengeId)
      setChallengeProofsMap((prev) => ({ ...prev, [challengeId]: res.proofsByDay }))
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tải lịch sử minh chứng.')
    }
  }

  const handleLoadDuoProofs = async (duoId: string) => {
    try {
      const res = await socialApi.getDuoProofs(duoId)
      setDuoProofsMap((prev) => ({ ...prev, [duoId]: res.proofsByDay }))
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tải lịch sử minh chứng Duo.')
    }
  }

  const handleUploadDuoProof = async (duoId: string, file: File) => {
    setUploadingProofId(duoId)
    try {
      const uploaded = await mediaApi.uploadImage(file, 'duo')
      const res = await socialApi.submitDuoProof(duoId, { mediaId: uploaded.mediaId })
      setDuoProofsMap((prev) => ({ ...prev, [duoId]: res.proofsByDay }))
      notify('ok', 'Đã nộp ảnh minh chứng Duo hôm nay!')
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể nộp ảnh minh chứng Duo.')
    } finally {
      setUploadingProofId(null)
    }
  }

  const handleUploadChallengeProof = async (challengeId: string, file: File) => {
    setUploadingProofId(challengeId)
    try {
      const uploaded = await mediaApi.uploadImage(file, 'challenge')
      const res = await socialApi.submitChallengeProof(challengeId, { mediaId: uploaded.mediaId })
      setChallengeProofsMap((prev) => ({ ...prev, [challengeId]: res.proofsByDay }))
      notify('ok', 'Đã nộp ảnh minh chứng Challenge hôm nay & cập nhật tiến độ!')
      await refreshAll()
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể nộp ảnh minh chứng Challenge.')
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
            ['FRIENDS', '👥 Bạn bè & Poke'],
            ['DUO_GROUP', '🔥 Duo & Nhóm chat'],
            ['CHALLENGES', '🏆 Thử thách & BXH'],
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

      {subTab === 'FRIENDS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bạn theo username hoặc email..."
              style={{
                flex: 1,
                padding: '8px 10px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                fontSize: 12.5
              }}
            />
            <button
              type="button"
              onClick={() => void handleSearchUsers()}
              style={{
                padding: '8px 12px',
                borderRadius: 10,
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
              <Search size={13} /> Tìm
            </button>
          </div>

          {searchResults.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Kết quả tìm kiếm:</div>
              {searchResults.map((u) => (
                <div
                  key={u.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: '#fff',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {u.profile?.displayName || u.username} (@{u.username})
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSendFriendRequest(u.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#f26733',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <UserPlus size={12} /> Kết bạn
                  </button>
                </div>
              ))}
            </div>
          )}

          {incomingRequests.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b45309' }}>
                Lời mời kết bạn đang chờ ({incomingRequests.length})
              </div>
              {incomingRequests.map((req) => (
                <div
                  key={req.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: '#fffbeb',
                    border: '1px solid #fde68a'
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {req.requester?.profile?.displayName || req.requester?.username || req.requesterId}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => void handleRespondFriendRequest(req.id, true)}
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
                      <Check size={12} /> Chấp nhận
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRespondFriendRequest(req.id, false)}
                      style={{
                        padding: '5px 9px',
                        borderRadius: 8,
                        border: '1px solid #cbd5e1',
                        background: '#fff',
                        fontSize: 12,
                        cursor: 'pointer'
                      }}
                    >
                      <X size={12} /> Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#182640' }}>
              Bạn bè ({friends.length})
            </div>
            {friends.length === 0 ? (
              <div style={{ fontSize: 12.5, color: '#64748b' }}>
                Bạn chưa có người bạn nào. Hãy tìm kiếm và kết bạn nhé!
              </div>
            ) : (
              friends.map((f) => {
                const name = f.profile?.displayName || f.username
                return (
                  <div
                    key={f.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: '#fff',
                      border: '1px solid #e5d8c8'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{name}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        @{f.username} • Lv.{f.gamification?.level ?? 1}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => void handlePoke(f.id, name)}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 8,
                          border: '1px solid #fdba74',
                          background: '#fff7ed',
                          color: '#c2410c',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <Zap size={12} /> Poke
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCreateDuo(f.id)}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 8,
                          border: '1px solid #99f6e4',
                          background: '#f0fdfa',
                          color: '#0f766e',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Duo
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleOpenDirectChat(f.id)}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 8,
                          border: '1px solid #cbd5e1',
                          background: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <MessageCircle size={12} /> Nhắn tin
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveFriend(f.id, name)}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 8,
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#991b1b',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Hủy kết bạn
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {subTab === 'DUO_GROUP' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ padding: 12, borderRadius: 12, background: '#fff', border: '1px solid #e5d8c8' }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
              🔥 Cặp đôi đồng hành Duo ({duos.length})
            </div>
            {friends.length > 0 && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                <select
                  value={newDuoPartnerId}
                  onChange={(e) => setNewDuoPartnerId(e.target.value)}
                  style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                >
                  {friends.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.profile?.displayName || f.username}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleCreateDuo(newDuoPartnerId)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#f26733',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 12.5,
                    cursor: 'pointer'
                  }}
                >
                  Mời Duo
                </button>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {duos.map((d) => {
                const myMember = d.members?.find((m) => m.userId === currentUser?.id)
                const partner = d.members?.find((m) => m.userId !== currentUser?.id)
                const partnerName = partner?.user?.profile?.displayName || partner?.user?.username || 'Đối tác'
                const duoDays = duoProofsMap[d.id]
                return (
                  <div
                    key={d.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>Duo với {partnerName}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          Trạng thái: {d.status} • Chuỗi: {d.currentStreak} ngày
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
                      ) : (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {d.status === 'ACTIVE' && (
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
                              {uploadingProofId === d.id ? 'Đang tải...' : '📷 Nộp ảnh hôm nay'}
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
                          )}
                          <button
                            type="button"
                            onClick={() => void handleLoadDuoProofs(d.id)}
                            style={{
                              padding: '5px 9px',
                              borderRadius: 8,
                              border: '1px solid #cbd5e1',
                              background: '#fff',
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            Đối chiếu ngày
                          </button>
                          {partner && (
                            <button
                              type="button"
                              onClick={() => void handlePoke(partner.userId, partnerName)}
                              style={{
                                padding: '5px 9px',
                                borderRadius: 8,
                                border: '1px solid #fdba74',
                                background: '#fff7ed',
                                color: '#c2410c',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              Poke
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {duoDays && (
                      <div style={{ padding: 8, borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0', fontSize: 12 }}>
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>
                          Lịch sử minh chứng &amp; Đối chiếu chuỗi theo ngày:
                        </div>
                        {duoDays.map((day) => (
                          <div key={day.dayKey} style={{ marginBottom: 6 }}>
                            <div style={{ fontWeight: 700, color: day.allSubmitted ? '#059669' : '#b45309' }}>
                              {day.allSubmitted ? '✅' : '⚠️'} {day.dayKey}
                            </div>
                            {day.memberStatuses.map((ms) => (
                              <div key={ms.userId} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                <span>
                                  {ms.submitted ? '✅' : '⚠️'} {ms.displayName || ms.username}:{' '}
                                  {ms.submitted ? 'Đã nộp' : 'Chưa nộp'}
                                </span>
                                {ms.proofs[0]?.media?.url && (
                                  <img
                                    src={ms.proofs[0].media.url}
                                    alt={day.dayKey}
                                    style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: 4 }}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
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

      {subTab === 'CHALLENGES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ padding: 12, borderRadius: 12, background: '#fff', border: '1px solid #e5d8c8' }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
              🏆 Tạo thử thách / cá cược (3, 7, 20 ngày)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                value={newChallengeName}
                onChange={(e) => setNewChallengeName(e.target.value)}
                placeholder="Tên thử thách (vd: Chạy bộ 7 ngày liên tiếp)..."
                style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {([3, 7, 20] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setNewChallengeDays(d)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: newChallengeDays === d ? '1.5px solid #f26733' : '1px solid #cbd5e1',
                      background: newChallengeDays === d ? '#fff2e8' : '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Flame size={12} style={{ verticalAlign: 'middle' }} /> {d} ngày
                  </button>
                ))}
                <input
                  type="number"
                  min={0}
                  step={10}
                  value={newChallengeWagerCoin}
                  onChange={(e) => setNewChallengeWagerCoin(Number(e.target.value) || 0)}
                  style={{ width: 90, padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}
                />
                <span style={{ fontSize: 12, color: '#64748b' }}>Coin cược</span>
                {friends.length > 0 && (
                  <select
                    value={newChallengeInviteFriendId}
                    onChange={(e) => setNewChallengeInviteFriendId(e.target.value)}
                    style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}
                  >
                    <option value="">Solo / Không mời bạn</option>
                    {friends.map((f) => (
                      <option key={f.id} value={f.id}>
                        Mời: {f.profile?.displayName || f.username}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => void handleCreateChallenge()}
                  style={{
                    marginLeft: 'auto',
                    padding: '7px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#f26733',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 12.5,
                    cursor: 'pointer'
                  }}
                >
                  Tạo thử thách
                </button>
              </div>
            </div>
          </div>

          {challenges.map((ch) => {
            const joined = ch.members?.some((m) => m.userId === currentUser?.id && m.status === 'ACCEPTED')
            const board = leaderboards[ch.id]
            const challengeDays = challengeProofsMap[ch.id]
            return (
              <div
                key={ch.id}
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{ch.name}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      {ch.description || ch.conditionType} • {ch.status}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {!joined && (
                      <button
                        type="button"
                        onClick={() => void handleJoinChallenge(ch.id)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: 'none',
                          background: '#059669',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer'
                        }}
                      >
                        Tham gia
                      </button>
                    )}
                    {joined && (
                      <label
                        style={{
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: 'none',
                          background: '#0f766e',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer'
                        }}
                      >
                        {uploadingProofId === ch.id ? 'Đang tải...' : '📷 Nộp ảnh hôm nay'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (f) void handleUploadChallengeProof(ch.id, f)
                            e.target.value = ''
                          }}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLoadChallengeProofs(ch.id)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid #cbd5e1',
                        background: '#fff',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer'
                      }}
                    >
                      Đối chiếu ngày
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLoadLeaderboard(ch.id)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Trophy size={12} /> BXH
                    </button>
                  </div>
                </div>
                {challengeDays && (
                  <div style={{ padding: 8, borderRadius: 8, background: '#f8fafc', fontSize: 12 }}>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>
                      Lịch sử minh chứng &amp; Đối chiếu chuỗi theo ngày:
                    </div>
                    {challengeDays.map((day) => (
                      <div key={day.dayKey} style={{ marginBottom: 6 }}>
                        <div style={{ fontWeight: 700, color: day.allSubmitted ? '#059669' : '#b45309' }}>
                          {day.allSubmitted ? '✅' : '⚠️'} {day.dayKey}
                        </div>
                        {day.memberStatuses.map((ms) => (
                          <div key={ms.userId} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span>
                              {ms.submitted ? '✅' : '⚠️'} {ms.displayName || ms.username}:{' '}
                              {ms.submitted ? 'Đã nộp' : 'Chưa nộp'}
                            </span>
                            {ms.proofs[0]?.media?.url && (
                              <img
                                src={ms.proofs[0].media.url}
                                alt={day.dayKey}
                                style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: 4 }}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                {board && (
                  <div style={{ padding: 8, borderRadius: 8, background: '#f8fafc', fontSize: 12 }}>
                    {board.length === 0 ? (
                      <span style={{ color: '#64748b' }}>Chưa có dữ liệu xếp hạng.</span>
                    ) : (
                      board.map((row, idx) => (
                        <div key={row.userId} style={{ display: 'flex', justifyContent: 'space-between', py: 2 } as React.CSSProperties}>
                          <span>
                            #{row.rank || idx + 1} {row.user?.profile?.displayName || row.user?.username || row.userId}
                          </span>
                          <strong>{row.progress} điểm</strong>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {subTab === 'FEED_CINEMA' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
