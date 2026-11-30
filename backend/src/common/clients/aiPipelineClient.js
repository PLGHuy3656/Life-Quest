const DEFAULT_URL = 'http://127.0.0.1:8001'
const DEFAULT_TIMEOUT_MS = 8000

const getConfig = (overrides = {}) => {
  const baseUrl = (overrides.baseUrl || process.env.AI_PIPELINE_URL || DEFAULT_URL).replace(/\/+$/, '')
  const serviceKey = (overrides.serviceKey !== undefined ? overrides.serviceKey : (process.env.AI_PIPELINE_SERVICE_KEY || '')).trim()
  const rawTimeout = Number(overrides.timeoutMs || process.env.AI_PIPELINE_TIMEOUT_MS || DEFAULT_TIMEOUT_MS)
  const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout >= 500 ? rawTimeout : DEFAULT_TIMEOUT_MS
  return { baseUrl, serviceKey, timeoutMs }
}

const postToPipeline = async (path, payload, overrides = {}) => {
  const { baseUrl, serviceKey, timeoutMs } = getConfig(overrides)
  const fetchFn = overrides.fetchImpl || globalThis.fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const headers = { 'Content-Type': 'application/json' }
    if (serviceKey) {
      headers['x-ai-service-key'] = serviceKey
    }

    const response = await fetchFn(`${baseUrl}${path}`, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify(payload)
    })

    let json = null
    try {
      json = await response.json()
    } catch {
      json = null
    }

    if (!response.ok || !json || json.success !== true) {
      return {
        ok: false,
        status: response.status,
        error: json?.error?.code || `AI_PIPELINE_HTTP_${response.status}`,
        message: json?.error?.message || 'AI pipeline request failed'
      }
    }

    return {
      ok: true,
      data: json.data
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err?.name === 'AbortError' ? 'AI_PIPELINE_TIMEOUT' : 'AI_PIPELINE_UNAVAILABLE',
      message: err?.message || 'Unable to reach AI pipeline'
    }
  } finally {
    clearTimeout(timer)
  }
}

export const aiPipelineClient = {
  generatePlan: (input, overrides) => postToPipeline('/v1/plans/generate', input, overrides),
  regeneratePlan: (input, overrides) => postToPipeline('/v1/plans/regenerate', input, overrides),
  analyzeRecommendations: (snapshot, overrides) => postToPipeline('/v1/recommendations/analyze', snapshot, overrides),
  requestGroupChatAssist: (input, overrides) => postToPipeline('/v1/social/group-assist', input, overrides),
  requestFriendSuggestions: (input, overrides) => postToPipeline('/v1/social/friend-suggestions', input, overrides),
  requestMemoriesCollage: (input, overrides) => postToPipeline('/v1/social/memories-collage', input, overrides),
  requestChallengeRescue: (input, overrides) => postToPipeline('/v1/social/challenge-rescue', input, overrides)
}
