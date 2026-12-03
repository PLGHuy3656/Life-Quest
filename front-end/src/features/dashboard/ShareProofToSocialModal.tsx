import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Camera, CheckCircle2, ExternalLink, Globe, Lock, Send, Users, X } from 'lucide-react'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { useSocialMutations } from '@/hooks/useSocialData'
import type { LiveSocialPost } from '@/services/api/socialApi'
import type { PrivacyMode } from '@/types/domain'

export interface ShareProofToSocialModalProps {
  open: boolean
  executionId: string | null
  title: string
  proofUrl: string | null
  subtitle?: string
  defaultCaption?: string
  onClose: () => void
  onPublished?: (post: LiveSocialPost) => void
}

const VISIBILITY_OPTIONS: Array<{
  value: PrivacyMode
  label: string
  hint: string
  icon: typeof Users
}> = [
  { value: 'FRIENDS', label: 'Bạn bè', hint: 'Chỉ bạn bè đã kết nối mới xem được', icon: Users },
  { value: 'PUBLIC', label: 'Công khai', hint: 'Mọi người (trừ người bị chặn) xem được', icon: Globe },
  { value: 'PRIVATE', label: 'Chỉ mình tôi', hint: 'Lưu riêng trên tường cá nhân', icon: Lock }
]

