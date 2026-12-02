import type { CSSProperties } from 'react'
import { Image as ImageIcon, X } from 'lucide-react'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'

export function PrivateMediaImage({
  url,
  alt,
  style,
  className,
  onClick,
  testId,
}: {
  url: string | null | undefined
  alt: string
  style?: CSSProperties
  className?: string
  onClick?: () => void
  testId?: string
}) {
  const src = usePrivatePhoto(url)
  if (!url) {
    return (
      <div
        className={className}
        style={{
          display: 'grid',
          placeItems: 'center',
          background: '#f5f0e6',
          color: '#7c8b99',
          ...style,
        }}
      >
        <ImageIcon size={22} aria-hidden="true" />
      </div>
    )
  }
  if (!src) {
    return (
      <div
        className={className}
        style={{
          display: 'grid',
          placeItems: 'center',
          background: '#f5f0e6',
          color: '#7c8b99',
          fontSize: 12,
          ...style,
        }}
      >
        Đang tải ảnh...
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      data-testid={testId}
      onClick={onClick}
      style={{
        objectFit: 'cover',
        display: 'block',
        cursor: onClick ? 'pointer' : undefined,
        ...style,
      }}
    />
  )
}

export function MediaLightboxModal({
  url,
  title,
  subtitle,
  onClose,
}: {
  url: string
  title?: string | null
  subtitle?: string | null
  onClose: () => void
}) {
  const src = usePrivatePhoto(url)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Xem ảnh đầy đủ'}
      data-testid="int01g-media-lightbox"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(22, 50, 74, 0.78)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 'min(860px, 94vw)',
          maxHeight: '90vh',
          background: '#fffdf9',
          borderRadius: 20,
          border: '1px solid #eadfce',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid #f0e7da',
            gap: 12,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: 14, color: '#16324a' }}>
              {title || 'Chi tiết ảnh'}
            </strong>
            {subtitle && (
              <span style={{ fontSize: 12, color: '#5a6b7a' }}>{subtitle}</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem ảnh"
            data-testid="int01g-lightbox-close"
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              border: '1px solid #e6dccb',
              background: '#faf6ee',
              color: '#16324a',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>
        <div
          style={{
            background: '#162533',
            display: 'grid',
            placeItems: 'center',
            padding: 12,
            minHeight: 280,
            maxHeight: '74vh',
            overflow: 'auto',
          }}
        >
          {src ? (
            <img
              src={src}
              alt={title || 'Ảnh đầy đủ'}
              data-testid="int01g-lightbox-img"
              style={{
                maxWidth: '100%',
                maxHeight: '70vh',
                objectFit: 'contain',
                borderRadius: 10,
              }}
            />
          ) : (
            <span style={{ color: '#e2e8f0', fontSize: 13 }}>Đang tải ảnh gốc...</span>
          )}
        </div>
      </div>
    </div>
  )
}
