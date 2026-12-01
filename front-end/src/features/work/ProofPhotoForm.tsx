import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AlertTriangle, Camera, CheckCircle2, RefreshCw, Trash2, Upload } from 'lucide-react'
import {
  formatMatchedReferenceText,
  PHOTO_ACCEPT,
  PHOTO_LIMIT,
  PHOTO_TYPES,
  type ProofIntegrityReference
} from '@/services/api/mediaApi'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { ApiClientError } from '@/types/api'
import styles from './WorkPage.module.css'

export function SavedProofPhoto({
  pointer,
  className,
  alt = 'Ảnh minh chứng đã lưu',
  fullSize = false,
}: {
  pointer: string | null
  className?: string
  alt?: string
  fullSize?: boolean
}) {
  const url = usePrivatePhoto(pointer)
  return url ? (
    <img
      src={url}
      alt={alt}
      className={className}
      style={
        fullSize
          ? { maxWidth: '100%', maxHeight: '76vh', width: 'auto', height: 'auto', objectFit: 'contain' }
          : { maxWidth: 240, maxHeight: 200, objectFit: 'contain' }
      }
    />
  ) : null
}

function extractMatchedReference(details?: Record<string, unknown>): ProofIntegrityReference | null {
  const ref = details?.matchedReference
  if (!ref || typeof ref !== 'object') return null
  const record = ref as Record<string, unknown>
  if (typeof record.executionId !== 'string') return null
  return {
    executionId: record.executionId,
    taskTitle: typeof record.taskTitle === 'string' ? record.taskTitle : null,
    completedAt: typeof record.completedAt === 'string' ? record.completedAt : null
  }
}

export interface ProofSubmitOptions {
  acknowledgeSimilarProof?: boolean
}

interface Props {
  onSubmitPhoto: (file: File, options?: ProofSubmitOptions) => Promise<unknown>
  label: string
  disabled?: boolean
}

