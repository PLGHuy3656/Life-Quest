import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, X } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { messengerLive } from './liveMessenger'

interface ToastItem {
  id: string
  conversationId: string
  title: string
  preview: string
}

export function IncomingMessageToast() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)
  const conversations = useMessengerStore((s) => s.conversations)
  const selectedMessengerId = useMessengerStore((s) => s.selectedMessengerId)
  const activeFloatingConvId = useMessengerStore((s) => s.activeFloatingConvId)

  const [toast, setToast] = useState<ToastItem | null>(null)
  const seenUnreadRef = useRef<Map<string, number>>(new Map())
  const initializedRef = useRef(false)
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!messengerLive || !userId) {
      seenUnreadRef.current.clear()
      initializedRef.current = false
      setToast(null)
      return
    }

    if (!initializedRef.current) {
      if (conversations.length > 0) {
        for (const c of conversations) {
          seenUnreadRef.current.set(c.id, c.unreadCount || 0)
        }
        initializedRef.current = true
      }
      return
    }

    for (const c of conversations) {
      const prev = seenUnreadRef.current.get(c.id) ?? 0
      const curr = c.unreadCount || 0
      seenUnreadRef.current.set(c.id, curr)

      if (curr > prev) {
        const viewingInMessenger =
          window.location.pathname.startsWith('/messages') && selectedMessengerId === c.id
        const viewingInFloating = activeFloatingConvId === c.id
        if (!viewingInMessenger && !viewingInFloating) {
          const item: ToastItem = {
            id: `${c.id}:${curr}:${c.lastMessagePreview}`,
            conversationId: c.id,
            title: c.title,
            preview: c.lastMessagePreview || 'Bạn có tin nhắn mới',
          }
          setToast(item)
          if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current)
          dismissTimerRef.current = setTimeout(() => setToast(null), 6000)
          break
        }
      }
    }
  }, [conversations, userId, selectedMessengerId, activeFloatingConvId])

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current)
    }
  }, [])

  if (!toast) return null

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="incoming-message-toast"
      style={{
        position: 'fixed',
        top: 76,
        right: 20,
        zIndex: 110,
        width: 310,
        maxWidth: 'calc(100vw - 32px)',
        padding: '12px 14px',
        borderRadius: 16,
        background: '#fffdf9',
        border: '1px solid #f2c9a6',
        boxShadow: '0 14px 36px rgba(22, 50, 74, 0.2)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        cursor: 'pointer',
      }}
      onClick={() => {
        const convId = toast.conversationId
        setToast(null)
        navigate(`/messages?conv=${encodeURIComponent(convId)}`)
      }}
    >
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          background: '#fff3eb',
          color: '#f26b3a',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        <MessageCircle size={17} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#16324a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {toast.title}
        </div>
        <div style={{ fontSize: 12, color: '#475467', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {toast.preview}
        </div>
      </div>
      <button
        type="button"
        aria-label="Đóng thông báo tin nhắn"
        onClick={(e) => {
          e.stopPropagation()
          setToast(null)
        }}
        style={{
          border: 'none',
          background: 'transparent',
          color: '#98a2b3',
          cursor: 'pointer',
          padding: 2,
        }}
      >
        <X size={14} />
      </button>
    </div>
  )
}
