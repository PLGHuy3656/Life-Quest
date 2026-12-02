import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { FoxAiStudioWorkspace } from './FoxAiStudioWorkspace'
import styles from './FoxAiStudioOverlay.module.css'

export interface FoxAiStudioOverlayProps {
  open: boolean
  onClose: () => void
}

export function FoxAiStudioOverlay({ open, onClose }: FoxAiStudioOverlayProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prevActive = document.activeElement as HTMLElement | null
    dialogRef.current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      prevActive?.focus?.()
    }
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className={styles.backdrop}
      data-testid="fox-ai-studio-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Fox AI Studio"
        tabIndex={-1}
        className={styles.dialog}
        data-testid="fox-ai-studio-overlay"
      >
        <FoxAiStudioWorkspace mode="overlay" onClose={onClose} />
      </div>
    </div>,
    document.body
  )
}
