import type {
  AlarmCoachResponse,
  AlarmMinigameChallenge,
  CreateAiPlanRequest,
  DailyReflectionRequest,
  DailyReflectionResponse,
  DailyWakeupAlarmStatus,
  FoxAssistantChatRequest,
  FoxAssistantChatResponse,
  GeneratedAiPlanPayload,
  GroupAssistMessagePayload,
  GroupAssistMode,
  MascotDialogueReply,
  MascotIntentParseResult,
  NotificationPlanResponse,
  PlanLevel,
  PlayableAlarmMiniGameType,
  ProgressNudgeResponse,
  ProofVerificationRequest,
  ProofVerificationResponse,
  RecommendationItem,
  WardrobeStylistResponse
} from '@/types/ai'

const LOCAL_DAILY_WAKEUP_STORE = new Map<string, DailyWakeupAlarmStatus>()
let localLastWakeupGame: PlayableAlarmMiniGameType | null = null
const LOCAL_PLAYABLE_GAMES: PlayableAlarmMiniGameType[] = [
  'MEMORY_SEQUENCE',
  'MATH',
  'TYPING',
  'QUICK_TAP'
]

/**
 * Pure browser-side fallback mirror of `ai-pipeline/` deterministic engines & mock fixtures.
 * Activates ONLY when `/ai-api` (port 8001) is not running locally, allowing instant browser
 * demos without starting any backend or AI server.
 */
