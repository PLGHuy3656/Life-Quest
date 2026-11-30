import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckSquare, MessageSquare, Mic, MicOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { useCreateQuestMutation } from '@/hooks/useDashboardData'
import { useCompanion } from '@/features/mascot/CompanionProvider'
import { useAuthStore } from '@/stores/authStore'
import { useFocusOverlay } from '@/stores/uiStore'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { extractTimeFromText, maybePromptMorningWakeup } from '@/services/notifications/morningWakeupPrompt'
import styles from './VoiceAssistantSheet.module.css'

export interface VoiceAssistantSheetProps {
  open: boolean
  onClose: () => void
}

const PHASE_LABELS: Record<string, string> = {
  idle: 'Sẵn sàng',
  listening: 'Đang lắng nghe (voice_listening_loop)',
  processing: 'Đang suy nghĩ (voice_processing)',
  suggesting: 'Đề xuất nhiệm vụ (task_suggestion)',
  notebook_open: 'Mở sổ tay (task_notebook_open)',
  writing: 'Đang ghi chú (task_notebook_write)',
  confirmed: 'Đã xác nhận (task_notebook_confirm)',
  retry: 'Thử lại (voice_retry)',
  cancelled: 'Đã hủy',
  permission_denied: 'Từ chối quyền micro'
}

type VoiceMode = 'chat' | 'task'

interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: unknown) => void) | null
  onerror: ((event: unknown) => void) | null
  onend: (() => void) | null
}

