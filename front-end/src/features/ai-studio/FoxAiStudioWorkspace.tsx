import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  MessageCircle,
  RefreshCw,
  Sparkles,
  X
} from 'lucide-react'
import {
  aiPlansApi,
  type AiApplyPlanResult,
  type AiGeneratedPlanData,
  type AiPlanRecord,
  type AiProviderStatus
} from '@/services/api/aiPlansApi'
import styles from './FoxAiStudioOverlay.module.css'

const CATEGORIES = ['Học tập', 'Sức khỏe', 'Sự nghiệp', 'Phát triển bản thân', 'Sáng tạo']

const SUGGESTION_TEMPLATES = [
  'Đạt IELTS 7.0 trong 30 ngày, mỗi ngày học 60 phút',
  'Chạy bộ 5km không nghỉ trong 30 ngày',
  'Xây thói quen đọc sách 30 phút mỗi ngày',
  'Hoàn thành dự án cá nhân trong 21 ngày'
]

type StudioTab = 'chat' | 'plan'

// Preserves draft & form inputs cleanly when user closes and reopens the Fox AI Studio overlay
const preservedState: {
  tab: StudioTab
  prompt: string
  timeframeDays: number
  dailyAvailableMinutes: number
  targetCategory: string
  selectedPlanId: string | null
  draftEdit: AiGeneratedPlanData | null
} = {
  tab: 'plan',
  prompt: '',
  timeframeDays: 30,
  dailyAvailableMinutes: 60,
  targetCategory: 'Học tập',
  selectedPlanId: null,
  draftEdit: null
}

function formatPlanStatus(status: AiPlanRecord['status']): string {
  switch (status) {
    case 'APPLIED':
      return 'Đã áp dụng'
    case 'REJECTED':
      return 'Đã từ chối'
    case 'ACCEPTED':
      return 'Đã chấp nhận'
    default:
      return 'Bản nháp'
  }
}

export interface FoxAiStudioWorkspaceProps {
  mode: 'overlay' | 'page'
  onClose?: () => void
}

