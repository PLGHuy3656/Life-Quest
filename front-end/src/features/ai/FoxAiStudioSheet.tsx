import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  RefreshCw,
  Sparkles,
  Trash2,
  Users,
  Wand2
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { aiPlansApi } from '@/services/api/aiPlansApi'
import { goalsApi } from '@/services/api/goalsApi'
import { questsApi } from '@/services/api/questsApi'
import { applyMockAiPlanToPreview } from '@/services/repositories/previewWorkState'
import { useAuthStore } from '@/stores/authStore'
import type { GeneratedAiPlanPayload, PlanLevel } from '@/types/ai'
import { addDaysLocal, getTodayLocalDate } from '@/utils/date'
import { SocialMemoriesPanel } from './SocialMemoriesPanel'
import styles from './FoxAiStudioSheet.module.css'

export interface FoxAiStudioSheetProps {
  open: boolean
  onClose: () => void
}

type StudioTab = 'plans' | 'group-chat'

const QUICK_PLAN_PRESETS = [
  { label: 'IELTS 6.5 (30 ngày)', prompt: 'Chinh phục IELTS 6.5 toàn diện 4 kỹ năng', days: 30, mins: 60 },
  { label: 'Chạy bộ 5km (14 ngày)', prompt: 'Chạy bộ 5km đều đặn mỗi sáng', days: 14, mins: 30 },
  { label: 'Đồ án React + Node (21 ngày)', prompt: 'Hoàn thiện đồ án web React TypeScript và Node.js', days: 21, mins: 90 },
  { label: 'Đọc sách mỗi ngày (7 ngày)', prompt: 'Duy trì thói quen đọc sách và tóm tắt ý chính mỗi ngày', days: 7, mins: 25 }
]

