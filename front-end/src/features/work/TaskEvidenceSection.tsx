import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, ImagePlus, Share2, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  ALLOWED_IMAGE_ACCEPT,
  validateImageFiles,
  type SocialMediaItem
} from '@/features/dashboard/media/mediaValidation'
import { SocialMediaGrid } from '@/features/dashboard/media/SocialMediaGrid'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { useExecutionProofsQuery, useProofMutations } from '@/hooks/useWorkData'
import { proofsApi, type QuestProof } from '@/services/api/proofsApi'
import type { ProofRequirement } from '@/types/domain'
import { getProofLabel } from './taskUtils'
import styles from './WorkPage.module.css'

const EMPTY_PROOFS: QuestProof[] = []

export interface TaskEvidenceSectionProps {
  proofRequirement: ProofRequirement
  executionId?: string | null
  isAuthenticated?: boolean
  ensureExecution?: () => Promise<string | null>
}

export function TaskEvidenceSection({
  proofRequirement,
  executionId = null,
  isAuthenticated = false,
  ensureExecution = async () => null
}: TaskEvidenceSectionProps) {
  const [items, setItems] = useState<SocialMediaItem[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [proofImageUrls, setProofImageUrls] = useState<Record<string, string>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)
  const itemsRef = useRef<SocialMediaItem[]>([])
  const filesByItemIdRef = useRef(new Map<string, File>())
  const proofsQuery = useExecutionProofsQuery(executionId)
  const proofMutations = useProofMutations()
  const proofs = proofsQuery.data ?? EMPTY_PROOFS

  itemsRef.current = items

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        if (item.isObjectUrl) URL.revokeObjectURL(item.src)
      }
    }
  }, [])

  useEffect(() => () => {
    Object.values(proofImageUrls).forEach((url) => URL.revokeObjectURL(url))
  }, [proofImageUrls])

  useEffect(() => {
    let cancelled = false
    const loadedUrls: Record<string, string> = {}

    const loadProofImages = async () => {
      await Promise.all(
        proofs.map(async (proof) => {
          try {
            loadedUrls[proof.id] = await proofsApi.getMediaContent(proof.mediaId)
          } catch {
            // Keep the saved proof visible by filename when its image cannot be loaded.
          }
        })
      )
      if (cancelled) {
        Object.values(loadedUrls).forEach((url) => URL.revokeObjectURL(url))
        return
      }
      setProofImageUrls((previous) => {
        Object.values(previous).forEach((url) => URL.revokeObjectURL(url))
        return loadedUrls
      })
    }

    if (proofs.length) void loadProofImages()
    else setProofImageUrls((previous) => {
      Object.values(previous).forEach((url) => URL.revokeObjectURL(url))
      return {}
    })

    return () => {
      cancelled = true
    }
  }, [proofs])

  const triggerPicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files?.length) return

    const result = validateImageFiles(files, items.length + proofs.length)
    setErrors(result.errors)
    if (!result.valid.length) return

    const created = result.valid.map((file, index) => {
      const id = `evidence-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`
      filesByItemIdRef.current.set(id, file)
      return {
        id,
        src: URL.createObjectURL(file),
        alt: `Ảnh minh chứng: ${file.name}`,
        isObjectUrl: true,
        fileName: file.name,
        fileSize: file.size
      } satisfies SocialMediaItem
    })

    setItems((previous) => [...previous, ...created])
    foxDialogueBus.emit({ event: 'EVIDENCE_SELECTED' })
  }

  const handleRemove = (id: string) => {
    setItems((previous) => {
      const target = previous.find((item) => item.id === id)
      if (target?.isObjectUrl) URL.revokeObjectURL(target.src)
      return previous.filter((item) => item.id !== id)
    })
    filesByItemIdRef.current.delete(id)
  }

  const handleClearAll = () => {
    items.forEach((item) => {
      if (item.isObjectUrl) URL.revokeObjectURL(item.src)
    })
    filesByItemIdRef.current.clear()
    setItems([])
    setErrors([])
    setActionNotice(null)
  }

  const handleSubmitEvidence = async () => {
    if (!items.length || busy) return
    if (!isAuthenticated) {
      setErrors(['Đăng nhập để tải ảnh lên và lưu minh chứng vào tài khoản.'])
      return
    }

    setBusy(true)
    setErrors([])
    setActionNotice(null)
    try {
      const targetExecutionId = executionId ?? await ensureExecution()
      if (!targetExecutionId) throw new Error('Không thể chuẩn bị lượt thực hiện cho minh chứng.')

      for (const item of items) {
        const file = filesByItemIdRef.current.get(item.id)
        if (!file) continue
        const media = await proofMutations.uploadMedia.mutateAsync(file)
        await proofMutations.createProof.mutateAsync({
          executionId: targetExecutionId,
          mediaId: media.id,
          visibility: 'PRIVATE'
        })
      }

      const savedCount = items.length
      handleClearAll()
      if (targetExecutionId === executionId) await proofsQuery.refetch()
      setActionNotice(`Đã tải lên và lưu ${savedCount} ảnh minh chứng cho lượt thực hiện.`)
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Không thể lưu ảnh minh chứng.'])
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteProof = async (proof: QuestProof) => {
    if (!executionId) return
    setBusy(true)
    setErrors([])
    try {
      await proofMutations.deleteProof.mutateAsync({ proofId: proof.id, executionId })
      setActionNotice('Đã xóa minh chứng khỏi lượt thực hiện.')
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Không thể xóa minh chứng.'])
    } finally {
      setBusy(false)
    }
  }

  const handleShareProof = async (proof: QuestProof) => {
    if (!executionId) return
    setBusy(true)
    setErrors([])
    try {
      const visibility =
        proof.visibility === 'PRIVATE'
          ? 'FRIENDS'
          : proof.visibility === 'FRIENDS'
            ? 'PUBLIC'
            : 'PRIVATE'
      await proofMutations.shareProof.mutateAsync({ proofId: proof.id, executionId, visibility })
      setActionNotice(
        visibility === 'PRIVATE'
          ? 'Minh chứng đã chuyển về riêng tư.'
          : visibility === 'FRIENDS'
            ? 'Minh chứng đã chia sẻ với bạn bè.'
            : 'Minh chứng đã chuyển sang công khai.'
      )
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Không thể chia sẻ minh chứng.'])
    } finally {
      setBusy(false)
    }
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
          <h2 className={styles.sectionHeading}>Ảnh minh chứng</h2>
          <span className={styles.quietBadge}>{getProofLabel(proofRequirement)}</span>
        </div>
        <div className={styles.btnGroup}>
          <span className={styles.pendingPill}>{isAuthenticated ? 'LƯU TRÊN MÁY CHỦ' : 'CẦN ĐĂNG NHẬP'}</span>
          <Button variant="ghost" size="sm" onClick={triggerPicker} disabled={busy} data-testid="evidence-select-btn">
            <ImagePlus size={14} aria-hidden="true" /> Chọn ảnh
          </Button>
          {items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={handleClearAll} disabled={busy} aria-label="Xóa ảnh đang chọn">
              <Trash2 size={13} aria-hidden="true" /> Xóa ảnh chọn
            </Button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_ACCEPT}
        multiple
        className="sr-only"
        aria-label="Chọn ảnh minh chứng"
        data-testid="evidence-file-input"
        onChange={handleFileChange}
      />

      {errors.length > 0 && <div className={styles.errorBox} role="alert">{errors.map((error) => <div key={error}>{error}</div>)}</div>}

      {items.length > 0 && (
        <div className={styles.evidencePreviewWrap} data-testid="evidence-preview-grid">
          <SocialMediaGrid items={items} editable suppressSocialDialogue onRemoveItem={handleRemove} />
          <div className={styles.evidenceActionBar}>
            <Button variant="accent" size="sm" onClick={() => void handleSubmitEvidence()} disabled={busy} data-testid="evidence-submit-btn">
              <Upload size={14} aria-hidden="true" /> {busy ? 'Đang tải và lưu...' : 'Tải lên minh chứng'}
            </Button>
          </div>
        </div>
      )}

      {proofsQuery.isLoading && <p className={styles.evidenceNote}>Đang tải minh chứng đã lưu...</p>}
      {proofsQuery.isError && (
        <div className={styles.errorBox} role="alert">
          Không tải được minh chứng đã lưu.
          <Button variant="ghost" size="sm" onClick={() => void proofsQuery.refetch()}>Tải lại</Button>
        </div>
      )}
      {proofs.length > 0 && (
        <ul className={styles.executionFocusList} aria-label="Minh chứng đã lưu">
          {proofs.map((proof) => (
            <li className={styles.executionFocusItem} key={proof.id}>
              <span className={styles.executionFocusItemTopline}>
                {proofImageUrls[proof.id] && <img src={proofImageUrls[proof.id]} alt={proof.media.originalName ?? 'Ảnh minh chứng'} width="54" height="54" style={{ objectFit: 'cover', borderRadius: 8 }} />}
                <span>{proof.media.originalName ?? 'Ảnh minh chứng'} · {proof.visibility === 'PRIVATE' ? 'Riêng tư' : proof.visibility === 'FRIENDS' ? 'Bạn bè' : 'Công khai'}</span>
              </span>
              <span className={styles.btnGroup}>
                <Button variant="ghost" size="sm" disabled={busy || !executionId} onClick={() => void handleShareProof(proof)}>
                  <Share2 size={13} aria-hidden="true" /> {proof.visibility === 'PRIVATE' ? 'Chia sẻ với bạn bè' : proof.visibility === 'FRIENDS' ? 'Chia sẻ công khai' : 'Chuyển về riêng tư'}
                </Button>
                <Button variant="ghost" size="sm" disabled={busy || !executionId} onClick={() => void handleDeleteProof(proof)}>
                  <Trash2 size={13} aria-hidden="true" /> Xóa
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {actionNotice && <div className={styles.evidenceActionNotice} role="status">{actionNotice}</div>}
      {proofs.length === 0 && items.length === 0 && (
        <p className={styles.evidenceNote}>
          {executionId
            ? 'Ảnh tải lên sẽ được lưu riêng tư và gắn với lượt thực hiện đang chọn.'
            : 'Khi nộp ảnh, hệ thống sẽ tạo lượt thực hiện rồi gắn minh chứng vào lượt đó.'}
        </p>
      )}
    </section>
  )
}
