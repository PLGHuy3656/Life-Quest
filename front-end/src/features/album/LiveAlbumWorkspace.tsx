import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  FolderPlus,
  Grid,
  ImagePlus,
  PawPrint,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  ClothCover,
  EvidenceChip,
  FoxStage,
  JournalIllustration,
  MountedPhoto,
  PrivacyPill,
  type ClothColor,
  type SampleIllustrationKey,
} from '@/features/journal/JournalPrimitives'
import { useUserMeQuery } from '@/hooks/useDashboardData'
import { albumsApi, type AlbumVisibility, type LiveAlbumSummary } from '@/services/api/albumsApi'
import { mediaApi } from '@/services/api/mediaApi'
import { shopApi } from '@/services/api/shopApi'
import jStyles from '@/features/journal/journal.module.css'
import { AlbumFormModal } from './AlbumModals'
import { OpenBookView } from './OpenBookView'
import { MediaLightboxModal, PrivateMediaImage } from './PrivateMediaImage'
import type { AlbumRecord, PhotoRecord } from './albumStore'
import styles from './AlbumPage.module.css'

type AlbumMode = 'overview' | 'gallery' | 'timeline' | 'book'

const COVER_COLORS: ClothColor[] = ['navy', 'teal', 'plum', 'sand', 'rust']
const COVER_ARTS: SampleIllustrationKey[] = [
  'sunrise-run',
  'mountain-summit',
  'study-desk',
  'book-shelf',
  'morning-coffee',
  'group-run',
]

function hashIdx(id: string, len: number): number {
  let h = 0
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) | 0
  }
  return Math.abs(h) % len
}

function formatMonthGroup(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Gần đây'
  return `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Hôm nay'
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${dd}/${mm}/${d.getFullYear()} · ${hh}:${mi}`
}

function toAlbumRecord(alb: LiveAlbumSummary, ownerName: string, isOwner: boolean): AlbumRecord {
  return {
    id: alb.id,
    title: alb.title,
    description: alb.description ?? '',
    ownerId: isOwner ? 'self' : alb.ownerId,
    ownerName,
    coverColor: COVER_COLORS[hashIdx(alb.id, COVER_COLORS.length)],
    coverStyle: 'photo',
    coverIllustration: COVER_ARTS[hashIdx(alb.id, COVER_ARTS.length)],
    visibility: alb.visibility,
    chapters: ['Kỷ niệm'],
    createdAtLabel: formatDateLabel(alb.createdAt),
  }
}

