import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  AlarmClock,
  BellRing,
  Check,
  MessageSquareHeart,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { aiPlansApi } from '@/services/api/aiPlansApi'
import { recommendationsApi } from '@/services/api/recommendationsApi'
import { applyMockAiPlanToPreview } from '@/services/repositories/previewWorkState'
import { useAuthStore } from '@/stores/authStore'
import type {
  AlarmCoachResponse,
  GeneratedAiPlanPayload,
  GroupAssistMode,
  GroupAssistResponse,
  NotificationPlanResponse,
  PlanLevel,
  ProgressNudgeResponse,
  RecommendationItem,
  WardrobeStylistResponse
} from '@/types/ai'
import { SocialMemoriesPanel } from './SocialMemoriesPanel'
import styles from './FoxAiStudioSheet.module.css'

export interface FoxAiStudioSheetProps {
  open: boolean
  onClose: () => void
}

type StudioTab = 'plans' | 'recommendations' | 'stylist-alarm' | 'group-chat'

const QUICK_PLAN_PRESETS = [
  { label: 'IELTS 6.5 (30 ngày)', prompt: 'Chinh phục IELTS 6.5 toàn diện 4 kỹ năng', days: 30, mins: 60 },
  { label: 'Chạy bộ 5km (14 ngày)', prompt: 'Chạy bộ 5km đều đặn mỗi sáng', days: 14, mins: 30 },
  { label: 'Đồ án React + Node (21 ngày)', prompt: 'Hoàn thiện đồ án web React TypeScript và Node.js', days: 21, mins: 90 }
]

const REC_TYPE_LABELS: Record<string, string> = {
  SCHEDULE_OPTIMIZATION: 'Tối ưu giờ vàng',
  QUEST_SUGGESTION: 'Chia nhỏ nhiệm vụ',
  CHALLENGE_MATCH: 'Thử thách bạn bè',
  REWARD_SUGGESTION: 'Bảo vệ Streak',
  PROGRESS_NUDGE: 'Nhắc mốc tiến độ',
  COSMETIC_SUGGESTION: 'Stylist Fox V2',
  ALARM_OPTIMIZATION: 'Báo thức Mini-Game'
}

const GROUP_MODES: Array<{ id: GroupAssistMode; label: string; desc: string }> = [
  { id: 'STREAK_RISK_NUDGE', label: 'Cứu Chuỗi Nhóm (20:00)', desc: 'Tính đúng số thành viên còn thiếu để giữ chuỗi (STREAK_NOTICE)' },
  { id: 'SHARED_PLAN_SUMMARY', label: 'Chia sẻ Lộ trình AI', desc: 'Tạo thẻ mời đồng hành lộ trình AI vào nhóm chat (QUEST_INVITE)' },
  { id: 'CHALLENGE_INVITE', label: 'Rủ nhóm thi Challenge', desc: 'Tạo lời rủ nhóm tham gia thử thách tập trung (QUEST_INVITE)' }
]

