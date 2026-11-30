import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, CheckCircle2, Share2, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  ALLOWED_IMAGE_ACCEPT,
  validateImageFiles,
  type SocialMediaItem
} from '@/features/dashboard/media/mediaValidation'
import { SocialMediaGrid } from '@/features/dashboard/media/SocialMediaGrid'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import type { ProofJournalEntry } from '@/services/api/proofsApi'
import type { ProofRequirement } from '@/types/domain'
import { getProofLabel } from './taskUtils'
import styles from './WorkPage.module.css'

export interface TaskEvidenceSectionProps {
  proofRequirement: ProofRequirement
  onVerifyWithAi?: () => void
  verifiedProof?: ProofJournalEntry | null
}

/**
 * FE-04B.1 Adaptive Local Evidence Preview Section.
 * - Reuses SocialMediaGrid / SocialImagePreview / SocialMediaLightbox & mediaValidation
 *   without coupling Task Detail to Social Feed publishing.
 * - Revokes all URL.createObjectURL() handles on remove, replace, and unmount.
 */
export function TaskEvidenceSection({
  proofRequirement,
  onVerifyWithAi,
  verifiedProof = null
}: TaskEvidenceSectionProps) {
  const [items, setItems] = useState<SocialMediaItem[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [replacingId, setReplacingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const itemsRef = useRef<SocialMediaItem[]>([])

  itemsRef.current = items

  const safeRevokeObjectUrl = (src: string) => {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(src)
    }
  }

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        if (item.isObjectUrl) safeRevokeObjectUrl(item.src)
      }
    }
  }, [])

  const triggerPicker = (replaceId: string | null = null) => {
    setReplacingId(replaceId)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const baseCount = replacingId ? Math.max(0, items.length - 1) : items.length
    const result = validateImageFiles(files, baseCount)
    setErrors(result.errors)

    if (result.valid.length === 0) {
      setReplacingId(null)
      return
    }

    const created: SocialMediaItem[] = result.valid.map((file, idx) => ({
      id: `evidence-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      src: URL.createObjectURL(file),
      alt: `Ảnh minh chứng cục bộ: ${file.name}`,
      isObjectUrl: true,
      fileName: file.name,
      fileSize: file.size
    }))

    if (replacingId) {
      const replacement = created[0]
      for (let i = 1; i < created.length; i += 1) {
        safeRevokeObjectUrl(created[i].src)
      }
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== replacingId) return item
          if (item.isObjectUrl) safeRevokeObjectUrl(item.src)
          return replacement
        })
      )
      setReplacingId(null)
    } else {
      setItems((prev) => [...prev, ...created])
    }

    foxDialogueBus.emit({ event: 'EVIDENCE_SELECTED' })
  }

  const handleRemove = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target?.isObjectUrl) safeRevokeObjectUrl(target.src)
      return prev.filter((i) => i.id !== id)
    })
  }

  const handleClearAll = () => {
    for (const item of items) {
      if (item.isObjectUrl) safeRevokeObjectUrl(item.src)
    }
    setItems([])
    setErrors([])
    setActionNotice(null)
  }

  const handleSubmitEvidence = () => {
    setActionNotice(
      `Đã chuẩn bị ${items.length} ảnh minh chứng cục bộ. Tính năng nộp ảnh lên máy chủ đang chờ Backend Media Upload API — chưa có dữ liệu nào được tải lên.`
    )
  }

  const handleShareSocial = () => {
    setActionNotice(
      `Đã chuẩn bị ${items.length} ảnh để chia sẻ. Tính năng đăng minh chứng lên Social Feed đang chờ Backend Social Publish API — bài đăng chưa được gửi.`
    )
  }

  return (
    <section
      className={styles.evidenceSection}
      aria-label="Ảnh minh chứng"
      data-testid="task-evidence-boundary"
    >
      <div className={styles.evidenceHeader}>
        <div className={styles.evidenceTitleGroup}>
          <Camera size={15} className={styles.focusIcon} aria-hidden="true" />
          <h2 className={styles.sectionHeading}>Ảnh xác thực</h2>
          <span className={styles.quietBadge}>{getProofLabel(proofRequirement)}</span>
        </div>

        <div className={styles.btnGroup}>
          <span className={styles.pendingPill}>
            {items.length > 0 ? 'XEM TRƯỚC CỤC BỘ • CHƯA TẢI LÊN' : 'UPLOAD: PENDING API'}
          </span>
          <Button
            variant="primary"
            size="sm"
            onClick={onVerifyWithAi ?? (() => triggerPicker(null))}
            data-testid="evidence-select-btn"
          >
            <Camera size={14} aria-hidden="true" />{' '}
            {verifiedProof ? 'Gửi lại ảnh xác thực' : 'Gửi ảnh xác thực'}
          </Button>
          {items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              aria-label="Xóa toàn bộ ảnh minh chứng cục bộ"
            >
              <Trash2 size={13} aria-hidden="true" /> Xóa tất cả
            </Button>
          )}
        </div>
      </div>

      {verifiedProof && (
        <div
          data-testid="verified-proof-card"
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 14,
            background: '#ecfdf5',
            border: '1.5px solid #6ee7b7',
            display: 'flex',
            gap: 12,
            alignItems: 'center'
          }}
        >
          <img
            src={verifiedProof.imageDataUrl}
            alt={`Ảnh đã xác thực cho ${verifiedProof.questTitle}`}
            style={{
              width: 84,
              height: 84,
              objectFit: 'cover',
              borderRadius: 12,
              flexShrink: 0,
              border: '2px solid #10b981'
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 8px',
                borderRadius: 999,
                background: '#059669',
                color: '#fff',
                fontSize: 11,
                fontWeight: 800
              }}
            >
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>Đã gửi ảnh xác thực</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#065f46', marginTop: 6, fontWeight: 600 }}>
              {verifiedProof.caption}
            </div>
            <div style={{ fontSize: 11.5, color: '#047857', marginTop: 3 }}>
              {verifiedProof.shareTarget === 'SOCIAL_FEED'
                ? '🌐 Đã chia sẻ lên Bảng tin Social'
                : verifiedProof.shareTarget === 'GROUP_CHAT'
                  ? '💬 Đã chia sẻ vào Nhóm chat bạn bè'
                  : '📓 Đã lưu vào Nhật ký cá nhân'}
            </div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_ACCEPT}
        multiple={!replacingId}
        className="sr-only"
        aria-label="Chọn ảnh minh chứng cục bộ"
        data-testid="evidence-file-input"
        onChange={handleFileChange}
      />

      {errors.length > 0 && (
        <div className={styles.errorBox} role="alert">
          {errors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {items.length > 0 ? (
        <div className={styles.evidencePreviewWrap} data-testid="evidence-preview-grid">
          <SocialMediaGrid
            items={items}
            editable
            suppressSocialDialogue
            onRemoveItem={handleRemove}
            onReplaceItem={(id) => triggerPicker(id)}
          />
          <div className={styles.evidenceActionBar} data-testid="evidence-action-bar">
            <Button
              variant="accent"
              size="sm"
              onClick={handleSubmitEvidence}
              data-testid="evidence-submit-btn"
            >
              <Upload size={14} aria-hidden="true" /> Nộp minh chứng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleShareSocial}
              data-testid="evidence-share-social-btn"
            >
              <Share2 size={14} aria-hidden="true" /> Đăng lên Social
            </Button>
          </div>

          {actionNotice && (
            <div className={styles.evidenceActionNotice} role="status" data-testid="evidence-action-notice">
              {actionNotice}
            </div>
          )}

          <p className={styles.evidenceNote}>
            Ảnh đang hiển thị ở chế độ <strong>xem trước cục bộ (chưa tải lên máy chủ)</strong> và
            chưa tự động đăng lên bảng tin Social cho đến khi Backend hoàn tất Media Upload &amp;
            Social Publish API.
          </p>
        </div>
      ) : (
        <p className={styles.evidenceNote}>
          {proofRequirement === 'NONE'
            ? 'Nhiệm vụ này không bắt buộc minh chứng. Bạn có thể gửi ảnh xác thực để lưu nhật ký hoặc chia sẻ lên Social.'
            : 'Chọn ảnh từ thiết bị và bấm Xác nhận để lưu trữ lên máy chủ (JPG, PNG, WebP, GIF, AVIF ≤ 8 MB).'}
        </p>
      )}
    </section>
  )
}