export function ProofPhotoForm({ onSubmitPhoto, label, disabled }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duplicateRef, setDuplicateRef] = useState<ProofIntegrityReference | null>(null)
  const [isExactDuplicate, setIsExactDuplicate] = useState(false)
  const [similarWarning, setSimilarWarning] = useState<{ reference: ProofIntegrityReference | null } | null>(null)
  const [uploadFailed, setUploadFailed] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const executeSubmit = async (options?: ProofSubmitOptions) => {
    if (!file || busy || disabled) return
    setBusy(true)
    setError(null)
    setIsExactDuplicate(false)
    setDuplicateRef(null)
    if (!options?.acknowledgeSimilarProof) {
      setSimilarWarning(null)
    }
    try {
      await onSubmitPhoto(file, options)
      setFile(null)
      setUploadFailed(false)
      setSimilarWarning(null)
      setSaved(true)
    } catch (failure) {
      setUploadFailed(true)
      if (failure instanceof ApiClientError && failure.code === 'PROOF_DUPLICATE_EXACT') {
        setIsExactDuplicate(true)
        setDuplicateRef(extractMatchedReference(failure.details))
        setSimilarWarning(null)
        setError(null)
      } else if (failure instanceof ApiClientError && failure.code === 'PROOF_SIMILAR_IMAGE') {
        setSimilarWarning({ reference: extractMatchedReference(failure.details) })
        setUploadFailed(false)
        setError(null)
      } else if (failure instanceof ApiClientError && failure.code === 'MEDIA_INVALID_IMAGE') {
        setError('Tệp đã chọn không chứa ảnh hợp lệ. Hãy chọn ảnh khác.')
      } else {
        setError('Không thể lưu ảnh minh chứng. Hãy thử lại hoặc chọn ảnh khác.')
      }
    } finally {
      setBusy(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await executeSubmit()
  }

  const duplicateMeta = formatMatchedReferenceText(duplicateRef)
  const similarMeta = formatMatchedReferenceText(similarWarning?.reference)

  return (
    <form className={styles.proofPhotoForm} onSubmit={(event) => void submit(event)} aria-label="Ảnh minh chứng" data-testid="proof-photo-form">
      <p className={styles.proofPhotoHint}>{file ? file.name : 'Hỗ trợ JPEG, PNG hoặc WebP, tối đa 8 MB.'}</p>
      <input
        ref={input}
        hidden
        type="file"
        data-testid="proof-photo-input"
        accept={PHOTO_ACCEPT}
        disabled={busy || disabled}
        onChange={(event) => {
          const next = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!next) return
          if (!PHOTO_TYPES.some((type) => type === next.type) || !next.size || next.size > PHOTO_LIMIT) {
            setError('Chọn tệp JPEG, PNG hoặc WebP hợp lệ, tối đa 8 MB.')
            return
          }
          setError(null)
          setIsExactDuplicate(false)
          setDuplicateRef(null)
          setSimilarWarning(null)
          setUploadFailed(false)
          setSaved(false)
          setFile(next)
        }}
      />
      {preview && <img src={preview} alt="Xem trước ảnh minh chứng" className={styles.completedProofImage} />}
      <div className={styles.btnGroup}>
        <button type="button" className={styles.proofPhotoAction} disabled={busy || disabled} onClick={() => input.current?.click()}>
          {file ? <RefreshCw size={14} aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />}
          <span>{file ? 'Đổi ảnh' : 'Chọn ảnh'}</span>
        </button>
        {file && (
          <button
            type="button"
            className={`${styles.proofPhotoAction} ${styles.proofPhotoActionDanger}`}
            disabled={busy || disabled}
            onClick={() => {
              setFile(null)
              setError(null)
              setIsExactDuplicate(false)
              setDuplicateRef(null)
              setSimilarWarning(null)
              setUploadFailed(false)
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Gỡ ảnh</span>
          </button>
        )}
      </div>
      {busy && <progress aria-label="Đang tải và lưu ảnh minh chứng" />}

      {isExactDuplicate && (
        <div role="alert" className={styles.proofIntegrityErrorCard} data-testid="proof-duplicate-exact-error">
          <div className={styles.proofIntegrityHead}>
            <AlertTriangle size={16} aria-hidden="true" />
            <div>
              <strong className={styles.proofIntegrityTitle}>Ảnh minh chứng đã được sử dụng</strong>
              <p className={styles.proofIntegrityDesc}>
                Ảnh này đã được dùng để hoàn thành một nhiệm vụ hoặc lượt check-in trước đó. Vui lòng chọn ảnh mới.
              </p>
              {duplicateMeta && <p className={styles.proofIntegrityMeta}>{duplicateMeta}</p>}
            </div>
          </div>
          <div className={styles.proofIntegrityActions}>
            <button
              type="button"
              className={styles.proofPhotoAction}
              disabled={busy || disabled}
              data-testid="proof-duplicate-choose-other-btn"
              onClick={() => input.current?.click()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Chọn ảnh khác</span>
            </button>
          </div>
        </div>
      )}

      {similarWarning && (
        <div role="status" className={styles.proofIntegrityWarnCard} data-testid="proof-similar-warning">
          <div className={styles.proofIntegrityHead}>
            <AlertTriangle size={16} aria-hidden="true" />
            <div>
              <strong className={styles.proofIntegrityTitle}>Ảnh minh chứng có vẻ tương đồng</strong>
              <p className={styles.proofIntegrityDesc}>
                Ảnh này khá giống một ảnh bạn đã nộp trước đó. Hãy kiểm tra lại hoặc chọn ảnh mới.
              </p>
              {similarMeta && <p className={styles.proofIntegrityMeta}>{similarMeta}</p>}
            </div>
          </div>
          <div className={styles.proofIntegrityActions}>
            <button
              type="button"
              className={styles.proofPhotoAction}
              disabled={busy || disabled}
              data-testid="proof-similar-choose-other-btn"
              onClick={() => input.current?.click()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Chọn ảnh khác</span>
            </button>
            <button
              type="button"
              className={styles.proofPhotoAction}
              disabled={busy || disabled}
              data-testid="proof-similar-continue-btn"
              onClick={() => void executeSubmit({ acknowledgeSimilarProof: true })}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Tiếp tục nếu đây là ảnh mới</span>
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className={styles.proofPhotoError}>{error}</p>}
      {saved && <p role="status" className={styles.proofPhotoSuccess}>Đã lưu ảnh minh chứng.</p>}
      <button
        type="submit"
        className={styles.habitCheckinBtn}
        disabled={!file || busy || disabled || isExactDuplicate}
        data-testid="proof-photo-submit"
      >
        <Upload size={15} aria-hidden="true" />
        <span>{busy ? 'Đang gửi ảnh…' : uploadFailed ? 'Thử lại' : label}</span>
      </button>
    </form>
  )
}