export function VoiceAssistantSheet({ open, onClose }: VoiceAssistantSheetProps) {
  useFocusOverlay('voice-assistant-sheet', open)

  const companion = useCompanion()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const createQuest = useCreateQuestMutation()

  const [mode, setMode] = useState<VoiceMode>('task')
  const [draftTitle, setDraftTitle] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [foxReply, setFoxReply] = useState<string | null>(null)
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [feedback, setFeedback] = useState<{ ok?: string; err?: string }>({})

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)

  const hasSpeechApi =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).webkitSpeechRecognition)

  // Cleanup speech & recognition on close
  useEffect(() => {
    if (!open) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore
        }
      }
      setIsListening(false)
    }
  }, [open])

  const startListening = () => {
    setFeedback({})

    if (!hasSpeechApi) {
      // Fallback for environments without Web Speech API
      companion.dispatchVoiceEvent('VOICE_LISTEN_STARTED')
      companion.dispatchVoiceEvent('VOICE_LISTENING')
      setFeedback({
        ok: 'Đã vào chế độ lắng nghe (Môi trường hiện tại không có Web Speech API, hãy dùng các phím Gate I hoặc nhập chữ).'
      })
      return
    }

    try {
      const SpeechRecognitionConstructor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition

      if (!SpeechRecognitionConstructor) return

      const recognition = new SpeechRecognitionConstructor()
      recognition.continuous = false
      recognition.interimResults = true
      recognition.lang = 'vi-VN'

      recognition.onresult = (event: unknown) => {
        const results = (event as { results: Array<Array<{ transcript: string }>> }).results
        let currentText = ''
        for (let i = 0; i < results.length; i++) {
          currentText += results[i][0].transcript
        }
        setTranscript(currentText)

        if (mode === 'task') {
          setDraftTitle(currentText)
        } else {
          setChatInput(currentText)
        }
      }

      recognition.onerror = () => {
        setIsListening(false)
        companion.dispatchVoiceEvent('VOICE_RETRY_REQUESTED')
        setFeedback({ err: 'Không nhận diện được giọng nói hoặc micro bị ngắt. Hãy thử lại!' })
      }

      recognition.onend = () => {
        setIsListening(false)
        companion.dispatchVoiceEvent('VOICE_PROCESSING')
      }

      recognitionRef.current = recognition
      recognition.start()
      setIsListening(true)
      companion.dispatchVoiceEvent('VOICE_LISTEN_STARTED')
      companion.dispatchVoiceEvent('VOICE_LISTENING')
    } catch (e) {
      setIsListening(false)
      companion.dispatchVoiceEvent('VOICE_PERMISSION_DENIED')
      setFeedback({ err: 'Không thể khởi động micro: ' + (e instanceof Error ? e.message : String(e)) })
    }
  }

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
    }
    setIsListening(false)
  }

  const toggleListening = () => {
    if (isListening) {
      stopListening()
    } else {
      startListening()
    }
  }

  const handleRequestMicCheck = async () => {
    setFeedback({})
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      companion.dispatchVoiceEvent('VOICE_PERMISSION_DENIED')
      setFeedback({
        err: 'Trình duyệt không hỗ trợ ghi âm hoặc dịch vụ ASR chưa khả dụng.'
      })
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((t) => t.stop())
      companion.dispatchVoiceEvent('VOICE_LISTEN_STARTED')
      setFeedback({
        ok: 'Đã cấp quyền micro thành công! Bạn có thể bấm nút Micro để nói tiếng Việt.'
      })
    } catch {
      companion.dispatchVoiceEvent('VOICE_PERMISSION_DENIED')
      setFeedback({ err: 'Quyền truy cập micro bị từ chối (VOICE_PERMISSION_DENIED).' })
    }
  }

  const handleSendChatToFox = async (e?: FormEvent) => {
    if (e) e.preventDefault()
    const query = (chatInput || transcript).trim()
    if (!query) return

    setIsAiLoading(true)
    setFeedback({})
    companion.dispatchVoiceEvent('VOICE_PROCESSING')

    try {
      const res = await aiPipelineApi.chatWithFoxAssistant({ message: query })
      const reply = res.reply || 'Cáo đã nghe bạn rồi nè!'
      setFoxReply(reply)
      companion.dispatchVoiceEvent('TASK_SUGGESTION_READY')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối với Cáo.'
      setFoxReply('Xin lỗi bạn, Cáo đang bận một chút: ' + msg)
    } finally {
      setIsAiLoading(false)
    }
  }

  const handleConfirmRealTask = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback({})
    const title = draftTitle.trim()
    if (title.length < 3) {
      companion.dispatchVoiceEvent('VOICE_RETRY_REQUESTED')
      setFeedback({ err: 'Tên nhiệm vụ cần ít nhất 3 ký tự trước khi xác nhận.' })
      return
    }

    // Strict Gate I contract: TASK_CREATED / task_notebook_confirm ONLY fires after real Backend success.
    companion.dispatchVoiceEvent('TASK_WRITING')
    try {
      const created = await createQuest.mutateAsync({ title, type: 'SIMPLE' })
      companion.dispatchVoiceEvent('TASK_CREATED', { title })
      
      // Auto-detect 5:00 - 9:00 morning alarm prompt from task title (e.g. "Chạy bộ 6h")
      const extractedTime = extractTimeFromText(title)
      if (extractedTime) {
        maybePromptMorningWakeup({
          taskTitle: title,
          time: extractedTime,
          questId: created?.id
        })
      }

      setDraftTitle('')
      setTranscript('')
      setFeedback({
        ok: 'Đã lưu nhiệm vụ thật qua POST /api/v1/quests và phát sự kiện TASK_CREATED!'
      })
    } catch (err) {
      companion.dispatchVoiceEvent('VOICE_RETRY_REQUESTED')
      setFeedback({
        err:
          err instanceof Error
            ? err.message
            : 'Không thể lưu nhiệm vụ lên Backend (không phát TASK_CREATED).'
      })
    }
  }

  return (
    <Sheet
      open={open}
      title="Trợ lý Giọng nói Fox V2 (STT)"
      subtitle="Nhận dạng giọng nói tiếng Việt • Tạo nhiệm vụ thật"
      onClose={() => {
        stopListening()
        companion.dispatchVoiceEvent('VOICE_CANCELLED')
        onClose()
      }}
    >
      <div className={styles.stack}>
        {/* Gate I & ASR Status Banner */}
        <div className={styles.banner}>
          <strong>DEMO / ASR UNAVAILABLE:</strong>{' '}
          {hasSpeechApi
            ? 'Trình duyệt có hỗ trợ Web Speech API tiếng Việt (STT & TTS 2 chiều). Bạn có thể nói trực tiếp hoặc dùng điều khiển Gate I.'
            : 'Backend chưa tích hợp dịch vụ nhận dạng giọng nói (ASR/AI) đám mây; sử dụng Web Speech API trình duyệt hoặc mô phỏng Gate I.'}
        </div>

        {/* Phase Bar */}
        <div className={styles.phaseBar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Trạng thái Fox V2:</span>
            <Chip tone="accent" className="lq-voice-phase">
              {PHASE_LABELS[companion.voicePhase] ?? companion.voicePhase}
            </Chip>
          </div>
        </div>

        {/* Mode Selector */}
        <div className={styles.modeTabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'task'}
            className={`${styles.modeTab} ${mode === 'task' ? styles.modeTabActive : ''}`}
            onClick={() => setMode('task')}
          >
            <CheckSquare size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 6 }} />
            Tạo nhiệm vụ bằng giọng nói
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'chat'}
            className={`${styles.modeTab} ${mode === 'chat' ? styles.modeTabActive : ''}`}
            onClick={() => setMode('chat')}
          >
            <MessageSquare size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 6 }} />
            Hỏi &amp; Trò chuyện với Cáo
          </button>
        </div>

        {/* Big Microphone Recording Control */}
        <div className={styles.micBox}>
          <button
            type="button"
            className={`${styles.micButton} ${isListening ? styles.micButtonListening : ''}`}
            onClick={toggleListening}
            aria-label={isListening ? 'Dừng lắng nghe' : 'Bắt đầu nói tiếng Việt'}
          >
            {isListening ? <MicOff size={28} /> : <Mic size={28} />}
          </button>
          <span style={{ fontSize: 13, fontWeight: 600, color: isListening ? 'var(--lq-danger)' : 'var(--lq-ink-secondary)' }}>
            {isListening ? '🎙️ Đang lắng nghe bạn nói... (Bấm để dừng)' : '🎙️ Bấm để nói tiếng Việt với Cáo'}
          </span>
          {transcript && (
            <div className={styles.liveTranscript}>
              &ldquo;{transcript}&rdquo;
            </div>
          )}
        </div>

        {/* Chat Mode Details */}
        {mode === 'chat' && (
          <form className={styles.stack} onSubmit={handleSendChatToFox}>
            <div className={styles.field}>
              <label htmlFor="voice-chat-input" className={styles.label}>
                Lời nhắn gửi Cáo
              </label>
              <input
                id="voice-chat-input"
                className={styles.input}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nói hoặc gõ điều bạn muốn hỏi Cáo..."
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button type="submit" variant="primary" disabled={isAiLoading || !chatInput.trim()}>
                {isAiLoading ? 'Cáo đang suy nghĩ...' : 'Gửi Cáo'}
              </Button>
            </div>

            {foxReply && (
              <div className={styles.chatReplyBox}>
                <div className={styles.chatReplyHeader}>
                  <span>🦊 Cáo trả lời:</span>
                </div>
                <div style={{ fontSize: 14, color: 'var(--lq-ink)', lineHeight: 1.5 }}>
                  {foxReply}
                </div>
              </div>
            )}
          </form>
        )}

        {/* Task Mode Details & Gate I Task Creation Form */}
        {mode === 'task' && (
          <form className={styles.stack} onSubmit={handleConfirmRealTask}>
            <div className={styles.field}>
              <label htmlFor="voice-task-title" className={styles.label}>
                Xác nhận tạo nhiệm vụ thật (kích hoạt TASK_CREATED)
              </label>
              <input
                id="voice-task-title"
                className={styles.input}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Nhập tên nhiệm vụ (tối thiểu 3 ký tự, ví dụ: Chạy bộ lúc 6h sáng)..."
                maxLength={100}
              />
            </div>

            {!isAuthenticated && (
              <p style={{ fontSize: 12, color: 'var(--lq-ink-secondary)' }}>
                Chưa đăng nhập Backend: nhấn xác nhận sẽ trả về <code>AUTHENTICATION_REQUIRED</code>{' '}
                và phát <code>VOICE_RETRY_REQUESTED</code> (tuyệt đối không phát{' '}
                <code>TASK_CREATED</code> giả).
              </p>
            )}

            {feedback.err && (
              <div className={styles.errorBox} role="alert">
                {feedback.err}
              </div>
            )}
            {feedback.ok && (
              <div className={styles.successBox} role="status">
                {feedback.ok}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button type="submit" variant="accent" disabled={createQuest.isPending}>
                {createQuest.isPending ? 'Đang gửi...' : 'Xác nhận & Lưu (LIVE)'}
              </Button>
            </div>
          </form>
        )}

        {/* Gate I Simulation Controls for Tests and Fallback */}
        <div style={{ marginTop: 12, borderTop: '1px dashed var(--lq-border)', paddingTop: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--lq-ink-secondary)', marginBottom: 8 }}>
            Phím điều khiển mô phỏng sự kiện Gate I:
          </div>
          <div className={styles.controls} aria-label="Điều khiển trình diễn trạng thái Gate I">
            <Button variant="primary" size="sm" onClick={handleRequestMicCheck}>
              Xin quyền Micro
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => companion.dispatchVoiceEvent('VOICE_LISTENING')}
            >
              Lắng nghe
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => companion.dispatchVoiceEvent('VOICE_PROCESSING')}
            >
              Suy nghĩ
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => companion.dispatchVoiceEvent('TASK_SUGGESTION_READY')}
            >
              Đề xuất
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => companion.dispatchVoiceEvent('TASK_NOTEBOOK_OPEN')}
            >
              Mở sổ tay
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => companion.dispatchVoiceEvent('VOICE_RETRY_REQUESTED')}
            >
              Thử lại
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => companion.dispatchVoiceEvent('VOICE_CANCELLED')}
            >
              Hủy
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
