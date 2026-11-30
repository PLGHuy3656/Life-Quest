import type {
  DataSource,
  FriendProfileSnapshot,
  FriendSuggestionItem,
  FriendSuggestionsRequest,
  FriendSuggestionsResponse
} from '../domain/types.js'
import {
  MOCK_CURRENT_USER_PROFILE,
  MOCK_FRIEND_CANDIDATES
} from '../mock/socialFriendsFixtures.js'

const VIETNAMESE_STOP_WORDS = new Set([
  'va', 'cua', 'cho', 'moi', 'ngay', 'tuan', 'thang', 'nam', 'voi', 'trong',
  'lam', 'hoc', 'tap', 'luyen', 'hoan', 'thanh', 'xay', 'dung', 'muc', 'tieu',
  'the', 'and', 'for', 'with', 'daily', 'every', 'day'
])

function normalizeTokenText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractTopicTokens(titles: string[], categories: string[]): Set<string> {
  const tokens = new Set<string>()
  for (const cat of categories) {
    const norm = normalizeTokenText(cat)
    if (norm) tokens.add(norm)
  }
  for (const title of titles) {
    const words = normalizeTokenText(title).split(' ')
    for (const w of words) {
      if (w.length >= 2 && !VIETNAMESE_STOP_WORDS.has(w)) {
        tokens.add(w)
      }
    }
  }
  return tokens
}