export function LiveAlbumWorkspace() {
  const location = useLocation()
  const navigate = useNavigate()
  const { albumId } = useParams<{ albumId?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const qc = useQueryClient()
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const bookUploadInputRef = useRef<HTMLInputElement>(null)

  const userQuery = useUserMeQuery()
  const liveUser = userQuery.data?.source === 'LIVE' ? userQuery.data.data : null
  const displayName = liveUser?.profile?.displayName?.trim() || liveUser?.username || 'Bạn'

  const isSharedRoute = location.pathname.startsWith('/album/shared/')
  const mode: AlbumMode = albumId
    ? 'book'
    : location.pathname.startsWith('/album/gallery')
      ? 'gallery'
      : location.pathname.startsWith('/album/timeline')
        ? 'timeline'
        : 'overview'

  const [overviewFilter, setOverviewFilter] = useState<'all' | 'private' | 'friends'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [gallerySourceFilter, setGallerySourceFilter] = useState<'ALL' | 'PROOF' | 'SOCIAL'>('ALL')
  const [timelineMonth, setTimelineMonth] = useState<string>('ALL')
  const [timelineStyle, setTimelineStyle] = useState<'board' | 'list'>('board')
  const [selectMode, setSelectMode] = useState(false)
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>([])
  const [albumModalOpen, setAlbumModalOpen] = useState(false)
  const [editingAlbum, setEditingAlbum] = useState<AlbumRecord | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [addTargetAlbumId, setAddTargetAlbumId] = useState<string>('')
  const [lightbox, setLightbox] = useState<{ url: string; title?: string | null; subtitle?: string | null } | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const action = searchParams.get('action')
    if (action === 'create') {
      setEditingAlbum(null)
      setAlbumModalOpen(true)
      setSearchParams({}, { replace: true })
    } else if (action === 'upload') {
      setSearchParams({}, { replace: true })
      uploadInputRef.current?.click()
    }
  }, [searchParams, setSearchParams])

  const albumsQuery = useQuery({
    queryKey: ['int01g', 'albums'],
    queryFn: () => albumsApi.listAlbums(),
  })

  const libraryQuery = useQuery({
    queryKey: ['int01g', 'library', 'ALL'],
    queryFn: () => albumsApi.getLibrary({ category: 'ALL', limit: 100 }),
  })

  const proofsQuery = useQuery({
    queryKey: ['int01g', 'proofs-history'],
    queryFn: () => albumsApi.getProofHistory({ limit: 60 }),
  })

  const memoriesQuery = useQuery({
    queryKey: ['int01g', 'memories'],
    queryFn: () => albumsApi.getMemories(80),
  })

  const albumDetailQuery = useQuery({
    queryKey: ['int01g', 'album-detail', albumId],
    queryFn: () => albumsApi.getAlbumDetail(albumId!),
    enabled: Boolean(albumId),
  })

  const equippedInventoryQuery = useQuery({
    queryKey: ['inventory', 'equipped'],
    queryFn: () => shopApi.getInventory({ isEquipped: true }),
    staleTime: 20_000,
  })

  const equippedAlbumFrame = useMemo(() => {
    const found = (equippedInventoryQuery.data ?? []).find((inv) => inv.equipSlot === 'ALBUM_FRAME')
    return found?.rewardItem?.code ?? null
  }, [equippedInventoryQuery.data])

  const createAlbumMut = useMutation({
    mutationFn: (body: { title: string; description?: string | null; visibility: AlbumVisibility }) =>
      albumsApi.createAlbum(body),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['int01g', 'albums'] })
      setAlbumModalOpen(false)
      setStatusMessage(`Đã tạo album "${created.title}".`)
      setErrorMessage(null)
      navigate(`/album/${created.id}`)
    },
    onError: (err: Error) => setErrorMessage(err.message || 'Không thể tạo album.'),
  })

  const updateAlbumMut = useMutation({
    mutationFn: (vars: {
      albumId: string
      title?: string
      description?: string | null
      visibility?: AlbumVisibility
      coverMediaId?: string | null
    }) =>
      albumsApi.updateAlbum(vars.albumId, {
        title: vars.title,
        description: vars.description,
        visibility: vars.visibility,
        coverMediaId: vars.coverMediaId,
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['int01g', 'albums'] })
      void qc.invalidateQueries({ queryKey: ['int01g', 'album-detail', vars.albumId] })
      setAlbumModalOpen(false)
      setStatusMessage('Đã cập nhật thông tin sổ Album.')
      setErrorMessage(null)
    },
    onError: (err: Error) => setErrorMessage(err.message || 'Không thể cập nhật album.'),
  })

  const deleteAlbumMut = useMutation({
    mutationFn: (id: string) => albumsApi.deleteAlbum(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['int01g', 'albums'] })
      setAlbumModalOpen(false)
      setStatusMessage('Đã xóa album (ảnh minh chứng gốc vẫn được giữ nguyên).')
      setErrorMessage(null)
      navigate('/album')
    },
    onError: (err: Error) => setErrorMessage(err.message || 'Không thể xóa album.'),
  })

  const addItemMut = useMutation({
    mutationFn: ({ targetAlbumId, mediaIds }: { targetAlbumId: string; mediaIds: string[] }) =>
      Promise.all(mediaIds.map((mediaId) => albumsApi.addAlbumItem(targetAlbumId, mediaId))),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['int01g', 'albums'] })
      void qc.invalidateQueries({ queryKey: ['int01g', 'album-detail', vars.targetAlbumId] })
      setSelectedMediaIds([])
      setSelectMode(false)
      setPickerOpen(false)
      setStatusMessage('Đã thêm ảnh vào album.')
      setErrorMessage(null)
    },
    onError: (err: Error) => setErrorMessage(err.message || 'Không thể thêm ảnh vào album.'),
  })

  const removeItemMut = useMutation({
    mutationFn: ({ targetAlbumId, itemId }: { targetAlbumId: string; itemId: string }) =>
      albumsApi.removeAlbumItem(targetAlbumId, itemId),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['int01g', 'albums'] })
      void qc.invalidateQueries({ queryKey: ['int01g', 'album-detail', vars.targetAlbumId] })
      setStatusMessage('Đã gỡ ảnh khỏi album (ảnh minh chứng gốc không bị xóa).')
      setErrorMessage(null)
    },
    onError: (err: Error) => setErrorMessage(err.message || 'Không thể gỡ ảnh khỏi album.'),
  })

  const uploadMediaMut = useMutation({
    mutationFn: async ({ file, targetAlbumId }: { file: File; targetAlbumId?: string }) => {
      const uploaded = await mediaApi.uploadSocialPhoto(file)
      if (targetAlbumId && uploaded.id) {
        await albumsApi.addAlbumItem(targetAlbumId, uploaded.id)
      }
      return uploaded
    },
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['int01g', 'library'] })
      void qc.invalidateQueries({ queryKey: ['int01g', 'albums'] })
      if (vars.targetAlbumId) {
        void qc.invalidateQueries({ queryKey: ['int01g', 'album-detail', vars.targetAlbumId] })
      }
      setStatusMessage('Đã tải ảnh mới lên thư viện cá nhân.')
      setErrorMessage(null)
    },
    onError: (err: Error) => setErrorMessage(err.message || 'Không thể tải ảnh lên.'),
  })

  const albums = useMemo(() => albumsQuery.data?.items ?? [], [albumsQuery.data])
  const libraryItems = useMemo(() => libraryQuery.data?.items ?? [], [libraryQuery.data])
  const proofItems = useMemo(() => proofsQuery.data?.items ?? [], [proofsQuery.data])
  const memoryItems = useMemo(() => memoriesQuery.data?.items ?? [], [memoriesQuery.data])

  const filteredAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return albums.filter((a) => {
      if (overviewFilter === 'private' && a.visibility !== 'PRIVATE') return false
      if (overviewFilter === 'friends' && a.visibility !== 'FRIENDS') return false
      if (q && !a.title.toLowerCase().includes(q) && !(a.description ?? '').toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [albums, overviewFilter, searchQuery])

  const filteredLibrary = useMemo(() => {
    return libraryItems.filter((item) => {
      if (gallerySourceFilter === 'PROOF') return item.category === 'PROOF'
      if (gallerySourceFilter === 'SOCIAL') return item.category !== 'PROOF'
      return true
    })
  }, [libraryItems, gallerySourceFilter])

  const galleryGroupedByMonth = useMemo(() => {
    const map = new Map<string, typeof filteredLibrary>()
    for (const item of filteredLibrary) {
      const key = formatMonthGroup(item.createdAt)
      const list = map.get(key) ?? []
      list.push(item)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [filteredLibrary])

  const availableTimelineMonths = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of memoryItems) {
      const key = formatMonthGroup(m.occurredAt)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return Array.from(counts.entries())
  }, [memoryItems])

  const filteredMemories = useMemo(() => {
    return memoryItems.filter((m) => {
      if (timelineMonth !== 'ALL' && formatMonthGroup(m.occurredAt) !== timelineMonth) return false
      return true
    })
  }, [memoryItems, timelineMonth])

  const timelineGroups = useMemo(() => {
    const map = new Map<string, typeof filteredMemories>()
    for (const m of filteredMemories) {
      const key = formatMonthGroup(m.occurredAt)
      const list = map.get(key) ?? []
      list.push(m)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [filteredMemories])

  const recentMemories = useMemo(() => libraryItems.slice(0, 5), [libraryItems])

  const openBookAlbumRecord = useMemo<AlbumRecord | null>(() => {
    const detail = albumDetailQuery.data
    if (!detail) return null
    return toAlbumRecord(detail, displayName, detail.isOwner)
  }, [albumDetailQuery.data, displayName])

  const openBookPhotos = useMemo<PhotoRecord[]>(() => {
    const detail = albumDetailQuery.data
    if (!detail) return []
    return detail.items.map((item, idx) => ({
      id: item.mediaId,
      title: item.proofContext?.activityTitle ?? `Ảnh kỷ niệm #${idx + 1}`,
      caption: item.proofContext
        ? `Minh chứng hoạt động · ${formatDateLabel(item.proofContext.completedAt ?? item.addedAt)}`
        : `Thêm vào sổ ngày ${formatDateLabel(item.addedAt)}`,
      dateLabel: formatDateLabel(item.addedAt),
      monthGroup: formatMonthGroup(item.addedAt),
      sourceType: item.proofContext ? 'EVIDENCE' : 'NORMAL',
      visibility: detail.visibility,
      illustrationKey: COVER_ARTS[idx % COVER_ARTS.length],
      localPreviewUrl: item.contentUrl,
      albumIds: [detail.id],
      chapterIndex: Math.floor(idx / 3),
      sharedAsMoment: false,
      cheerCount: 0,
      cheeredByMe: false,
    }))
  }, [albumDetailQuery.data])

  const albumFrameStyle =
    equippedAlbumFrame === 'p2-album-frame-botanical'
      ? { border: '2px solid rgba(22, 140, 120, 0.35)', borderRadius: 20, padding: 8 }
      : equippedAlbumFrame === 'p2-album-frame-polaroid'
        ? { border: '2px solid rgba(242, 107, 58, 0.35)', borderRadius: 20, padding: 8 }
        : undefined

  return (
    <div
      className={`${jStyles.journalSurface} ${styles.albumWrap}`}
      style={albumFrameStyle}
      data-testid="album-page"
    >
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) uploadMediaMut.mutate({ file })
        }}
      />
      <input
        ref={bookUploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file && albumId) uploadMediaMut.mutate({ file, targetAlbumId: albumId })
        }}
      />

      {/* Clean 2-Row Album Header & Toolbar (Restored Original Design) */}
      <header className={styles.heroHeader}>
        <div className={styles.heroHeaderTop}>
          <div className={styles.heroLeft}>
            <h1 className={styles.heroTitle}>Album kỷ niệm của {displayName}</h1>
            <div className={styles.heroMetaLine}>
              <span>{libraryItems.length} ảnh cá nhân</span>
              <span>·</span>
              <span>{albums.length} cuốn sổ</span>
              <span>·</span>
              <span>{proofItems.length} minh chứng Task</span>
            </div>
          </div>

          <div className={styles.heroCtaRow}>
            <button
              type="button"
              className={styles.modeBtn}
              onClick={() => uploadInputRef.current?.click()}
              disabled={uploadMediaMut.isPending}
              data-testid="album-upload-btn"
            >
              <Upload size={14} aria-hidden="true" />{' '}
              {uploadMediaMut.isPending ? 'Đang tải...' : 'Thêm ảnh'}
            </button>
            <button
              type="button"
              className={styles.ctaBtn}
              data-testid="album-create-btn"
              onClick={() => {
                setEditingAlbum(null)
                setAlbumModalOpen(true)
              }}
            >
              <FolderPlus size={14} aria-hidden="true" /> Tạo album
            </button>
          </div>
        </div>

        <div className={styles.controlsStrip}>
          <nav className={styles.modeCapsule} aria-label="Chế độ xem Album">
            <Link
              to="/album"
              className={`${styles.modeTab} ${mode === 'overview' || mode === 'book' ? styles.modeTabActive : ''}`.trim()}
              data-testid="album-nav-overview"
            >
              <BookOpen size={14} aria-hidden="true" /> Sổ lưu niệm
            </Link>
            <Link
              to="/album/gallery"
              className={`${styles.modeTab} ${mode === 'gallery' ? styles.modeTabActive : ''}`.trim()}
              data-testid="album-nav-gallery"
            >
              <Grid size={14} aria-hidden="true" /> Thư viện
            </Link>
            <Link
              to="/album/timeline"
              className={`${styles.modeTab} ${mode === 'timeline' ? styles.modeTabActive : ''}`.trim()}
              data-testid="album-nav-timeline"
            >
              <Clock size={14} aria-hidden="true" /> Dòng thời gian
            </Link>
          </nav>

          {mode === 'overview' && (
            <>
              <span className={styles.toolbarDivider} aria-hidden="true" />
              <div className={styles.overviewFilterChips} role="group" aria-label="Lọc sổ kỷ niệm">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'private', label: 'Chỉ mình tôi' },
                    { id: 'friends', label: 'Bạn bè' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOverviewFilter(f.id)}
                    className={`${styles.filterChipBtn} ${overviewFilter === f.id ? styles.filterChipActive : ''}`.trim()}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <label className={styles.searchPill}>
                <Search size={14} color="#6B7885" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm album..."
                  aria-label="Tìm kiếm album"
                />
              </label>
            </>
          )}
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          style={{
            padding: '8px 14px',
            borderRadius: 12,
            background: '#E6F6F2',
            border: '1px solid rgba(22,140,120,0.28)',
            color: '#0E695A',
            fontSize: 12.5,
            fontWeight: 700,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            style={{ background: 'transparent', border: 'none', color: '#0E695A', cursor: 'pointer' }}
            aria-label="Đóng thông báo"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          style={{
            padding: '8px 14px',
            borderRadius: 12,
            background: '#FEF3F2',
            border: '1px solid #FECDCA',
            color: '#B42318',
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          {errorMessage}
        </div>
      )}

      {/* MODE 1: OPEN BOOK VIEW */}
      {mode === 'book' ? (
        albumDetailQuery.isLoading ? (
          <section className={styles.galleryEmptyBox} data-testid="album-loading-state">
            <strong>Đang mở trang Sổ kỷ niệm...</strong>
          </section>
        ) : albumDetailQuery.isError || !openBookAlbumRecord || !albumDetailQuery.data ? (
          <section className={styles.galleryEmptyBox} role="alert" data-testid="album-error-state">
            <AlertTriangle size={24} color="#B84317" aria-hidden="true" />
            <strong>Không thể mở album này</strong>
            <p>Album không tồn tại hoặc bạn không có quyền xem.</p>
            <Link to="/album" className={styles.ctaBtn} style={{ textDecoration: 'none' }}>
              Quay lại Sổ kỷ niệm
            </Link>
          </section>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <OpenBookView
              album={openBookAlbumRecord}
              photos={openBookPhotos}
              isSharedMode={isSharedRoute || !albumDetailQuery.data.isOwner}
              onOpenPhoto={(pid) => {
                const target = albumDetailQuery.data?.items.find((it) => it.mediaId === pid)
                if (target) {
                  setLightbox({
                    url: target.contentUrl,
                    title: target.proofContext?.activityTitle ?? albumDetailQuery.data?.title,
                    subtitle: formatDateLabel(target.addedAt),
                  })
                }
              }}
              onEditAlbum={() => {
                setEditingAlbum(openBookAlbumRecord)
                setAlbumModalOpen(true)
              }}
              onUploadClick={() => setPickerOpen(true)}
              onRemoveFromAlbum={(pid) => {
                const target = albumDetailQuery.data?.items.find((it) => it.mediaId === pid)
                if (target) {
                  removeItemMut.mutate({ targetAlbumId: albumDetailQuery.data!.id, itemId: target.id })
                }
              }}
              onToggleCheer={() => undefined}
              onLeaveGroup={() => navigate('/album')}
            />

            {/* Owner live management strip under OpenBookView */}
            {albumDetailQuery.data.isOwner && (
              <section
                style={{
                  background: '#FBF7EF',
                  border: '1px solid rgba(22,50,74,0.12)',
                  borderRadius: 18,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
                data-testid="live-album-items-strip"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 14, color: '#16324A' }}>
                    Quản lý ảnh trong sổ ({albumDetailQuery.data.items.length} ảnh)
                  </strong>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={styles.modeBtn}
                      onClick={() => setPickerOpen((v) => !v)}
                      data-testid="album-add-from-library-btn"
                    >
                      <ImagePlus size={14} aria-hidden="true" /> Chọn từ thư viện / minh chứng
                    </button>
                    <button
                      type="button"
                      className={styles.ctaBtn}
                      onClick={() => bookUploadInputRef.current?.click()}
                      disabled={uploadMediaMut.isPending}
                      data-testid="album-book-upload-btn"
                    >
                      <Upload size={14} aria-hidden="true" /> Tải ảnh mới vào sổ
                    </button>
                  </div>
                </div>

                {pickerOpen && (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: '#FFFDF8',
                      border: '1px solid rgba(22,50,74,0.12)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                    data-testid="album-library-picker"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 13 }}>Chọn ảnh từ Thư viện cá nhân &amp; Minh chứng Task</strong>
                      <button type="button" className={styles.modeBtn} onClick={() => setPickerOpen(false)}>
                        Đóng
                      </button>
                    </div>
                    {libraryItems.length === 0 ? (
                      <p style={{ margin: 0, fontSize: 12.5, color: '#5A6B7A' }}>
                        Thư viện chưa có ảnh nào. Hãy tải ảnh mới hoặc hoàn thành nhiệm vụ có ảnh minh chứng.
                      </p>
                    ) : (
                      <div className={styles.photoGrid}>
                        {libraryItems.map((item) => {
                          const alreadyIn = albumDetailQuery.data!.items.some((x) => x.mediaId === item.id)
                          return (
                            <div
                              key={item.id}
                              style={{
                                borderRadius: 12,
                                border: '1px solid rgba(22,50,74,0.12)',
                                padding: 6,
                                background: '#fff',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                              }}
                            >
                              <PrivateMediaImage
                                url={item.contentUrl}
                                alt={item.proofContext?.activityTitle ?? 'Ảnh thư viện'}
                                style={{ width: '100%', height: 110, borderRadius: 8 }}
                              />
                              <button
                                type="button"
                                className={alreadyIn ? styles.modeBtn : styles.ctaBtn}
                                disabled={alreadyIn || addItemMut.isPending}
                                style={{ width: '100%', fontSize: 11.5, minHeight: 30 }}
                                onClick={() =>
                                  addItemMut.mutate({
                                    targetAlbumId: albumDetailQuery.data!.id,
                                    mediaIds: [item.id],
                                  })
                                }
                              >
                                {alreadyIn ? 'Đã có trong sổ' : '+ Thêm vào sổ'}
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {albumDetailQuery.data.items.length > 0 && (
                  <div className={styles.photoGrid}>
                    {albumDetailQuery.data.items.map((item) => {
                      const isCover = albumDetailQuery.data?.coverMediaId === item.mediaId
                      return (
                        <div
                          key={item.id}
                          style={{
                            borderRadius: 12,
                            border: isCover ? '2px solid #F26B3A' : '1px solid rgba(22,50,74,0.12)',
                            padding: 6,
                            background: '#fff',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <PrivateMediaImage
                            url={item.contentUrl}
                            alt={item.proofContext?.activityTitle ?? 'Ảnh album'}
                            style={{ width: '100%', height: 120, borderRadius: 8 }}
                            onClick={() =>
                              setLightbox({
                                url: item.contentUrl,
                                title: item.proofContext?.activityTitle ?? albumDetailQuery.data?.title,
                                subtitle: formatDateLabel(item.addedAt),
                              })
                            }
                          />
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'space-between' }}>
                            <button
                              type="button"
                              className={styles.modeBtn}
                              style={{ flex: 1, fontSize: 11, minHeight: 28, padding: '2px 6px' }}
                              disabled={isCover || updateAlbumMut.isPending}
                              onClick={() =>
                                updateAlbumMut.mutate({
                                  albumId: albumDetailQuery.data!.id,
                                  coverMediaId: item.mediaId,
                                })
                              }
                            >
                              <Star size={11} aria-hidden="true" /> {isCover ? 'Ảnh bìa' : 'Đặt bìa'}
                            </button>
                            <button
                              type="button"
                              className={styles.modeBtn}
                              style={{ fontSize: 11, minHeight: 28, padding: '2px 8px', color: '#B42318' }}
                              disabled={removeItemMut.isPending}
                              onClick={() =>
                                removeItemMut.mutate({
                                  targetAlbumId: albumDetailQuery.data!.id,
                                  itemId: item.id,
                                })
                              }
                            >
                              <Trash2 size={11} aria-hidden="true" /> Gỡ
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )
      ) : mode === 'gallery' ? (
        /* MODE 2: GALLERY / PRIVATE MEDIA LIBRARY (Restored Original Layout) */
        <div className={styles.galleryLayout} data-testid="album-gallery-view">
          <aside className={styles.filterSidebar} aria-label="Bộ lọc thư viện ảnh">
            <div className={styles.filterSection}>
              <div className={styles.filterGroupTitle}>Loại ảnh</div>
              <div className={styles.filterOptionList}>
                {(
                  [
                    { id: 'ALL', label: 'Tất cả ảnh', count: libraryItems.length },
                    {
                      id: 'PROOF',
                      label: 'Minh chứng Task',
                      count: libraryItems.filter((p) => p.category === 'PROOF').length,
                    },
                    {
                      id: 'SOCIAL',
                      label: 'Ảnh cá nhân & Album',
                      count: libraryItems.filter((p) => p.category !== 'PROOF').length,
                    },
                  ] as const
                ).map((opt) => {
                  const active = gallerySourceFilter === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGallerySourceFilter(opt.id)}
                      className={`${styles.filterOptionBtn} ${active ? styles.filterOptionActive : ''}`.trim()}
                    >
                      <span>{opt.label}</span>
                      <span className={styles.filterOptionCount}>{opt.count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>

          <div className={styles.galleryMain}>
            <div className={styles.galleryTopBar}>
              <div className={styles.gallerySummary}>
                <strong>{filteredLibrary.length} ảnh</strong>
                <span>· Kho ảnh riêng tư của bạn</span>
                {gallerySourceFilter !== 'ALL' && (
                  <button
                    type="button"
                    className={styles.clearFilterBtn}
                    onClick={() => setGallerySourceFilter('ALL')}
                  >
                    Đặt lại bộ lọc
                  </button>
                )}
              </div>

              <button
                type="button"
                className={`${styles.modeBtn} ${selectMode ? styles.modeBtnActive : ''}`.trim()}
                aria-pressed={selectMode}
                data-testid="gallery-select-mode-btn"
                onClick={() => {
                  setSelectMode((v) => !v)
                  setSelectedMediaIds([])
                }}
              >
                {selectMode ? 'Xong chọn nhiều' : 'Chọn nhiều ảnh'}
              </button>
            </div>

            {libraryQuery.isLoading ? (
              <div className={styles.galleryEmptyBox}>
                <strong>Đang tải thư viện ảnh...</strong>
              </div>
            ) : galleryGroupedByMonth.length === 0 ? (
              <div className={styles.galleryEmptyBox}>
                <strong>Chưa có ảnh nào trong thư viện</strong>
                <p>Tải ảnh mới hoặc hoàn thành nhiệm vụ có ảnh minh chứng để lưu vào thư viện cá nhân.</p>
                <button
                  type="button"
                  className={styles.ctaBtn}
                  onClick={() => uploadInputRef.current?.click()}
                >
                  <Upload size={14} /> Thêm ảnh đầu tiên
                </button>
              </div>
            ) : (
              <div className={styles.galleryMonthList}>
                {galleryGroupedByMonth.map(([month, items]) => (
                  <section key={month} className={styles.galleryMonthGroup}>
                    <div className={styles.galleryMonthHeader}>
                      <h3>{month}</h3>
                      <span>{items.length} ảnh</span>
                    </div>
                    <div className={styles.photoGrid}>
                      {items.map((item, idx) => {
                        const checked = selectedMediaIds.includes(item.id)
                        const title = item.proofContext?.activityTitle ?? 'Ảnh cá nhân'
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`${styles.photoTileBtn} ${checked ? styles.photoTileSelected : ''}`.trim()}
                            data-testid={`gallery-photo-${item.id}`}
                            onClick={() => {
                              if (selectMode) {
                                setSelectedMediaIds((prev) =>
                                  prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id],
                                )
                              } else {
                                setLightbox({
                                  url: item.contentUrl,
                                  title,
                                  subtitle: formatDateLabel(item.createdAt),
                                })
                              }
                            }}
                          >
                            <div className={styles.photoTileFrame}>
                              {selectMode && (
                                <span
                                  className={`${styles.selectBadge} ${checked ? styles.selectBadgeChecked : ''}`.trim()}
                                  aria-hidden="true"
                                >
                                  <PawPrint
                                    size={14}
                                    fill={checked ? 'currentColor' : 'none'}
                                    strokeWidth={checked ? 2 : 1.9}
                                  />
                                </span>
                              )}
                              {!selectMode && item.category === 'PROOF' && (
                                <span className={styles.memEvidencePill}>
                                  <Check size={10} aria-hidden="true" /> Minh chứng
                                </span>
                              )}
                              <MountedPhoto
                                illustrationKey={COVER_ARTS[idx % COVER_ARTS.length]}
                                imageUrl={item.contentUrl}
                                alt={title}
                                visibility="PRIVATE"
                                corners={false}
                                className={styles.galleryPhotoImg}
                              />
                            </div>
                            <div className={styles.photoTileCaption}>
                              <strong>{title}</strong>
                              <span>{formatDateLabel(item.createdAt)}</span>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {selectMode && selectedMediaIds.length > 0 && albums.length > 0 && (
              <div className={styles.bulkBar} data-testid="gallery-bulk-bar">
                <strong>Đã chọn {selectedMediaIds.length} ảnh</strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    value={addTargetAlbumId || albums[0]?.id || ''}
                    onChange={(e) => setAddTargetAlbumId(e.target.value)}
                    style={{
                      minHeight: 34,
                      borderRadius: 10,
                      border: '1px solid rgba(22,50,74,0.18)',
                      padding: '4px 10px',
                      fontSize: 12.5,
                      background: '#fff',
                    }}
                  >
                    {albums.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.ctaBtn}
                    style={{ minHeight: 34, padding: '4px 12px', fontSize: 12 }}
                    disabled={addItemMut.isPending}
                    onClick={() => {
                      const target = addTargetAlbumId || albums[0]?.id
                      if (target) addItemMut.mutate({ targetAlbumId: target, mediaIds: selectedMediaIds })
                    }}
                  >
                    <FolderPlus size={13} /> Thêm vào album
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : mode === 'timeline' ? (
        /* MODE 3: TIMELINE / MEMORIES (Restored Polaroid Pinboard + List) */
        <div className={styles.timelineBoardWrap} data-testid="album-timeline-view">
          <div className={styles.monthSelectorBar}>
            <div className={styles.boardFilterPills} role="group" aria-label="Xem theo tháng">
              <span className={styles.monthSelectorLabel}>Xem theo tháng:</span>
              <button
                type="button"
                aria-pressed={timelineMonth === 'ALL'}
                onClick={() => setTimelineMonth('ALL')}
                className={`${styles.monthTabBtn} ${timelineMonth === 'ALL' ? styles.monthTabActive : ''}`.trim()}
              >
                Tất cả ({memoryItems.length})
              </button>
              {availableTimelineMonths.map(([month, count]) => (
                <button
                  key={month}
                  type="button"
                  aria-pressed={timelineMonth === month}
                  onClick={() => setTimelineMonth(month)}
                  className={`${styles.monthTabBtn} ${timelineMonth === month ? styles.monthTabActive : ''}`.trim()}
                >
                  {month} <span className={styles.monthTabCount}>{count}</span>
                </button>
              ))}
            </div>

            <div className={styles.boardViewSwitch} role="group" aria-label="Kiểu hiển thị dòng thời gian">
              <button
                type="button"
                aria-pressed={timelineStyle === 'board'}
                onClick={() => setTimelineStyle('board')}
                className={`${styles.boardSwitchBtn} ${timelineStyle === 'board' ? styles.boardSwitchActive : ''}`.trim()}
              >
                Bảng ghim
              </button>
              <button
                type="button"
                aria-pressed={timelineStyle === 'list'}
                onClick={() => setTimelineStyle('list')}
                className={`${styles.boardSwitchBtn} ${timelineStyle === 'list' ? styles.boardSwitchActive : ''}`.trim()}
              >
                Danh sách
              </button>
            </div>
          </div>

          {memoriesQuery.isLoading ? (
            <div className={styles.galleryEmptyBox}>
              <strong>Đang tổng hợp dòng kỷ niệm thực tế...</strong>
            </div>
          ) : timelineGroups.length === 0 ? (
            <div className={styles.galleryEmptyBox}>
              <FoxStage mood="camp" compact caption="Chưa có kỷ niệm nào được ghi nhận!" />
              <strong>Hoàn thành Task, Habit hoặc chia sẻ Moment để tạo dòng thời gian</strong>
              <Link to="/work/tasks" className={styles.ctaBtn} style={{ textDecoration: 'none' }}>
                Đi tới công việc hôm nay
              </Link>
            </div>
          ) : timelineStyle === 'board' ? (
            <div className={styles.memoryBoardCanvas}>
              <div className={styles.boardClusters}>
                {timelineGroups.map(([month, items]) => (
                  <section key={month} className={styles.boardMonthCluster}>
                    <div className={styles.boardDatePillRow}>
                      <span className={styles.boardPinDot} aria-hidden="true" />
                      <span className={styles.boardDatePill}>
                        <span>{month}</span>
                        <span className={styles.boardDatePillMeta}>· {items.length} kỷ niệm</span>
                      </span>
                    </div>

                    <div className={styles.boardScatterGrid}>
                      {items.map((mem, pIdx) => {
                        const tiltCls =
                          pIdx % 4 === 0
                            ? styles.pinTiltA
                            : pIdx % 4 === 1
                              ? styles.pinTiltB
                              : pIdx % 4 === 2
                                ? styles.pinTiltC
                                : styles.pinTiltD
                        return (
                          <div
                            key={mem.id}
                            className={`${styles.boardClusterItem} ${pIdx % 2 === 1 ? styles.boardItemOffset : ''}`.trim()}
                          >
                            <button
                              type="button"
                              className={`${styles.boardPolaroid} ${tiltCls}`}
                              onClick={() => {
                                if (mem.contentUrl) {
                                  setLightbox({
                                    url: mem.contentUrl,
                                    title: mem.title,
                                    subtitle: mem.subtitle ?? formatDateLabel(mem.occurredAt),
                                  })
                                } else if (mem.route) {
                                  navigate(mem.route)
                                }
                              }}
                            >
                              <span className={styles.polaroidTopTab} aria-hidden="true" />
                              <div className={styles.boardPolaroidImg}>
                                <MountedPhoto
                                  illustrationKey={COVER_ARTS[pIdx % COVER_ARTS.length]}
                                  imageUrl={mem.contentUrl}
                                  alt={mem.title}
                                  corners={false}
                                  className={styles.boardPhotoInner}
                                />
                              </div>
                              <div className={styles.boardPolaroidFoot}>
                                <span className={styles.boardAuthorDot}>
                                  {displayName.slice(0, 1).toUpperCase()}
                                </span>
                                <div className={styles.boardPolaroidMeta}>
                                  <strong>{mem.title}</strong>
                                  <span>{formatDateLabel(mem.occurredAt)}</span>
                                </div>
                              </div>
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          ) : (
            <div className={styles.timelineTrack}>
              {timelineGroups.map(([month, items], gIdx) => (
                <section key={month} id={`timeline-month-${gIdx}`} className={styles.timelineMonthBlock}>
                  <div className={styles.timelineChapterRow}>
                    <span className={styles.timelineChapterPill}>
                      <Flag size={11} aria-hidden="true" />
                      <span>Chương · {month}</span>
                    </span>
                    <span className={styles.timelineChapterCount}>{items.length} kỷ niệm</span>
                  </div>

                  <div className={styles.timelineEntries}>
                    {items.map((mem, idx) => {
                      const [dayPart, timePart] = formatDateLabel(mem.occurredAt).split('·').map((s) => s.trim())
                      return (
                        <div key={mem.id} className={styles.timelineRow}>
                          <div className={styles.timelineDateCol}>
                            <strong>{dayPart}</strong>
                            {timePart && <span>{timePart}</span>}
                          </div>

                          <span className={styles.timelineNode} aria-hidden="true">
                            {mem.kind === 'ACHIEVEMENT' ? <Flag size={10} /> : <PawPrint size={10} />}
                          </span>

                          <article className={styles.timelineItem}>
                            <button
                              type="button"
                              className={styles.timelineThumbBtn}
                              onClick={() => {
                                if (mem.contentUrl) {
                                  setLightbox({
                                    url: mem.contentUrl,
                                    title: mem.title,
                                    subtitle: mem.subtitle ?? formatDateLabel(mem.occurredAt),
                                  })
                                }
                              }}
                            >
                              <MountedPhoto
                                illustrationKey={COVER_ARTS[idx % COVER_ARTS.length]}
                                imageUrl={mem.contentUrl}
                                alt={mem.title}
                                corners={false}
                                className={styles.timelineThumbImg}
                              />
                            </button>

                            <div className={styles.timelineBody}>
                              <strong className={styles.timelineTitleBtn}>{mem.title}</strong>
                              {mem.subtitle && <p className={styles.timelineCaption}>{mem.subtitle}</p>}
                              <div className={styles.timelineMetaRow}>
                                {(mem.kind === 'TASK_COMPLETION' || mem.kind === 'HABIT_COMPLETION') && (
                                  <EvidenceChip />
                                )}
                                {mem.route && (
                                  <Link to={mem.route} className={styles.timelineAlbumLink}>
                                    <BookOpen size={11} aria-hidden="true" /> Xem hoạt động gốc
                                  </Link>
                                )}
                              </div>
                            </div>
                          </article>
                        </div>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* MODE 4: ALBUM OVERVIEW SHELF (Restored Uniform ClothCover Bookshelf) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} data-testid="album-overview-view">
          <div className={styles.sectionHeadRow}>
            <h2 className={styles.sectionHeading}>Các cuốn sổ</h2>
            <span className={styles.sortHint}>{filteredAlbums.length} cuốn</span>
          </div>

          {albumsQuery.isLoading ? (
            <div className={styles.galleryEmptyBox}>
              <strong>Đang mở kệ Sổ kỷ niệm...</strong>
            </div>
          ) : albumsQuery.isError ? (
            <div className={styles.galleryEmptyBox} role="alert">
              <AlertTriangle size={24} color="#B84317" />
              <strong>Không thể tải danh sách album</strong>
              <button type="button" className={styles.ctaBtn} onClick={() => void albumsQuery.refetch()}>
                <RefreshCw size={14} /> Thử lại
              </button>
            </div>
          ) : (
            <div className={styles.bentoShelfGrid}>
              {/* Auto-collected Proof History Notebook Card */}
              <article className={styles.bookSlot}>
                <button
                  type="button"
                  className={styles.bookTriggerBtn}
                  data-testid="album-card-auto-proofs"
                  onClick={() => navigate('/album/gallery')}
                >
                  <div className={styles.evidenceBookCard}>
                    <span className={styles.evidenceClip} aria-hidden="true" />
                    <div className={styles.evidenceTopRow}>
                      <span className={styles.evidenceLabel}>Tự gom từ Task</span>
                    </div>
                    <div className={styles.evidenceChecklist}>
                      {(proofItems.length > 0
                        ? proofItems.slice(0, 3).map((p) => ({
                            id: p.proofId,
                            title: p.activityTitle,
                            dateLabel: formatDateLabel(p.completedAt ?? p.createdAt).split('·')[0].trim(),
                          }))
                        : [{ id: 'empty-proof', title: 'Hoàn thành nhiệm vụ để lưu minh chứng', dateLabel: 'Riêng tư' }]
                      ).map((item) => (
                        <div key={item.id} className={styles.evidenceRow}>
                          <span className={styles.evidenceRowLeft}>
                            <CheckCircle2 size={13} color="#168C78" aria-hidden="true" />
                            <span>{item.title}</span>
                          </span>
                          <span className={styles.evidenceDate}>{item.dateLabel}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className={styles.bookBelowMeta}>
                    <div className={styles.bookBelowTop}>
                      <strong className={styles.bookBelowTitle}>Ảnh minh chứng Task</strong>
                      <PrivacyPill visibility="PRIVATE" />
                    </div>
                    <div className={styles.bookBelowSub}>{proofItems.length} ảnh · Tự gom</div>
                  </div>
                </button>
              </article>

              {/* Real PostgreSQL User Albums rendered with original ClothCover */}
              {filteredAlbums.map((alb, idx) => {
                const coverColor = COVER_COLORS[hashIdx(alb.id, COVER_COLORS.length)]
                const coverArt = COVER_ARTS[hashIdx(alb.id, COVER_ARTS.length)]
                const tiltClass = idx % 2 === 0 ? styles.coverTiltLeft : styles.coverTiltRight
                return (
                  <article key={alb.id} className={styles.bookSlot}>
                    <button
                      type="button"
                      className={styles.bookTriggerBtn}
                      data-testid={`album-card-${alb.id}`}
                      onClick={() => navigate(`/album/${alb.id}`)}
                    >
                      <ClothCover color={coverColor} bookmark className={styles.stdBookCover}>
                        <div className={`${styles.stdCoverFrame} ${tiltClass}`}>
                          <span className={styles.coverTape} aria-hidden="true" />
                          <div className={styles.stdCoverImgWrap}>
                            {alb.coverUrl ? (
                              <PrivateMediaImage
                                url={alb.coverUrl}
                                alt={`Bìa ${alb.title}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <JournalIllustration kind={coverArt} alt={`Bìa ${alb.title}`} />
                            )}
                          </div>
                        </div>
                        <div className={styles.stdCoverFoot}>
                          <div className={styles.coverProgressDots} aria-hidden="true">
                            {[0, 1, 2, 3].map((dotIdx) => (
                              <span
                                key={dotIdx}
                                className={`${styles.coverDot} ${dotIdx < Math.max(1, Math.min(4, alb.itemCount)) ? styles.coverDotActive : ''}`.trim()}
                              />
                            ))}
                          </div>
                          <span className={styles.coverCountHint}>{alb.itemCount} ảnh</span>
                        </div>
                      </ClothCover>

                      <div className={styles.bookBelowMeta}>
                        <div className={styles.bookBelowTop}>
                          <strong className={styles.bookBelowTitle}>{alb.title}</strong>
                          <PrivacyPill visibility={alb.visibility} />
                        </div>
                        <div className={styles.bookBelowSub}>
                          {alb.itemCount} ảnh · {formatDateLabel(alb.updatedAt).split('·')[0].trim()}
                        </div>
                      </div>
                    </button>
                  </article>
                )
              })}

              <button
                type="button"
                className={styles.newBookCard}
                onClick={() => {
                  setEditingAlbum(null)
                  setAlbumModalOpen(true)
                }}
              >
                <FolderPlus size={22} color="#F26B3A" aria-hidden="true" />
                <span>Mở cuốn sổ mới</span>
                <span style={{ fontSize: 12, color: '#6B7885', fontWeight: 500, textAlign: 'center' }}>
                  Tạo album mới cho hành trình của bạn
                </span>
              </button>
            </div>
          )}

          {/* Bottom Recent Memories Staggered Scrapbook Strip */}
          {recentMemories.length > 0 && (
            <section className={styles.recentMemoriesSection} aria-label="Kỷ niệm gần đây">
              <div className={styles.sectionHeadRow}>
                <h2 className={styles.sectionHeading}>Kỷ niệm gần đây</h2>
                <Link to="/album/timeline" className={styles.timelineLink}>
                  Xem dòng thời gian →
                </Link>
              </div>
              <div className={styles.recentMemoriesCard}>
                <div className={styles.recentMemoriesGrid}>
                  {recentMemories.map((item, idx) => {
                    const slotClass =
                      idx === 0
                        ? styles.memSlot0
                        : idx === 1
                          ? styles.memSlot1
                          : idx === 2
                            ? styles.memSlot2
                            : idx === 3
                              ? styles.memSlot3
                              : styles.memSlot4
                    const title = item.proofContext?.activityTitle ?? 'Ảnh kỷ niệm'
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`${styles.recentMemoryItem} ${slotClass}`}
                        onClick={() =>
                          setLightbox({
                            url: item.contentUrl,
                            title,
                            subtitle: formatDateLabel(item.createdAt),
                          })
                        }
                      >
                        <div className={styles.recentMemoryFrame}>
                          <MountedPhoto
                            illustrationKey={COVER_ARTS[idx % COVER_ARTS.length]}
                            imageUrl={item.contentUrl}
                            alt={title}
                            visibility="PRIVATE"
                            corners={false}
                            className={styles.recentMemoryPhoto}
                          />
                          {item.category === 'PROOF' && (
                            <span className={styles.memEvidencePill}>
                              <Check size={10} aria-hidden="true" /> Minh chứng
                            </span>
                          )}
                        </div>
                        <div className={styles.recentMemoryCaption}>
                          <strong>{title}</strong>
                          <span>{formatDateLabel(item.createdAt)}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Create / Edit Album Modal */}
      <AlbumFormModal
        open={albumModalOpen}
        editingAlbum={editingAlbum}
        onSave={(data) => {
          const visibility: AlbumVisibility = data.visibility === 'FRIENDS' ? 'FRIENDS' : 'PRIVATE'
          if (editingAlbum) {
            updateAlbumMut.mutate({
              albumId: editingAlbum.id,
              title: data.title,
              description: data.description || null,
              visibility,
            })
          } else {
            createAlbumMut.mutate({
              title: data.title,
              description: data.description || null,
              visibility,
            })
          }
        }}
        onDelete={(id) => {
          deleteAlbumMut.mutate(id)
        }}
        onClose={() => setAlbumModalOpen(false)}
      />

      {/* Authenticated Fullscreen Lightbox */}
      {lightbox && (
        <MediaLightboxModal
          url={lightbox.url}
          title={lightbox.title}
          subtitle={lightbox.subtitle}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}
