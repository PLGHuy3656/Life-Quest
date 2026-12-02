import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Sparkles } from 'lucide-react'
import { albumsApi, type LiveMomentItem } from '@/services/api/albumsApi'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import { MediaLightboxModal, PrivateMediaImage } from './PrivateMediaImage'

export function DashboardMomentsStrip() {
  const [moments, setMoments] = useState<LiveMomentItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [lightbox, setLightbox] = useState<{ url: string; title?: string | null; subtitle?: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    albumsApi
      .listMomentsFeed(8)
      .then((res) => {
        if (!cancelled) {
          setMoments(res.items)
          setLoaded(true)
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!loaded || moments.length === 0) return null

  return (
    <section
      data-testid="dashboard-moments-strip"
      style={{
        background: '#fffdf9',
        border: '1px solid #eadfce',
        borderRadius: 18,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong style={{ fontSize: 13.5, color: '#16324a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={14} color="#f26b3a" /> Moments bạn bè mới nhất
        </strong>
        <Link
          to="/profile"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 12,
            fontWeight: 700,
            color: '#b84317',
            textDecoration: 'none',
          }}
        >
          <Camera size={12} /> Mở Moments
        </Link>
      </div>
      <div
        style={{
          display: 'flex',
          gap: 10,
          overflowX: 'auto',
          paddingBottom: 2,
        }}
      >
        {moments.map((m) => (
          <button
            key={m.id}
            type="button"
            data-testid="dashboard-moment-thumb"
            onClick={() =>
              setLightbox({
                url: m.contentUrl,
                title: m.caption || `Moment của ${m.author.displayName}`,
                subtitle: `${m.author.displayName} · ${formatNotificationTimestamp(m.createdAt)}`,
              })
            }
            style={{
              width: 110,
              flexShrink: 0,
              padding: 0,
              borderRadius: 14,
              border: '1px solid #eadfce',
              background: '#ffffff',
              overflow: 'hidden',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <PrivateMediaImage
              url={m.contentUrl}
              alt={m.caption || m.author.displayName}
              style={{ width: '100%', height: 90 }}
            />
            <div style={{ padding: '5px 7px' }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#16324a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {m.author.displayName}
              </div>
              {m.caption && (
                <div
                  style={{
                    fontSize: 10,
                    color: '#5a6b7a',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {m.caption}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>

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