function deriveInitials(displayName: string, provided?: string): string {
  if (provided?.trim()) return provided.trim().slice(0, 2).toUpperCase()
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function computeCircularHourDiff(hourA: number, hourB: number): number {
  const raw = Math.abs(hourA - hourB)
  return Math.min(raw, 24 - raw)
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

export function generateFriendSuggestions(req: FriendSuggestionsRequest = {}): FriendSuggestionsResponse {
  const hasLiveInput = Boolean(req.currentUser && req.candidates && req.candidates.length > 0)
  const useMock = !hasLiveInput && req.useMockIfEmpty !== false
  const dataSource: DataSource = hasLiveInput ? 'LIVE' : 'MOCK'

  const currentUser: FriendProfileSnapshot = req.currentUser ?? (useMock ? MOCK_CURRENT_USER_PROFILE : {
    userId: 'u-self',
    username: 'user',
    displayName: 'Bạn'
  })

  const rawCandidates: FriendProfileSnapshot[] = hasLiveInput
    ? (req.candidates ?? [])
    : (useMock ? MOCK_FRIEND_CANDIDATES : [])

  const limit = Math.max(1, Math.min(30, req.limit ?? 10))
  const existingFriendSet = new Set(currentUser.friendIds ?? [])
  const blockedSet = new Set(currentUser.blockedUserIds ?? [])
  const currentTokens = extractTopicTokens(
    currentUser.goalTitles ?? [],
    currentUser.questCategories ?? []
  )
  const currentTz = currentUser.timezone || 'Asia/Ho_Chi_Minh'
  const currentHour = currentUser.preferredActiveHour ?? 20
  const currentLevel = currentUser.level ?? 1
  const currentStreak = currentUser.currentStreak ?? 0

  let totalExcluded = 0
  const scored: FriendSuggestionItem[] = []

  for (const candidate of rawCandidates) {
    const candidateBlockedCurrent = (candidate.blockedUserIds ?? []).includes(currentUser.userId)
    if (
      candidate.userId === currentUser.userId ||
      existingFriendSet.has(candidate.userId) ||
      blockedSet.has(candidate.userId) ||
      candidateBlockedCurrent
    ) {
      totalExcluded += 1
      continue
    }

    // 1. Mutual Friends (30 points max — 10 pts per mutual up to 3)
    const mutualFriendsCount = (candidate.friendIds ?? []).filter((id) =>
      existingFriendSet.has(id)
    ).length
    const mutualFriendsScore = Math.min(30, mutualFriendsCount * 10)

    // 2. Shared Goals & Categories (35 points max)
    const candidateTokens = extractTopicTokens(
      candidate.goalTitles ?? [],
      candidate.questCategories ?? []
    )
    const sharedTopics: string[] = []
    for (const token of candidateTokens) {
      if (currentTokens.has(token)) {
        sharedTopics.push(token)
      }
    }
    const minSize = Math.max(1, Math.min(currentTokens.size, candidateTokens.size))
    const overlapRatio = sharedTopics.length / minSize
    const sharedGoalsScore = Math.min(
      35,
      Math.round(overlapRatio * 20 + Math.min(sharedTopics.length, 3) * 6)
    )

    // 3. Active Schedule Rhythm (20 points max)
    const candidateTz = candidate.timezone || 'Asia/Ho_Chi_Minh'
    const sameTimezone = candidateTz === currentTz
    const candidateHour = candidate.preferredActiveHour ?? 20
    const hourDiff = computeCircularHourDiff(currentHour, candidateHour)
    const tzScore = sameTimezone ? 8 : 0
    const hourScore = hourDiff === 0 ? 12 : hourDiff <= 1 ? 9 : hourDiff <= 2 ? 6 : hourDiff <= 4 ? 3 : 0
    const scheduleRhythmScore = tzScore + hourScore

    // 4. Level & Streak Accountability Closeness (15 points max)
    const candLevel = candidate.level ?? 1
    const candStreak = candidate.currentStreak ?? 0
    const levelDiff = Math.abs(currentLevel - candLevel)
    const streakDiff = Math.abs(currentStreak - candStreak)
    const levelPts = Math.max(0, 8 - levelDiff * 2)
    const streakPts = Math.max(0, 7 - Math.floor(streakDiff / 3))
    const levelStreakScore = Math.min(15, levelPts + streakPts)

    const matchScore = Math.min(
      100,
      mutualFriendsScore + sharedGoalsScore + scheduleRhythmScore + levelStreakScore
    )

    const matchTags: string[] = []
    if (mutualFriendsCount > 0) {
      matchTags.push(`${mutualFriendsCount} bạn chung`)
    }
    if (sharedTopics.length > 0) {
      matchTags.push(`Cùng chủ đề: ${sharedTopics.slice(0, 2).join(', ')}`)
    }
    if (sameTimezone && hourDiff <= 1) {
      matchTags.push(`Cùng khung giờ ${formatHourLabel(candidateHour)}`)
    }
    if (candStreak >= 7) {
      matchTags.push(`Chuỗi ${candStreak} ngày`)
    }
    if (matchTags.length === 0) {
      matchTags.push(`Cấp độ ${candLevel}`)
    }

    const highlightReason =
      sharedTopics.length > 0
        ? `cùng quan tâm ${sharedTopics.slice(0, 2).join(', ')}`
        : mutualFriendsCount > 0
          ? `có ${mutualFriendsCount} bạn chung`
          : `cùng nhịp sinh hoạt quanh ${formatHourLabel(candidateHour)}`

    const foxReason = `Fox thấy ${candidate.displayName} rất hợp đồng hành cùng bạn vì ${highlightReason} (${matchScore}% hợp cạ).`
    const suggestedIcebreaker =
      sharedTopics.length > 0
        ? `Chào ${candidate.displayName}! Mình thấy tụi mình cùng mục tiêu ${sharedTopics[0]}, kết bạn giữ chuỗi Duo cùng nhau nhé!`
        : `Chào ${candidate.displayName}! Kết bạn trên LifeQuest để cùng hoàn thành nhiệm vụ mỗi ngày nhé!`

    scored.push({
      userId: candidate.userId,
      username: candidate.username,
      displayName: candidate.displayName,
      avatarInitials: deriveInitials(candidate.displayName, candidate.avatarInitials),
      level: candLevel,
      currentStreak: candStreak,
      matchScore,
      scoreBreakdown: {
        mutualFriendsScore,
        sharedGoalsScore,
        scheduleRhythmScore,
        levelStreakScore
      },
      mutualFriendsCount,
      sharedTopics: sharedTopics.slice(0, 5),
      matchTags: matchTags.slice(0, 4),
      foxReason,
      suggestedIcebreaker,
      relationshipStatus: 'NONE'
    })
  }

  scored.sort((a, b) => b.matchScore - a.matchScore || b.mutualFriendsCount - a.mutualFriendsCount)
  const topSuggestions = scored.slice(0, limit)

  const foxSummary =
    topSuggestions.length > 0
      ? `Fox tìm thấy ${topSuggestions.length} bạn đồng hành hợp cạ nhất (cao nhất ${topSuggestions[0].matchScore}% với ${topSuggestions[0].displayName}).`
      : 'Hiện chưa có gợi ý kết bạn mới. Hãy cập nhật thêm mục tiêu để Fox tìm bạn đồng hành chuẩn hơn nhé!'

  return {
    userId: currentUser.userId,
    totalEvaluated: rawCandidates.length,
    totalExcluded,
    dataSource,
    foxSummary,
    suggestions: topSuggestions
  }
}
