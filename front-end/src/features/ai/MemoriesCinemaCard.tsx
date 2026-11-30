import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Film, Globe, Loader2, Users } from 'lucide-react'
import { executionsApi } from '@/services/api/executionsApi'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import { socialApi } from '@/services/api/socialApi'
import { useAuthStore } from '@/stores/authStore'

interface LargeCinemaFrame {
  id: string
  imageUrl: string
  title: string
  rewardLabel: string
  score: number
}

interface SmallFriendFrame {
  id: string
  imageUrl: string
  label: string
}

const getTodayKey = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Cannot load image: ${src}`))
    img.src = src
  })

async function renderMemoriesCinemaPng(
  largeFrames: LargeCinemaFrame[],
  friendFrames: SmallFriendFrame[],
  username: string
): Promise<File> {
  const hasLeft = friendFrames.length > 0
  const width = hasLeft ? 960 : 720
  const height = 620
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ Canvas 2D.')

  // Classic film strip dark background
  ctx.fillStyle = '#18181b'
  ctx.fillRect(0, 0, width, height)

  // Film sprocket holes along top and bottom
  ctx.fillStyle = '#3f3f46'
  for (let x = 20; x < width - 20; x += 36) {
    ctx.fillRect(x, 12, 18, 10)
    ctx.fillRect(x, height - 22, 18, 10)
  }

  // Header
  ctx.fillStyle = '#fef3c7'
  ctx.font = 'bold 20px sans-serif'
  ctx.fillText(`LIFEQUEST MEMORIES CINEMA • @${username || 'user'} • ${getTodayKey()}`, 24, 52)

  const contentTop = 72
  const contentBottom = height - 38
  const contentHeight = contentBottom - contentTop

  let rightX = 24
  let rightWidth = width - 48

  // Left column: 4 small friend frames (only when friendFrames.length > 0)
  if (hasLeft) {
    const leftX = 24
    const leftW = 200
    rightX = leftX + leftW + 20
    rightWidth = width - rightX - 24

    const gap = 10
    const cellH = (contentHeight - gap * 3) / 4
    for (let i = 0; i < friendFrames.length && i < 4; i++) {
      const f = friendFrames[i]
      const y = contentTop + i * (cellH + gap)
      ctx.fillStyle = '#27272a'
      ctx.fillRect(leftX, y, leftW, cellH)
      try {
        const img = await loadImage(f.imageUrl)
        ctx.drawImage(img, leftX + 3, y + 3, leftW - 6, cellH - 6)
      } catch {
        // skip broken image
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)'
      ctx.fillRect(leftX + 6, y + cellH - 24, leftW - 12, 18)
      ctx.fillStyle = '#f8fafc'
      ctx.font = 'bold 11px sans-serif'
      ctx.fillText(f.label.slice(0, 24), leftX + 10, y + cellH - 11)
    }
  }

  // Right column: 4 large 2x2 frames
  const gap = 14
  const cellW = (rightWidth - gap) / 2
  const cellH = (contentHeight - gap) / 2
  for (let i = 0; i < largeFrames.length && i < 4; i++) {
    const f = largeFrames[i]
    const col = i % 2
    const row = Math.floor(i / 2)
    const x = rightX + col * (cellW + gap)
    const y = contentTop + row * (cellH + gap)

    ctx.fillStyle = '#27272a'
    ctx.fillRect(x, y, cellW, cellH)
    try {
      const img = await loadImage(f.imageUrl)
      ctx.drawImage(img, x + 4, y + 4, cellW - 8, cellH - 8)
    } catch {
      // skip broken image
    }

    // Reward badge
    ctx.fillStyle = 'rgba(245, 158, 11, 0.92)'
    ctx.fillRect(x + 12, y + 12, 150, 24)
    ctx.fillStyle = '#18181b'
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText(f.rewardLabel, x + 18, y + 28)

    // Title strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
    ctx.fillRect(x + 4, y + cellH - 30, cellW - 8, 26)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText(f.title.slice(0, 34), x + 10, y + cellH - 13)
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Không thể xuất ảnh PNG từ Memories Cinema.')
  return new File([blob], `memories-cinema-${getTodayKey()}.png`, { type: 'image/png' })
}

export function MemoriesCinemaCard() {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const [loading, setLoading] = useState(false)
  const [largeFrames, setLargeFrames] = useState<LargeCinemaFrame[]>([])
  const [friendFrames, setFriendFrames] = useState<SmallFriendFrame[]>([])
  const [conversations, setConversations] = useState<ConversationDto[]>([])
  const [selectedConvId, setSelectedConvId] = useState('')
  const [showGroupPicker, setShowGroupPicker] = useState(false)
  const [sharing, setSharing] = useState<'social' | 'chat' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    setLoading(true)
    const todayKey = getTodayKey()

    Promise.all([
      executionsApi.list({ status: 'COMPLETED' }).catch(() => []),
      socialApi.getDuos().catch(() => []),
      socialApi.getFeed({ page: 1, limit: 20 }).catch(() => []),
      messagesApi.getConversations().catch(() => [])
    ])
      .then(async ([completedExecs, duos, feedPosts, convs]) => {
        if (!active) return

        // Right 4 large frames: today's completed proofs sorted by highest XP+Coin
        const todayLarge: LargeCinemaFrame[] = []
        for (const ex of completedExecs) {
          const exDay = (ex.completedAt || ex.createdAt || '').slice(0, 10)
          if (exDay !== todayKey) continue
          const proofWithImg = ex.proofs?.find((p) => p.media?.url)
          if (!proofWithImg?.media?.url) continue
          const xp = 25
          const coin = 20
          todayLarge.push({
            id: proofWithImg.id,
            imageUrl: proofWithImg.media.url,
            title: 'Hoàn thành nhiệm vụ',
            rewardLabel: `+${xp} XP • +${coin} Coin`,
            score: xp + coin
          })
        }
        todayLarge.sort((a, b) => b.score - a.score)
        setLargeFrames(todayLarge.slice(0, 4))

        // Left 4 small frames: friend / Duo social activity images
        const friendImgs: SmallFriendFrame[] = []
        const seenUrls = new Set<string>()
        const activeDuos = duos.filter((d) => d.status === 'ACTIVE').slice(0, 3)
        for (const d of activeDuos) {
          try {
            const proofHistory = await socialApi.getDuoProofs(d.id)
            for (const day of proofHistory.proofsByDay ?? []) {
              for (const ms of day.memberStatuses ?? []) {
                const url = ms.proofs?.[0]?.media?.url
                if (url && !seenUrls.has(url)) {
                  seenUrls.add(url)
                  friendImgs.push({
                    id: `duo-${d.id}-${day.dayKey}-${ms.userId}`,
                    imageUrl: url,
                    label: `🤝 ${ms.displayName || ms.username || 'Duo'}`
                  })
                }
              }
            }
          } catch {
            // ignore duo proof fetch error
          }
        }
        for (const p of feedPosts) {
          const url = p.mediaUrl || p.media?.url
          const hasFriendActivity =
            p.userId !== currentUser?.id ||
            (p.reactions?.length ?? 0) > 0 ||
            (p._count?.comments ?? 0) > 0
          if (url && hasFriendActivity && !seenUrls.has(url)) {
            seenUrls.add(url)
            friendImgs.push({
              id: `feed-${p.id}`,
              imageUrl: url,
              label: `@${p.user?.username || 'friend'}`
            })
          }
          if (friendImgs.length >= 4) break
        }
        setFriendFrames(friendImgs.slice(0, 4))

        const groupOrAll = convs.filter((c) => c.type === 'GROUP')
        const list = groupOrAll.length > 0 ? groupOrAll : convs
        setConversations(list)
        if (list.length > 0) setSelectedConvId(list[0].id)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isAuthenticated, currentUser?.id])

  const handleShareSocial = async () => {
    if (largeFrames.length === 0 && friendFrames.length === 0) return
    setSharing('social')
    setNotice(null)
    try {
      const file = await renderMemoriesCinemaPng(
        largeFrames,
        friendFrames,
        currentUser?.username || 'user'
      )
      const uploaded = await mediaApi.uploadImage(file, 'social')
      await socialApi.createPost({
        postType: 'MANUAL',
        sourceType: 'MEDIA',
        sourceId: uploaded.mediaId,
        visibility: 'PUBLIC',
        caption: `🎬 Thước phim Memories Cinema ngày ${getTodayKey()} trên LifeQuest!`
      })
      await queryClient.invalidateQueries({ queryKey: ['social-feed'] })
      setNotice('Đã đăng thước phim Memories Cinema lên Bảng tin Social!')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể đăng thước phim lên Social.')
    } finally {
      setSharing(null)
    }
  }

  const handleShareChat = async () => {
    if (!selectedConvId || (largeFrames.length === 0 && friendFrames.length === 0)) return
    setSharing('chat')
    setNotice(null)
    try {
      const file = await renderMemoriesCinemaPng(
        largeFrames,
        friendFrames,
        currentUser?.username || 'user'
      )
      const uploaded = await mediaApi.uploadImage(file, 'chat')
      await messagesApi.sendMessage(selectedConvId, {
        type: 'IMAGE',
        content: `🎬 Thước phim Memories Cinema ngày ${getTodayKey()}!`,
        mediaIds: [uploaded.mediaId]
      })
      await queryClient.invalidateQueries({ queryKey: ['conversations'] })
      setShowGroupPicker(false)
      setNotice('Đã gửi thước phim Memories Cinema vào Nhóm chat!')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể gửi thước phim vào nhóm chat.')
    } finally {
      setSharing(null)
    }
  }

  return (
    <div
      style={{
        background: '#18181b',
        borderRadius: 16,
        padding: 14,
        color: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        border: '2px solid #27272a'
      }}
      data-testid="memories-cinema-card"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Film size={16} color="#fbbf24" />
          <strong style={{ fontSize: 13.5, color: '#fef3c7' }}>
            Memories Cinema • {getTodayKey()}
          </strong>
        </div>
        {loading && <Loader2 size={14} color="#fbbf24" />}
      </div>

      {largeFrames.length === 0 && friendFrames.length === 0 ? (
        <div style={{ fontSize: 12.5, color: '#94a3b8', padding: '16px 8px', textAlign: 'center' }}>
          Chưa có ảnh minh chứng hoàn thành trong ngày hôm nay để dựng thước phim.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: friendFrames.length > 0 ? '96px 1fr' : '1fr',
            gap: 10,
            alignItems: 'stretch'
          }}
        >
          {/* Cột trái: 4 khung NHỎ từ hoạt động Duo / Bạn bè (chỉ hiện khi có ảnh thật) */}
          {friendFrames.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {friendFrames.map((f) => (
                <div
                  key={f.id}
                  style={{
                    position: 'relative',
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: '1.5px solid #3f3f46',
                    height: 58,
                    background: '#27272a'
                  }}
                >
                  <img
                    src={f.imageUrl}
                    alt={f.label}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 2,
                      left: 2,
                      right: 2,
                      background: 'rgba(15,23,42,0.75)',
                      color: '#f8fafc',
                      fontSize: 9.5,
                      padding: '1px 4px',
                      borderRadius: 4,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {f.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Cột phải: 4 khung LỚN (lưới 2x2) từ top 4 task thưởng cao nhất hôm nay */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8
            }}
          >
            {largeFrames.map((f) => (
              <div
                key={f.id}
                style={{
                  position: 'relative',
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '2px solid #3f3f46',
                  aspectRatio: '16 / 10',
                  background: '#27272a'
                }}
              >
                <img
                  src={f.imageUrl}
                  alt={f.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: 6,
                    left: 6,
                    background: 'rgba(245, 158, 11, 0.94)',
                    color: '#18181b',
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: 999
                  }}
                >
                  {f.rewardLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(largeFrames.length > 0 || friendFrames.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={sharing !== null}
              onClick={() => void handleShareSocial()}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: 10,
                border: 'none',
                background: '#f26733',
                color: '#fff',
                fontSize: 12,
                fontWeight: 700,
                cursor: sharing ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              <Globe size={14} />
              <span>{sharing === 'social' ? 'Đang đăng...' : 'Đăng thước phim lên Social'}</span>
            </button>
            <button
              type="button"
              disabled={sharing !== null || conversations.length === 0}
              onClick={() => setShowGroupPicker((v) => !v)}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: 10,
                border: '1px solid #52525b',
                background: '#27272a',
                color: '#f8fafc',
                fontSize: 12,
                fontWeight: 700,
                cursor: conversations.length === 0 ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              <Users size={14} />
              <span>Gửi vào Nhóm chat</span>
            </button>
          </div>

          {showGroupPicker && conversations.length > 0 && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <select
                value={selectedConvId}
                onChange={(e) => setSelectedConvId(e.target.value)}
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: 8,
                  background: '#27272a',
                  color: '#fff',
                  border: '1px solid #52525b',
                  fontSize: 12
                }}
              >
                {conversations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || 'Phòng chat'}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={sharing !== null}
                onClick={() => void handleShareChat()}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0f766e',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {sharing === 'chat' ? 'Đang gửi...' : 'Gửi'}
              </button>
            </div>
          )}

          {notice && (
            <div style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 600 }}>{notice}</div>
          )}
        </div>
      )}
    </div>
  )
}
