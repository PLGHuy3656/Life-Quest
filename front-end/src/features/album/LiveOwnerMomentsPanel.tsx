import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, Image as ImageIcon, Lock, Send, Sparkles, Trash2, Upload, Users } from 'lucide-react'
import {
  albumsApi,
  type AlbumVisibility,
  type LiveMomentItem,
  type MediaLibraryItem,
} from '@/services/api/albumsApi'
import { mediaApi, PHOTO_ACCEPT } from '@/services/api/mediaApi'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import { MediaLightboxModal, PrivateMediaImage } from './PrivateMediaImage'

export function LiveOwnerMomentsPanel() {
  const [view, setView] = useState<'feed' | 'mine'>('feed')
  const [feedMoments, setFeedMoments] = useState<LiveMomentItem[]>([])
  const [ownMoments, setOwnMoments] = useState<LiveMomentItem[]>([])
  const [library, setLibrary] = useState<MediaLibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [caption, setCaption] = useState('')
  const [visibility, setVisibility] = useState<AlbumVisibility>('FRIENDS')
  const [selectedMediaId, setSelectedMediaId] = useState<string>('')
  const [showLibraryPicker, setShowLibraryPicker] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<{ url: string; title?: string | null; subtitle?: string | null } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const [feedRes, ownRes, libRes] = await Promise.all([
        albumsApi.listMomentsFeed(30),
        albumsApi.listOwnMoments(30),
        albumsApi.getLibrary({ limit: 40 }),
      ])
      setFeedMoments(feedRes.items)
      setOwnMoments(ownRes.items)
      setLibrary(libRes.items)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải Moments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleUploadNewPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setSubmitting(true)
    setErrorMsg(null)
    try {
      const uploaded = await mediaApi.uploadSocialPhoto(file)
      setSelectedMediaId(uploaded.id)
      setNotice('Đã tải ảnh lên — hãy thêm chú thích (nếu muốn) và nhấn Gửi Moment.')
      await loadAll()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải ảnh lên.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateMoment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedMediaId) {
      setErrorMsg('Hãy tải một ảnh mới hoặc chọn ảnh từ thư viện cá nhân trước khi gửi Moment.')
      return
    }
    setSubmitting(true)
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.createMoment({
        mediaId: selectedMediaId,
        caption: caption.trim() || null,
        visibility,
      })
      setCaption('')
      setSelectedMediaId('')
      setShowLibraryPicker(false)
      setNotice(
        visibility === 'FRIENDS'
          ? 'Đã chia sẻ Moment tới bạn bè thân thiết!'
          : 'Đã lưu Moment riêng tư vào lịch sử của bạn.'
      )
      await loadAll()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể chia sẻ Moment.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteMoment = async (momentId: string) => {
    setNotice(null)
    setErrorMsg(null)
    try {
      await albumsApi.deleteMoment(momentId)
      setNotice('Đã xóa Moment. Ảnh gốc trong thư viện cá nhân vẫn được giữ nguyên.')
      await loadAll()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa Moment.')
    }
  }

  const activeList = view === 'feed' ? feedMoments : ownMoments
  const selectedMedia = library.find((item) => item.id === selectedMediaId) ?? null

  return (
    <section
      data-testid="live-owner-moments-hub"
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
      {/* Composer */}
      <form
        onSubmit={(e) => void handleCreateMoment(e)}
        data-testid="int01g-moment-composer"
        style={{
          background: '#faf6ee',
          border: '1px solid #e7dbc7',
          borderRadius: 16,
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 14, color: '#16324a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Camera size={15} color="#f26b3a" /> Chia sẻ Moment nhanh với bạn bè
          </strong>
          <span style={{ fontSize: 11.5, color: '#5a6b7a' }}>
            Lưu trữ bền vững cho đến khi bạn chủ động xóa
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            disabled={submitting}
            onClick={() => fileInputRef.current?.click()}
            data-testid="int01g-moment-upload-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 12px',
              borderRadius: 10,
              border: '1px solid #d9cbb6',
              background: '#ffffff',
              color: '#16324a',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Upload size={13} /> Tải ảnh mới
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={PHOTO_ACCEPT}
            onChange={(e) => void handleUploadNewPhoto(e)}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            data-testid="int01g-moment-pick-library-btn"
            onClick={() => setShowLibraryPicker((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 12px',
              borderRadius: 10,
              border: '1px solid #d9cbb6',
              background: '#ffffff',
              color: '#16324a',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <ImageIcon size={13} /> Chọn từ Thư viện cá nhân ({library.length})
          </button>
        </div>

        {selectedMedia && (
          <div
            data-testid="int01g-moment-selected-preview"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: 8,
              borderRadius: 12,
              background: '#ffffff',
              border: '1px solid #e5d9c6',
            }}
          >
            <PrivateMediaImage
              url={selectedMedia.contentUrl}
              alt="Ảnh Moment đã chọn"
              style={{ width: 56, height: 56, borderRadius: 9, flexShrink: 0 }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: 12.5, color: '#16324a' }}>
                Đã chọn ảnh sẵn sàng gửi Moment
              </strong>
              <span style={{ fontSize: 11.5, color: '#5a6b7a' }}>
                {selectedMedia.proofContext?.activityTitle ?? 'Ảnh từ thư viện cá nhân'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMediaId('')}
              style={{ border: 'none', background: 'none', color: '#b91c1c', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Bỏ chọn
            </button>
          </div>
        )}

        {showLibraryPicker && library.length > 0 && (
          <div
            data-testid="int01g-moment-library-picker"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))',
              gap: 8,
              maxHeight: 190,
              overflowY: 'auto',
              padding: 6,
              background: '#ffffff',
              borderRadius: 12,
              border: '1px solid #e5d9c6',
            }}
          >
            {library.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`int01g-moment-pick-${item.id}`}
                onClick={() => {
                  setSelectedMediaId(item.id)
                  setShowLibraryPicker(false)
                }}
                style={{
                  padding: 0,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: selectedMediaId === item.id ? '2.5px solid #f26b3a' : '1px solid #e5d9c6',
                  cursor: 'pointer',
                  background: '#f5f0e6',
                  height: 76,
                }}
              >
                <PrivateMediaImage
                  url={item.contentUrl}
                  alt={item.proofContext?.activityTitle ?? 'Chọn ảnh'}
                  style={{ width: '100%', height: '100%' }}
                />
              </button>
            ))}
          </div>
        )}

        <input
          type="text"
          maxLength={280}
          placeholder="Viết chú thích ngắn cho khoảnh khắc này..."
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          data-testid="int01g-moment-caption-input"
          style={{
            padding: '9px 12px',
            borderRadius: 10,
            border: '1px solid #d9cbb6',
            background: '#ffffff',
            fontSize: 13,
            color: '#16324a',
          }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setVisibility('FRIENDS')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 10px',
                borderRadius: 9,
                border: visibility === 'FRIENDS' ? '1.5px solid #168c78' : '1px solid #d9cbb6',
                background: visibility === 'FRIENDS' ? '#168c78' : '#ffffff',
                color: visibility === 'FRIENDS' ? '#ffffff' : '#475467',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Users size={12} /> Bạn bè
            </button>
            <button
              type="button"
              onClick={() => setVisibility('PRIVATE')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 10px',
                borderRadius: 9,
                border: visibility === 'PRIVATE' ? '1.5px solid #16324a' : '1px solid #d9cbb6',
                background: visibility === 'PRIVATE' ? '#16324a' : '#ffffff',
                color: visibility === 'PRIVATE' ? '#ffffff' : '#475467',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Lock size={12} /> Chỉ mình tôi
            </button>
          </div>
          <button
            type="submit"
            disabled={submitting || !selectedMediaId}
            data-testid="int01g-moment-submit"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 11,
              border: 'none',
              background: selectedMediaId ? '#f26b3a' : '#d6ccc0',
              color: '#ffffff',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: selectedMediaId ? 'pointer' : 'not-allowed',
            }}
          >
            <Send size={13} /> {submitting ? 'Đang gửi...' : 'Gửi Moment'}
          </button>
        </div>
      </form>

      {notice && (
        <div role="status" data-testid="int01g-moments-notice" style={{ padding: '9px 12px', borderRadius: 10, background: '#e6f6f2', color: '#115e52', fontSize: 12.5, fontWeight: 600 }}>
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" style={{ padding: '9px 12px', borderRadius: 10, background: '#fef2f2', color: '#991b1b', fontSize: 12.5, fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {/* Feed vs Own History Switcher */}
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          data-testid="int01g-moments-tab-feed"
          onClick={() => setView('feed')}
          style={{
            padding: '7px 12px',
            borderRadius: 10,
            border: '1px solid #eadfce',
            background: view === 'feed' ? '#16324a' : '#faf6ee',
            color: view === 'feed' ? '#ffffff' : '#475467',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Bảng tin Moments ({feedMoments.length})
        </button>
        <button
          type="button"
          data-testid="int01g-moments-tab-mine"
          onClick={() => setView('mine')}
          style={{
            padding: '7px 12px',
            borderRadius: 10,
            border: '1px solid #eadfce',
            background: view === 'mine' ? '#16324a' : '#faf6ee',
            color: view === 'mine' ? '#ffffff' : '#475467',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Lịch sử Moments của tôi ({ownMoments.length})
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải Moments...</div>
      ) : activeList.length === 0 ? (
        <div
          style={{
            padding: 24,
            borderRadius: 14,
            border: '1px dashed #dccfb9',
            background: '#fbf7ef',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Sparkles size={20} color="#8a99a8" />
          <strong style={{ color: '#16324a', fontSize: 13.5 }}>Chưa có Moment nào</strong>
          <span style={{ fontSize: 12, color: '#5a6b7a' }}>
            Chia sẻ khoảnh khắc đầu tiên của bạn để bạn bè cùng thấy ngay trong LifeQuest.
          </span>
        </div>
      ) : (
        <div
          data-testid="int01g-moments-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: 14,
          }}
        >
          {activeList.map((m) => (
            <article
              key={m.id}
              data-testid="int01g-moment-card"
              data-moment-id={m.id}
              style={{
                borderRadius: 16,
                border: '1px solid #eadfce',
                background: '#ffffff',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ position: 'relative', aspectRatio: '1 / 1', background: '#f5f0e6' }}>
                <PrivateMediaImage
                  url={m.contentUrl}
                  alt={m.caption || `Moment của ${m.author.displayName}`}
                  testId={`int01g-moment-img-${m.id}`}
                  onClick={() =>
                    setLightbox({
                      url: m.contentUrl,
                      title: m.caption || `Moment của ${m.author.displayName}`,
                      subtitle: formatNotificationTimestamp(m.createdAt),
                    })
                  }
                  style={{ width: '100%', height: '100%' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: m.visibility === 'FRIENDS' ? 'rgba(22,140,120,0.9)' : 'rgba(22,50,74,0.88)',
                    color: '#ffffff',
                    fontSize: 10.5,
                    fontWeight: 700,
                  }}
                >
                  {m.visibility === 'FRIENDS' ? 'Bạn bè' : 'Riêng tư'}
                </span>
              </div>
              <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        overflow: 'hidden',
                        background: '#f5f0e6',
                        color: '#16324a',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 10,
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      <PrivateAvatar
                        pointer={m.author.avatarUrl}
                        initials={m.author.displayName.slice(0, 2).toUpperCase()}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: 12.5, color: '#16324a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {m.author.displayName}
                      </strong>
                      <span style={{ fontSize: 10.5, color: '#7a8a99' }}>
                        {formatNotificationTimestamp(m.createdAt)}
                      </span>
                    </div>
                  </div>
                  {m.isOwner && (
                    <button
                      type="button"
                      data-testid={`int01g-delete-moment-${m.id}`}
                      onClick={() => void handleDeleteMoment(m.id)}
                      aria-label="Xóa Moment"
                      title="Xóa Moment"
                      style={{
                        border: 'none',
                        background: 'none',
                        color: '#b91c1c',
                        cursor: 'pointer',
                        padding: 4,
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                {m.caption && (
                  <p style={{ margin: 0, fontSize: 12.5, color: '#16324a', lineHeight: 1.4 }}>{m.caption}</p>
                )}
              </div>
            </article>
          ))}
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
