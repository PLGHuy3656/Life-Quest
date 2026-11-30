import type {
  DataSource,
  MemoriesCollageExcludedPhoto,
  MemoriesCollageMode,
  MemoriesCollageRequest,
  MemoriesCollageResponse,
  MemoriesCollageSlot,
  SocialPhotoItem,
  SocialPostVisibility
} from '../domain/types.js'
import {
  MOCK_CURRENT_USER_PROFILE,
  MOCK_SOCIAL_MEMORIES_PHOTOS
} from '../mock/socialFriendsFixtures.js'

interface SlotTemplateDef {
  slotId: string
  section: 'LEFT_FILM_STRIP' | 'RIGHT_PALETTE_GRID'
  frameStyle: 'FILM_SLOT' | 'POLAROID_OVERLAY'
  x: number
  y: number
  width: number
  height: number
  rotationDeg: number
}

/**
 * 8-slot layout faithfully modeled after the "MEMORIES CINEMA / PHOTO PALETTE"
 * vintage film-strip collage template (1080x1080 square canvas).
 */
const MEMORIES_CINEMA_SLOTS: readonly SlotTemplateDef[] = [
  // Left vertical 4-slot film strip
  { slotId: 'left-1', section: 'LEFT_FILM_STRIP', frameStyle: 'FILM_SLOT', x: 162, y: 236, width: 214, height: 158, rotationDeg: 0 },
  { slotId: 'left-2', section: 'LEFT_FILM_STRIP', frameStyle: 'POLAROID_OVERLAY', x: 156, y: 404, width: 226, height: 174, rotationDeg: -1.5 },
  { slotId: 'left-3', section: 'LEFT_FILM_STRIP', frameStyle: 'FILM_SLOT', x: 162, y: 588, width: 214, height: 160, rotationDeg: 0 },
  { slotId: 'left-4', section: 'LEFT_FILM_STRIP', frameStyle: 'FILM_SLOT', x: 162, y: 758, width: 214, height: 154, rotationDeg: 0 },
  // Right 2x2 Photo Palette grid
  { slotId: 'right-1', section: 'RIGHT_PALETTE_GRID', frameStyle: 'FILM_SLOT', x: 444, y: 288, width: 224, height: 324, rotationDeg: 0 },
  { slotId: 'right-2', section: 'RIGHT_PALETTE_GRID', frameStyle: 'FILM_SLOT', x: 686, y: 288, width: 224, height: 324, rotationDeg: 0 },
  { slotId: 'right-3', section: 'RIGHT_PALETTE_GRID', frameStyle: 'POLAROID_OVERLAY', x: 440, y: 632, width: 228, height: 322, rotationDeg: -1.2 },
  { slotId: 'right-4', section: 'RIGHT_PALETTE_GRID', frameStyle: 'FILM_SLOT', x: 686, y: 632, width: 224, height: 322, rotationDeg: 0 }
]

const SLOT_PALETTES = ['#f7efe3', '#f4eadc', '#efe5d6', '#f8f1e6']

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function truncateText(value: string, maxLen: number): string {
  const trimmed = value.trim()
  if (trimmed.length <= maxLen) return trimmed
  return `${trimmed.slice(0, Math.max(1, maxLen - 1))}…`
}

function renderSprocketColumn(x: number): string {
  const holes: string[] = []
  for (let i = 0; i < 8; i += 1) {
    const y = 36 + i * 130
    holes.push(
      `<rect x="${x}" y="${y}" width="84" height="86" rx="14" fill="#2c1d18" fill-opacity="0.45" stroke="#8a6c5a" stroke-opacity="0.35" stroke-width="2" />`
    )
  }
  return holes.join('\n')
}