export function FoxAiStudioWorkspace({ mode, onClose }: FoxAiStudioWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(preservedState.tab)
  const [providerStatus, setProviderStatus] = useState<AiProviderStatus | null>(null)
  const [plans, setPlans] = useState<AiPlanRecord[]>([])
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(preservedState.selectedPlanId)
  const [draftEdit, setDraftEdit] = useState<AiGeneratedPlanData | null>(preservedState.draftEdit)

  const [prompt, setPrompt] = useState(preservedState.prompt)
  const [timeframeDays, setTimeframeDays] = useState(preservedState.timeframeDays)
  const [dailyAvailableMinutes, setDailyAvailableMinutes] = useState(
    preservedState.dailyAvailableMinutes
  )
  const [targetCategory, setTargetCategory] = useState(preservedState.targetCategory)
  const [regenFeedback, setRegenFeedback] = useState('')

  const [loadingInit, setLoadingInit] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [applying, setApplying] = useState(false)
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false)

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [applyResult, setApplyResult] = useState<AiApplyPlanResult | null>(null)

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null

  useEffect(() => {
    preservedState.tab = activeTab
    preservedState.prompt = prompt
    preservedState.timeframeDays = timeframeDays
    preservedState.dailyAvailableMinutes = dailyAvailableMinutes
    preservedState.targetCategory = targetCategory
    preservedState.selectedPlanId = selectedPlanId
    preservedState.draftEdit = draftEdit
  }, [activeTab, prompt, timeframeDays, dailyAvailableMinutes, targetCategory, selectedPlanId, draftEdit])

  useEffect(() => {
    let active = true
    const loadInitial = async () => {
      setLoadingInit(true)
      setErrorMsg(null)
      try {
        const [statusData, listData] = await Promise.all([
          aiPlansApi.getStatus(),
          aiPlansApi.listPlans()
        ])
        if (!active) return
        setProviderStatus(statusData)
        setPlans(listData)
        if (listData.length > 0 && !preservedState.selectedPlanId) {
          setSelectedPlanId(listData[0].id)
          setDraftEdit(structuredClone(listData[0].generatedPlan))
        }
      } catch (err) {
        if (!active) return
        setErrorMsg(err instanceof Error ? err.message : 'Không thể kết nối Fox AI Studio.')
      } finally {
        if (active) setLoadingInit(false)
      }
    }
    void loadInitial()
    return () => {
      active = false
    }
  }, [])

  const selectPlan = (plan: AiPlanRecord) => {
    setSelectedPlanId(plan.id)
    setDraftEdit(structuredClone(plan.generatedPlan))
    setConfirmApplyOpen(false)
    setApplyResult(null)
    setErrorMsg(null)
  }

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (prompt.trim().length < 3) {
      setErrorMsg('Hãy mô tả mục tiêu của bạn ít nhất 3 ký tự nhé.')
      return
    }
    setGenerating(true)
    setErrorMsg(null)
    setApplyResult(null)
    setConfirmApplyOpen(false)
    try {
      const created = await aiPlansApi.createPlan({
        prompt: prompt.trim(),
        timeframeDays,
        dailyAvailableMinutes,
        targetCategory
      })
      setPlans((prev) => [created, ...prev])
      setSelectedPlanId(created.id)
      setDraftEdit(structuredClone(created.generatedPlan))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Fox chưa thể lập kế hoạch lúc này. Thử lại sau nhé.')
    } finally {
      setGenerating(false)
    }
  }

  const handleSaveDraft = async () => {
    if (!selectedPlan || !draftEdit) return
    setSavingDraft(true)
    setErrorMsg(null)
    try {
      const updated = await aiPlansApi.updatePlan(selectedPlan.id, draftEdit)
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setDraftEdit(structuredClone(updated.generatedPlan))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu chỉnh sửa bản nháp.')
    } finally {
      setSavingDraft(false)
    }
  }

  const handleRegenerate = async () => {
    if (!selectedPlan) return
    setGenerating(true)
    setErrorMsg(null)
    setConfirmApplyOpen(false)
    try {
      const updated = await aiPlansApi.regeneratePlan(selectedPlan.id, regenFeedback.trim())
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setDraftEdit(structuredClone(updated.generatedPlan))
      setRegenFeedback('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể điều chỉnh lại kế hoạch lúc này.')
    } finally {
      setGenerating(false)
    }
  }

  const handleApplyConfirm = async () => {
    if (!selectedPlan) return
    setApplying(true)
    setErrorMsg(null)
    try {
      if (draftEdit && selectedPlan.status === 'DRAFT') {
        await aiPlansApi.updatePlan(selectedPlan.id, draftEdit)
      }
      const res = await aiPlansApi.applyPlan(selectedPlan.id)
      setApplyResult(res)
      setConfirmApplyOpen(false)
      setPlans((prev) =>
        prev.map((p) => (p.id === selectedPlan.id ? { ...p, status: 'APPLIED' } : p))
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể áp dụng kế hoạch vào Quest của bạn.')
    } finally {
      setApplying(false)
    }
  }

  const totalActivities =
    draftEdit?.milestones.reduce((sum, m) => sum + m.quests.length, 0) ?? 0

  return (
    <div
      className={mode === 'page' ? styles.pageWrap : styles.overlayWrap}
      data-testid="fox-ai-studio-workspace"
    >
      <div className={styles.header}>
        <div className={styles.brandGroup}>
          <div className={styles.foxAvatar} aria-hidden="true">
            <svg viewBox="0 0 48 40" width="28" height="24">
              <path d="M6 6L16 17L7 24L6 6Z" fill="#F26B3A" />
              <path d="M42 6L32 17L41 24L42 6Z" fill="#F26B3A" />
              <ellipse cx="24" cy="23" rx="15" ry="13" fill="#F26B3A" />
              <ellipse cx="24" cy="27" rx="10" ry="8" fill="#FFF7EC" />
              <circle cx="19" cy="22" r="2" fill="#102A43" />
              <circle cx="29" cy="22" r="2" fill="#102A43" />
              <ellipse cx="24" cy="26" rx="2.5" ry="1.8" fill="#102A43" />
            </svg>
          </div>
          <div>
            <h2 className={styles.title}>Fox AI Studio</h2>
            <p className={styles.subtitle}>Người đồng hành trong mọi hành trình.</p>
          </div>
        </div>

        <div className={styles.headerRight}>
          {providerStatus?.status === 'READY' ? (
            <span className={styles.statusReady} data-testid="ai-status-badge">
              <CheckCircle2 size={14} />
              Fox AI sẵn sàng
            </span>
          ) : (
            <span className={styles.statusUnavailable} data-testid="ai-status-badge">
              <AlertTriangle size={14} />
              {loadingInit ? 'Đang kiểm tra...' : 'Tạm chưa sẵn sàng'}
            </span>
          )}
          {mode === 'overlay' && onClose && (
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Đóng Fox AI Studio"
              title="Đóng (Esc)"
              data-testid="fox-ai-studio-close"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      <div className={styles.tabBar} role="tablist" aria-label="Chế độ Fox AI Studio">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'plan'}
          className={`${styles.tabBtn} ${activeTab === 'plan' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('plan')}
          data-testid="ai-tab-plan"
        >
          <Compass size={15} />
          Lập kế hoạch
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chat'}
          className={`${styles.tabBtn} ${activeTab === 'chat' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('chat')}
          data-testid="ai-tab-chat"
        >
          <MessageCircle size={15} />
          <span>Trò chuyện</span>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: 999,
              background: '#fff4e5',
              color: '#9a4b00',
              border: '1px solid #ffd599'
            }}
          >
            Đang phát triển
          </span>
        </button>
      </div>

      <div className={styles.body}>
        {activeTab === 'chat' ? (
          <div className={styles.chatUnavailable} data-testid="ai-chat-unavailable">
            <MessageCircle size={32} color="#f26b3a" style={{ marginBottom: 10 }} />
            <h3 className={styles.sectionTitle}>Trò chuyện — Đang phát triển</h3>
            <p className={styles.subtitle} style={{ marginBottom: 16, lineHeight: 1.55 }}>
              Hiện tại Fox AI tập trung hỗ trợ lập lộ trình Quest, Chặng, Task và Habit có kiểm duyệt.
              Chế độ trò chuyện tự do chưa được kích hoạt ở phiên bản này để đảm bảo mọi phản hồi đều
              dựa trên dữ liệu thực của bạn.
            </p>
            <button
              type="button"
              className={styles.primaryBtn}
              style={{ width: 'auto' }}
              onClick={() => setActiveTab('plan')}
            >
              <Sparkles size={15} />
              Chuyển sang Lập kế hoạch
            </button>
          </div>
        ) : (
          <div className={styles.planGrid}>
            {/* Left column: Planning Form & Recent Plans */}
            <section className={styles.panelCard}>
              <h3 className={styles.sectionTitle}>Mô tả mục tiêu của bạn</h3>
              <form onSubmit={handleGenerate}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="fox-ai-prompt">
                    Bạn muốn chinh phục điều gì?
                  </label>
                  <textarea
                    id="fox-ai-prompt"
                    className={styles.textarea}
                    placeholder="Ví dụ: Đạt IELTS 7.0 trong 30 ngày, mỗi ngày học 60 phút..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    disabled={generating}
                  />
                </div>

                <div className={styles.templateChips} aria-label="Gợi ý nhanh">
                  {SUGGESTION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      className={styles.templateChip}
                      onClick={() => setPrompt(tpl)}
                    >
                      {tpl}
                    </button>
                  ))}
                </div>

                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="fox-ai-days">
                      Số ngày (1–365)
                    </label>
                    <input
                      id="fox-ai-days"
                      type="number"
                      min={1}
                      max={365}
                      className={styles.input}
                      value={timeframeDays}
                      onChange={(e) => setTimeframeDays(Number(e.target.value) || 30)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="fox-ai-minutes">
                      Phút mỗi ngày
                    </label>
                    <input
                      id="fox-ai-minutes"
                      type="number"
                      min={5}
                      max={1440}
                      className={styles.input}
                      value={dailyAvailableMinutes}
                      onChange={(e) => setDailyAvailableMinutes(Number(e.target.value) || 60)}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="fox-ai-category">
                    Lĩnh vực
                  </label>
                  <select
                    id="fox-ai-category"
                    className={styles.select}
                    value={targetCategory}
                    onChange={(e) => setTargetCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={generating}
                  data-testid="ai-generate-btn"
                >
                  <Sparkles size={16} />
                  {generating ? 'Fox đang thiết kế lộ trình...' : 'Nhờ Fox lập kế hoạch'}
                </button>
              </form>

              {errorMsg && (
                <div className={styles.errorBox} role="alert" data-testid="ai-error-box">
                  {errorMsg}
                </div>
              )}

              {plans.length > 0 && (
                <div className={styles.historyList}>
                  <div className={styles.label}>Kế hoạch gần đây ({plans.length})</div>
                  {plans.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => selectPlan(plan)}
                      className={`${styles.historyItem} ${
                        plan.id === selectedPlanId ? styles.historyItemActive : ''
                      }`}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#102a43' }}>
                        {plan.generatedPlan?.goal?.title || plan.input?.prompt}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#52606d', marginTop: 3 }}>
                        {formatPlanStatus(plan.status)} · {plan.generatedPlan?.milestones?.length ?? 0} chặng
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Right column: Preview, Inline Edit & Explicit Apply Confirmation */}
            <section className={styles.panelCard}>
              <h3 className={styles.sectionTitle}>Xem trước & Tinh chỉnh kế hoạch</h3>

              {!selectedPlan || !draftEdit ? (
                <p className={styles.subtitle} style={{ lineHeight: 1.6 }}>
                  Chia sẻ mục tiêu ở cột bên trái để Fox xây dựng lộ trình gồm <strong>Quest</strong>,{' '}
                  các <strong>Chặng</strong>, <strong>Task</strong> và <strong>Habit</strong> kèm lịch thực hiện.
                  Bạn luôn có thể chỉnh sửa chi tiết trước khi áp dụng.
                </p>
              ) : (
                <div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="fox-draft-quest-title">
                      Tên Quest
                    </label>
                    <input
                      id="fox-draft-quest-title"
                      className={styles.input}
                      value={draftEdit.goal.title}
                      disabled={selectedPlan.status === 'APPLIED'}
                      onChange={(e) =>
                        setDraftEdit({
                          ...draftEdit,
                          goal: { ...draftEdit.goal, title: e.target.value }
                        })
                      }
                    />
                  </div>

                  {draftEdit.goal.description && (
                    <p className={styles.subtitle} style={{ marginBottom: 12 }}>
                      {draftEdit.goal.description}
                    </p>
                  )}

                  {draftEdit.milestones.map((m, mIdx) => (
                    <div key={mIdx} className={styles.milestoneCard}>
                      <div style={{ fontWeight: 800, fontSize: 13.5, color: '#102a43', marginBottom: 6 }}>
                        Chặng {m.position}: {m.title}
                      </div>
                      {m.quests.map((q, qIdx) => (
                        <div key={qIdx} className={styles.questRow}>
                          <input
                            className={styles.input}
                            aria-label={`Tên hoạt động ${mIdx + 1}-${qIdx + 1}`}
                            value={q.title}
                            disabled={selectedPlan.status === 'APPLIED'}
                            onChange={(e) => {
                              const next = structuredClone(draftEdit)
                              next.milestones[mIdx].quests[qIdx].title = e.target.value
                              setDraftEdit(next)
                            }}
                          />
                          <div className={styles.questMeta}>
                            <span
                              className={
                                q.scheduleType === 'RECURRING'
                                  ? styles.typeBadgeHabit
                                  : styles.typeBadgeTask
                              }
                            >
                              {q.scheduleType === 'RECURRING'
                                ? `Habit (${q.recurrenceFrequency === 'WEEKLY' ? 'Hằng tuần' : 'Hằng ngày'})`
                                : `Task (Ngày +${q.dayOffset})`}
                            </span>
                            <span>· Ưu tiên P{q.priority}</span>
                            <span>
                              · Thưởng chuẩn: <strong>+{q.xpReward} XP / +{q.coinReward} Xu</strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}

                  {selectedPlan.status === 'DRAFT' && (
                    <>
                      <div className={styles.field}>
                        <label className={styles.label} htmlFor="fox-regen-feedback">
                          Góp ý để Fox điều chỉnh lại (tùy chọn)
                        </label>
                        <input
                          id="fox-regen-feedback"
                          className={styles.input}
                          placeholder="Ví dụ: Giảm cường độ buổi tối, thêm thói quen ôn tập cuối tuần..."
                          value={regenFeedback}
                          onChange={(e) => setRegenFeedback(e.target.value)}
                        />
                      </div>

                      <div className={styles.actionsBar}>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={handleSaveDraft}
                          disabled={savingDraft}
                        >
                          {savingDraft ? 'Đang lưu...' : 'Lưu chỉnh sửa'}
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={handleRegenerate}
                          disabled={generating}
                        >
                          <RefreshCw size={14} />
                          Tạo lại theo góp ý
                        </button>
                        <button
                          type="button"
                          className={styles.applyBtn}
                          onClick={() => setConfirmApplyOpen(true)}
                          data-testid="ai-open-apply-confirm"
                        >
                          Áp dụng vào Quest của tôi
                        </button>
                      </div>
                    </>
                  )}

                  {confirmApplyOpen && selectedPlan.status === 'DRAFT' && (
                    <div
                      className={styles.confirmBox}
                      data-testid="ai-apply-confirm-box"
                      ref={(el) => el?.scrollIntoView?.({ block: 'nearest' })}
                    >
                      <div style={{ fontWeight: 800, color: '#0b6e56', marginBottom: 6 }}>
                        Xác nhận áp dụng lộ trình
                      </div>
                      <p style={{ margin: '0 0 10px', fontSize: 13.5, color: '#334e68' }}>
                        Fox sẽ tạo <strong>1 Quest</strong>,{' '}
                        <strong>{draftEdit.milestones.length} Chặng</strong> và{' '}
                        <strong>{totalActivities} Task / Habit</strong> kèm lịch thực hiện trên Lịch của bạn.
                      </p>
                      <div className={styles.actionsBar}>
                        <button
                          type="button"
                          className={styles.applyBtn}
                          onClick={handleApplyConfirm}
                          disabled={applying}
                          data-testid="ai-confirm-apply-btn"
                        >
                          {applying ? 'Đang áp dụng...' : 'Xác nhận áp dụng ngay'}
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={() => setConfirmApplyOpen(false)}
                          disabled={applying}
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}

                  {applyResult && (
                    <div className={styles.successBox} data-testid="ai-apply-success">
                      <strong>Đã áp dụng thành công!</strong> Tạo mới {applyResult.milestoneCount} Chặng,{' '}
                      {applyResult.questCount} Task/Habit và {applyResult.scheduleCount} lịch trên Calendar.
                      <div className={styles.quickLinks}>
                        <Link to="/work/quests" className={styles.quickLink} onClick={onClose}>
                          Xem Quest
                        </Link>
                        <Link to="/work/tasks" className={styles.quickLink} onClick={onClose}>
                          Xem Task
                        </Link>
                        <Link to="/work/habits" className={styles.quickLink} onClick={onClose}>
                          Xem Habit
                        </Link>
                        <Link to="/calendar" className={styles.quickLink} onClick={onClose}>
                          Xem Lịch
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
