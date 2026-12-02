import { useEffect, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Camera, X } from 'lucide-react'
import { SavedProofPhoto } from '@/features/work/ProofPhotoForm'
import { mediaApi, type ExecutionPhotoRef } from '@/services/api/mediaApi'
import { useAuthStore } from '@/stores/authStore'
import type { QuestExecution } from '@/types/domain'
import { formatBusinessDate } from '@/utils/date'
import styles from './CalendarPage.module.css'

export function CalendarDayProofs({ executions, date }: { executions: QuestExecution[]; date: string }) {
  const userId = useAuthStore((state) => state.user?.id)
  const [previewItem, setPreviewItem] = useState<ExecutionPhotoRef | null>(null)

  useEffect(() => {
    if (!previewItem) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewItem(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [previewItem])
  const today = formatBusinessDate(new Date())
  const isToday = date === today
  const formattedDate = `${date.slice(8)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
  const headingText = isToday ? 'Ảnh minh chứng hôm nay' : `Ảnh minh chứng ngày ${formattedDate}`

  const candidates = executions.filter((execution) =>
    execution.userId === userId && execution.status === 'COMPLETED' &&
    [execution.completedAt, execution.scheduledAt, execution.startedAt].some(
      (timestamp) => timestamp && formatBusinessDate(new Date(timestamp)) === date
    )
  )
  const results = useQueries({
    queries: candidates.map(({ id }) => ({
      queryKey: ['execution-photos', userId, id],
      queryFn: () => mediaApi.proofs(id),
    })),
  })
  const photos = results.flatMap(({ data }) => data?.filter(
    (photo) => photo.businessDate === date && photo.status === 'COMPLETED' && photo.url
  ) ?? [])
  if (!photos.length) return null

  return (
    <section className={styles.dayProofs} aria-label={headingText} data-testid="calendar-day-proofs">
      <div className={styles.dayProofsHeader}>
        <Camera size={15} aria-hidden="true" />
        <h2>{headingText}</h2>
      </div>
      <ul>
        {photos.map((photo) => {
          const timeLabel = photo.completedAt
            ? new Date(photo.completedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
            : null
          return (
            <li key={photo.mediaId} className={styles.dayProofCard}>
              <button
                type="button"
                className={styles.dayProofThumbBtn}
                onClick={() => setPreviewItem(photo)}
                aria-label={`Xem lớn ảnh minh chứng ${photo.taskTitle}`}
              >
                <span className={styles.dayProofThumbWrap}>
                  <SavedProofPhoto pointer={photo.url} className={styles.dayProofThumbImg} />
                </span>
              </button>
              <div className={styles.dayProofMeta}>
                <span className={styles.dayProofBadge}>
                  {photo.isHabit ? 'Thói quen' : 'Nhiệm vụ'}
                </span>
                <strong className={styles.dayProofTitle}>{photo.taskTitle}</strong>
                {timeLabel && <span className={styles.dayProofTime}>{timeLabel}</span>}
              </div>
            </li>
          )
        })}
      </ul>

      {previewItem && (
        <div
          className={styles.dayProofLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={`Xem ảnh minh chứng: ${previewItem.taskTitle}`}
          onClick={() => setPreviewItem(null)}
        >
          <div className={styles.dayProofLightboxCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.dayProofLightboxHead}>
              <strong>{previewItem.taskTitle}</strong>
              <button type="button" onClick={() => setPreviewItem(null)} aria-label="Đóng xem ảnh">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className={styles.dayProofLightboxBody}>
              <SavedProofPhoto
                pointer={previewItem.url}
                alt={`Ảnh minh chứng ${previewItem.taskTitle}`}
                className={styles.dayProofLightboxImg}
                fullSize
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