function renderSlotSvg(slot: MemoriesCollageSlot, index: number): string {
  const cx = slot.x + slot.width / 2
  const cy = slot.y + slot.height / 2
  const transform = slot.rotationDeg !== 0 ? ` transform="rotate(${slot.rotationDeg} ${cx} ${cy})"` : ''
  const clipId = `clip-${slot.slotId}`
  const bgFill = SLOT_PALETTES[index % SLOT_PALETTES.length]
  const isPolaroid = slot.frameStyle === 'POLAROID_OVERLAY'

  const outerFrame = isPolaroid
    ? `<rect x="${slot.x - 8}" y="${slot.y - 8}" width="${slot.width + 16}" height="${slot.height + 24}" rx="4" fill="#f9f3e8" stroke="#8d7762" stroke-width="2.5" filter="url(#softShadow)" />`
    : `<rect x="${slot.x - 4}" y="${slot.y - 4}" width="${slot.width + 8}" height="${slot.height + 8}" rx="2" fill="#1f1713" />`

  if (!slot.photo) {
    return `
  <g${transform}>
    ${outerFrame}
    <rect x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" fill="${bgFill}" />
    <text x="${cx}" y="${cy}" text-anchor="middle" fill="#9c8a78" font-family="Georgia, serif" font-size="14">LifeQuest Memory</text>
  </g>`
  }

  const safeAuthor = escapeXml(truncateText(slot.photo.authorName, 18))
  const safeCaption = escapeXml(truncateText(slot.photo.caption || slot.photo.questTitle || 'Khoảnh khắc đồng hành', 28))
  const hasRenderableImage = Boolean(slot.photo.imageUrl && /^(https?:\/\/|data:image\/)/i.test(slot.photo.imageUrl))
  const imageLayer = hasRenderableImage
    ? `<image href="${escapeXml(slot.photo.imageUrl!)}" x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`
    : `<rect x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" fill="${bgFill}" />
       <circle cx="${cx}" cy="${cy - 18}" r="22" fill="#d9c6b0" />
       <text x="${cx}" y="${cy - 12}" text-anchor="middle" fill="#4f3729" font-family="Georgia, serif" font-weight="bold" font-size="16">${escapeXml(slot.photo.authorName.slice(0, 2).toUpperCase())}</text>`

  return `
  <g${transform}>
    <defs>
      <clipPath id="${clipId}">
        <rect x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" />
      </clipPath>
    </defs>
    ${outerFrame}
    ${imageLayer}
    <rect x="${slot.x}" y="${slot.y + slot.height - 44}" width="${slot.width}" height="44" fill="#1f1510" fill-opacity="0.68" />
    <text x="${slot.x + 10}" y="${slot.y + slot.height - 25}" fill="#f7ebd8" font-family="Georgia, serif" font-weight="bold" font-size="12">${safeAuthor}</text>
    <text x="${slot.x + 10}" y="${slot.y + slot.height - 10}" fill="#e5d4be" font-family="sans-serif" font-size="10">${safeCaption}</text>
  </g>`
}