export const aiLocalFallback = {
  requestMascotDialogue(input: {
    event: string
    userName?: string
    contextText?: string
  }): MascotDialogueReply {
    const name = input.userName?.trim() || 'bạn'
    const text = input.contextText?.trim() || ''
    const lower = text.toLowerCase()

    if (/^(hi|hello|hey|chào|chao|yo|alo|fox ơi|fox oi)/.test(lower)) {
      return {
        text: `Chào ${name}! Mình là Fox đây — cần lên lộ trình AI, gợi ý trang phục hay nhắc tiến độ 50% cứ bấm nút AI Studio góc trên nhé!`,
        emotion: 'happy',
        source: 'AI_PIPELINE',
        toneMode: 'deterministic'
      }
    }
    if (/(mua|đồ|trang trí|áo|kính|mũ|stylist|wardrobe)/.test(lower)) {
      return {
        text: `Fox gợi ý bạn thử "Kính Học Giả" (120 Coin) để hoàn thiện trọn bộ 3/3 Học Giả nhé — mở tab Stylist trong AI Studio để xem ngay!`,
        emotion: 'playful',
        source: 'AI_PIPELINE',
        toneMode: 'deterministic'
      }
    }
    if (/(mệt|chán|lười|khó quá|nản)/.test(lower)) {
      return {
        text: `Thở nhẹ một hơi nào ${name}! Chỉ cần làm 1 bước nhỏ 10 phút trước thôi, Fox luôn ngồi cạnh cổ vũ bạn đó!`,
        emotion: 'encouraging',
        source: 'AI_PIPELINE',
        toneMode: 'deterministic'
      }
    }
    if (text) {
      return {
        text: text.length > 155 ? `${text.slice(0, 152)}...` : text,
        emotion: 'encouraging',
        source: 'AI_PIPELINE',
        toneMode: 'deterministic'
      }
    }
    return {
      text: `Chào ${name}! Fox sẵn sàng hỗ trợ lập kế hoạch AI & gợi ý thông minh ngay trên trình duyệt rồi nè!`,
      emotion: 'happy',
      source: 'AI_PIPELINE',
      toneMode: 'deterministic'
    }
  },

  parseMascotIntent(rawText: string): MascotIntentParseResult {
    const clean = rawText.trim()
    const lower = clean.toLowerCase()
    const daysMatch = lower.match(/(\d+)\s*(ngày|ngay|days?)/)
    const weeksMatch = lower.match(/(\d+)\s*(tuần|tuan|weeks?)/)
    const minMatch = lower.match(/(\d+)\s*(phút|phut|p\b|min)/)
    const durationDays = daysMatch
      ? Math.max(1, Math.min(365, Number(daysMatch[1])))
      : weeksMatch
        ? Math.max(1, Math.min(365, Number(weeksMatch[1]) * 7))
        : 14
    const availableMinutesPerDay = minMatch ? Math.max(10, Math.min(480, Number(minMatch[1]))) : 45
    const level: PlanLevel = /(nâng cao|chuyên sâu|advanced)/.test(lower)
      ? 'ADVANCED'
      : /(trung cấp|intermediate|6\.5)/.test(lower)
        ? 'INTERMEDIATE'
        : 'BEGINNER'
    const targetCategory = /(ielts|tiếng anh|học|sách)/.test(lower)
      ? 'Học tập & Tri thức'
      : /(chạy|gym|tập|sức khỏe)/.test(lower)
        ? 'Sức khỏe & Thể chất'
        : 'Phát triển bản thân'

    return {
      rawText: clean,
      suggestedEntity: 'AI_PLAN',
      prompt: clean,
      durationDays,
      availableMinutesPerDay,
      level,
      targetCategory,
      confidence: 0.9,
      foxReply: `Fox nhận diện mục tiêu ${targetCategory} (${durationDays} ngày, ${availableMinutesPerDay} phút/ngày, mức ${level}). Bấm Sinh lộ trình AI ngay nhé!`
    }
  },

  previewPlan(input: CreateAiPlanRequest & { feedback?: string }): GeneratedAiPlanPayload {
    const lighter = /(nhẹ hơn|ít thời gian|ngắn hơn)/.test((input.feedback || '').toLowerCase())
    const morning = /(sáng|07:|06:)/.test((input.feedback || '').toLowerCase())
    const mins = Math.max(15, Math.round(input.availableMinutesPerDay * (lighter ? 0.7 : 1)))
    const time = morning ? '07:00' : '20:00'
    return {
      title: `Lộ trình ${input.durationDays} ngày: ${input.prompt}`,
      category: input.targetCategory || 'Học tập & Tri thức',
      timeframeDays: input.durationDays,
      dailyAvailableMinutes: mins,
      level: input.level,
      feedbackNote: input.feedback ? `Đã điều chỉnh theo góp ý: ${input.feedback}` : undefined,
      goal: {
        title: `Chinh phục: ${input.prompt}`.slice(0, 100),
        description: `Lộ trình ${input.durationDays} ngày (${mins} phút/ngày · mức ${input.level}).`,
        durationDays: input.durationDays
      },
      milestones: [
        {
          title: 'Giai đoạn 1: Khởi động & Tạo nhịp',
          position: 1,
          quests: [
            {
              title: `Khởi động nền tảng cho: ${input.prompt}`.slice(0, 100),
              description: `Phiên ${mins} phút mỗi ngày.`,
              priority: 2,
              type: 'SIMPLE',
              estimatedDurationSeconds: mins * 60,
              xpReward: 50,
              coinReward: 20,
              scheduleSuggestion: { scheduleType: 'RECURRING', timeOfDay: time, daysOfWeek: [1, 2, 3, 4, 5] }
            },
            {
              title: 'Checklist bước nhỏ dễ bắt đầu tuần đầu',
              description: 'Phiên ngắn tránh trì hoãn.',
              priority: 2,
              type: 'SIMPLE',
              estimatedDurationSeconds: Math.round(mins * 0.5) * 60,
              xpReward: 35,
              coinReward: 15,
              scheduleSuggestion: { scheduleType: 'RECURRING', timeOfDay: time, daysOfWeek: [0, 3, 6] }
            }
          ]
        },
        {
          title: 'Giai đoạn 2: Tập trung sâu & Về đích',
          position: 2,
          quests: [
            {
              title: `Phiên Focus thực chiến: ${input.prompt}`.slice(0, 100),
              description: `Duy trì tập trung ${mins} phút.`,
              priority: 1,
              type: 'FOCUS',
              estimatedDurationSeconds: mins * 60,
              xpReward: 90,
              coinReward: 40,
              scheduleSuggestion: { scheduleType: 'RECURRING', timeOfDay: time, daysOfWeek: [1, 3, 5, 6] }
            },
            {
              title: 'Tổng kết kết quả & khóa thói quen',
              description: 'Đối chiếu mục tiêu ban đầu.',
              priority: 2,
              type: 'PROGRESS',
              estimatedDurationSeconds: 1800,
              xpReward: 120,
              coinReward: 60
            }
          ]
        }
      ],
      generationMeta: {
        provider: 'deterministic-fallback',
        model: 'browser-mock-fallback-v1',
        fallbackUsed: true
      }
    }
  },

  previewRecommendations(): {
    recommendations: Array<Omit<RecommendationItem, 'id'>>
    dataSource: 'MOCK'
    tonePolishMode: string
  } {
    const exp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    return {
      dataSource: 'MOCK',
      tonePolishMode: 'deterministic',
      recommendations: [
        {
          type: 'REWARD_SUGGESTION',
          source: 'BEHAVIOR_ENGINE_V1',
          title: 'Bảo vệ chuỗi 7 ngày bằng Streak Freeze',
          reason: 'Cẩn thận kẻo rớt chuỗi nha! Bạn đang giữ chuỗi 7 ngày, chưa có Khiên Freeze và đang có 320 Coin (giá 150 Coin).',
          priorityScore: 95,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'BUY_STREAK_FREEZE', priceCoin: 150, currentStreak: 7, coinBalance: 320, targetRoute: '/wardrobe/shop' }
        },
        {
          type: 'QUEST_SUGGESTION',
          source: 'BEHAVIOR_ENGINE_V1',
          title: 'Chia nhỏ nhiệm vụ "Luyện đề IELTS Writing Task 2"',
          reason: 'Đừng ngại nhé, Fox gợi ý chia thành 3 bước 10–15 phút vì nhiệm vụ này đã bị bỏ qua 4 lần trong 14 ngày.',
          priorityScore: 93,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'SPLIT_QUEST', questId: 'mock-quest-ielts-02', questTitle: 'Luyện đề IELTS Writing Task 2' }
        },
        {
          type: 'PROGRESS_NUDGE',
          source: 'PROGRESS_COACH_V1',
          title: 'Đạt mốc 50%: Hoàn thiện đồ án LifeQuest & IELTS',
          reason: 'Tuyệt vời bạn! Bạn đã đi được nửa chặng đường (50%). Giữ đà bằng bước nhỏ tối nay nhé!',
          priorityScore: 89,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'OPEN_NEXT_STEP', progressPercent: 50, milestoneStage: 'HALFWAY_50', targetRoute: '/work/quests' }
        },
        {
          type: 'COSMETIC_SUGGESTION',
          source: 'WARDROBE_STYLIST_V1',
          title: 'Trang trí Fox: Gợi ý mua "Kính Học Giả"',
          reason: 'Fox gợi ý Kính Học Giả: chỉ thiếu món này để hoàn thiện trọn bộ Học Giả (2/3) và slot FACE đang trống!',
          priorityScore: 88,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'PREVIEW_OR_BUY_COSMETIC', itemId: 'student_glasses', slot: 'FACE', priceCoin: 120, completesOutfitSet: true, targetRoute: '/wardrobe/shop' }
        },
        {
          type: 'SCHEDULE_OPTIMIZATION',
          source: 'BEHAVIOR_ENGINE_V1',
          title: 'Dời lịch về khung giờ vàng 20:00–22:00',
          reason: 'Fox để ý thấy 14 ngày qua bạn hoàn thành cao nhất (7 phiên) trong khung 20:00–22:00.',
          priorityScore: 87,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'RESCHEDULE_QUEST', recommendedTimeOfDay: '20:00' }
        },
        {
          type: 'ALARM_OPTIMIZATION',
          source: 'ALARM_COACH_V1',
          title: 'Nâng cấp Báo thức 06:30 → MEMORY_SEQUENCE (MEDIUM)',
          reason: 'Mẹo dậy sớm từ Fox: 14 ngày qua bạn bỏ lỡ 4/10 lần và snooze TB 2.3 lần ở MATH (EASY).',
          priorityScore: 86,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'UPDATE_ALARM_MINIGAME', recommendedMiniGame: 'MEMORY_SEQUENCE', recommendedDifficulty: 'MEDIUM' }
        },
        {
          type: 'CHALLENGE_MATCH',
          source: 'BEHAVIOR_ENGINE_V1',
          title: 'Tham gia thử thách "7 ngày Deep Focus 45 phút mỗi tối"',
          reason: 'Tin vui nè! Minh Anh, Gia Bảo đang tham gia thử thách này — tham gia cùng sẽ tăng động lực giữ chuỗi.',
          priorityScore: 80,
          expiresAt: exp,
          dataSource: 'MOCK',
          actionPayload: { kind: 'JOIN_CHALLENGE', challengeId: 'mock-challenge-focus-7d', challengeName: '7 ngày Deep Focus 45 phút mỗi tối' }
        }
      ]
    }
  },

  evaluateProgressNudge(input: {
    entityType: 'GOAL' | 'QUEST'
    entityId: string
    title: string
    completedCount: number
    totalCount: number
    nextStepTitle?: string
    isGroupShared?: boolean
    userName?: string
  }): ProgressNudgeResponse {
    const pct = Math.round((Math.min(input.totalCount, input.completedCount) / Math.max(1, input.totalCount)) * 100)
    const stage = pct >= 100 ? 'COMPLETED_100' : pct >= 80 ? 'SPRINT_80' : pct >= 50 ? 'HALFWAY_50' : 'ON_TRACK'
    const msg =
      stage === 'COMPLETED_100'
        ? `Xuất sắc! "${input.title}" đã cán đích 100% — nhận thưởng XP/Coin ngay nhé!`
        : stage === 'SPRINT_80'
          ? `Nước rút nào! "${input.title}" đã đạt ${pct}% — làm nốt bước cuối là chốt 100%!`
          : stage === 'HALFWAY_50'
            ? `Tuyệt vời! Bạn đã đi được nửa chặng đường (${pct}%) với "${input.title}". Giữ nhịp nhé!`
            : `"${input.title}" đang ở mức ${pct}%. Cố gắng chạm mốc 50% nhé!`
    return {
      triggered: stage !== 'ON_TRACK',
      stage,
      progressPercent: pct,
      foxMessage: msg,
      emotion: stage === 'ON_TRACK' ? 'calm' : 'happy',
      nextActionLabel: input.nextStepTitle || 'Tiếp tục bước kế tiếp',
      pushPayload: {
        type: `ai.progress.${stage.toLowerCase()}`,
        title: `Tiến độ ${pct}%: ${input.title}`,
        body: msg,
        priority: stage === 'ON_TRACK' ? 'LOW' : 'HIGH',
        data: { entityId: input.entityId, stage }
      },
      suggestGroupShare: Boolean(input.isGroupShared && pct >= 50)
    }
  },

  requestWardrobeStylist(): WardrobeStylistResponse {
    return {
      dominantTheme: 'outfit_student',
      coinBalance: 320,
      dataSource: 'MOCK',
      foxSummary: 'Fox chọn "Kính Học Giả" (120 Coin) là món đáng mua nhất hôm nay cho bạn!',
      suggestions: [
        {
          itemId: 'student_glasses',
          displayNameVi: 'Kính Học Giả',
          slot: 'FACE',
          outfitThemeId: 'outfit_student',
          outfitThemeVi: 'Bộ Học Giả (Student)',
          priceCoin: 120,
          coinGap: 0,
          canAffordNow: true,
          completesOutfitSet: true,
          score: 99,
          reason: 'Fox gợi ý Kính Học Giả: chỉ thiếu món này để hoàn thiện trọn bộ Bộ Học Giả (2/3); slot FACE đang trống.',
          targetRoute: '/wardrobe/shop'
        },
        {
          itemId: 'explorer_backpack',
          displayNameVi: 'Balo Thám Hiểm',
          slot: 'BACK',
          outfitThemeId: 'outfit_explorer',
          outfitThemeVi: 'Bộ Thám Hiểm (Explorer)',
          priceCoin: 200,
          coinGap: 0,
          canAffordNow: true,
          completesOutfitSet: false,
          score: 84,
          reason: 'Fox gợi ý Balo Thám Hiểm: hợp phong cách học tập/khám phá; bạn đủ 320 Coin để mua ngay.',
          targetRoute: '/wardrobe/shop'
        },
        {
          itemId: 'sports_sneakers',
          displayNameVi: 'Giày Chạy Bộ Fox',
          slot: 'FEET',
          outfitThemeId: 'outfit_sports',
          outfitThemeVi: 'Bộ Năng Động (Sports)',
          priceCoin: 140,
          coinGap: 0,
          canAffordNow: true,
          completesOutfitSet: false,
          score: 80,
          reason: 'Fox gợi ý Giày Chạy Bộ Fox: hợp thói quen chạy sáng 6h; vị trí FEET đang trống.',
          targetRoute: '/wardrobe/shop'
        }
      ]
    }
  },

  requestAlarmCoach(): AlarmCoachResponse {
    return {
      dataSource: 'MOCK',
      alarmId: 'mock-alarm-0630',
      timeOfDay: '06:30',
      onTimeRatePercent: 60,
      avgSnoozeCount: 2.3,
      missedCount: 4,
      currentMiniGame: 'MATH',
      currentDifficulty: 'EASY',
      recommendedMiniGame: 'MEMORY_SEQUENCE',
      recommendedDifficulty: 'MEDIUM',
      recommendedMaxSnooze: 1,
      suggestedAffirmation: 'Hôm nay tôi dậy sớm đúng 06:30 để hoàn thành nhiệm vụ đầu ngày!',
      reason: '14 ngày qua bạn bỏ lỡ 4/10 lần báo thức 06:30 và bấm Snooze trung bình 2.3 lần ở chế độ MATH (EASY).',
      foxAdvice: 'Đổi sang thử thách MEMORY_SEQUENCE mức MEDIUM và giới hạn tối đa 1 lần Snooze sẽ giúp tỉnh táo nhanh hơn!'
    }
  },

  previewGroupAssist(input: { conversationId: string; mode: GroupAssistMode }): GroupAssistMessagePayload {
    return {
      conversationId: input.conversationId,
      mode: input.mode,
      messageKind: input.mode === 'STREAK_RISK_NUDGE' ? 'STREAK_NOTICE' : 'QUEST_INVITE',
      content:
        input.mode === 'STREAK_RISK_NUDGE'
          ? '🔥 [Nhóm Chạy Bộ Sáng 6h] Hiện đạt 2/4 (50%), chỉ cần thêm đúng 1 người nữa là đạt chuẩn 75% để giữ chuỗi 9 ngày! Fox nhắc nhẹ Minh Anh, Bạn chốt 1 nhiệm vụ ngay nhé!'
          : '🗺️ Bạn vừa chia sẻ lộ trình/thử thách AI vào Nhóm Chạy Bộ Sáng 6h. Cùng đồng hành giữ chuỗi nhé!',
      metadata: { generatedBy: 'browser-mock-fallback' },
      targetPendingUserIds: ['u-minh-anh', 'u-self'],
      membersNeededToSaveStreak: 1,
      currentCompletionPercent: 50,
      dataSource: 'MOCK'
    }
  },

  requestNotificationPlan(input: { localHour: number }): NotificationPlanResponse {
    const inQuietHours = input.localHour >= 22 || input.localHour < 6
    return {
      userId: 'demo-user',
      inQuietHours,
      sendNowCount: inQuietHours ? 1 : 2,
      deferredCount: inQuietHours ? 1 : 0,
      suppressedCount: 2,
      items: [
        {
          id: 'n1',
          type: 'ai.progress.halfway',
          decision: inQuietHours ? 'DEFER_UNTIL_MORNING' : 'SEND_NOW',
          scheduledLabel: inQuietHours ? 'Hoãn tới 06:30 sáng mai' : 'Gửi ngay (khung giờ vàng ~20:00)',
          reason: inQuietHours ? 'Đang trong Quiet Hours (22:00–06:00).' : 'Ngoài Quiet Hours.'
        },
        {
          id: 'n2',
          type: 'ai.progress.halfway',
          decision: 'DEDUP_DROPPED',
          scheduledLabel: 'Bỏ qua (trùng lặp)',
          reason: 'Chống spam thông báo trùng loại.'
        },
        {
          id: 'n3',
          type: 'group_streak.at_risk',
          decision: 'SUPPRESS_MUTED',
          scheduledLabel: 'Tắt tiếng theo cài đặt phòng',
          reason: 'Phòng chat đang được bật Mute.'
        },
        {
          id: 'n4',
          type: 'alarm.ringing',
          decision: 'SEND_NOW',
          scheduledLabel: 'Gửi ngay (Ưu tiên khẩn cấp)',
          reason: 'Báo thức luôn vượt Quiet Hours.'
        }
      ]
    }
  },

  chatWithFoxAssistant(input: FoxAssistantChatRequest): FoxAssistantChatResponse {
    const raw = input.message.trim()
    const lower = raw.toLowerCase()
    const userName = input.userContext?.userName?.trim() || 'bạn'
    const completed = input.userContext?.completedToday ?? 2
    const total = input.userContext?.totalToday ?? 4
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0
    const coins = input.userContext?.coinBalance ?? 340
    const streak = input.userContext?.currentStreak ?? 12

    const isExplicitOutOfDomain =
      /(thời tiết|thoi tiet|weather|giá vàng|gia vang|bitcoin|btc|chứng khoán|cổ phiếu|bóng đá|world cup|chính trị|nấu ăn|du lịch|phim|ca sĩ|viết code|python|javascript|java|xổ số)/i.test(
        lower
      )
    const isGreeting = /^(hi|hello|hey|yo|alo|chào|chao|xin chào|fox ơi|fox oi|cáo ơi)/i.test(lower)
    const isWardrobe = /(mua đồ|mua do|trang trí|trang tri|tủ đồ|wardrobe|stylist|kính|mũ|áo|trang phục|mặc gì)/i.test(lower)
    const isAlarm = /(báo thức|bao thuc|alarm|mini-?game|ngủ nướng|snooze|dậy sớm|chơi game)/i.test(lower)
    const isRoadmap = /(lộ trình|lo trinh|kế hoạch|ke hoach|plan|roadmap|mục tiêu|ôn thi|ielts|giảm cân|chạy bộ|ngày)/i.test(lower)
    const isGroup = /(chuỗi|streak|nhóm|group|freeze|bạn bè|rớt chuỗi)/i.test(lower)
    const isProgress = /(tiến độ|còn mấy việc|coin|xp|hoàn thành|nhiệm vụ|task|quest|50%|80%|thông báo|nhắc nhở)/i.test(lower)
    const isMotivation = /(mệt|nản|lười|chán|áp lực|stress|buồn|khó quá|động lực)/i.test(lower)
    const isHelp = /(lifequest|life quest|cách dùng|tính năng|làm được gì|giúp được gì|hướng dẫn|ai studio|fox là ai)/i.test(lower)

    if (
      isExplicitOutOfDomain &&
      !isWardrobe &&
      !isAlarm &&
      !isRoadmap &&
      !isGroup &&
      !isProgress &&
      !isHelp
    ) {
      return {
        agent: 'fox-assistant',
        reply: `Ủa câu này ngoài phạm vi rồi ${userName} ơi! Em là Cáo Fox mới chỉ học chuyên sâu về LifeQuest (nhiệm vụ, lộ trình AI, báo thức mini-game, thông báo nhắc nhở 50%, chuỗi nhóm và tủ đồ Fox) thôi à. Bạn muốn em hỗ trợ gì trong LifeQuest không?`,
        emotion: 'curious',
        scope: 'OUT_OF_DOMAIN',
        intent: 'OUT_OF_SCOPE',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-ood-plan', label: '🗺️ Thiết kế lộ trình AI', actionType: 'OPEN_ROADMAP_STUDIO', payload: { tab: 'plan' } },
          { id: 'a-ood-style', label: '🦊 Gợi ý trang trí Fox', actionType: 'OPEN_WARDROBE_STYLIST', payload: { tab: 'smart' } },
          { id: 'a-ood-alarm', label: '⏰ Thử Mini-game báo thức', actionType: 'LAUNCH_ALARM_MINIGAME' }
        ]
      }
    }

    if (isWardrobe) {
      return {
        agent: 'fox-assistant',
        reply: `Với ${coins} Coin hiện có, Fox khuyên bạn mua "Kính Học Giả" (120 Coin) để hoàn thiện trọn bộ 3/3 Học Giả — mở tab Stylist để thử ngay nhé!`,
        emotion: 'playful',
        scope: 'IN_DOMAIN',
        intent: 'WARDROBE_ADVICE',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-style', label: '🛍️ Xem "Kính Học Giả"', actionType: 'OPEN_WARDROBE_STYLIST', payload: { tab: 'smart' } }
        ]
      }
    }
    if (isAlarm) {
      return {
        agent: 'fox-assistant',
        reply: `Alarm Coach AI sẽ phân tích số lần bấm Snooze để chọn Mini-game phù hợp giúp bạn tỉnh ngủ ngay! Bấm nút dưới để chơi thử báo thức AI nhé.`,
        emotion: 'playful',
        scope: 'IN_DOMAIN',
        intent: 'ALARM_MINIGAME',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-alarm', label: '⏰ Chơi thử Báo thức Mini-game AI', actionType: 'LAUNCH_ALARM_MINIGAME' }
        ]
      }
    }
    if (isRoadmap) {
      const parsed = aiLocalFallback.parseMascotIntent(raw)
      return {
        agent: 'fox-assistant',
        reply: `Fox đã phân tích mục tiêu "${parsed.prompt}" thành lộ trình ${parsed.durationDays} ngày (${parsed.availableMinutesPerDay} phút/ngày). Bấm nút bên dưới để Roadmap Architect sinh từng chặng & áp dụng vào bảng nhiệm vụ!`,
        emotion: 'happy',
        scope: 'IN_DOMAIN',
        intent: 'ROADMAP_REQUEST',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          {
            id: 'a-plan',
            label: `🗺️ Tạo lộ trình ${parsed.durationDays} ngày ngay`,
            actionType: 'OPEN_ROADMAP_STUDIO',
            payload: {
              tab: 'plan',
              prompt: parsed.prompt,
              durationDays: parsed.durationDays,
              availableMinutesPerDay: parsed.availableMinutesPerDay,
              level: parsed.level
            }
          }
        ]
      }
    }
    if (isGroup) {
      return {
        agent: 'fox-assistant',
        reply: `Chuỗi cá nhân của ${userName} đang là ${streak} ngày! Group Streak Moderator AI có thể tự soạn tin nhắn thúc đẩy gửi vào phòng chat để cứu chuỗi nhóm trước nửa đêm.`,
        emotion: 'encouraging',
        scope: 'IN_DOMAIN',
        intent: 'GROUP_STREAK',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-grp', label: '🔥 Mở AI Chuỗi Nhóm & FCM', actionType: 'OPEN_ROADMAP_STUDIO', payload: { tab: 'social' } }
        ]
      }
    }
    if (isProgress) {
      return {
        agent: 'fox-assistant',
        reply: `Hôm nay ${userName} đã hoàn thành ${completed}/${total} nhiệm vụ (${pct}%), ví có ${coins} Coin và chuỗi ${streak} ngày. Hoàn thành thêm nhiệm vụ để kích hoạt nhắc nhở mốc 50%/80% nhé!`,
        emotion: pct >= 50 ? 'happy' : 'encouraging',
        scope: 'IN_DOMAIN',
        intent: 'USER_PROGRESS',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-work', label: '✅ Xem danh sách Nhiệm vụ', actionType: 'OPEN_WORK_HUB' },
          { id: 'a-notif', label: '🔔 Mở Trung tâm Thông báo AI', actionType: 'OPEN_NOTIFICATION_CENTER' }
        ]
      }
    }
    if (isMotivation) {
      return {
        agent: 'fox-assistant',
        reply: `Thở nhẹ một hơi nào ${userName}! Chỉ cần hoàn thành 1 bước nhỏ 10 phút để giữ lửa chuỗi ${streak} ngày thôi, Fox luôn ở đây cổ vũ bạn!`,
        emotion: 'encouraging',
        scope: 'IN_DOMAIN',
        intent: 'MOTIVATION',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-recs', label: '✨ Xem gợi ý chia nhỏ từ AI', actionType: 'OPEN_ROADMAP_STUDIO', payload: { tab: 'recs' } }
        ]
      }
    }
    if (isGreeting || isHelp) {
      return {
        agent: 'fox-assistant',
        reply: `Chào ${userName}! Em là Fox AI của LifeQuest — em có thể giúp bạn lập lộ trình AI, nhắc tiến độ 50%/80%, chơi Mini-game báo thức, tư vấn tủ đồ Fox và cứu chuỗi nhóm!`,
        emotion: 'happy',
        scope: 'IN_DOMAIN',
        intent: isGreeting ? 'GREETING' : 'APP_HELP',
        provider: 'lifequest-knowledge-engine',
        suggestedActions: [
          { id: 'a-plan-hi', label: '🗺️ Lập lộ trình AI', actionType: 'OPEN_ROADMAP_STUDIO', payload: { tab: 'plan' } },
          { id: 'a-alarm-hi', label: '⏰ Thử Mini-game báo thức', actionType: 'LAUNCH_ALARM_MINIGAME' }
        ]
      }
    }

    return {
      agent: 'fox-assistant',
      reply: `Ủa câu này ngoài phạm vi rồi ${userName} ơi! Em là Cáo Fox mới chỉ học chuyên sâu về LifeQuest (nhiệm vụ, lộ trình AI, báo thức mini-game, thông báo nhắc nhở 50%, chuỗi nhóm và tủ đồ Fox) thôi à. Bạn muốn em hỗ trợ gì trong LifeQuest không?`,
      emotion: 'curious',
      scope: 'OUT_OF_DOMAIN',
      intent: 'OUT_OF_SCOPE',
      provider: 'lifequest-knowledge-engine',
      suggestedActions: [
        { id: 'a-ood-plan', label: '🗺️ Thiết kế lộ trình AI', actionType: 'OPEN_ROADMAP_STUDIO', payload: { tab: 'plan' } },
        { id: 'a-ood-style', label: '🦊 Gợi ý trang trí Fox', actionType: 'OPEN_WARDROBE_STYLIST', payload: { tab: 'smart' } },
        { id: 'a-ood-alarm', label: '⏰ Thử Mini-game báo thức', actionType: 'LAUNCH_ALARM_MINIGAME' }
      ]
    }
  },

  generateAlarmMinigame(input?: {
    miniGameType?: PlayableAlarmMiniGameType
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD'
  }): AlarmMinigameChallenge {
    const type = input?.miniGameType ?? 'MEMORY_SEQUENCE'
    const difficulty = input?.difficulty ?? 'MEDIUM'
    const rewardXp = difficulty === 'HARD' ? 45 : difficulty === 'MEDIUM' ? 30 : 20
    const rewardCoin = difficulty === 'HARD' ? 25 : difficulty === 'MEDIUM' ? 15 : 10
    const affirmation = 'Tôi hoàn thành mục tiêu sáng nay để giữ chuỗi LifeQuest'

    if (type === 'MATH') {
      return {
        agent: 'alarm-coach',
        challengeId: `local-mg-${Date.now()}`,
        miniGameType: 'MATH',
        difficulty,
        title: `Toán tỉnh ngủ (${difficulty})`,
        instruction: 'Giải đúng 2 phép tính nhanh để tắt báo thức.',
        affirmation,
        foxPrompt: 'Dậy thôi nào! Giải nhanh 2 phép tính nhỏ là tỉnh táo ngay!',
        rewardXp,
        rewardCoin,
        mathProblems: [
          { expression: '18 + 27', answer: 45 },
          { expression: '34 + 19', answer: 53 }
        ]
      }
    }
    if (type === 'TYPING') {
      return {
        agent: 'alarm-coach',
        challengeId: `local-mg-${Date.now()}`,
        miniGameType: 'TYPING',
        difficulty,
        title: `Gõ lời khẳng định sáng (${difficulty})`,
        instruction: 'Gõ chính xác câu khẳng định bên dưới để tắt chuông báo thức.',
        affirmation,
        foxPrompt: 'Gõ câu khẳng định năng lượng này để nạp tinh thần nhé!',
        rewardXp,
        rewardCoin,
        typingTarget: affirmation
      }
    }
    if (type === 'QUICK_TAP') {
      return {
        agent: 'alarm-coach',
        challengeId: `local-mg-${Date.now()}`,
        miniGameType: 'QUICK_TAP',
        difficulty,
        title: `Chạm đánh thức Fox (${difficulty})`,
        instruction: 'Bấm liên tục 12 lần trong 12 giây để tắt báo thức!',
        affirmation,
        foxPrompt: 'Bấm thật nhanh vào chuông để đánh bay cơn buồn ngủ nào!',
        rewardXp,
        rewardCoin,
        quickTapTargetCount: 12,
        quickTapTimeLimitSeconds: 12
      }
    }
    return {
      agent: 'alarm-coach',
      challengeId: `local-mg-${Date.now()}`,
      miniGameType: 'MEMORY_SEQUENCE',
      difficulty,
      title: `Chuỗi trí nhớ tỉnh táo (${difficulty})`,
      instruction: 'Ghi nhớ thứ tự 4 biểu tượng phát sáng rồi bấm lại đúng trình tự để tắt báo thức.',
      affirmation,
      foxPrompt: `Nhìn kỹ 4 biểu tượng này nhé — bấm đúng là nhận ngay +${rewardXp} XP!`,
      rewardXp,
      rewardCoin,
      memorySequence: ['fox', 'fire', 'star', 'book'],
      memoryPalette: [
        { id: 'fox', label: 'Cáo Fox', emoji: '🦊' },
        { id: 'fire', label: 'Ngọn lửa', emoji: '🔥' },
        { id: 'star', label: 'Ngôi sao', emoji: '⭐' },
        { id: 'book', label: 'Sách học', emoji: '📚' }
      ]
    }
  },

  getDailyWakeupAlarm(input?: { userId?: string; dateKey?: string; alarmTime?: string }): DailyWakeupAlarmStatus {
    const now = new Date()
    const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const dateKey = input?.dateKey?.trim() || fallbackDate
    const alarmTime = input?.alarmTime?.trim() || '07:00'
    const existing = LOCAL_DAILY_WAKEUP_STORE.get(dateKey)
    if (existing) return existing

    const pool = localLastWakeupGame
      ? LOCAL_PLAYABLE_GAMES.filter((g) => g !== localLastWakeupGame)
      : LOCAL_PLAYABLE_GAMES
    let hash = 0
    for (let i = 0; i < dateKey.length; i += 1) {
      hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0
    }
    const chosen = pool[hash % pool.length]
    const status: DailyWakeupAlarmStatus = {
      agent: 'alarm-coach',
      dateKey,
      alarmTime,
      questTitle: `Đánh thức cáo (${alarmTime})`,
      completedToday: false,
      completedAt: null,
      lastPlayedMiniGameType: localLastWakeupGame,
      todayChallenge: aiLocalFallback.generateAlarmMinigame({ miniGameType: chosen, difficulty: 'MEDIUM' })
    }
    LOCAL_DAILY_WAKEUP_STORE.set(dateKey, status)
    return status
  },

  completeDailyWakeupAlarm(input?: { userId?: string; dateKey?: string }): DailyWakeupAlarmStatus {
    const current = aiLocalFallback.getDailyWakeupAlarm(input)
    localLastWakeupGame = current.todayChallenge.miniGameType
    const updated: DailyWakeupAlarmStatus = {
      ...current,
      completedToday: true,
      completedAt: new Date().toISOString(),
      lastPlayedMiniGameType: localLastWakeupGame
    }
    LOCAL_DAILY_WAKEUP_STORE.set(current.dateKey, updated)
    return updated
  },

  verifyTaskProof(input: ProofVerificationRequest): ProofVerificationResponse {
    const lowerNote = `${input.fileName ?? ''} ${input.userNote ?? ''}`.toLowerCase()
    const isUnrelated = /(trà sữa|tra sua|game|meme|không liên quan|khong lien quan|random)/i.test(lowerNote)
    if (isUnrelated) {
      return {
        questId: input.questId,
        verified: false,
        verdict: 'REJECTED',
        confidenceScore: 0.24,
        detectedObjects: ['nội dung chưa liên quan nhiệm vụ'],
        reason: `Ảnh/ghi chú chưa khớp với nhiệm vụ "${input.questTitle}". Hãy chụp đúng hoạt động thực tế nhé!`,
        foxReaction: `Ủa khoan đã! Ảnh này hơi lệch pha với "${input.questTitle}" rồi nha — bạn gửi ảnh đúng hoạt động giúp Fox duyệt ngay nhé!`,
        suggestedCaption: '',
        recommendedShareTargets: [],
        provider: 'semantic-fallback'
      }
    }
    return {
      questId: input.questId,
      verified: true,
      verdict: 'APPROVED',
      qualityBadge: 'EXCELLENT',
      confidenceScore: 0.9,
      bonusXp: 10,
      duplicateDetected: false,
      qualityRubric: {
        relevanceScore: 92,
        authenticityScore: 90,
        effortScore: 88,
        clarityScore: 88,
        overallScore: 90
      },
      detectedObjects: ['ảnh xác thực hợp lệ', input.questTitle.slice(0, 30)],
      reason: `Ảnh xác thực khớp tốt với "${input.questTitle}".`,
      foxReaction: `Tuyệt vời! Fox xác nhận hoàn thành "${input.questTitle}" (+10 Bonus XP ⭐).`,
      suggestedCaption: `Vừa hoàn thành "${input.questTitle}" cùng Fox trên LifeQuest ✅🦊`,
      recommendedShareTargets: ['PRIVATE_JOURNAL', 'GROUP_CHAT', 'SOCIAL_FEED'],
      provider: 'semantic-fallback'
    }
  },

  requestDailyReflection(input: DailyReflectionRequest): DailyReflectionResponse {
    const pct = Math.min(100, Math.round((input.completedCount / Math.max(1, input.totalCount)) * 100))
    const persona = input.personaStyle ?? 'WARM_COACH'
    return {
      headline: `Tổng kết cuối ngày cùng Fox (${pct}%)`,
      summary: `Hôm nay bạn hoàn thành ${input.completedCount}/${input.totalCount} nhiệm vụ và giữ chuỗi ${input.currentStreak ?? 12} ngày.`,
      highlightOfDay: `Duy trì nhịp hoàn thành ${pct}% cùng ${input.verifiedProofCount ?? 0} ảnh đã xác thực.`,
      tomorrowTip: 'Sáng mai dậy đúng 07:00 nhận Bonus XP khởi đầu ngày mới nhé!',
      foxSignOff: 'Nghỉ ngơi thật ngon nhé, Fox luôn ở đây đồng hành cùng bạn!',
      completionPercent: pct,
      personaStyle: persona,
      provider: 'reflection-engine'
    }
  }
}
