import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, BookOpen, Image as ImageIcon, Sparkles, Users } from 'lucide-react'
import {
  albumsApi,
  type LiveAlbumDetail,
  type LiveAlbumSummary,
  type LiveMomentItem,
} from '@/services/api/albumsApi'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import { MediaLightboxModal, PrivateMediaImage } from './PrivateMediaImage'

export function LiveFriendMediaPanel({
  friendId,
  displayName,
  mode,
}: {
  friendId: string
  displayName: string
  mode: 'ALBUM' | 'MOMENTS'
}) {
  const [albums, setAlbums] = useState<LiveAlbumSummary[]>([])
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null)
  const [albumDetail, setAlbumDetail] = useState<LiveAlbumDetail | null>(null)
  const [moments, setMoments] = useState<LiveMomentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<{ url: string; title?: string | null; subtitle?: string | null } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      if (mode === 'ALBUM') {
        const res = await albumsApi.listUserAlbums(friendId)
        setAlbums(res.items)
      } else {
        const res = await albumsApi.listUserMoments(friendId, 30)
        setMoments(res.items)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải nội dung được chia sẻ.')
    } finally {
      setLoading(false)
    }
  }, [friendId, mode])

  useEffect(() => {
    setSelectedAlbumId(null)
    setAlbumDetail(null)
    void loadData()
  }, [loadData])

  useEffect(() => {
    if (!selectedAlbumId) {
      setAlbumDetail(null)
      return
    }
    let cancelled = false
    setDetailLoading(true)
    albumsApi
      .getAlbumDetail(selectedAlbumId)
      .then((detail) => {
        if (!cancelled) setAlbumDetail(detail)
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : 'Không thể mở album này.')
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedAlbumId])

  if (mode === 'ALBUM') {
    return (
      <section
        data-testid="friend-profile-albums-panel"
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16, color: '#16324a' }}>
            Album của {displayName} ({albums.length})
          </h2>
          <span style={{ fontSize: 12, color: '#5a6b7a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Users size={13} /> Chỉ hiển thị album chia sẻ với Bạn bè
          </span>
        </div>

        {errorMsg && (
          <div role="alert" style={{ padding: '9px 12px', borderRadius: 10, background: '#fef2f2', color: '#991b1b', fontSize: 12.5 }}>
            {errorMsg}
          </div>
        )}

        {selectedAlbumId ? (
          <div data-testid="friend-album-detail" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              type="button"
              onClick={() => setSelectedAlbumId(null)}
              style={{
                alignSelf: 'flex-start',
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
              <ArrowLeft size={14} /> Quay lại Album của {displayName}
            </button>
            {detailLoading || !albumDetail ? (
              <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải ảnh trong album...</div>
            ) : (
              <>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, color: '#16324a' }}>{albumDetail.title}</h3>
                  {albumDetail.description && (
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5a6b7a' }}>{albumDetail.description}</p>
                  )}
                </div>
                {albumDetail.items.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', color: '#5a6b7a', fontSize: 13 }}>
                    Album này chưa có ảnh nào.
                  </div>
                ) : (
                  <div
                    data-testid="friend-album-items-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                      gap: 12,
                    }}
                  >
                    {albumDetail.items.map((item) => (
                      <div
                        key={item.id}
                        data-testid="friend-album-photo-card"
                        style={{
                          borderRadius: 14,
                          overflow: 'hidden',
                          border: '1px solid #eadfce',
                          background: '#ffffff',
                        }}
                      >
                        <PrivateMediaImage
                          url={item.contentUrl}
                          alt={albumDetail.title}
                          onClick={() =>
                            setLightbox({
                              url: item.contentUrl,
                              title: albumDetail.title,
                              subtitle: `Chia sẻ bởi ${displayName}`,
                            })
                          }
                          style={{ width: '100%', height: 156 }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ) : loading ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải album...</div>
        ) : albums.length === 0 ? (
          <div
            data-testid="friend-albums-empty"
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
            <BookOpen size={20} color="#8a99a8" />
            <strong style={{ color: '#16324a', fontSize: 13.5 }}>Chưa có album nào được chia sẻ</strong>
            <span style={{ fontSize: 12.5, color: '#5a6b7a' }}>
              {displayName} chưa chia sẻ album nào ở chế độ Bạn bè.
            </span>
          </div>
        ) : (
          <div
            data-testid="friend-albums-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: 14,
            }}
          >
            {albums.map((alb) => (
              <article
                key={alb.id}
                data-testid="friend-album-card"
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
                }}
              >
                <div style={{ height: 142, background: '#f5f0e6' }}>
                  <PrivateMediaImage
                    url={alb.coverUrl}
                    alt={alb.title}
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
                <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <strong style={{ fontSize: 14, color: '#16324a' }}>{alb.title}</strong>
                  <span style={{ fontSize: 11.5, color: '#667085' }}>{alb.itemCount} ảnh · Bạn bè</span>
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

  return (
    <section
      data-testid="friend-profile-moments-panel"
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 16, color: '#16324a' }}>
          Moments của {displayName} ({moments.length})
        </h2>
        <span style={{ fontSize: 12, color: '#5a6b7a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Sparkles size={13} /> Khoảnh khắc chia sẻ với Bạn bè
        </span>
      </div>

      {errorMsg && (
        <div role="alert" style={{ padding: '9px 12px', borderRadius: 10, background: '#fef2f2', color: '#991b1b', fontSize: 12.5 }}>
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải Moments...</div>
      ) : moments.length === 0 ? (
        <div
          data-testid="friend-moments-empty"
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
          <ImageIcon size={20} color="#8a99a8" />
          <strong style={{ color: '#16324a', fontSize: 13.5 }}>Chưa có Moment nào</strong>
          <span style={{ fontSize: 12.5, color: '#5a6b7a' }}>
            {displayName} chưa chia sẻ Moment nào trong phạm vi Bạn bè.
          </span>
        </div>
      ) : (
        <div
          data-testid="friend-moments-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: 14,
          }}
        >
          {moments.map((m) => (
            <article
              key={m.id}
              data-testid="friend-moment-card"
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
              <div style={{ aspectRatio: '1 / 1', background: '#f5f0e6' }}>
                <PrivateMediaImage
                  url={m.contentUrl}
                  alt={m.caption || `Moment của ${displayName}`}
                  onClick={() =>
                    setLightbox({
                      url: m.contentUrl,
                      title: m.caption || `Moment của ${displayName}`,
                      subtitle: formatNotificationTimestamp(m.createdAt),
                    })
                  }
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
              <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 11, color: '#7a8a99' }}>{formatNotificationTimestamp(m.createdAt)}</span>
                {m.caption && <p style={{ margin: 0, fontSize: 13, color: '#16324a', lineHeight: 1.4 }}>{m.caption}</p>}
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