function renderMemoriesCinemaSvg(
  title: string,
  subtitle: string,
  slots: MemoriesCollageSlot[]
): string {
  const safeTitle = escapeXml(title.toUpperCase())
  const safeSubtitle = escapeXml(subtitle.toUpperCase())

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <linearGradient id="vintageBackdrop" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3c2620" />
      <stop offset="50%" stop-color="#533329" />
      <stop offset="100%" stop-color="#2e1c17" />
    </linearGradient>
    <linearGradient id="paperPanel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#e9dbc7" />
      <stop offset="100%" stop-color="#dcc7ad" />
    </linearGradient>
    <filter id="softShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#1a0e0a" flood-opacity="0.35" />
    </filter>
  </defs>

  <!-- Vintage Film Strip Background -->
  <rect width="1080" height="1080" fill="url(#vintageBackdrop)" />
  ${renderSprocketColumn(18)}
  ${renderSprocketColumn(978)}

  <!-- Top MEMORIES CINEMA Ticket Badge -->
  <g filter="url(#softShadow)">
    <rect x="386" y="28" width="308" height="148" rx="14" fill="#efe3ce" stroke="#2c1d18" stroke-width="4" />
    <rect x="396" y="38" width="288" height="128" rx="10" fill="none" stroke="#6c5240" stroke-width="1.5" stroke-dasharray="6 4" />
    <text x="540" y="90" text-anchor="middle" fill="#231612" font-family="Georgia, serif" font-weight="bold" font-size="30" letter-spacing="2">${safeTitle}</text>
    <text x="540" y="124" text-anchor="middle" fill="#231612" font-family="Georgia, serif" font-weight="bold" font-size="22" letter-spacing="2">LIFEQUEST</text>
    <text x="540" y="150" text-anchor="middle" fill="#5c3d2e" font-family="sans-serif" font-size="16" letter-spacing="6">★★★★★</text>
  </g>

  <!-- Left Paper Strip Container -->
  <rect x="148" y="218" width="242" height="768" rx="4" fill="url(#paperPanel)" stroke="#3b261e" stroke-width="3" />

  <!-- Right 2x2 Photo Palette Container -->
  <rect x="424" y="218" width="508" height="768" rx="4" fill="url(#paperPanel)" stroke="#3b261e" stroke-width="3" />

  <!-- Top Right Ticket Badge -->
  <g transform="rotate(-1.5 678 256)">
    <rect x="598" y="230" width="160" height="52" rx="6" fill="#f3e6d0" stroke="#2f2019" stroke-width="2.5" />
    <text x="678" y="253" text-anchor="middle" fill="#2b1b15" font-family="Georgia, serif" font-weight="bold" font-size="15">PHOTO PALETTE</text>
    <text x="678" y="271" text-anchor="middle" fill="#6b4e3c" font-family="sans-serif" font-size="11" letter-spacing="4">★★★★★</text>
  </g>

  <!-- Photo Slots -->
  ${slots.map((slot, idx) => renderSlotSvg(slot, idx)).join('\n')}

  <!-- Bottom Left Ticket Badge -->
  <g transform="rotate(-1.5 270 946)">
    <rect x="200" y="922" width="142" height="48" rx="6" fill="#f3e6d0" stroke="#2f2019" stroke-width="2.5" />
    <text x="271" y="944" text-anchor="middle" fill="#2b1b15" font-family="Georgia, serif" font-weight="bold" font-size="13">PHOTO PALETTE</text>
    <text x="271" y="960" text-anchor="middle" fill="#6b4e3c" font-family="sans-serif" font-size="10" letter-spacing="3">★★★★★</text>
  </g>

  <!-- Bottom Footer -->
  <text x="540" y="1044" text-anchor="middle" fill="#efe2ce" font-family="Georgia, serif" font-size="28" letter-spacing="5">${safeSubtitle}</text>
</svg>`
}

export function buildMemoriesCollage(req: MemoriesCollageRequest = {}): MemoriesCollageResponse {
  const hasLivePhotos = Boolean(req.photos && req.photos.length > 0)
  const useMock = !hasLivePhotos && req.useMockIfEmpty !== false
  const dataSource: DataSource = hasLivePhotos ? 'LIVE' : 'MOCK'

  const viewerUserId = req.viewerUserId?.trim() || MOCK_CURRENT_USER_PROFILE.userId
  const collageMode: MemoriesCollageMode = req.collageMode ?? 'FRIENDS_SOCIAL'
  const outputVisibility: SocialPostVisibility = collageMode === 'PERSONAL_PRIVATE' ? 'PRIVATE' : 'FRIENDS'

  const friendIdSet = new Set(
    req.viewerFriendIds ?? (useMock ? (MOCK_CURRENT_USER_PROFILE.friendIds ?? []) : [])
  )

  const sourcePhotos: SocialPhotoItem[] = hasLivePhotos
    ? (req.photos ?? [])
    : (useMock ? MOCK_SOCIAL_MEMORIES_PHOTOS : [])

  const title = req.title?.trim() || 'MEMORIES CINEMA'
  const subtitle = req.subtitle?.trim() || 'PHOTO PALETTE'

  const eligiblePhotos: SocialPhotoItem[] = []
  const excludedPhotos: MemoriesCollageExcludedPhoto[] = []

  for (const photo of sourcePhotos) {
    if (collageMode === 'PERSONAL_PRIVATE') {
      if (photo.authorId !== viewerUserId) {
        excludedPhotos.push({
          postId: photo.postId,
          authorId: photo.authorId,
          reason: 'NOT_OWNER_IN_PERSONAL_MODE'
        })
        continue
      }
      eligiblePhotos.push(photo)
      continue
    }

    // FRIENDS_SOCIAL mode: strictly exclude PRIVATE posts and non-friends
    if (photo.visibility === 'PRIVATE') {
      excludedPhotos.push({
        postId: photo.postId,
        authorId: photo.authorId,
        reason: 'PRIVATE_POST_EXCLUDED'
      })
      continue
    }

    const isOwner = photo.authorId === viewerUserId
    const isFriend = isOwner || photo.isFriendWithViewer === true || friendIdSet.has(photo.authorId)
    if (!isFriend) {
      excludedPhotos.push({
        postId: photo.postId,
        authorId: photo.authorId,
        reason: 'NOT_A_FRIEND'
      })
      continue
    }

    eligiblePhotos.push(photo)
  }

  const selectedPhotos = eligiblePhotos.slice(0, MEMORIES_CINEMA_SLOTS.length)
  if (eligiblePhotos.length > MEMORIES_CINEMA_SLOTS.length) {
    for (const extra of eligiblePhotos.slice(MEMORIES_CINEMA_SLOTS.length)) {
      excludedPhotos.push({
        postId: extra.postId,
        authorId: extra.authorId,
        reason: 'OVER_SLOT_LIMIT'
      })
    }
  }

  const participantMap = new Map<string, string>()
  for (const photo of selectedPhotos) {
    participantMap.set(photo.authorId, photo.authorName)
  }
  const participantUserIds = Array.from(participantMap.keys())
  const participantNames = Array.from(participantMap.values())

  // In FRIENDS_SOCIAL mode, require at least 2 photos (and all participants verified as friends)
  if (selectedPhotos.length < 2) {
    const skipReason =
      collageMode === 'FRIENDS_SOCIAL'
        ? 'Cần ít nhất 2 ảnh ở chế độ Bạn bè (FRIENDS) từ các thành viên đã kết bạn để tạo ghép ảnh Memories Cinema.'
        : 'Cần ít nhất 2 ảnh cá nhân của bạn để tạo ghép ảnh Memories Cinema.'

    return {
      eligible: false,
      skipReason,
      collageMode,
      outputVisibility,
      templateId: 'MEMORIES_CINEMA_PALETTE_V1',
      dataSource,
      allParticipantsAreFriends: collageMode === 'FRIENDS_SOCIAL',
      title,
      subtitle,
      participantUserIds,
      participantNames,
      includedPostIds: selectedPhotos.map((p) => p.postId),
      excludedPhotos,
      canvas: {
        width: 1080,
        height: 1080,
        totalSlots: MEMORIES_CINEMA_SLOTS.length,
        filledSlots: selectedPhotos.length
      },
      slots: [],
      suggestedCaption: '',
      foxNote: skipReason,
      svgMarkup: null,
      svgDataUri: null
    }
  }

  const slots: MemoriesCollageSlot[] = MEMORIES_CINEMA_SLOTS.map((def, idx) => {
    // Repeat cyclically only if user wants full visual strip? Keep remaining slots null so FE knows exact photo count
    const photo = selectedPhotos[idx] ?? null
    return {
      ...def,
      photo: photo
        ? {
            postId: photo.postId,
            mediaId: photo.mediaId,
            authorId: photo.authorId,
            authorName: photo.authorName,
            imageUrl: photo.imageUrl,
            caption: photo.caption || photo.questTitle || 'Khoảnh khắc LifeQuest',
            questTitle: photo.questTitle,
            visibility: photo.visibility
          }
        : null
    }
  })

  const svgMarkup = renderMemoriesCinemaSvg(title, subtitle, slots)
  const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svgMarkup, 'utf-8').toString('base64')}`

  const suggestedCaption =
    collageMode === 'FRIENDS_SOCIAL'
      ? `🎞️ Memories Cinema cùng ${participantNames.join(', ')} — ${selectedPhotos.length} khoảnh khắc hoàn thành nhiệm vụ đáng nhớ!`
      : `🎞️ Nhật ký Memories Cinema cá nhân — ${selectedPhotos.length} khoảnh khắc đáng tự hào hôm nay!`

  const foxNote =
    collageMode === 'FRIENDS_SOCIAL'
      ? `Fox đã tự động kết nối ${selectedPhotos.length} ảnh chế độ Bạn bè từ ${participantNames.length} người bạn thành khung Memories Cinema (đã ẩn ${excludedPhotos.length} ảnh riêng tư/chưa kết bạn).`
      : `Fox đã ghép ${selectedPhotos.length} ảnh chế độ Cá nhân của riêng bạn vào khung Memories Cinema.`

  return {
    eligible: true,
    collageMode,
    outputVisibility,
    templateId: 'MEMORIES_CINEMA_PALETTE_V1',
    dataSource,
    allParticipantsAreFriends: true,
    title,
    subtitle,
    participantUserIds,
    participantNames,
    includedPostIds: selectedPhotos.map((p) => p.postId),
    excludedPhotos,
    canvas: {
      width: 1080,
      height: 1080,
      totalSlots: MEMORIES_CINEMA_SLOTS.length,
      filledSlots: selectedPhotos.length
    },
    slots,
    suggestedCaption,
    foxNote,
    svgMarkup,
    svgDataUri
  }
}