export function FoxAiStudioSheet({ open, onClose }: FoxAiStudioSheetProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const companion = useOptionalCompanion()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const user = useAuthStore((s) => s.user)

  const [tab, setTab] = useState<StudioTab>('plans')

  // --- Tab 1: Lập kế hoạch Quest ---
  const [prompt, setPrompt] = useState('')
  const [durationDays, setDurationDays] = useState(14)
  const [availableMinutesPerDay, setAvailableMinutesPerDay] = useState(45)
  const [level, setLevel] = useState<PlanLevel>('BEGINNER')
  const [feedbackInput, setFeedbackInput] = useState('')

  const [activePlanId, setActivePlanId] = useState<string | null>(null)
  const [draftPlan, setDraftPlan] = useState<GeneratedAiPlanPayload | null>(null)
  const [planBusy, setPlanBusy] = useState(false)
  const [savedToQuests, setSavedToQuests] = useState(false)
  const [planNotice, setPlanNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const handleGeneratePlan = async (e: FormEvent) => {
    e.preventDefault()
    const cleanPrompt = prompt.trim()
    if (cleanPrompt.length < 3) {
      setPlanNotice({ kind: 'err', text: 'Mục tiêu cần tối thiểu 3 ký tự.' })
      return
    }

    setPlanBusy(true)
    setPlanNotice(null)
    setSavedToQuests(false)
    try {
      if (isAuthenticated) {
        const record = await aiPlansApi.generatePlan({
          prompt: cleanPrompt,
          durationDays,
          availableMinutesPerDay,
          level
        })
        setActivePlanId(record.id)
        setDraftPlan(record.generatedPlan)
        setPlanNotice({
          kind: 'ok',
          text: 'Đã tạo lộ trình gợi ý! Bạn có thể chỉnh sửa nhanh tên cột mốc/nhiệm vụ trước khi lưu vào mục Quest.'
        })
      } else {
        const preview = await aiPipelineApi.previewPlan({
          prompt: cleanPrompt,
          durationDays,
          availableMinutesPerDay,
          level
        })
        setActivePlanId(null)
        setDraftPlan(preview)
        setPlanNotice({
          kind: 'ok',
          text: 'Đã tạo bản xem trước lộ trình! Sửa nhanh tên nhiệm vụ nếu cần rồi bấm Lưu vào mục Quest.'
        })
      }

      try {
        const dlg = await aiPipelineApi.requestMascotDialogue({
          event: 'PLAN_GENERATED',
          userName: user?.username
        })
        foxDialogueBus.emitCustomBubble({ text: dlg.text, emotion: dlg.emotion })
      } catch {
        // Non-blocking mascot UX
      }
    } catch (err) {
      setPlanNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể tạo lộ trình lúc này.'
      })
    } finally {
      setPlanBusy(false)
    }
  }

  const handleRegeneratePlan = async () => {
    if (!draftPlan) return
    setPlanBusy(true)
    setPlanNotice(null)
    try {
      if (isAuthenticated && activePlanId) {
        const updated = await aiPlansApi.regeneratePlan(activePlanId, feedbackInput.trim())
        setDraftPlan(updated.generatedPlan)
        setPlanNotice({ kind: 'ok', text: 'Đã điều chỉnh lại lộ trình theo góp ý của bạn.' })
      } else {
        const preview = await aiPipelineApi.previewPlan({
          prompt: prompt.trim() || draftPlan.goal.title,
          durationDays,
          availableMinutesPerDay,
          level,
          feedback: feedbackInput.trim()
        })
        setDraftPlan(preview)
        setPlanNotice({ kind: 'ok', text: 'Đã điều chỉnh lại lộ trình theo góp ý của bạn.' })
      }
      setFeedbackInput('')
    } catch (err) {
      setPlanNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể tạo lại lộ trình.'
      })
    } finally {
      setPlanBusy(false)
    }
  }

  const handleApplyPlan = async () => {
    if (!draftPlan) return
    if (!isAuthenticated) {
      const applied = applyMockAiPlanToPreview(draftPlan)
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['work'] })
      foxDialogueBus.emitCustomBubble({
        text: `Fox vừa thêm "${draftPlan.goal.title}" (${applied.questCount} nhiệm vụ) vào mục Quest rồi nè!`,
        emotion: 'happy'
      })
      setPlanNotice({
        kind: 'ok',
        text: `Đã lưu ${applied.questCount} nhiệm vụ vào mục Quest (chế độ xem trước).`
      })
      setSavedToQuests(true)
      setDraftPlan(null)
      setActivePlanId(null)
      return
    }

    setPlanBusy(true)
    setPlanNotice(null)
    try {
      const todayStr = getTodayLocalDate()
      const totalDays = Math.max(1, draftPlan.timeframeDays || durationDays || 14)
      const dueStr = addDaysLocal(todayStr, totalDays)

      const createdGoal = await goalsApi.createGoal({
        title: draftPlan.goal.title,
        description: draftPlan.goal.description || undefined,
        startDate: new Date(`${todayStr}T00:00:00`).toISOString(),
        dueDate: new Date(`${dueStr}T23:59:59`).toISOString()
      })

      let createdQuestCount = 0
      for (const milestone of draftPlan.milestones) {
        for (const q of milestone.quests) {
          await questsApi.createQuest({
            title: q.title,
            description: q.description ? `${milestone.title} — ${q.description}` : milestone.title,
            goalId: createdGoal.id,
            type: q.type || 'FOCUS',
            priority: q.priority || 2,
            estimatedDurationSeconds: q.estimatedDurationSeconds || 1800
          })
          createdQuestCount += 1
        }
      }

      if (activePlanId) {
        aiPlansApi.discardPlan(activePlanId).catch(() => {})
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['work'] }),
        queryClient.invalidateQueries({ queryKey: ['quests'] }),
        queryClient.invalidateQueries({ queryKey: ['goals'] })
      ])
      companion?.publish('TASK_CREATED', { title: draftPlan.goal.title } as never)
      foxDialogueBus.emitCustomBubble({
        text: `Tuyệt vời! Fox đã lưu mục tiêu "${draftPlan.goal.title}" và ${createdQuestCount} nhiệm vụ thẳng vào mục Quest rồi!`,
        emotion: 'happy'
      })
      setPlanNotice({
        kind: 'ok',
        text: `Đã lưu thành công "${draftPlan.goal.title}" với ${createdQuestCount} nhiệm vụ vào mục Quest!`
      })
      setSavedToQuests(true)
      setDraftPlan(null)
      setActivePlanId(null)
    } catch (err) {
      setPlanNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu lộ trình vào mục Quest.'
      })
    } finally {
      setPlanBusy(false)
    }
  }

  const handleDiscardPlan = async () => {
    if (isAuthenticated && activePlanId) {
      setPlanBusy(true)
      try {
        await aiPlansApi.discardPlan(activePlanId)
      } catch {
        // Clear local draft cleanly
      } finally {
        setPlanBusy(false)
      }
    }
    setDraftPlan(null)
    setActivePlanId(null)
    setPlanNotice({ kind: 'ok', text: 'Đã hủy bản nháp kế hoạch.' })
  }

  const updateMilestoneTitle = (mIdx: number, nextTitle: string) => {
    setDraftPlan((prev) => {
      if (!prev) return prev
      const milestones = prev.milestones.map((m, i) =>
        i === mIdx ? { ...m, title: nextTitle } : m
      )
      return { ...prev, milestones }
    })
  }

  const updateQuestTitle = (mIdx: number, qIdx: number, nextTitle: string) => {
    setDraftPlan((prev) => {
      if (!prev) return prev
      const milestones = prev.milestones.map((m, i) =>
        i === mIdx
          ? {
              ...m,
              quests: m.quests.map((q, j) => (j === qIdx ? { ...q, title: nextTitle } : q))
            }
          : m
      )
      return { ...prev, milestones }
    })
  }

  return (
    <Sheet
      open={open}
      title="Fox Support"
      subtitle="Lập kế hoạch Quest & Không gian Social"
      onClose={onClose}
    >
      <div className={styles.stack} data-testid="fox-ai-studio-sheet">
        <div className={styles.tabBar} role="tablist" aria-label="Chức năng Fox Support">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'plans'}
            className={`${styles.tabBtn} ${tab === 'plans' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setTab('plans')}
            data-testid="ai-tab-plans"
          >
            <Wand2 size={12} aria-hidden="true" />
            <span>Lập kế hoạch</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'group-chat'}
            className={`${styles.tabBtn} ${tab === 'group-chat' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setTab('group-chat')}
            data-testid="ai-tab-group-chat"
          >
            <Users size={12} aria-hidden="true" />
            <span>Social &amp; Nhóm</span>
          </button>
        </div>

        {/* TAB 1: LẬP KẾ HOẠCH QUEST */}
        {tab === 'plans' && (
          <div className={styles.stack}>
            <form className={styles.form} onSubmit={handleGeneratePlan}>
              <div className={styles.presetsRow}>
                {QUICK_PLAN_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={styles.presetChip}
                    onClick={() => {
                      setPrompt(p.prompt)
                      setDurationDays(p.days)
                      setAvailableMinutesPerDay(p.mins)
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className={styles.field}>
                <label htmlFor="ai-plan-prompt" className={styles.label}>
                  Mục tiêu bạn muốn chinh phục
                </label>
                <textarea
                  id="ai-plan-prompt"
                  className={styles.textarea}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ví dụ: Luyện thuật toán phỏng vấn và hoàn thành 2 dự án React trong 30 ngày..."
                  data-testid="ai-plan-prompt-input"
                />
              </div>

              <div className={styles.gridRow}>
                <div className={styles.field}>
                  <label htmlFor="ai-plan-days" className={styles.label}>
                    Số ngày
                  </label>
                  <input
                    id="ai-plan-days"
                    type="number"
                    min={1}
                    max={365}
                    className={styles.input}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value) || 14)}
                    data-testid="ai-plan-days-input"
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="ai-plan-mins" className={styles.label}>
                    Phút / ngày
                  </label>
                  <input
                    id="ai-plan-mins"
                    type="number"
                    min={5}
                    max={480}
                    className={styles.input}
                    value={availableMinutesPerDay}
                    onChange={(e) => setAvailableMinutesPerDay(Number(e.target.value) || 30)}
                    data-testid="ai-plan-mins-input"
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="ai-plan-level" className={styles.label}>
                    Trình độ
                  </label>
                  <select
                    id="ai-plan-level"
                    className={styles.select}
                    value={level}
                    onChange={(e) => setLevel(e.target.value as PlanLevel)}
                  >
                    <option value="BEGINNER">Cơ bản</option>
                    <option value="INTERMEDIATE">Trung cấp</option>
                    <option value="ADVANCED">Nâng cao</option>
                  </select>
                </div>
              </div>

              <div className={styles.actionsRow}>
                <Button type="submit" variant="accent" disabled={planBusy} data-testid="ai-plan-generate-btn">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{planBusy ? 'Đang tạo lộ trình...' : '✨ Tạo lộ trình Quest'}</span>
                </Button>
              </div>
            </form>

            {planNotice && (
              <div className={planNotice.kind === 'err' ? styles.errBox : styles.okBox} role="status">
                <div>{planNotice.text}</div>
                {savedToQuests && (
                  <div style={{ marginTop: 8 }}>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        onClose()
                        navigate('/work/quests')
                      }}
                      data-testid="ai-plan-goto-quests-btn"
                    >
                      <span>Đi tới mục Quest</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            {draftPlan && (
              <div className={styles.draftCard} data-testid="ai-plan-draft-card">
                <div className={styles.draftHeader}>
                  <div>
                    <h4 className={styles.draftTitle}>{draftPlan.goal.title}</h4>
                    <p className={styles.draftSub}>
                      {draftPlan.category} · {draftPlan.timeframeDays} ngày · {draftPlan.dailyAvailableMinutes}p/ngày
                    </p>
                  </div>
                  <Chip tone="accent">Bản nháp</Chip>
                </div>

                {draftPlan.milestones.map((m, mIdx) => (
                  <div key={`${m.position}-${mIdx}`} className={styles.milestoneBlock}>
                    <input
                      aria-label={`Tên cột mốc ${mIdx + 1}`}
                      className={styles.milestoneTitleInput}
                      value={m.title}
                      onChange={(e) => updateMilestoneTitle(mIdx, e.target.value)}
                    />
                    {m.quests.map((q, qIdx) => (
                      <div key={qIdx} className={styles.questRow}>
                        <input
                          aria-label={`Nhiệm vụ ${mIdx + 1}.${qIdx + 1}`}
                          className={styles.questTitleInput}
                          value={q.title}
                          onChange={(e) => updateQuestTitle(mIdx, qIdx, e.target.value)}
                          data-testid={`ai-draft-quest-${mIdx}-${qIdx}`}
                        />
                        <span className={styles.questMeta}>
                          {Math.round(q.estimatedDurationSeconds / 60)}p · {q.scheduleSuggestion?.timeOfDay ?? 'Linh hoạt'}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}

                <div className={styles.intentRow}>
                  <input
                    className={styles.input}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Góp ý điều chỉnh (vd: làm nhẹ hơn, dời sang buổi sáng)..."
                  />
                  <Button size="sm" variant="subtle" disabled={planBusy} onClick={handleRegeneratePlan}>
                    <RefreshCw size={13} aria-hidden="true" />
                    <span>Tạo lại</span>
                  </Button>
                </div>

                <div className={styles.actionsRow}>
                  <Button size="sm" variant="ghost" disabled={planBusy} onClick={handleDiscardPlan}>
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Hủy nháp</span>
                  </Button>
                  <Button size="sm" variant="primary" disabled={planBusy} onClick={handleApplyPlan} data-testid="ai-plan-apply-btn">
                    <Check size={13} aria-hidden="true" />
                    <span>Lưu vào mục Quest</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SOCIAL & NHÓM */}
        {tab === 'group-chat' && (
          <div className={styles.stack}>
            <SocialMemoriesPanel />
          </div>
        )}
      </div>
    </Sheet>
  )
}
