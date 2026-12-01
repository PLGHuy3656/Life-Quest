import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Film, Globe, Loader2, Users } from 'lucide-react'
import { executionsApi } from '@/services/api/executionsApi'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import { socialApi } from '@/services/api/socialApi'
import { useAuthStore } from '@/stores/authStore'

interface CinemaFrame {
  id: string
  imageUrl: string
  authorHandle: string
  sourceLabel: string
  timeLabel: string
  footerText: string
  timestampMs: number
}

const getTodayKey = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

const getDisplayDate = () => {
  const [y, m, d] = getTodayKey().split('-')
  return `${d}/${m}/${y}`
}

const toVnDayKey = (iso?: string | null): string => {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(dt)
}

const toVnTimeLabel = (iso?: string | null): string => {
  if (!iso) return '--:--'
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return '--:--'
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(dt)
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Cannot load image: ${src}`))
    img.src = src
  })

async function renderMemoriesCinemaPng(
  frames: CinemaFrame[],
  username: string
): Promise<File> {
  const items = frames.slice(0, 8)
  const cols = Math.min(4, Math.max(1, items.length))
  const rows = items.length > 4 ? 2 : 1
  const width = 960
  const height = rows === 1 ? 360 : 640

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ Canvas 2D.')

  // Classic film strip dark background (solid hex, dpr = 1)
  ctx.fillStyle = '#1c1917'
  ctx.fillRect(0, 0, width, height)

  // Film sprocket holes along top and bottom
  ctx.fillStyle = '#3f3f46'
  for (let x = 20; x < width - 20; x += 36) {
    ctx.fillRect(x, 12, 18, 10)
    ctx.fillRect(x, height - 22, 18, 10)
  }

  // Header bar
  const headerX = 24
  const headerY = 32
  const headerW = width - 48
  const headerH = 34
  ctx.fillStyle = '#f6c957'
  ctx.fillRect(headerX, headerY, headerW, headerH)

  ctx.fillStyle = '#1c1917'
  ctx.font = 'bold 15px sans-serif'
  ctx.fillText(`MEMORIES CINEMA • ${getDisplayDate()}`, headerX + 14, headerY + 22)

  const userTag = `@${username || 'user'}`
  const tagWidth = ctx.measureText(userTag).width
  ctx.fillText(userTag, headerX + headerW - tagWidth - 14, headerY + 22)

  // Horizontal grid: max 4 columns x 1 or 2 rows
  const gridX = 24
  const gridY = 78
  const gridW = width - 48
  const gridBottom = height - 34
  const colGap = 14
  const rowGap = rows === 2 ? 16 : 0
  const cardW = (gridW - colGap * (cols - 1)) / cols
  const cardH = (gridBottom - gridY - rowGap * (rows - 1)) / rows

  for (let i = 0; i < items.length; i++) {
    const f = items[i]
    const col = i % 4
    const row = Math.floor(i / 4)
    const x = gridX + col * (cardW + colGap)
    const y = gridY + row * (cardH + rowGap)

    // White Polaroid card
    ctx.fillStyle = '#fffdf9'
    ctx.fillRect(x, y, cardW, cardH)

    const imgX = x + 8
    const imgY = y + 8
    const imgW = cardW - 16
    const imgH = cardH - 52

    ctx.fillStyle = '#27272a'
    ctx.fillRect(imgX, imgY, imgW, imgH)

    try {
      const img = await loadImage(f.imageUrl)
      if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const nw = img.naturalWidth
        const nh = img.naturalHeight
        const imgRatio = nw / nh
        const targetRatio = imgW / (imgH || 1)
        let sx = 0
        let sy = 0
        let sw = nw
        let sh = nh
        if (imgRatio > targetRatio) {
          sw = nh * targetRatio
          sx = (nw - sw) / 2
        } else {
          sh = nw / targetRatio
          sy = (nh - sh) / 2
        }
        ctx.drawImage(img, sx, sy, sw, sh, imgX, imgY, imgW, imgH)
      }
    } catch {
      // skip broken image
    }

    // Line 1: @username • source
    ctx.fillStyle = '#18181b'
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText(`${f.authorHandle} • ${f.sourceLabel}`.slice(0, 26), x + 8, y + cardH - 24)

    // Line 2: 🕒 HH:mm • short title
    ctx.fillStyle = '#52525b'
    ctx.font = '11px sans-serif'
    ctx.fillText(`🕒 ${f.timeLabel} • ${f.footerText}`.slice(0, 30), x + 8, y + cardH - 8)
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
  const [frames, setFrames] = useState<CinemaFrame[]>([])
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
    const myHandle = `@${currentUser?.username || 'user'}`

    Promise.all([
      executionsApi.list({ status: 'COMPLETED' }).catch(() => []),
      socialApi.getDuos().catch(() => []),
      socialApi.getChallenges().catch(() => []),
      socialApi.getFeed({ page: 1, limit: 30 }).catch(() => []),
      messagesApi.getConversations().catch(() => [])
    ])
      .then(async ([completedExecs, duos, challenges, feedPosts, convs]) => {
        if (!active) return

        const collected: CinemaFrame[] = []
        const seenUrls = new Set<string>()

        const pushFrame = (frame: CinemaFrame) => {
          if (!frame.imageUrl || seenUrls.has(frame.imageUrl)) return
          seenUrls.add(frame.imageUrl)
          collected.push(frame)
        }

        // 1. Task / Habit / Quest completions today
        for (const ex of completedExecs) {
          const iso = ex.completedAt || ex.createdAt
          if (toVnDayKey(iso) !== todayKey) continue
          const proofWithImg = ex.proofs?.find((p) => p.media?.url)
          if (!proofWithImg?.media?.url) continue
          const execAny = ex as unknown as {
            quest?: { title?: string }
          }
          pushFrame({
            id: `task-${proofWithImg.id}`,
            imageUrl: proofWithImg.media.url,
            authorHandle: myHandle,
            sourceLabel: 'Task',
            timeLabel: toVnTimeLabel(iso),
            footerText: execAny.quest?.title || 'Hoàn thành nhiệm vụ',
            timestampMs: new Date(iso || Date.now()).getTime()
          })
        }

        // 2. Active Duo proofs today (mine & partner's)
        const activeDuos = duos.filter((d) => d.status === 'ACTIVE').slice(0, 4)
        for (const d of activeDuos) {
          try {
            const proofHistory = await socialApi.getDuoProofs(d.id)
            for (const day of proofHistory.proofsByDay ?? []) {
              if (day.dayKey !== todayKey) continue
              for (const ms of day.memberStatuses ?? []) {
                const proof = ms.proofs?.[0]
                const url = proof?.media?.url
                if (!url) continue
                const iso = proof.createdAt || new Date().toISOString()
                pushFrame({
                  id: `duo-${d.id}-${day.dayKey}-${ms.userId}`,
                  imageUrl: url,
                  authorHandle: `@${ms.username || ms.displayName || 'duo'}`,
                  sourceLabel: 'Duo',
                  timeLabel: toVnTimeLabel(iso),
                  footerText: d.title || 'Thử thách Duo',
                  timestampMs: new Date(iso).getTime()
                })
              }
            }
          } catch {
            // ignore duo proof fetch error
          }
        }

        // 3. Challenge proofs today
        for (const ch of challenges.slice(0, 4)) {
          try {
            const chHistory = await socialApi.getChallengeProofs(ch.id)
            for (const day of chHistory.proofsByDay ?? []) {
              if (day.dayKey !== todayKey) continue
              for (const ms of day.memberStatuses ?? []) {
                const proof = ms.proofs?.[0]
                const url = proof?.media?.url
                if (!url) continue
                const iso = proof.createdAt || new Date().toISOString()
                pushFrame({
                  id: `ch-${ch.id}-${day.dayKey}-${ms.userId}`,
                  imageUrl: url,
                  authorHandle: `@${ms.username || ms.displayName || 'member'}`,
                  sourceLabel: 'Challenge',
                  timeLabel: toVnTimeLabel(iso),
                  footerText: ch.name || 'Thử thách',
                  timestampMs: new Date(iso).getTime()
                })
              }
            }
          } catch {
            // ignore challenge proof fetch error
          }
        }

        // 4. Social feed posts today (exclude previous Memories Cinema collages)
        for (const p of feedPosts) {
          if (toVnDayKey(p.createdAt) !== todayKey) continue
          const cap = (p.caption || '').toLowerCase()
          if (cap.includes('memories cinema') || cap.includes('thước phim')) continue
          const urls =
            Array.isArray(p.mediaUrls) && p.mediaUrls.length > 0
              ? p.mediaUrls
              : p.mediaUrl || p.media?.url
                ? [p.mediaUrl || p.media!.url!]
                : []
          const author = p.user?.username || 'user'
          for (let idx = 0; idx < urls.length; idx++) {
            pushFrame({
              id: `social-${p.id}-${idx}`,
              imageUrl: urls[idx],
              authorHandle: `@${author}`,
              sourceLabel: 'Social',
              timeLabel: toVnTimeLabel(p.createdAt),
              footerText: p.caption || 'Khoảnh khắc Social',
              timestampMs: new Date(p.createdAt).getTime()
            })
          }
        }

        collected.sort((a, b) => b.timestampMs - a.timestampMs)
        setFrames(collected.slice(0, 8))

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
  }, [isAuthenticated, currentUser?.id, currentUser?.username])

  const handleShareSocial = async () => {
    if (frames.length === 0) return
    setSharing('social')
    setNotice(null)
    try {
      const file = await renderMemoriesCinemaPng(frames, currentUser?.username || 'user')
      const uploaded = await mediaApi.uploadImage(file, 'social', { skipCompress: true })
      await socialApi.createPost({
        postType: 'MANUAL',
        sourceType: 'MEDIA',
        sourceId: uploaded.mediaId,
        mediaIds: [uploaded.mediaId],
        visibility: 'PUBLIC',
        caption: `🎞️ Thước phim Memories Cinema ngày ${getDisplayDate()} trên LifeQuest!`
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
    if (!selectedConvId || frames.length === 0) return
    setSharing('chat')
    setNotice(null)
    try {
      const file = await renderMemoriesCinemaPng(frames, currentUser?.username || 'user')
      const uploaded = await mediaApi.uploadImage(file, 'chat', { skipCompress: true })
      await messagesApi.sendMessage(selectedConvId, {
        type: 'IMAGE',
        content: `🎞️ Thước phim Memories Cinema ngày ${getDisplayDate()}!`,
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

  const sprocketDots = Array.from({ length: 14 }, (_, idx) => idx)
  const previewCols = Math.max(1, Math.min(4, frames.length))

  return (
    <div
      style={{
        background: '#1c1917',
        borderRadius: 14,
        padding: '22px 12px',
        color: '#fef3c7',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        border: '1.5px solid #3f3f46',
        position: 'relative',
        boxShadow: '0 10px 26px rgba(28, 25, 23, 0.25)'
      }}
      data-testid="memories-cinema-card"
    >
      {/* Top horizontal film sprocket holes */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 6,
          left: 14,
          right: 14,
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        {sprocketDots.map((i) => (
          <span
            key={`t-${i}`}
            style={{
              width: 12,
              height: 6,
              background: '#3f3f46'
            }}
          />
        ))}
      </div>

      {/* Bottom horizontal film sprocket holes */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: 6,
          left: 14,
          right: 14,
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        {sprocketDots.map((i) => (
          <span
            key={`b-${i}`}
            style={{
              width: 12,
              height: 6,
              background: '#3f3f46'
            }}
          />
        ))}
      </div>

      {/* Gold header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          background: '#f6c957',
          color: '#1c1917',
          padding: '6px 12px',
          borderRadius: 6
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Film size={14} color="#1c1917" />
          <strong style={{ fontSize: 12, letterSpacing: '0.02em' }}>
            MEMORIES CINEMA • {getDisplayDate()}
          </strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <strong style={{ fontSize: 11.5 }}>@{currentUser?.username || 'user'}</strong>
          {loading && <Loader2 size={13} color="#1c1917" />}
        </div>
      </div>

      {frames.length === 0 ? (
        <div style={{ fontSize: 12.5, color: '#d6c5b8', padding: '14px 8px', textAlign: 'center' }}>
          Chưa có ảnh nào trong ngày hôm nay (Task, Duo, Challenge hoặc Social) để dựng thước phim.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${previewCols}, minmax(0, 1fr))`,
            gap: 8
          }}
        >
          {frames.map((f) => (
            <div
              key={f.id}
              style={{
                background: '#fffdf9',
                border: '1px solid #e7dccf',
                padding: '5px 5px 7px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4
              }}
            >
              <div
                style={{
                  overflow: 'hidden',
                  aspectRatio: '4 / 3',
                  background: '#27272a'
                }}
              >
                <img
                  src={f.imageUrl}
                  alt={f.footerText}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div
                style={{
                  color: '#18181b',
                  fontSize: 10.5,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {f.authorHandle} • {f.sourceLabel}
              </div>
              <div
                style={{
                  color: '#52525b',
                  fontSize: 10,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                🕒 {f.timeLabel} • {f.footerText}
              </div>
            </div>
          ))}
        </div>
      )}

      {frames.length > 0 && (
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
                color: '#fef3c7',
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
                  color: '#fef3c7',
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