export function FoxAiStudioSheet({ open, onClose }: FoxAiStudioSheetProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const companion = useOptionalCompanion()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const user = useAuthStore((s) => s.user)

  const [tab, setTab] = useState<StudioTab>('plans')

  // --- Tab 1: AI Plans (Nhánh 5A) + Direct Mascot Parse Intent ---
  const [quickIntentText, setQuickIntentText] = useState('')
  const [intentLoading, setIntentLoading] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [durationDays, setDurationDays] = useState(14)
  const [availableMinutesPerDay, setAvailableMinutesPerDay] = useState(45)
  const [level, setLevel] = useState<PlanLevel>('BEGINNER')
  const [targetCategory, setTargetCategory] = useState('')
  const [feedbackInput, setFeedbackInput] = useState('')

  const [activePlanId, setActivePlanId] = useState<string | null>(null)
  const [draftPlan, setDraftPlan] = useState<GeneratedAiPlanPayload | null>(null)
  const [planSource, setPlanSource] = useState<'LIVE' | 'PREVIEW'>('PREVIEW')
  const [planBusy, setPlanBusy] = useState(false)
  const [planNotice, setPlanNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // --- Tab 2: Recommendations Engine (7 smart rules) ---
  const [recs, setRecs] = useState<RecommendationItem[]>([])
  const [recSource, setRecSource] = useState<'LIVE' | 'MOCK' | 'HYBRID'>('MOCK')
  const [recBusy, setRecBusy] = useState(false)
  const [recNotice, setRecNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // --- Tab 3: Stylist Fox V2 + Progress 50% Simulator + Alarm Mini-game Coach ---
  const [stylistData, setStylistData] = useState<WardrobeStylistResponse | null>(null)
  const [alarmData, setAlarmData] = useState<AlarmCoachResponse | null>(null)
  const [simProgressPct, setSimProgressPct] = useState<50 | 80 | 100>(50)
  const [progressSimResult, setProgressSimResult] = useState<ProgressNudgeResponse | null>(null)
  const [stylistBusy, setStylistBusy] = useState(false)
  const [stylistNotice, setStylistNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // --- Tab 4: Group Streak Strategist & Push FCM Quiet Hours Planner ---
  const [groupId, setGroupId] = useState('conv-group-run')
  const [groupMode, setGroupMode] = useState<GroupAssistMode>('STREAK_RISK_NUDGE')
  const [groupBusy, setGroupBusy] = useState(false)
  const [groupResult, setGroupResult] = useState<GroupAssistResponse | null>(null)
  const [groupNotice, setGroupNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [notifHour, setNotifHour] = useState<20 | 23>(23)
  const [notifPlan, setNotifPlan] = useState<NotificationPlanResponse | null>(null)

  const loadRecommendations = async (forceRefresh = false) => {
    setRecBusy(true)
    setRecNotice(null)
    try {
      if (isAuthenticated) {
        if (forceRefresh) {
          const refreshed = await recommendationsApi.refreshRecommendations(true)
          setRecs(refreshed.recommendations)
          setRecSource(refreshed.dataSource)
          setRecNotice({
            kind: 'ok',
            text: `Đã phân tích lại hành vi 14 ngày (${refreshed.recommendations.length} gợi ý · ${refreshed.dataSource}).`
          })
        } else {
          const existing = await recommendationsApi.listRecommendations('PENDING')
          if (existing.length > 0) {
            setRecs(existing)
            setRecSource(existing.some((r) => r.dataSource === 'MOCK') ? 'HYBRID' : 'LIVE')
          } else {
            const refreshed = await recommendationsApi.refreshRecommendations(false)
            setRecs(refreshed.recommendations)
            setRecSource(refreshed.dataSource)
          }
        }
      } else {
        const preview = await aiPipelineApi.previewRecommendations(user?.id || 'anon-preview')
        setRecs(
          preview.recommendations.map((item, idx) => ({
            ...item,
            id: `preview-rec-${idx + 1}`,
            status: 'PENDING'
          }))
        )
        setRecSource(preview.dataSource)
      }
    } catch (err) {
      setRecNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải gợi ý lúc này.'
      })
    } finally {
      setRecBusy(false)
    }
  }

  const loadStylistAndAlarm = async () => {
    setStylistBusy(true)
    setStylistNotice(null)
    try {
      const [stylist, alarm] = await Promise.all([
        aiPipelineApi.requestWardrobeStylist({ useMockIfEmpty: true }),
        aiPipelineApi.requestAlarmCoach({ useMockIfEmpty: true })
      ])
      setStylistData(stylist)
      setAlarmData(alarm)
    } catch (err) {
      setStylistNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải AI Stylist & Báo thức.'
      })
    } finally {
      setStylistBusy(false)
    }
  }

  useEffect(() => {
    if (open && tab === 'recommendations' && recs.length === 0 && !recBusy) {
      void loadRecommendations(false)
    }
    if (open && tab === 'stylist-alarm' && !stylistData && !stylistBusy) {
      void loadStylistAndAlarm()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab])

  const handleParseIntent = async () => {
    const clean = quickIntentText.trim()
    if (clean.length < 2) {
      setPlanNotice({ kind: 'err', text: 'Nhập câu mục tiêu ngắn để Fox phân tích nhanh.' })
      return
    }
    setIntentLoading(true)
    setPlanNotice(null)
    try {
      const parsed = await aiPipelineApi.parseMascotIntent(clean)
      setPrompt(parsed.prompt)
      setDurationDays(parsed.durationDays)
      setAvailableMinutesPerDay(parsed.availableMinutesPerDay)
      setLevel(parsed.level)
      setTargetCategory(parsed.targetCategory)
      foxDialogueBus.emitCustomBubble({ text: parsed.foxReply, emotion: 'curious' })
      setPlanNotice({ kind: 'ok', text: parsed.foxReply })
    } catch (err) {
      setPlanNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể phân tích ý định lúc này.'
      })
    } finally {
      setIntentLoading(false)
    }
  }

  const handleGeneratePlan = async (e: FormEvent) => {
    e.preventDefault()
    const cleanPrompt = prompt.trim()
    if (cleanPrompt.length < 3) {
      setPlanNotice({ kind: 'err', text: 'Mục tiêu cần tối thiểu 3 ký tự.' })
      return
    }

    setPlanBusy(true)
    setPlanNotice(null)
    try {
      if (isAuthenticated) {
        const record = await aiPlansApi.generatePlan({
          prompt: cleanPrompt,
          durationDays,
          availableMinutesPerDay,
          level,
          targetCategory: targetCategory || undefined
        })
        setActivePlanId(record.id)
        setDraftPlan(record.generatedPlan)
        setPlanSource('LIVE')
        setPlanNotice({
          kind: 'ok',
          text: `Đã lưu bản nháp DRAFT trên Backend (${record.generatedPlan.generationMeta?.provider ?? 'ai-pipeline'}). Bạn có thể sửa trực tiếp trước khi Áp dụng 1-click.`
        })
      } else {
        const preview = await aiPipelineApi.previewPlan({
          prompt: cleanPrompt,
          durationDays,
          availableMinutesPerDay,
          level,
          targetCategory: targetCategory || undefined
        })
        setActivePlanId(null)
        setDraftPlan(preview)
        setPlanSource('PREVIEW')
        setPlanNotice({
          kind: 'ok',
          text: 'Đã sinh bản xem trước trực tiếp từ AI Pipeline. Sửa trực tiếp Quest rồi bấm Áp dụng 1-Click để đưa vào mục Công việc!'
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
        text: err instanceof Error ? err.message : 'Không thể sinh lộ trình lúc này.'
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
        setPlanNotice({ kind: 'ok', text: 'Đã tái tạo lộ trình theo góp ý của bạn.' })
      } else {
        const preview = await aiPipelineApi.previewPlan({
          prompt: prompt.trim() || draftPlan.goal.title,
          durationDays,
          availableMinutesPerDay,
          level,
          targetCategory: targetCategory || undefined,
          feedback: feedbackInput.trim()
        })
        setDraftPlan(preview)
        setPlanNotice({ kind: 'ok', text: 'Đã tái tạo bản xem trước theo góp ý của bạn.' })
      }
      setFeedbackInput('')
    } catch (err) {
      setPlanNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể tái tạo lộ trình.'
      })
    } finally {
      setPlanBusy(false)
    }
  }

  const handleApplyPlan = async () => {
    if (!draftPlan) return
    if (!isAuthenticated || !activePlanId) {
      const applied = applyMockAiPlanToPreview(draftPlan)
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['work'] })
      foxDialogueBus.emitCustomBubble({
        text: `Fox vừa thêm "${draftPlan.goal.title}" (${applied.questCount} nhiệm vụ) vào chế độ Xem trước Mock rồi nè!`,
        emotion: 'happy'
      })
      setPlanNotice({
        kind: 'ok',
        text: `[MOCK PREVIEW] Đã áp dụng 1-click vào dữ liệu mẫu: 1 Hành trình, ${applied.milestoneCount} cột mốc, ${applied.questCount} nhiệm vụ (${applied.scheduleCount} lịch nhắc). Mở Công việc để tick thử mốc 50% nhé!`
      })
      setDraftPlan(null)
      setActivePlanId(null)
      return
    }

    setPlanBusy(true)
    setPlanNotice(null)
    try {
      await aiPlansApi.updatePlan(activePlanId, draftPlan)
      const applied = await aiPlansApi.applyPlan(activePlanId)
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['work'] })
      companion?.publish('TASK_CREATED', { title: draftPlan.goal.title } as never)
      setPlanNotice({
        kind: 'ok',
        text: `Áp dụng thành công! Đã tạo 1 Hành trình, ${applied.milestoneCount} cột mốc, ${applied.questCount} nhiệm vụ và ${applied.scheduleCount} lịch nhắc.`
      })
      setDraftPlan(null)
      setActivePlanId(null)
    } catch (err) {
      setPlanNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể áp dụng kế hoạch.'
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

  const handleAcceptRec = async (item: RecommendationItem) => {
    setRecNotice(null)
    const targetRoute = item.actionPayload?.targetRoute

    if (!isAuthenticated || item.id.startsWith('preview-rec-')) {
      setRecs((prev) => prev.filter((r) => r.id !== item.id))
      foxDialogueBus.emitCustomBubble({
        text: `Fox đã ghi nhận lựa chọn "${item.title}" của bạn rồi nhé!`,
        emotion: 'happy'
      })
      if (targetRoute && (item.type === 'COSMETIC_SUGGESTION' || item.type === 'REWARD_SUGGESTION')) {
        onClose()
        navigate(targetRoute)
        return
      }
      setRecNotice({
        kind: 'ok',
        text: `[MOCK] Đã thực thi gợi ý "${item.title}".`
      })
      return
    }
    try {
      const res = await recommendationsApi.acceptRecommendation(item.id)
      setRecs((prev) => prev.filter((r) => r.id !== item.id))
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      const route = res.executionResult?.targetRoute || targetRoute
      if (res.executionResult?.mode === 'DEEP_LINK' && route) {
        onClose()
        navigate(route)
        return
      }
      setRecNotice({
        kind: 'ok',
        text: res.executionResult?.summary || `Đã chấp nhận gợi ý "${item.title}".`
      })
    } catch (err) {
      setRecNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể chấp nhận gợi ý.'
      })
    }
  }

  const handleDismissRec = async (item: RecommendationItem) => {
    setRecNotice(null)
    if (!isAuthenticated || item.id.startsWith('preview-rec-')) {
      setRecs((prev) => prev.filter((r) => r.id !== item.id))
      return
    }
    try {
      await recommendationsApi.dismissRecommendation(item.id)
      setRecs((prev) => prev.filter((r) => r.id !== item.id))
    } catch (err) {
      setRecNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể bỏ qua gợi ý.'
      })
    }
  }

  const handleSpeakRecToFox = async (item: RecommendationItem) => {
    try {
      const reply = await aiPipelineApi.requestMascotDialogue({
        event: 'RECOMMENDATION_HINT',
        contextText: item.reason,
        emotionHint: 'encouraging'
      })
      foxDialogueBus.emitCustomBubble({ text: reply.text, emotion: reply.emotion })
      setRecNotice({ kind: 'ok', text: 'Đã đẩy gợi ý lên bóng thoại Fox (luồng trực tiếp FE ↔ AI Pipeline).' })
    } catch {
      foxDialogueBus.emitCustomBubble({ text: item.reason, emotion: 'encouraging' })
    }
  }

  const handleSimulateProgressNudge = async (pct: 50 | 80 | 100) => {
    setSimProgressPct(pct)
    setStylistNotice(null)
    const completedCount = pct === 50 ? 2 : pct === 80 ? 4 : 5
    const totalCount = pct === 50 ? 4 : 5
    try {
      const res = await aiPipelineApi.evaluateProgressNudge({
        entityType: 'GOAL',
        entityId: 'mock-goal-01',
        title: 'Hoàn thiện đồ án LifeQuest & IELTS',
        completedCount,
        totalCount,
        nextStepTitle: 'Chốt bài luyện nghe 25 phút tối nay',
        isGroupShared: true,
        userName: user?.username || 'bạn'
      })
      setProgressSimResult(res)
      foxDialogueBus.emitCustomBubble({ text: res.foxMessage, emotion: res.emotion })
      setStylistNotice({ kind: 'ok', text: `Đã kích hoạt mốc ${res.progressPercent}% (${res.stage}) và đẩy lời nhắc lên Fox!` })
    } catch (err) {
      setStylistNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể mô phỏng mốc tiến độ.'
      })
    }
  }

  const handleGroupAssist = async () => {
    setGroupBusy(true)
    setGroupNotice(null)
    setGroupResult(null)
    try {
      if (!isAuthenticated) {
        const messagePayload = await aiPipelineApi.previewGroupAssist({
          conversationId: groupId,
          mode: groupMode,
          actorName: 'Bạn (Mock Demo)'
        })
        const simulated: GroupAssistResponse = {
          persistedEventId: `mock-evt-${Date.now().toString(36)}`,
          messagePayload,
          dataSource: 'MOCK',
          contractNote:
            '[MOCK PREVIEW] Đã tính toán chiến lược chuỗi nhóm & sinh payload chuẩn Nhánh 1/2.'
        }
        setGroupResult(simulated)
        setGroupNotice({ kind: 'ok', text: simulated.contractNote })
        return
      }
      const res = await recommendationsApi.requestGroupAssist({
        conversationId: groupId,
        mode: groupMode
      })
      setGroupResult(res)
      setGroupNotice({ kind: 'ok', text: res.contractNote })
    } catch (err) {
      setGroupNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể gọi Group Chat AI contract.'
      })
    } finally {
      setGroupBusy(false)
    }
  }

  const handleRunNotificationPlan = async (hour: 20 | 23) => {
    setNotifHour(hour)
    try {
      const res = await aiPipelineApi.requestNotificationPlan({
        userId: user?.id || 'demo-user',
        localHour: hour,
        events: [
          {
            id: 'n1',
            type: 'ai.progress.halfway',
            title: 'Đạt mốc 50% hành trình!',
            body: 'Bạn đã xong 2/4 nhiệm vụ — tiếp tục giữ đà cùng Fox nhé!',
            priority: 'NORMAL',
            data: { entityId: 'mock-goal-01' }
          },
          {
            id: 'n2',
            type: 'ai.progress.halfway',
            title: 'Trùng lặp mốc 50%',
            body: 'Bị bộ lọc anti-spam loại bỏ',
            priority: 'NORMAL',
            data: { entityId: 'mock-goal-01' }
          },
          {
            id: 'n3',
            type: 'group_streak.at_risk',
            title: 'Nhóm Chạy Bộ Sáng 6h (đang Mute)',
            body: 'Bị ẩn do user tắt thông báo phòng',
            priority: 'HIGH',
            conversationMuted: true
          },
          {
            id: 'n4',
            type: 'alarm.ringing',
            title: 'Báo thức 06:30 + Mini-Game',
            body: 'Luôn vượt Quiet Hours để gọi dậy đúng giờ!',
            priority: 'URGENT'
          }
        ]
      })
      setNotifPlan(res)
    } catch {
      // ignore transient error
    }
  }

  return (
    <Sheet
      open={open}
      title="Fox AI Studio (5 Nhánh Thông Minh)"
      subtitle="Lập kế hoạch AI • 7 luật Gợi ý • Stylist Fox V2 • Báo thức Mini-Game • Nhóm & Push FCM"
      onClose={onClose}
    >
      <div className={styles.stack} data-testid="fox-ai-studio-sheet">
        <div className={styles.tabBar} role="tablist" aria-label="Chức năng AI Studio">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'plans'}
            className={`${styles.tabBtn} ${tab === 'plans' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setTab('plans')}
            data-testid="ai-tab-plans"
          >
            <Wand2 size={12} aria-hidden="true" />
            <span>Kế hoạch AI</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'recommendations'}
            className={`${styles.tabBtn} ${tab === 'recommendations' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setTab('recommendations')}
            data-testid="ai-tab-recommendations"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>Gợi ý (7)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stylist-alarm'}
            className={`${styles.tabBtn} ${tab === 'stylist-alarm' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setTab('stylist-alarm')}
            data-testid="ai-tab-stylist-alarm"
          >
            <ShoppingBag size={12} aria-hidden="true" />
            <span>Stylist &amp; 50%</span>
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

        {/* TAB 1: AI PLANS (5A) */}
        {tab === 'plans' && (
          <div className={styles.stack}>
            <div className={styles.modeBanner}>
              <span>
                {isAuthenticated
                  ? 'Đã đăng nhập: Lưu DRAFT & Áp dụng 1-Click atomic qua Backend.'
                  : 'Chế độ Mock Preview: Chạy thẳng AI Pipeline & Áp dụng 1-Click ngay vào mục Công việc (không cần đăng nhập).'}
              </span>
              <Chip tone={isAuthenticated ? 'success' : 'reward'}>
                {isAuthenticated ? 'LIVE' : 'PREVIEW'}
              </Chip>
            </div>

            <div className={styles.intentBox}>
              <label htmlFor="ai-quick-intent" className={styles.label}>
                Phân tích nhanh bằng Fox (Luồng trực tiếp FE ↔ AI Pipeline)
              </label>
              <div className={styles.intentRow}>
                <input
                  id="ai-quick-intent"
                  className={styles.input}
                  value={quickIntentText}
                  onChange={(e) => setQuickIntentText(e.target.value)}
                  placeholder="VD: Học IELTS nâng cao 45 phút mỗi ngày trong 14 ngày"
                  data-testid="ai-quick-intent-input"
                />
                <Button
                  size="sm"
                  variant="subtle"
                  disabled={intentLoading}
                  onClick={handleParseIntent}
                  data-testid="ai-parse-intent-btn"
                >
                  {intentLoading ? '...' : 'Phân tích'}
                </Button>
              </div>
            </div>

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
                  <span>{planBusy ? 'Đang sinh lộ trình...' : 'Sinh lộ trình AI'}</span>
                </Button>
              </div>
            </form>

            {planNotice && (
              <div className={planNotice.kind === 'err' ? styles.errBox : styles.okBox} role="status">
                {planNotice.text}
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
                  <Chip tone={planSource === 'LIVE' ? 'success' : 'reward'}>{planSource}</Chip>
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
                    <span>Áp dụng 1-Click</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: UNIFIED RECOMMENDATIONS (7 SMART RULES) */}
        {tab === 'recommendations' && (
          <div className={styles.stack}>
            <div className={styles.modeBanner}>
              <span>
                7 luật AI thông minh: Giờ vàng · Chia nhỏ Quest · Thử thách · Streak Freeze · Mốc 50% · Stylist Fox · Báo thức.
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Chip tone={recSource === 'LIVE' ? 'success' : 'reward'}>{recSource}</Chip>
                <Button
                  size="sm"
                  variant="subtle"
                  disabled={recBusy}
                  onClick={() => void loadRecommendations(true)}
                  data-testid="ai-rec-refresh-btn"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  <span>Làm mới</span>
                </Button>
              </div>
            </div>

            {recNotice && (
              <div className={recNotice.kind === 'err' ? styles.errBox : styles.okBox} role="status">
                {recNotice.text}
              </div>
            )}

            <div className={styles.recList} data-testid="ai-rec-list">
              {recBusy && recs.length === 0 ? (
                <p className={styles.recReason}>Đang phân tích dữ liệu hành vi 14 ngày...</p>
              ) : recs.length === 0 ? (
                <p className={styles.recReason}>Không còn gợi ý nào đang chờ. Nhấn Làm mới để quét lại.</p>
              ) : (
                recs.map((item) => (
                  <article key={item.id} className={styles.recCard} data-testid={`ai-rec-card-${item.type}`}>
                    <div className={styles.recTop}>
                      <Chip tone="accent">{REC_TYPE_LABELS[item.type] ?? item.type}</Chip>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <Chip tone={item.dataSource === 'LIVE' ? 'success' : 'reward'}>{item.dataSource}</Chip>
                        <Chip tone="neutral">Điểm {item.priorityScore}</Chip>
                      </div>
                    </div>
                    <h4 className={styles.recTitle}>{item.title}</h4>
                    <p className={styles.recReason}>{item.reason}</p>
                    <div className={styles.actionsRow}>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleSpeakRecToFox(item)}
                        data-testid={`ai-rec-speak-${item.type}`}
                      >
                        <MessageSquareHeart size={13} aria-hidden="true" />
                        <span>Nói lên Fox</span>
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void handleDismissRec(item)}>
                        <X size={13} aria-hidden="true" />
                        <span>Bỏ qua</span>
                      </Button>
                      <Button size="sm" variant="primary" onClick={() => void handleAcceptRec(item)}>
                        <Check size={13} aria-hidden="true" />
                        <span>
                          {item.type === 'COSMETIC_SUGGESTION' ? 'Mở Cửa hàng Fox' : 'Chấp nhận'}
                        </span>
                      </Button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: STYLIST FOX V2 + PROGRESS 50%/80% COACH + ALARM MINI-GAME COACH */}
        {tab === 'stylist-alarm' && (
          <div className={styles.stack} data-testid="ai-stylist-alarm-panel">
            {stylistNotice && (
              <div className={stylistNotice.kind === 'err' ? styles.errBox : styles.okBox} role="status">
                {stylistNotice.text}
              </div>
            )}

            {/* 3A: Progress 50% / 80% / 100% Simulator */}
            <div className={styles.draftCard}>
              <div className={styles.recTop}>
                <strong>AI Nhắc Tiến Độ Chủ Động (50% / 80% / 100%)</strong>
                <Chip tone="accent">PROGRESS COACH</Chip>
              </div>
              <p className={styles.recReason}>
                Ngoài việc tự kích hoạt khi bạn tick hoàn thành nhiệm vụ ở trang Công việc, bấm thử mốc bên dưới để kiểm tra phản ứng Fox &amp; payload Push FCM:
              </p>
              <div className={styles.presetsRow}>
                {([50, 80, 100] as const).map((pct) => (
                  <Button
                    key={pct}
                    size="sm"
                    variant={simProgressPct === pct && progressSimResult ? 'primary' : 'subtle'}
                    onClick={() => void handleSimulateProgressNudge(pct)}
                    data-testid={`ai-sim-progress-${pct}`}
                  >
                    Mốc {pct}%
                  </Button>
                ))}
              </div>
              {progressSimResult && (
                <div className={styles.payloadBox} data-testid="ai-progress-sim-result">
                  <strong>{progressSimResult.stage} ({progressSimResult.progressPercent}%)</strong>
                  <span>{progressSimResult.foxMessage}</span>
                  <span style={{ fontSize: 11, color: 'var(--lq-ink-secondary)' }}>
                    FCM type: <code>{progressSimResult.pushPayload.type}</code> · Priority: {progressSimResult.pushPayload.priority}
                  </span>
                </div>
              )}
            </div>

            {/* 3B: AI Mascot Wardrobe Stylist */}
            <div className={styles.draftCard}>
              <div className={styles.recTop}>
                <strong><ShoppingBag size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />AI Stylist Trang Trí Fox V2</strong>
                <Chip tone="reward">{stylistData ? `${stylistData.coinBalance} Coin · ${stylistData.dataSource}` : 'MOCK'}</Chip>
              </div>
              {stylistData ? (
                <>
                  <p className={styles.recReason}>{stylistData.foxSummary}</p>
                  {stylistData.suggestions.map((s) => (
                    <div key={s.itemId} className={styles.payloadBox} data-testid={`ai-cosmetic-${s.itemId}`}>
                      <div className={styles.recTop}>
                        <strong>{s.displayNameVi} ({s.slot})</strong>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {s.completesOutfitSet && <Chip tone="success">Hoàn thiện bộ 3/3</Chip>}
                          <Chip tone="accent">{s.priceCoin} Coin</Chip>
                        </div>
                      </div>
                      <span className={styles.recReason}>{s.reason}</span>
                      <div className={styles.actionsRow}>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => foxDialogueBus.emitCustomBubble({ text: s.reason, emotion: 'playful' })}
                        >
                          Nói lên Fox
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            onClose()
                            navigate(s.targetRoute)
                          }}
                        >
                          Mở Cửa hàng Fox
                        </Button>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <p className={styles.recReason}>Đang phân tích tủ đồ Fox V2...</p>
              )}
            </div>

            {/* 3C: AI Smart Alarm & Mini-Game Coach (Branch 4) */}
            <div className={styles.draftCard}>
              <div className={styles.recTop}>
                <strong><AlarmClock size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />AI Báo Thức &amp; Mini-Game (Nhánh 4)</strong>
                <Chip tone="reward">{alarmData?.dataSource ?? 'MOCK'}</Chip>
              </div>
              {alarmData ? (
                <div className={styles.payloadBox} data-testid="ai-alarm-coach-card">
                  <span>
                    Báo thức <strong>{alarmData.timeOfDay}</strong> · Đúng giờ: <strong>{alarmData.onTimeRatePercent}%</strong> · Bỏ lỡ: <strong>{alarmData.missedCount}</strong> · Snooze TB: <strong>{alarmData.avgSnoozeCount}</strong>
                  </span>
                  <span>
                    Đề xuất đổi: <code>{alarmData.currentMiniGame} ({alarmData.currentDifficulty})</code> → <strong><code>{alarmData.recommendedMiniGame} ({alarmData.recommendedDifficulty})</code></strong> (tối đa {alarmData.recommendedMaxSnooze} Snooze)
                  </span>
                  <span className={styles.recReason}>{alarmData.foxAdvice}</span>
                  <span style={{ fontSize: 11.5 }}>
                    Câu Typing Affirmation gợi ý: <em>&ldquo;{alarmData.suggestedAffirmation}&rdquo;</em>
                  </span>
                </div>
              ) : (
                <p className={styles.recReason}>Đang phân tích lịch sử báo thức 14 ngày...</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SOCIAL GAMIFICATION, FRIENDS, MEMORIES CINEMA & GROUP STREAK */}
        {tab === 'group-chat' && (
          <div className={styles.stack}>
            <SocialMemoriesPanel />
            <div className={styles.modeBanner}>
              <span>
                Mô phỏng chiến lược cứu Chuỗi Nhóm (Nhánh 1 &amp; 2) và lập lịch chống spam Push FCM theo Quiet Hours (Nhánh 3).
              </span>
              <Chip tone={isAuthenticated ? 'success' : 'reward'}>
                {isAuthenticated ? 'BE CONTRACT' : 'MOCK PREVIEW'}
              </Chip>
            </div>

            <div className={styles.field}>
              <label htmlFor="ai-group-select" className={styles.label}>
                Nhóm chat &amp; Chuỗi nhóm (khớp messengerFixtures.ts)
              </label>
              <select
                id="ai-group-select"
                className={styles.select}
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
              >
                <option value="conv-group-run">Nhóm Chạy Bộ Sáng 6h (75% · 2/4 xong · thiếu 1 người)</option>
                <option value="mock-group-study-squad">Nhóm Cày Đồ Án CNPM (100% · Streak 12 ngày)</option>
                <option value="mock-group-morning-club">CLB Dậy Sớm 6h (80% · Streak 14 ngày)</option>
              </select>
            </div>

            <div className={styles.field}>
              <span className={styles.label}>Kịch bản hỗ trợ nhóm</span>
              {GROUP_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={styles.recCard}
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: groupMode === m.id ? 'var(--lq-accent)' : undefined
                  }}
                  onClick={() => setGroupMode(m.id)}
                >
                  <strong style={{ fontSize: 13 }}>{m.label}</strong>
                  <span className={styles.recReason}>{m.desc}</span>
                </button>
              ))}
            </div>

            <div className={styles.actionsRow}>
              <Button variant="accent" disabled={groupBusy} onClick={handleGroupAssist} data-testid="ai-group-assist-btn">
                <Users size={14} aria-hidden="true" />
                <span>{groupBusy ? 'Đang tính toán...' : 'Tạo tin nhắn chiến lược nhóm'}</span>
              </Button>
            </div>

            {groupNotice && (
              <div className={groupNotice.kind === 'err' ? styles.errBox : styles.okBox} role="status">
                {groupNotice.text}
              </div>
            )}

            {groupResult && (
              <div className={styles.payloadBox} data-testid="ai-group-assist-result">
                <div className={styles.recTop}>
                  <strong>Kind: {groupResult.messagePayload.messageKind}</strong>
                  <Chip tone="reward">
                    {groupResult.messagePayload.currentCompletionPercent ?? 50}% · Cần thêm {groupResult.messagePayload.membersNeededToSaveStreak ?? 1} người
                  </Chip>
                </div>
                <p className={styles.recReason}>{groupResult.messagePayload.content}</p>
                <span style={{ fontSize: 11, color: 'var(--lq-ink-secondary)' }}>
                  Event ID: <code>{groupResult.persistedEventId}</code>
                </span>
              </div>
            )}

            {/* Push FCM Quiet Hours & Anti-Spam Simulator */}
            <div className={styles.draftCard}>
              <div className={styles.recTop}>
                <strong><BellRing size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />AI Lập Lịch Push FCM &amp; Quiet Hours (Nhánh 3)</strong>
                <Chip tone="accent">ANTI-SPAM</Chip>
              </div>
              <div className={styles.presetsRow}>
                <Button
                  size="sm"
                  variant={notifHour === 20 && notifPlan ? 'primary' : 'subtle'}
                  onClick={() => void handleRunNotificationPlan(20)}
                >
                  Thử lúc 20:00 (Giờ vàng)
                </Button>
                <Button
                  size="sm"
                  variant={notifHour === 23 && notifPlan ? 'primary' : 'subtle'}
                  onClick={() => void handleRunNotificationPlan(23)}
                >
                  Thử lúc 23:00 (Quiet Hours)
                </Button>
              </div>
              {notifPlan && (
                <div className={styles.payloadBox}>
                  <strong>
                    {notifPlan.inQuietHours ? '🌙 Đang trong Quiet Hours (22:00–06:00)' : '☀️ Ngoài Quiet Hours'} · Gửi ngay: {notifPlan.sendNowCount} · Hoãn sáng mai: {notifPlan.deferredCount} · Lọc bỏ: {notifPlan.suppressedCount}
                  </strong>
                  {notifPlan.items.map((it) => (
                    <span key={it.id} style={{ fontSize: 12 }}>
                      • <code>{it.type}</code> → <strong>{it.decision}</strong> ({it.scheduledLabel})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
