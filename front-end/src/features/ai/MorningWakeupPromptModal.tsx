import { useEffect } from 'react'

export interface MorningWakeupPromptModalProps {
  open: boolean
  taskTitle: string
  wakeTime: string
  onConfirm: () => void
  onDecline: () => void
}

/** Quick Fox popup: "Có cần Cáo kêu dậy không?" for tasks scheduled 05:00–09:00. */
export function MorningWakeupPromptModal({
  open,
  taskTitle,
  wakeTime,
  onConfirm,
  onDecline
}: MorningWakeupPromptModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDecline()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onDecline])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cáo kêu dậy"
      data-testid="morning-wakeup-prompt"
      onClick={onDecline}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, 100%)',
          background: '#fffaf4',
          borderRadius: 20,
          padding: 20,
          boxShadow: '0 20px 48px rgba(15,23,42,0.28)',
          border: '1px solid #f1dfc9'
        }}
      >
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#182640' }}>
          🦊 Bạn vừa tạo nhiệm vụ <strong>{taskTitle}</strong> lúc <strong>{wakeTime}</strong> sáng —
          Có cần Cáo kêu dậy không?
        </p>
        <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onConfirm}
            data-testid="morning-wakeup-confirm"
            style={{
              flex: 1,
              minWidth: 160,
              border: 'none',
              background: '#f26733',
              color: '#fff',
              borderRadius: 12,
              padding: '10px 14px',
              fontWeight: 700,
              fontSize: 13.5,
              cursor: 'pointer'
            }}
          >
            ⏰ Có, kêu mình dậy!
          </button>
          <button
            type="button"
            onClick={onDecline}
            data-testid="morning-wakeup-decline"
            style={{
              border: '1px solid #e2d8c8',
              background: '#fff',
              color: '#475569',
              borderRadius: 12,
              padding: '10px 14px',
              fontWeight: 600,
              fontSize: 13.5,
              cursor: 'pointer'
            }}
          >
            Không cần đâu
          </button>
        </div>
      </div>
    </div>
  )
}
