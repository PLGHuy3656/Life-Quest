import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Sparkles, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { goalsApi } from '@/services/api/goalsApi'
import { questsApi } from '@/services/api/questsApi'
import type { PlanLevel } from '@/types/ai'

interface EditableJourneyTask {
  localId: string
  title: string
  description: string
  dueDate: string
}

export interface CreateJourneyQuestModalProps {
  open: boolean
  onClose: () => void
  onCreated?: (goalTitle: string, taskCount: number) => void
}

function addDaysIsoDate(days: number): string {
  const dt = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  return dt.toISOString().slice(0, 10)
}

function makeLocalId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function CreateJourneyQuestModal({
  open,
  onClose,
  onCreated
}: CreateJourneyQuestModalProps) {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'manual' | 'ai'>('manual')
  const [goalTitle, setGoalTitle] = useState('')
  const [goalDescription, setGoalDescription] = useState('')
  const [goalDueDate, setGoalDueDate] = useState(() => addDaysIsoDate(14))
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiDurationDays, setAiDurationDays] = useState<7 | 14 | 30>(14)
  const [aiLevel, setAiLevel] = useState<PlanLevel>('BEGINNER')
  const [generatingAi, setGeneratingAi] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [tasks, setTasks] = useState<EditableJourneyTask[]>([
    { localId: makeLocalId(), title: '', description: '', dueDate: addDaysIsoDate(3) }
  ])

  if (!open) return null

  const handleAddTask = () => {
    setTasks((prev) => [
      ...prev,
      {
        localId: makeLocalId(),
        title: '',
        description: '',
        dueDate: goalDueDate || addDaysIsoDate(7)
      }
    ])
  }

  const handleRemoveTask = (localId: string) => {
    setTasks((prev) => (prev.length > 1 ? prev.filter((t) => t.localId !== localId) : prev))
  }

  const handleUpdateTask = (
    localId: string,
    field: 'title' | 'description' | 'dueDate',
    value: string
  ) => {
    setTasks((prev) => prev.map((t) => (t.localId === localId ? { ...t, [field]: value } : t)))
  }

  const handleGenerateFromAi = async () => {
    const prompt = aiPrompt.trim()
    if (!prompt) {
      setErrorMsg('Hãy nhập mục tiêu để Fox AI đề xuất lộ trình cho bạn.')
      return
    }
    setErrorMsg(null)
    setGeneratingAi(true)
    try {
      const plan = await aiPipelineApi.previewPlan({
        prompt,
        durationDays: aiDurationDays,
        availableMinutesPerDay: 45,
        level: aiLevel
      })
      setGoalTitle(plan.goal?.title || plan.title || prompt)
      setGoalDescription(plan.goal?.description || `Lộ trình ${aiDurationDays} ngày do Fox AI đề xuất.`)
      setGoalDueDate(addDaysIsoDate(aiDurationDays))

      const flatTasks: EditableJourneyTask[] = []
      const milestones = Array.isArray(plan.milestones) ? plan.milestones : []
      milestones.forEach((ms, msIdx) => {
        const msQuests = Array.isArray(ms.quests) ? ms.quests : []
        msQuests.forEach((q, qIdx) => {
          const offsetDays = Math.min(
            aiDurationDays,
            Math.max(1, Math.round(((msIdx * 3 + qIdx + 1) / Math.max(1, milestones.length * 3)) * aiDurationDays))
          )
          flatTasks.push({
            localId: makeLocalId(),
            title: q.title,
            description: q.description || ms.description || '',
            dueDate: addDaysIsoDate(offsetDays)
          })
        })
      })

      if (flatTasks.length > 0) {
        setTasks(flatTasks)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo lộ trình từ Fox AI.')
    } finally {
      setGeneratingAi(false)
    }
  }

  const handleSaveJourney = async () => {
    const trimmedTitle = goalTitle.trim()
    const validTasks = tasks.filter((t) => t.title.trim().length > 0)
    if (!trimmedTitle) {
      setErrorMsg('Vui lòng nhập tên Hành trình.')
      return
    }
    if (validTasks.length === 0) {
      setErrorMsg('Hành trình cần ít nhất 1 nhiệm vụ có tiêu đề.')
      return
    }

    setErrorMsg(null)
    setSaving(true)
    try {
      const startDate = new Date().toISOString()
      const dueDate = new Date(`${goalDueDate}T23:59:59.000Z`).toISOString()
      const createdGoal = await goalsApi.createGoal({
        title: trimmedTitle,
        description: goalDescription.trim() || undefined,
        startDate,
        dueDate
      })

      for (const task of validTasks) {
        const taskDueIso = task.dueDate
          ? new Date(`${task.dueDate}T23:59:59.000Z`).toISOString()
          : dueDate
        await questsApi.createQuest({
          title: task.title.trim(),
          description: task.description.trim() || undefined,
          goalId: createdGoal.id,
          type: 'SIMPLE',
          proofRequirement: 'REQUIRED',
          dueAt: taskDueIso
        })
      }

      await queryClient.invalidateQueries({ queryKey: ['work', 'goals'] })
      await queryClient.invalidateQueries({ queryKey: ['work', 'quests'] })
      await queryClient.invalidateQueries({ queryKey: ['today'] })
      onCreated?.(createdGoal.title, validTasks.length)
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu Quest Hành trình.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạo Quest Hành trình"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(15, 23, 42, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#fffdf9',
          borderRadius: 20,
          border: '1px solid #eadfd2',
          padding: 20,
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#16324a' }}>
              🗺️ Tạo Quest Hành trình
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: 12, color: '#64748b' }}>
              Quest Hành trình không cộng/trừ Streak, nhưng được thưởng thêm khi bạn bè Thích (+0.6%) &amp; Bình luận (+0.06%), tối đa +15%.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              border: '1px solid #e2e8f0',
              background: '#fff',
              borderRadius: 10,
              padding: 6,
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant={mode === 'manual' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setMode('manual')}
          >
            ✍️ Tạo thủ công
          </Button>
          <Button
            variant={mode === 'ai' ? 'primary' : 'subtle'}
            size="sm"
            onClick={() => setMode('ai')}
          >
            <Sparkles size={14} /> Đề xuất lộ trình từ Fox AI
          </Button>
        </div>

        {mode === 'ai' && (
          <div
            style={{
              background: '#fff7ed',
              border: '1px solid #fed7aa',
              borderRadius: 14,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#9a3412' }}>
              🦊 Nhập mục tiêu — Fox AI sẽ đề xuất lộ trình để bạn chỉnh sửa trước khi lưu
            </div>
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ví dụ: Ôn thi TOEIC 750+ trong 14 ngày hoặc Chạy bộ 5km..."
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                border: '1px solid #fdba74',
                fontSize: 13
              }}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <select
                value={aiDurationDays}
                onChange={(e) => setAiDurationDays(Number(e.target.value) as 7 | 14 | 30)}
                style={{ padding: '7px 10px', borderRadius: 10, border: '1px solid #fdba74', fontSize: 12.5 }}
              >
                <option value={7}>7 ngày</option>
                <option value={14}>14 ngày</option>
                <option value={30}>30 ngày</option>
              </select>
              <select
                value={aiLevel}
                onChange={(e) => setAiLevel(e.target.value as PlanLevel)}
                style={{ padding: '7px 10px', borderRadius: 10, border: '1px solid #fdba74', fontSize: 12.5 }}
              >
                <option value="BEGINNER">Cơ bản</option>
                <option value="INTERMEDIATE">Trung cấp</option>
                <option value="ADVANCED">Nâng cao</option>
              </select>
              <Button
                variant="primary"
                size="sm"
                disabled={generatingAi}
                onClick={() => void handleGenerateFromAi()}
              >
                <Sparkles size={14} /> {generatingAi ? 'Fox AI đang lập lộ trình...' : 'Đề xuất lộ trình'}
              </Button>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
          <input
            type="text"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Tên Hành trình (ví dụ: Hành trình Học TypeScript nâng cao)"
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              fontSize: 13
            }}
          />
          <input
            type="date"
            value={goalDueDate}
            onChange={(e) => setGoalDueDate(e.target.value)}
            aria-label="Hạn chót hành trình"
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              fontSize: 13
            }}
          />
        </div>

        <textarea
          value={goalDescription}
          onChange={(e) => setGoalDescription(e.target.value)}
          placeholder="Mô tả ngắn về hành trình (tùy chọn)..."
          rows={2}
          style={{
            padding: '9px 12px',
            borderRadius: 10,
            border: '1px solid #cbd5e1',
            fontSize: 13,
            resize: 'vertical'
          }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 13.5, color: '#1e293b' }}>
            Danh sách nhiệm vụ trong Hành trình ({tasks.length})
          </strong>
          <Button variant="subtle" size="sm" onClick={handleAddTask}>
            <Plus size={14} /> Thêm nhiệm vụ
          </Button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tasks.map((task, idx) => (
            <div
              key={task.localId}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 10,
                background: '#fff',
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b', minWidth: 22 }}>
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={task.title}
                  onChange={(e) => handleUpdateTask(task.localId, 'title', e.target.value)}
                  placeholder="Tiêu đề nhiệm vụ..."
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    fontSize: 13
                  }}
                />
                <input
                  type="date"
                  value={task.dueDate}
                  onChange={(e) => handleUpdateTask(task.localId, 'dueDate', e.target.value)}
                  style={{
                    padding: '7px 8px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    fontSize: 12
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveTask(task.localId)}
                  disabled={tasks.length <= 1}
                  title="Xóa nhiệm vụ"
                  style={{
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    borderRadius: 8,
                    padding: 6,
                    cursor: tasks.length <= 1 ? 'not-allowed' : 'pointer',
                    opacity: tasks.length <= 1 ? 0.5 : 1
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <input
                type="text"
                value={task.description}
                onChange={(e) => handleUpdateTask(task.localId, 'description', e.target.value)}
                placeholder="Mô tả chi tiết (tùy chọn)..."
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid #e2e8f0',
                  fontSize: 12
                }}
              />
            </div>
          ))}
        </div>

        {errorMsg && (
          <div style={{ fontSize: 12.5, color: '#b91c1c', fontWeight: 600 }}>{errorMsg}</div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={saving}
            onClick={() => void handleSaveJourney()}
          >
            {saving ? 'Đang lưu...' : 'Lưu Hành trình & Nhiệm vụ'}
          </Button>
        </div>
      </div>
    </div>
  )
}