export function ShareProofToSocialModal({
  open,
  executionId,
  title,
  proofUrl,
  subtitle = 'Minh chứng hoàn thành đã lưu riêng tư',
  defaultCaption,
  onClose,
  onPublished
}: ShareProofToSocialModalProps) {
  const { createPost } = useSocialMutations()
  const [caption, setCaption] = useState('')
  const [visibility, setVisibility] = useState<PrivacyMode>('FRIENDS')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [publishedPost, setPublishedPost] = useState<LiveSocialPost | null>(null)
  const submittingRef = useRef(false)

  const previewSrc = usePrivatePhoto(open ? proofUrl : null)

  useEffect(() => {
    if (!open) return
    setCaption(defaultCaption ?? `Vừa hoàn thành "${title}"!`)
    setVisibility('FRIENDS')
    setErrorMsg(null)
    setPublishedPost(null)
    submittingRef.current = false
  }, [open, executionId, title, defaultCaption])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingRef.current) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !executionId) return null

  const isBusy = createPost.isPending || submittingRef.current

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || createPost.isPending || publishedPost) return
    submittingRef.current = true
    setErrorMsg(null)
    try {
      const created = await createPost.mutateAsync({
        postType: 'QUEST_COMPLETED',
        sourceType: 'EXECUTION_PROOF',
        sourceId: executionId,
        caption: caption.trim(),
        visibility
      })
      setPublishedPost(created)
      onPublished?.(created)
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể đăng bài viết lúc này. Trạng thái hoàn thành của bạn vẫn được giữ nguyên.'
      )
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-proof-social-title"
      data-testid="share-proof-social-modal"
      data-execution-id={executionId}
      onClick={() => {
        if (!isBusy) onClose()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1250,
        background: 'rgba(22, 50, 74, 0.48)',
        backdropFilter: 'blur(3px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          boxShadow: '0 24px 56px rgba(22, 50, 74, 0.22)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #f0e6d8',
            background: '#fdf8f0'
          }}
        >
          <div>
            <h2
              id="share-proof-social-title"
              style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#16324a' }}
            >
              Chia sẻ thành quả lên Social
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#6b7280' }}>{subtitle}</p>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại chia sẻ"
            data-testid="share-proof-close-btn"
            disabled={isBusy}
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              border: '1px solid #e6dbc9',
              background: '#fff',
              color: '#4b5563',
              display: 'grid',
              placeItems: 'center',
              cursor: isBusy ? 'not-allowed' : 'pointer'
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {publishedPost ? (
          <div style={{ padding: 20, display: 'grid', gap: 14 }} data-testid="share-proof-success-state">
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 14,
                background: '#e8f7f4',
                border: '1px solid #b8e4db',
                color: '#0f6d5d',
                fontSize: 13.5,
                fontWeight: 600
              }}
            >
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
              <div>
                <div>Đã chia sẻ thành quả lên Bảng tin Social!</div>
                <div style={{ fontSize: 12, fontWeight: 400, marginTop: 2 }}>
                  Ảnh minh chứng gốc được liên kết trực tiếp, không tạo bản sao và không cộng thêm phần thưởng.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                data-testid="share-proof-done-close-btn"
                onClick={onClose}
                style={{
                  padding: '8px 14px',
                  borderRadius: 12,
                  border: '1px solid #dfd7c7',
                  background: '#fff',
                  color: '#16324a',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Đóng
              </button>
              <Link
                to={`/posts/${publishedPost.id}`}
                data-testid="share-proof-view-post-link"
                onClick={onClose}
                style={{
                  padding: '8px 16px',
                  borderRadius: 12,
                  background: '#e78332',
                  color: '#fff',
                  fontSize: 13.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <span>Xem bài viết</span>
                <ExternalLink size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} style={{ padding: 20, display: 'grid', gap: 14 }}>
            {/* Prefilled Authenticated Proof Preview */}
            <div
              style={{
                borderRadius: 14,
                border: '1px solid #eadfce',
                background: '#faf5ec',
                padding: 12,
                display: 'grid',
                gap: 8
              }}
              data-testid="share-proof-preview-box"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#16324a' }}>
                <Camera size={14} aria-hidden="true" />
                <span>Ảnh minh chứng đã đính kèm sẵn (không cần tải lại)</span>
              </div>
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={`Ảnh minh chứng: ${title}`}
                  data-testid="share-proof-preview-img"
                  style={{
                    width: '100%',
                    maxHeight: 220,
                    objectFit: 'contain',
                    borderRadius: 10,
                    background: '#fff'
                  }}
                />
              ) : (
                <div
                  style={{
                    height: 110,
                    borderRadius: 10,
                    background: '#f3ece0',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12.5,
                    color: '#6b7280'
                  }}
                >
                  Đang tải ảnh minh chứng riêng tư…
                </div>
              )}
            </div>

            {/* Caption */}
            <div style={{ display: 'grid', gap: 6 }}>
              <label
                htmlFor="share-proof-caption-input"
                style={{ fontSize: 13, fontWeight: 600, color: '#16324a' }}
              >
                Nội dung bài viết
              </label>
              <textarea
                id="share-proof-caption-input"
                data-testid="share-proof-caption-input"
                rows={3}
                maxLength={2000}
                disabled={isBusy}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Chia sẻ cảm nhận về thành quả của bạn…"
                style={{
                  width: '100%',
                  borderRadius: 12,
                  border: '1px solid #dfd7c7',
                  padding: '10px 12px',
                  fontSize: 13.5,
                  fontFamily: 'inherit',
                  color: '#16324a',
                  background: '#fff',
                  resize: 'vertical'
                }}
              />
            </div>

            {/* Visibility */}
            <div style={{ display: 'grid', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#16324a' }}>
                Quyền hiển thị
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                {VISIBILITY_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  const active = visibility === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isBusy}
                      data-testid={`share-proof-visibility-${opt.value}`}
                      aria-pressed={active}
                      onClick={() => setVisibility(opt.value)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 12,
                        border: active ? '1.5px solid #e78332' : '1px solid #dfd7c7',
                        background: active ? '#fff4e8' : '#fff',
                        color: active ? '#b45309' : '#374151',
                        fontSize: 12.5,
                        fontWeight: active ? 700 : 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        cursor: isBusy ? 'not-allowed' : 'pointer'
                      }}
                    >
                      <Icon size={13} aria-hidden="true" />
                      <span>{opt.label}</span>
                    </button>
                  )
                })}
              </div>
              <p style={{ margin: 0, fontSize: 12, color: '#6b7280' }}>
                {VISIBILITY_OPTIONS.find((o) => o.value === visibility)?.hint}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="share-proof-error"
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: 12.5
                }}
              >
                {errorMsg}
              </div>
            )}

            {/* Footer actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
              <button
                type="button"
                data-testid="share-proof-cancel-btn"
                disabled={isBusy}
                onClick={onClose}
                style={{
                  padding: '9px 14px',
                  borderRadius: 12,
                  border: '1px solid #dfd7c7',
                  background: '#fff',
                  color: '#374151',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: isBusy ? 'not-allowed' : 'pointer'
                }}
              >
                Để sau
              </button>
              <button
                type="submit"
                data-testid="share-proof-publish-btn"
                disabled={isBusy}
                style={{
                  padding: '9px 18px',
                  borderRadius: 12,
                  border: 'none',
                  background: isBusy ? '#f1b88a' : '#e78332',
                  color: '#fff',
                  fontSize: 13.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: isBusy ? 'not-allowed' : 'pointer'
                }}
              >
                <Send size={14} aria-hidden="true" />
                <span>{isBusy ? 'Đang đăng…' : 'Đăng lên Social'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
