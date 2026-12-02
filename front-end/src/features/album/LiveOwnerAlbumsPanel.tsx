import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  FolderPlus,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import {
  albumsApi,
  type AlbumVisibility,
  type LiveAlbumDetail,
  type LiveAlbumSummary,
  type LiveMemoriesResponse,
  type MediaLibraryItem,
  type ProofHistoryItem,
} from '@/services/api/albumsApi'
import { mediaApi, PHOTO_ACCEPT } from '@/services/api/mediaApi'
import { MediaLightboxModal, PrivateMediaImage } from './PrivateMediaImage'

type SubView = 'albums' | 'library' | 'proofs' | 'memories'

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function LiveOwnerAlbumsPanel({
  initialSubView = 'albums',
  initialAlbumId = null,
}: {
  initialSubView?: SubView
  initialAlbumId?: string | null
}) {
  const [subView, setSubView] = useState<SubView>(initialSubView)
  const [albums, setAlbums] = useState<LiveAlbumSummary[]>([])
  const [library, setLibrary] = useState<MediaLibraryItem[]>([])
  const [proofs, setProofs] = useState<ProofHistoryItem[]>([])
  const [memories, setMemories] = useState<LiveMemoriesResponse | null>(null)
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(initialAlbumId)
  const [albumDetail, setAlbumDetail] = useState<LiveAlbumDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Create/Edit album form state
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newVisibility, setNewVisibility] = useState<AlbumVisibility>('PRIVATE')
  const [submitting, setSubmitting] = useState(false)

  // Edit active album state
  const [editingDetail, setEditingDetail] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editVisibility, setEditVisibility] = useState<AlbumVisibility>('PRIVATE')

  // Add-from-library picker state
  const [showLibraryPicker, setShowLibraryPicker] = useState(false)
  const [quickAddMediaId, setQuickAddMediaId] = useState<string | null>(null)
  const [quickAddTargetAlbumId, setQuickAddTargetAlbumId] = useState<string>('')

  // Lightbox state
  const [lightbox, setLightbox] = useState<{ url: string; title?: string | null; subtitle?: string | null } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const [albRes, libRes, proofRes, memRes] = await Promise.all([
        albumsApi.listAlbums(),
        albumsApi.getLibrary({ limit: 80 }),
        albumsApi.getProofHistory({ limit: 80 }),
        albumsApi.getMemories(40),
      ])
      setAlbums(albRes.items)
      setLibrary(libRes.items)
      setProofs(proofRes.items)
      setMemories(memRes)
      if (albRes.items.length > 0 && !quickAddTargetAlbumId) {
        setQuickAddTargetAlbumId(albRes.items[0].id)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải dữ liệu Album và Thư viện.')
    } finally {
      setLoading(false)
    }
  }, [quickAddTargetAlbumId])

  const loadAlbumDetail = useCallback(async (albumId: string) => {
    setDetailLoading(true)
    setErrorMsg(null)
    try {
      const detail = await albumsApi.getAlbumDetail(albumId)
      setAlbumDetail(detail)
      setEditTitle(detail.title)
      setEditDescription(detail.description ?? '')
      setEditVisibility(detail.visibility)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể mở chi tiết album.')
      setAlbumDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  useEffect(() => {
    if (selectedAlbumId) {
      void loadAlbumDetail(selectedAlbumId)
    } else {
      setAlbumDetail(null)
      setEditingDetail(false)
      setShowLibraryPicker(false)
    }
  }, [selectedAlbumId, loadAlbumDetail])

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    setSubmitting(true)
    setNotice(null)
    setErrorMsg(null)
    try {
      const created = await albumsApi.createAlbum({
        title: newTitle.trim(),
        description: newDescription.trim() || null,
        visibility: newVisibility,
      })
      setNewTitle('')
      setNewDescription('')
      setNewVisibility('PRIVATE')
      setShowCreateForm(false)
      setNotice(`Đã tạo album "${created.title}" (${created.visibility === 'PRIVATE' ? 'Riêng tư' : 'Bạn bè'}).`)
      await loadAll()
      setSelectedAlbumId(created.id)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo album.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveAlbumEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!albumDetail || !editTitle.trim()) return
    setSubmitting(true)
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.updateAlbum(albumDetail.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        visibility: editVisibility,
      })
      setEditingDetail(false)
      setNotice('Đã cập nhật thông tin và quyền riêng tư của album.')
      await Promise.all([loadAll(), loadAlbumDetail(albumDetail.id)])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể cập nhật album.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSetCover = async (mediaId: string) => {
    if (!albumDetail) return
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.updateAlbum(albumDetail.id, { coverMediaId: mediaId })
      setNotice('Đã đặt ảnh bìa mới cho album.')
      await Promise.all([loadAll(), loadAlbumDetail(albumDetail.id)])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đặt ảnh bìa.')
    }
  }

  const handleToggleVisibilityQuick = async () => {
    if (!albumDetail) return
    const nextVis: AlbumVisibility = albumDetail.visibility === 'PRIVATE' ? 'FRIENDS' : 'PRIVATE'
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.updateAlbum(albumDetail.id, { visibility: nextVis })
      setNotice(
        nextVis === 'FRIENDS'
          ? 'Album đã được chia sẻ với Bạn bè.'
          : 'Album đã chuyển về chế độ Chỉ mình tôi.'
      )
      await Promise.all([loadAll(), loadAlbumDetail(albumDetail.id)])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đổi quyền riêng tư.')
    }
  }

  const handleDeleteAlbum = async (albumId: string, title: string) => {
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.deleteAlbum(albumId)
      setSelectedAlbumId(null)
      setAlbumDetail(null)
      setNotice(`Đã xóa album "${title}". Ảnh gốc và ảnh minh chứng của bạn vẫn được giữ nguyên.`)
      await loadAll()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa album.')
    }
  }

  const handleAddMediaToAlbum = async (albumId: string, mediaId: string) => {
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.addAlbumItem(albumId, mediaId)
      setNotice('Đã thêm ảnh vào album (tái sử dụng ảnh gốc, không nhân bản tệp).')
      setQuickAddMediaId(null)
      await loadAll()
      if (selectedAlbumId === albumId) {
        await loadAlbumDetail(albumId)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thêm ảnh vào album.')
    }
  }

  const handleRemoveItem = async (albumId: string, itemId: string) => {
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.removeAlbumItem(albumId, itemId)
      setNotice('Đã gỡ ảnh khỏi album. Ảnh gốc và ảnh minh chứng vẫn còn nguyên vẹn.')
      await Promise.all([loadAll(), loadAlbumDetail(albumId)])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gỡ ảnh khỏi album.')
    }
  }

  const handleUploadNewToAlbum = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !albumDetail) return
    setSubmitting(true)
    setNotice(null)
    setErrorMsg(null)
    try {
      const uploaded = await mediaApi.uploadSocialPhoto(file)
      await albumsApi.addAlbumItem(albumDetail.id, uploaded.id)
      setNotice('Đã tải ảnh mới và thêm vào album.')
      await Promise.all([loadAll(), loadAlbumDetail(albumDetail.id)])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải ảnh mới vào album.')
    } finally {
      setSubmitting(false)
    }
  }

  const existingMediaIdsInDetail = new Set((albumDetail?.items ?? []).map((i) => i.mediaId))

  return (
    <section
      data-testid="live-owner-albums-hub"
      style={{
        background: '#fffdf9',
        border: '1px solid #eadfce',
        borderRadius: 20,
        padding: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      {/* Top Sub-Navigation */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div
          role="tablist"
          aria-label="Phân khu thư viện cá nhân"
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            gap: 6,
            background: '#f6f1e7',
            padding: 4,
            borderRadius: 14,
            border: '1px solid #eadfce',
          }}
        >
          {(
            [
              { id: 'albums', label: `Album (${albums.length})`, icon: BookOpen },
              { id: 'library', label: `Thư viện ảnh (${library.length})`, icon: ImageIcon },
              { id: 'proofs', label: `Ảnh minh chứng (${proofs.length})`, icon: Camera },
              { id: 'memories', label: `Kỷ niệm (${memories?.items.length ?? 0})`, icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const active = subView === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`int01g-subtab-${tab.id}`}
                onClick={() => {
                  setSubView(tab.id)
                  if (tab.id !== 'albums') setSelectedAlbumId(null)
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 12px',
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 600,
                  background: active ? '#16324a' : 'transparent',
                  color: active ? '#ffffff' : '#4a5c6d',
                }}
              >
                <Icon size={13} aria-hidden="true" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {subView === 'albums' && !selectedAlbumId && (
          <button
            type="button"
            data-testid="int01g-open-create-album"
            onClick={() => setShowCreateForm((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 12,
              border: 'none',
              background: '#f26b3a',
              color: '#ffffff',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <FolderPlus size={14} aria-hidden="true" />
            Tạo album mới
          </button>
        )}
      </div>

      {notice && (
        <div
          role="status"
          data-testid="int01g-albums-notice"
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: '#e6f6f2',
            border: '1px solid #b5e4d8',
            color: '#115e52',
            fontSize: 12.5,
            fontWeight: 600,
          }}
        >
          {notice}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          data-testid="int01g-albums-error"
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: 12.5,
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* SUBVIEW 1: ALBUMS */}
      {subView === 'albums' && !selectedAlbumId && (
        <>
          {showCreateForm && (
            <form
              onSubmit={(e) => void handleCreateAlbum(e)}
              data-testid="int01g-create-album-form"
              style={{
                background: '#faf6ee',
                border: '1px solid #e7dbc7',
                borderRadius: 16,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <strong style={{ fontSize: 14, color: '#16324a' }}>Tạo cuốn Album mới</strong>
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Tên album (ví dụ: Hành trình chạy bộ tháng 12)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                data-testid="int01g-album-title-input"
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid #d9cbb6',
                  background: '#ffffff',
                  fontSize: 13.5,
                  color: '#16324a',
                }}
              />
              <textarea
                rows={2}
                maxLength={500}
                placeholder="Mô tả ngắn (không bắt buộc)"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                data-testid="int01g-album-desc-input"
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid #d9cbb6',
                  background: '#ffffff',
                  fontSize: 13,
                  color: '#16324a',
                  resize: 'vertical',
                }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#475467' }}>Quyền riêng tư:</span>
                  <button
                    type="button"
                    data-testid="int01g-vis-private"
                    onClick={() => setNewVisibility('PRIVATE')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 10px',
                      borderRadius: 9,
                      border: newVisibility === 'PRIVATE' ? '1.5px solid #16324a' : '1px solid #d9cbb6',
                      background: newVisibility === 'PRIVATE' ? '#16324a' : '#ffffff',
                      color: newVisibility === 'PRIVATE' ? '#ffffff' : '#475467',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Lock size={12} /> Riêng tư (Mặc định)
                  </button>
                  <button
                    type="button"
                    data-testid="int01g-vis-friends"
                    onClick={() => setNewVisibility('FRIENDS')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 10px',
                      borderRadius: 9,
                      border: newVisibility === 'FRIENDS' ? '1.5px solid #168c78' : '1px solid #d9cbb6',
                      background: newVisibility === 'FRIENDS' ? '#168c78' : '#ffffff',
                      color: newVisibility === 'FRIENDS' ? '#ffffff' : '#475467',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Users size={12} /> Bạn bè
                  </button>
                </div>
                <div style={{ display: 'inline-flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: 10,
                      border: '1px solid #d9cbb6',
                      background: '#ffffff',
                      color: '#475467',
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !newTitle.trim()}
                    data-testid="int01g-create-album-submit"
                    style={{
                      padding: '7px 14px',
                      borderRadius: 10,
                      border: 'none',
                      background: '#f26b3a',
                      color: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {submitting ? 'Đang tạo...' : 'Lưu album'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {loading ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải danh sách album...</div>
          ) : albums.length === 0 ? (
            <div
              data-testid="int01g-albums-empty"
              style={{
                padding: '28px 18px',
                borderRadius: 16,
                border: '1px dashed #dccfb9',
                background: '#fbf7ef',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <BookOpen size={24} color="#8a99a8" />
              <strong style={{ color: '#16324a', fontSize: 14 }}>Bạn chưa có album nào</strong>
              <span style={{ fontSize: 12.5, color: '#5a6b7a', maxWidth: 420 }}>
                Tạo album để gom các ảnh minh chứng hoàn thành nhiệm vụ và ảnh hành trình cá nhân. Mặc định mọi album đều ở chế độ Riêng tư.
              </span>
            </div>
          ) : (
            <div
              data-testid="int01g-albums-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: 14,
              }}
            >
              {albums.map((alb) => (
                <article
                  key={alb.id}
                  data-testid="int01g-album-card"
                  data-album-id={alb.id}
                  onClick={() => setSelectedAlbumId(alb.id)}
                  style={{
                    borderRadius: 16,
                    border: '1px solid #eadfce',
                    background: '#ffffff',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 2px 10px rgba(22, 50, 74, 0.04)',
                  }}
                >
                  <div style={{ position: 'relative', height: 148, background: '#f5f0e6' }}>
                    <PrivateMediaImage
                      url={alb.coverUrl}
                      alt={alb.title}
                      style={{ width: '100%', height: '100%' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '3px 8px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background: alb.visibility === 'FRIENDS' ? 'rgba(22, 140, 120, 0.92)' : 'rgba(22, 50, 74, 0.88)',
                        color: '#ffffff',
                      }}
                    >
                      {alb.visibility === 'FRIENDS' ? <Users size={11} /> : <Lock size={11} />}
                      {alb.visibility === 'FRIENDS' ? 'Bạn bè' : 'Riêng tư'}
                    </span>
                  </div>
                  <div style={{ padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <strong style={{ fontSize: 14, color: '#16324a', lineHeight: 1.3 }}>{alb.title}</strong>
                    {alb.description && (
                      <span
                        style={{
                          fontSize: 12,
                          color: '#5a6b7a',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {alb.description}
                      </span>
                    )}
                    <span style={{ fontSize: 11.5, color: '#7a8a99', marginTop: 2 }}>
                      {alb.itemCount} ảnh · Cập nhật {formatShortDate(alb.updatedAt)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* SUBVIEW 1B: ALBUM DETAIL */}
      {subView === 'albums' && selectedAlbumId && (
        <div data-testid="int01g-album-detail" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <button
              type="button"
              onClick={() => setSelectedAlbumId(null)}
              data-testid="int01g-album-back"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 10,
                border: '1px solid #d9cbb6',
                background: '#faf6ee',
                color: '#16324a',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={14} /> Quay lại danh sách Album
            </button>

            {albumDetail && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  data-testid="int01g-toggle-album-visibility"
                  onClick={() => void handleToggleVisibilityQuick()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 11px',
                    borderRadius: 10,
                    border: '1px solid #d9cbb6',
                    background: albumDetail.visibility === 'FRIENDS' ? '#e6f6f2' : '#f4f0e8',
                    color: albumDetail.visibility === 'FRIENDS' ? '#115e52' : '#16324a',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {albumDetail.visibility === 'FRIENDS' ? <Users size={13} /> : <Lock size={13} />}
                  {albumDetail.visibility === 'FRIENDS' ? 'Đang chia sẻ: Bạn bè (Đổi sang Riêng tư)' : 'Đang Riêng tư (Chia sẻ với Bạn bè)'}
                </button>
                <button
                  type="button"
                  data-testid="int01g-edit-album-btn"
                  onClick={() => setEditingDetail((v) => !v)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 11px',
                    borderRadius: 10,
                    border: '1px solid #d9cbb6',
                    background: '#ffffff',
                    color: '#16324a',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Pencil size={13} /> Sửa
                </button>
                <button
                  type="button"
                  data-testid="int01g-delete-album-btn"
                  onClick={() => void handleDeleteAlbum(albumDetail.id, albumDetail.title)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 11px',
                    borderRadius: 10,
                    border: '1px solid #fecaca',
                    background: '#fff5f5',
                    color: '#b91c1c',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={13} /> Xóa album
                </button>
              </div>
            )}
          </div>

          {detailLoading || !albumDetail ? (
            <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang mở chi tiết album...</div>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, color: '#16324a' }}>{albumDetail.title}</h3>
                  {albumDetail.description && (
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5a6b7a' }}>{albumDetail.description}</p>
                  )}
                  <span style={{ display: 'inline-block', marginTop: 4, fontSize: 12, color: '#7a8a99' }}>
                    {albumDetail.items.length} ảnh · Quyền xem: {albumDetail.visibility === 'FRIENDS' ? 'Bạn bè' : 'Chỉ mình tôi'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    data-testid="int01g-open-library-picker"
                    onClick={() => setShowLibraryPicker((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '8px 13px',
                      borderRadius: 11,
                      border: 'none',
                      background: '#16324a',
                      color: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={14} /> Thêm từ Thư viện / Ảnh minh chứng
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="int01g-upload-to-album-btn"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '8px 13px',
                      borderRadius: 11,
                      border: '1px solid #d9cbb6',
                      background: '#ffffff',
                      color: '#16324a',
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Upload size={14} /> Tải ảnh mới
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={PHOTO_ACCEPT}
                    onChange={(e) => void handleUploadNewToAlbum(e)}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>

              {editingDetail && (
                <form
                  onSubmit={(e) => void handleSaveAlbumEdit(e)}
                  style={{
                    background: '#faf6ee',
                    border: '1px solid #e7dbc7',
                    borderRadius: 14,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    style={{ padding: '8px 11px', borderRadius: 9, border: '1px solid #d9cbb6', fontSize: 13 }}
                  />
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    style={{ padding: '8px 11px', borderRadius: 9, border: '1px solid #d9cbb6', fontSize: 13 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setEditingDetail(false)}
                      style={{ padding: '6px 12px', borderRadius: 9, border: '1px solid #d9cbb6', background: '#fff', fontSize: 12, cursor: 'pointer' }}
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      style={{ padding: '6px 14px', borderRadius: 9, border: 'none', background: '#f26b3a', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Lưu thay đổi
                    </button>
                  </div>
                </form>
              )}

              {showLibraryPicker && (
                <div
                  data-testid="int01g-library-picker"
                  style={{
                    background: '#faf6ee',
                    border: '1px solid #e7dbc7',
                    borderRadius: 14,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13.5, color: '#16324a' }}>
                      Chọn ảnh từ Thư viện cá nhân &amp; Ảnh minh chứng ({library.length})
                    </strong>
                    <button
                      type="button"
                      onClick={() => setShowLibraryPicker(false)}
                      style={{ border: 'none', background: 'none', color: '#5a6b7a', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Đóng
                    </button>
                  </div>
                  {library.length === 0 ? (
                    <span style={{ fontSize: 12.5, color: '#5a6b7a' }}>
                      Chưa có ảnh nào trong thư viện cá nhân. Hãy hoàn thành nhiệm vụ có ảnh minh chứng hoặc tải ảnh mới.
                    </span>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))',
                        gap: 10,
                      }}
                    >
                      {library.map((item) => {
                        const alreadyIn = existingMediaIdsInDetail.has(item.id)
                        return (
                          <div
                            key={item.id}
                            data-testid="int01g-picker-item"
                            data-media-id={item.id}
                            style={{
                              borderRadius: 12,
                              border: '1px solid #e5d9c6',
                              background: '#ffffff',
                              overflow: 'hidden',
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            <PrivateMediaImage
                              url={item.contentUrl}
                              alt={item.proofContext?.activityTitle ?? 'Ảnh cá nhân'}
                              style={{ width: '100%', height: 92 }}
                            />
                            <div style={{ padding: 7, display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <span
                                style={{
                                  fontSize: 11,
                                  color: '#475467',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {item.proofContext ? `Minh chứng: ${item.proofContext.activityTitle}` : 'Ảnh đã tải lên'}
                              </span>
                              <button
                                type="button"
                                disabled={alreadyIn}
                                data-testid={`int01g-picker-add-${item.id}`}
                                onClick={() => void handleAddMediaToAlbum(albumDetail.id, item.id)}
                                style={{
                                  padding: '5px 8px',
                                  borderRadius: 8,
                                  border: 'none',
                                  background: alreadyIn ? '#e6f6f2' : '#f26b3a',
                                  color: alreadyIn ? '#115e52' : '#ffffff',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: alreadyIn ? 'default' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 4,
                                }}
                              >
                                {alreadyIn ? <><Check size={11} /> Đã có</> : <><Plus size={11} /> Thêm</>}
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {albumDetail.items.length === 0 ? (
                <div
                  style={{
                    padding: 24,
                    borderRadius: 14,
                    border: '1px dashed #dccfb9',
                    background: '#fbf7ef',
                    textAlign: 'center',
                    fontSize: 13,
                    color: '#5a6b7a',
                  }}
                >
                  Album chưa có ảnh nào. Nhấn <strong>Thêm từ Thư viện / Ảnh minh chứng</strong> hoặc <strong>Tải ảnh mới</strong>.
                </div>
              ) : (
                <div
                  data-testid="int01g-album-items-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                    gap: 12,
                  }}
                >
                  {albumDetail.items.map((item) => {
                    const isCover = albumDetail.coverMediaId === item.mediaId
                    return (
                      <article
                        key={item.id}
                        data-testid="int01g-album-item-card"
                        data-media-id={item.mediaId}
                        style={{
                          borderRadius: 14,
                          border: isCover ? '2px solid #f26b3a' : '1px solid #eadfce',
                          background: '#ffffff',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        <div style={{ position: 'relative', height: 150, background: '#f5f0e6' }}>
                          <PrivateMediaImage
                            url={item.contentUrl}
                            alt={item.proofContext?.activityTitle ?? 'Ảnh trong album'}
                            testId={`int01g-album-photo-${item.mediaId}`}
                            onClick={() =>
                              setLightbox({
                                url: item.contentUrl,
                                title: item.proofContext?.activityTitle ?? albumDetail.title,
                                subtitle: `Thêm ngày ${formatShortDate(item.addedAt)}`,
                              })
                            }
                            style={{ width: '100%', height: '100%' }}
                          />
                          {isCover && (
                            <span
                              data-testid="int01g-album-cover-badge"
                              style={{
                                position: 'absolute',
                                top: 8,
                                left: 8,
                                padding: '3px 8px',
                                borderRadius: 999,
                                background: '#f26b3a',
                                color: '#ffffff',
                                fontSize: 10.5,
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                            >
                              <Star size={10} fill="#ffffff" /> Ảnh bìa
                            </span>
                          )}
                        </div>
                        <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              color: '#16324a',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.proofContext?.activityTitle ?? 'Ảnh cá nhân'}
                          </span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {!isCover && (
                              <button
                                type="button"
                                data-testid={`int01g-set-cover-${item.mediaId}`}
                                onClick={() => void handleSetCover(item.mediaId)}
                                style={{
                                  flex: 1,
                                  padding: '5px 7px',
                                  borderRadius: 8,
                                  border: '1px solid #d9cbb6',
                                  background: '#faf6ee',
                                  color: '#16324a',
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Đặt làm bìa
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid={`int01g-remove-item-${item.mediaId}`}
                              onClick={() => void handleRemoveItem(albumDetail.id, item.id)}
                              style={{
                                padding: '5px 8px',
                                borderRadius: 8,
                                border: '1px solid #fecaca',
                                background: '#fff5f5',
                                color: '#b91c1c',
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Gỡ khỏi album
                            </button>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* SUBVIEW 2: PERSONAL MEDIA LIBRARY */}
      {subView === 'library' && (
        <div data-testid="int01g-media-library-view" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 12.5, color: '#5a6b7a' }}>
            Tất cả ảnh bạn sở hữu (ảnh minh chứng hoàn thành nhiệm vụ và ảnh cá nhân tải lên). Không bao gồm avatar, ảnh Messenger hay bài viết đã lưu của người khác.
          </p>
          {library.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#5a6b7a', fontSize: 13 }}>
              Thư viện ảnh cá nhân đang trống.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 12 }}>
              {library.map((item) => (
                <article
                  key={item.id}
                  data-testid="int01g-library-item"
                  style={{
                    borderRadius: 14,
                    border: '1px solid #eadfce',
                    background: '#ffffff',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <PrivateMediaImage
                    url={item.contentUrl}
                    alt={item.proofContext?.activityTitle ?? 'Ảnh cá nhân'}
                    onClick={() =>
                      setLightbox({
                        url: item.contentUrl,
                        title: item.proofContext?.activityTitle ?? 'Ảnh cá nhân',
                        subtitle: `${item.category === 'PROOF' ? 'Ảnh minh chứng' : 'Ảnh tải lên'} · ${formatShortDate(item.createdAt)}`,
                      })
                    }
                    style={{ width: '100%', height: 138 }}
                  />
                  <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: '#16324a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.proofContext?.activityTitle ?? (item.category === 'PROOF' ? 'Ảnh minh chứng' : 'Ảnh cá nhân')}
                    </span>
                    <span style={{ fontSize: 11, color: '#7a8a99' }}>{formatShortDate(item.createdAt)}</span>
                    {albums.length > 0 && (
                      quickAddMediaId === item.id ? (
                        <div style={{ display: 'flex', gap: 4 }}>
                          <select
                            value={quickAddTargetAlbumId || albums[0].id}
                            onChange={(e) => setQuickAddTargetAlbumId(e.target.value)}
                            style={{ flex: 1, fontSize: 11, borderRadius: 6, border: '1px solid #d9cbb6', padding: '3px 4px' }}
                          >
                            {albums.map((a) => (
                              <option key={a.id} value={a.id}>{a.title}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleAddMediaToAlbum(quickAddTargetAlbumId || albums[0].id, item.id)}
                            style={{ padding: '3px 7px', borderRadius: 6, border: 'none', background: '#f26b3a', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                          >
                            Lưu
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddMediaId(item.id)
                            if (!quickAddTargetAlbumId && albums[0]) setQuickAddTargetAlbumId(albums[0].id)
                          }}
                          style={{
                            padding: '5px 8px',
                            borderRadius: 8,
                            border: '1px solid #d9cbb6',
                            background: '#faf6ee',
                            color: '#16324a',
                            fontSize: 11,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          + Thêm vào album
                        </button>
                      )
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 3: PROOF PHOTO LIBRARY */}
      {subView === 'proofs' && (
        <div data-testid="int01g-proof-library-view" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 12.5, color: '#5a6b7a' }}>
            Lịch sử ảnh minh chứng hoàn thành Task, Thói quen và Quest của riêng bạn. Gỡ ảnh khỏi album không bao giờ ảnh hưởng tới kho ảnh minh chứng này.
          </p>
          {proofs.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#5a6b7a', fontSize: 13 }}>
              Bạn chưa có ảnh minh chứng hoàn thành nào.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 12 }}>
              {proofs.map((proof) => (
                <article
                  key={proof.proofId}
                  data-testid="int01g-proof-item"
                  data-media-id={proof.mediaId}
                  style={{
                    borderRadius: 14,
                    border: '1px solid #eadfce',
                    background: '#ffffff',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <PrivateMediaImage
                    url={proof.contentUrl}
                    alt={proof.activityTitle}
                    onClick={() =>
                      setLightbox({
                        url: proof.contentUrl,
                        title: proof.activityTitle,
                        subtitle: `Hoàn thành ${formatShortDate(proof.completedAt ?? proof.createdAt)}`,
                      })
                    }
                    style={{ width: '100%', height: 140 }}
                  />
                  <div style={{ padding: '9px 11px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <Link
                      to={`/work/tasks/${proof.questId}`}
                      style={{ fontSize: 12.5, fontWeight: 700, color: '#16324a', textDecoration: 'none' }}
                    >
                      {proof.activityTitle}
                    </Link>
                    <span style={{ fontSize: 11, color: '#5a6b7a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={11} color="#168c78" />
                      {formatShortDate(proof.completedAt ?? proof.createdAt)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 4: MEMORIES TIMELINE */}
      {subView === 'memories' && (
        <div data-testid="int01g-memories-view" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {memories && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: 10,
              }}
            >
              {[
                { label: 'Hoạt động hoàn thành', val: memories.summary.totalCompletedActivities, color: '#168c78' },
                { label: 'Ảnh minh chứng', val: memories.summary.totalProofs, color: '#f26b3a' },
                { label: 'Moments cá nhân', val: memories.summary.totalMoments, color: '#3955a3' },
                { label: 'Album đã tạo', val: memories.summary.totalPosts, color: '#d99b1e' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: '#faf6ee',
                    border: '1px solid #eadfce',
                  }}
                >
                  <div style={{ fontSize: 11, color: '#5a6b7a', fontWeight: 600 }}>{stat.label}</div>
                  <strong style={{ fontSize: 20, color: stat.color }}>{stat.val}</strong>
                </div>
              ))}
            </div>
          )}

          {!memories || memories.items.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#5a6b7a', fontSize: 13 }}>
              Chưa có cột mốc thực tế nào. Hãy hoàn thành nhiệm vụ, tải ảnh minh chứng hoặc chia sẻ Moment để ghi lại dòng kỷ niệm của bạn.
            </div>
          ) : (
            <div data-testid="int01g-memories-list" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {memories.items.map((item) => (
                <article
                  key={item.id}
                  data-testid="int01g-memory-item"
                  data-memory-kind={item.kind}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: 12,
                    borderRadius: 14,
                    border: '1px solid #eadfce',
                    background: '#ffffff',
                  }}
                >
                  {item.contentUrl ? (
                    <PrivateMediaImage
                      url={item.contentUrl}
                      alt={item.title}
                      onClick={() =>
                        setLightbox({
                          url: item.contentUrl!,
                          title: item.title,
                          subtitle: formatShortDate(item.occurredAt),
                        })
                      }
                      style={{ width: 64, height: 64, borderRadius: 10, flexShrink: 0 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: 10,
                        background: '#f5f0e6',
                        display: 'grid',
                        placeItems: 'center',
                        color: '#168c78',
                        flexShrink: 0,
                      }}
                    >
                      <Calendar size={20} />
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#667085' }}>
                      <Clock size={11} />
                      <span>{formatShortDate(item.occurredAt)}</span>
                      <span>·</span>
                      <span>
                        {item.kind === 'TASK_COMPLETION'
                          ? 'Hoàn thành nhiệm vụ'
                          : item.kind === 'HABIT_COMPLETION'
                            ? 'Hoàn thành thói quen'
                            : item.kind === 'MOMENT'
                              ? 'Moment cá nhân'
                              : 'Bài viết xã hội'}
                      </span>
                    </div>
                    <strong style={{ display: 'block', fontSize: 13.5, color: '#16324a', marginTop: 2 }}>
                      {item.title}
                    </strong>
                    {item.subtitle && (
                      <span style={{ fontSize: 12, color: '#5a6b7a' }}>{item.subtitle}</span>
                    )}
                  </div>
                  {item.questId && (
                    <Link
                      to={`/work/tasks/${item.questId}`}
                      data-testid={`int01g-memory-link-${item.questId}`}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 9,
                        border: '1px solid #d9cbb6',
                        background: '#faf6ee',
                        color: '#16324a',
                        fontSize: 12,
                        fontWeight: 700,
                        textDecoration: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Xem chi tiết →
                    </Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {lightbox && (
        <MediaLightboxModal
          url={lightbox.url}
          title={lightbox.title}
          subtitle={lightbox.subtitle}
          onClose={() => setLightbox(null)}
        />
      )}
    </section>
  )
}
