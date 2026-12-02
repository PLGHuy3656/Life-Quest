import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import {
  aiPlansApi,
  type AiApplyPlanResult,
  type AiGeneratedPlanData,
  type AiPlanRecord,
  type AiProviderStatus
} from '@/services/api/aiPlansApi'
import styles from './AiStudioPage.module.css'

const CATEGORIES = ['Học tập', 'Sức khỏe', 'Sự nghiệp', 'Phát triển bản thân', 'Sáng tạo']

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

export function AiStudioPage() {
  const [providerStatus, setProviderStatus] = useState<AiProviderStatus | null>(null)
  const [plans, setPlans] = useState<AiPlanRecord[]>([])
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [draftEdit, setDraftEdit] = useState<AiGeneratedPlanData | null>(null)

  const [prompt, setPrompt] = useState('')
  const [timeframeDays, setTimeframeDays] = useState(30)
  const [dailyAvailableMinutes, setDailyAvailableMinutes] = useState(60)
  const [targetCategory, setTargetCategory] = useState('Học tập')
  const [regenFeedback, setRegenFeedback] = useState('')

  const [loadingInit, setLoadingInit] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [applying, setApplying] = useState(false)
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false)

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [applyResult, setApplyResult] = useState<AiApplyPlanResult | null>(null)

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null

  const loadInitial = async () => {
    setLoadingInit(true)
    setErrorMsg(null)
    try {
      const [statusData, listData] = await Promise.all([
        aiPlansApi.getStatus(),
        aiPlansApi.listPlans()
      ])
      setProviderStatus(statusData)
      setPlans(listData)
      if (listData.length > 0 && !selectedPlanId) {
        setSelectedPlanId(listData[0].id)
        setDraftEdit(structuredClone(listData[0].generatedPlan))
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải trạng thái AI Studio.')
    } finally {
      setLoadingInit(false)
    }
  }

  useEffect(() => {
    void loadInitial()
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      setErrorMsg('Vui lòng nhập mục tiêu ít nhất 3 ký tự.')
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
      setErrorMsg(err instanceof Error ? err.message : 'Không thể sinh kế hoạch AI. Vui lòng thử lại.')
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
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu bản nháp.')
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
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo lại kế hoạch.')
    } finally {
      setGenerating(false)
    }
  }

  const handleApplyConfirm = async () => {
    if (!selectedPlan) return
    setApplying(true)
    setErrorMsg(null)
    try {
      // Persist unsaved inline edits before applying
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
      setErrorMsg(err instanceof Error ? err.message : 'Không thể áp dụng kế hoạch.')
    } finally {
      setApplying(false)
    }
  }

  const totalQuestsInDraft =
    draftEdit?.milestones.reduce((sum, m) => sum + m.quests.length, 0) ?? 0

  return (
    <div className={styles.page} data-testid="ai-studio-page">
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <Sparkles size={24} color="#f26b3a" />
            <h1 className={styles.title}>AI Studio</h1>
          </div>
          <p className={styles.subtitle}>
            Lập lộ trình Mục tiêu, Cột mốc, Nhiệm vụ & Thói quen có kiểm duyệt trước khi áp dụng.
          </p>
        </div>

        <div className={styles.statusBadges}>
          {providerStatus?.status === 'READY' ? (
            <span className={styles.badgeReady} data-testid="ai-status-badge">
              <CheckCircle2 size={14} />
              AI sẵn sàng · {providerStatus.provider} ({providerStatus.model})
            </span>
          ) : (
            <span className={styles.badgeWarn} data-testid="ai-status-badge">
              <AlertTriangle size={14} />
              Cần cấu hình khóa AI phía máy chủ
            </span>
          )}
          <span className={styles.badgeNeutral}>
            <ShieldCheck size={14} />
            Kiểm duyệt ảnh AI: Tạm hoãn (Chỉ tham khảo)
          </span>
        </div>
      </div>

      {providerStatus?.status === 'CONFIG_REQUIRED' && (
        <div className={styles.noticeBanner} data-testid="ai-config-notice">
          <strong>Trạng thái thực tế (CONFIG_REQUIRED):</strong> Máy chủ chưa được cấu hình biến môi trường{' '}
          <code>GEMINI_API_KEY</code> hoặc <code>OPENAI_API_KEY</code>. Hệ thống sẽ không tạo kết quả AI giả lập.
          Quản trị viên cần cấu hình khóa API phía máy chủ để kích hoạt sinh kế hoạch trực tiếp.
        </div>
      )}

      <div className={styles.grid}>
        {/* Left column: Prompt Form + History */}
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Tạo lộ trình mới</h2>
          <form onSubmit={handleGenerate}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="ai-prompt">
                Mục tiêu của bạn
              </label>
              <textarea
                id="ai-prompt"
                className={styles.textarea}
                placeholder="Ví dụ: Đạt IELTS 7.0 trong 30 ngày, mỗi ngày học 60 phút..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={generating}
              />
            </div>

            <div className={styles.row2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="ai-days">
                  Số ngày (1–365)
                </label>
                <input
                  id="ai-days"
                  type="number"
                  min={1}
                  max={365}
                  className={styles.input}
                  value={timeframeDays}
                  onChange={(e) => setTimeframeDays(Number(e.target.value) || 30)}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="ai-minutes">
                  Phút/ngày
                </label>
                <input
                  id="ai-minutes"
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
              <label className={styles.label} htmlFor="ai-category">
                Lĩnh vực
              </label>
              <select
                id="ai-category"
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
              {generating ? 'Đang sinh lộ trình AI...' : 'Sinh lộ trình AI'}
            </button>
          </form>

          {errorMsg && (
            <div className={styles.errorBox} role="alert" data-testid="ai-error-box">
              {errorMsg}
            </div>
          )}

          <div className={styles.historyList}>
            <h3 className={styles.cardTitle}>Lộ trình gần đây ({plans.length})</h3>
            {loadingInit ? (
              <p className={styles.subtitle}>Đang tải...</p>
            ) : plans.length === 0 ? (
              <p className={styles.subtitle}>Chưa có lộ trình AI nào được tạo.</p>
            ) : (
              plans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => selectPlan(plan)}
                  className={`${styles.historyItem} ${
                    plan.id === selectedPlanId ? styles.historyItemActive : ''
                  }`}
                >
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: '#102a43' }}>
                    {plan.generatedPlan?.goal?.title || plan.input?.prompt}
                  </div>
                  <div style={{ fontSize: 12, color: '#52606d', marginTop: 4 }}>
                    {formatPlanStatus(plan.status)} · {plan.generatedPlan?.milestones?.length ?? 0} cột mốc
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        {/* Right column: Preview, Inline Edit, and Explicit Apply Confirmation */}
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Xem trước & Chỉnh sửa trước khi áp dụng</h2>

          {!selectedPlan || !draftEdit ? (
            <p className={styles.subtitle}>
              Nhập mục tiêu ở bên trái để AI đề xuất lộ trình Goal → Milestone → Quest & Lịch thực hiện.
              Mọi phần thưởng XP/Xu luôn do hệ thống LifeQuest tính theo chính sách ưu tiên chuẩn.
            </p>
          ) : (
            <div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="draft-goal-title">
                  Tên Mục tiêu (Goal)
                </label>
                <input
                  id="draft-goal-title"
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

              {draftEdit.milestones.map((m, mIdx) => (
                <div key={mIdx} className={styles.milestoneCard}>
                  <div style={{ fontWeight: 700, color: '#102a43', marginBottom: 6 }}>
                    Cột mốc {m.position}: {m.title}
                  </div>
                  {m.quests.map((q, qIdx) => (
                    <div key={qIdx} className={styles.questRow}>
                      <input
                        className={styles.input}
                        aria-label={`Tên nhiệm vụ ${mIdx + 1}-${qIdx + 1}`}
                        value={q.title}
                        disabled={selectedPlan.status === 'APPLIED'}
                        onChange={(e) => {
                          const next = structuredClone(draftEdit)
                          next.milestones[mIdx].quests[qIdx].title = e.target.value
                          setDraftEdit(next)
                        }}
                      />
                      <div className={styles.questMeta}>
                        <span>
                          {q.scheduleType === 'RECURRING'
                            ? `Thói quen (${q.recurrenceFrequency || 'DAILY'})`
                            : `Nhiệm vụ (Ngày +${q.dayOffset})`}
                        </span>
                        <span>· Loại: {q.type}</span>
                        <span>· Ưu tiên: P{q.priority}</span>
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
                    <label className={styles.label} htmlFor="regen-feedback">
                      Góp ý để AI điều chỉnh lại (tùy chọn)
                    </label>
                    <input
                      id="regen-feedback"
                      className={styles.input}
                      placeholder="Ví dụ: Giảm khối lượng buổi tối, thêm thói quen đọc sách..."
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
                      className={styles.primaryBtn}
                      style={{ width: 'auto' }}
                      onClick={() => setConfirmApplyOpen(true)}
                      data-testid="ai-open-apply-confirm"
                    >
                      Áp dụng vào LifeQuest
                    </button>
                  </div>
                </>
              )}

              {confirmApplyOpen && selectedPlan.status === 'DRAFT' && (
                <div className={styles.confirmBox} data-testid="ai-apply-confirm-box">
                  <div style={{ fontWeight: 700, color: '#102a43', marginBottom: 6 }}>
                    Xác nhận áp dụng kế hoạch
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 13.5, color: '#334e68' }}>
                    Hệ thống sẽ tạo nguyên tử <strong>1 Mục tiêu</strong>,{' '}
                    <strong>{draftEdit.milestones.length} Cột mốc</strong>, và{' '}
                    <strong>{totalQuestsInDraft} Nhiệm vụ/Thói quen</strong> kèm lịch thực hiện trên Calendar.
                  </p>
                  <div className={styles.actionsBar}>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      style={{ width: 'auto' }}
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
                  <strong>Áp dụng thành công!</strong> Đã tạo {applyResult.milestoneCount} cột mốc,{' '}
                  {applyResult.questCount} nhiệm vụ/thói quen và {applyResult.scheduleCount} lịch thực hiện.
                  <div className={styles.quickLinks}>
                    <Link to="/work/quests" className={styles.quickLink}>
                      Xem Quests
                    </Link>
                    <Link to="/work/tasks" className={styles.quickLink}>
                      Xem Tasks
                    </Link>
                    <Link to="/work/habits" className={styles.quickLink}>
                      Xem Habits
                    </Link>
                    <Link to="/calendar" className={styles.quickLink}>
                      Xem Lịch
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
