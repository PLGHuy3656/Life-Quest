import ApiError from '../../common/errors/ApiError.js'

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini'
const DEFAULT_TIMEOUT_MS = 25000
const MIN_TIMEOUT_MS = 3000
const MAX_TIMEOUT_MS = 60000

let testExecutor = null

export function setAiProviderExecutorForTests(fn) {
  testExecutor = typeof fn === 'function' ? fn : null
}

export function resetAiProviderExecutorForTests() {
  testExecutor = null
}

function getTimeoutMs() {
  const parsed = Number(process.env.AI_TIMEOUT_MS)
  if (!Number.isFinite(parsed)) return DEFAULT_TIMEOUT_MS
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.floor(parsed)))
}

function resolveProviderConfig() {
  const rawProvider = String(process.env.AI_PROVIDER || '').trim().toUpperCase()
  const geminiKey = String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim()
  const openaiKey = String(process.env.OPENAI_API_KEY || '').trim()

  let provider = rawProvider
  if (!provider) {
    if (geminiKey) provider = 'GEMINI'
    else if (openaiKey) provider = 'OPENAI'
    else provider = 'GEMINI'
  }

  const apiKey = provider === 'OPENAI' ? openaiKey : geminiKey
  const defaultModel = provider === 'OPENAI' ? DEFAULT_OPENAI_MODEL : DEFAULT_GEMINI_MODEL
  const model = String(process.env.AI_MODEL || defaultModel).trim() || defaultModel

  return {
    provider,
    model,
    apiKey,
    configured: Boolean(apiKey),
    timeoutMs: getTimeoutMs()
  }
}

export function getProviderStatus() {
  const cfg = resolveProviderConfig()
  const maxRequestsPerWindow = Number(process.env.AI_RATE_LIMIT_MAX) || 10
  const windowMs = Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60000

  return {
    configured: cfg.configured || Boolean(testExecutor),
    provider: cfg.provider,
    model: cfg.model,
    status: cfg.configured || Boolean(testExecutor) ? 'READY' : 'CONFIG_REQUIRED',
    proofReviewMode: 'ADVISORY_DEFERRED',
    rateLimit: {
      maxRequestsPerWindow,
      windowMs
    }
  }
}

function buildPlanSystemPrompt() {
  return [
    'You are LifeQuest AI Planner. Return ONLY a strict JSON object (no markdown fences, no commentary).',
    'Schema:',
    '{',
    '  "title": "string (3-180 chars)",',
    '  "category": "string (max 50 chars)",',
    '  "timeframeDays": number (1-365),',
    '  "dailyAvailableMinutes": number (5-1440),',
    '  "goal": { "title": "string (3-180 chars)", "description": "string (max 800 chars)" },',
    '  "milestones": [',
    '    {',
    '      "title": "string (2-180 chars)",',
    '      "position": number (1-based),',
    '      "quests": [',
    '        {',
    '          "title": "string (2-180 chars)",',
    '          "description": "string (max 800 chars)",',
    '          "priority": 1 | 2 | 3 (1=HIGH, 2=MEDIUM, 3=LOW),',
    '          "type": "SIMPLE" | "QUANTITY" | "DURATION" | "PROGRESS" | "FOCUS",',
    '          "estimatedDurationSeconds": number (300-14400),',
    '          "scheduleType": "ONE_TIME" | "RECURRING",',
    '          "dayOffset": number (0 to timeframeDays-1),',
    '          "recurrenceFrequency": "DAILY" | "WEEKLY" (only when scheduleType is RECURRING)',
    '        }',
    '      ]',
    '    }',
    '  ]',
    '}',
    'Use 2 to 4 milestones and 1 to 4 concrete quests per milestone. Include at least one RECURRING daily habit quest and one ONE_TIME task quest. Respond in the same language as the user prompt.'
  ].join('\n')
}

function buildUserPrompt({ prompt, timeframeDays, dailyAvailableMinutes, targetCategory, feedback }) {
  const parts = [
    `Goal request: ${prompt}`,
    `Timeframe (days): ${timeframeDays}`,
    `Daily available minutes: ${dailyAvailableMinutes}`,
    `Category: ${targetCategory || 'General'}`
  ]
  if (feedback) {
    parts.push(`Revision feedback from user: ${feedback}`)
  }
  return parts.join('\n')
}

function parseJsonFromModelText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new ApiError(502, 'AI provider returned empty output', 'AI_OUTPUT_INVALID')
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(cleaned)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Root JSON is not an object')
    }
    return parsed
  } catch {
    throw new ApiError(502, 'AI provider returned malformed JSON output', 'AI_OUTPUT_INVALID')
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new ApiError(504, 'AI provider request timed out. Please retry.', 'AI_PROVIDER_TIMEOUT')
    }
    throw new ApiError(502, 'Unable to reach AI provider.', 'AI_PROVIDER_UNAVAILABLE')
  } finally {
    clearTimeout(timer)
  }
}

async function invokeGemini(cfg, systemPrompt, userPrompt) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`
  const response = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json'
        }
      })
    },
    cfg.timeoutMs
  )

  if (response.status === 401 || response.status === 403) {
    throw new ApiError(502, 'Khóa API của dịch vụ AI không hợp lệ hoặc bị từ chối truy cập.', 'AI_PROVIDER_AUTH_FAILED')
  }
  if (response.status === 404) {
    throw new ApiError(502, `Mô hình AI "${cfg.model}" hiện không khả dụng.`, 'AI_MODEL_UNAVAILABLE')
  }
  if (response.status === 429) {
    throw new ApiError(429, 'Dịch vụ AI tạm quá tải hạn mức. Vui lòng thử lại sau giây lát.', 'AI_PROVIDER_RATE_LIMITED')
  }
  if (!response.ok) {
    const code = response.status >= 500 ? 'AI_PROVIDER_UPSTREAM_ERROR' : 'AI_PROVIDER_REQUEST_FAILED'
    throw new ApiError(502, `AI provider request failed (HTTP ${response.status})`, code)
  }

  const data = await response.json().catch(() => null)
  const parts = data?.candidates?.[0]?.content?.parts || []
  const answerPart = parts.find((p) => typeof p?.text === 'string' && !p?.thought) || parts[0]
  const text = answerPart?.text
  return parseJsonFromModelText(text)
}

async function invokeOpenAi(cfg, systemPrompt, userPrompt) {
  const baseUrl = String(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')
  const endpoint = `${baseUrl}/chat/completions`
  const response = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      })
    },
    cfg.timeoutMs
  )

  if (response.status === 429) {
    throw new ApiError(429, 'AI provider rate limit exceeded. Please retry shortly.', 'AI_PROVIDER_RATE_LIMITED')
  }
  if (!response.ok) {
    const code = response.status >= 500 ? 'AI_PROVIDER_UPSTREAM_ERROR' : 'AI_PROVIDER_REQUEST_FAILED'
    throw new ApiError(502, `AI provider request failed (HTTP ${response.status})`, code)
  }

  const data = await response.json().catch(() => null)
  const text = data?.choices?.[0]?.message?.content
  return parseJsonFromModelText(text)
}

export async function generateStructuredPlan(request) {
  const cfg = resolveProviderConfig()
  const systemPrompt = buildPlanSystemPrompt()
  const userPrompt = buildUserPrompt(request)

  if (testExecutor) {
    const raw = await testExecutor({ ...request, systemPrompt, userPrompt, provider: cfg.provider, model: cfg.model })
    const parsed = typeof raw === 'string' ? parseJsonFromModelText(raw) : raw
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ApiError(502, 'AI provider returned malformed structured output', 'AI_OUTPUT_INVALID')
    }
    return {
      rawPlan: parsed,
      provider: cfg.provider,
      model: cfg.model
    }
  }

  if (!cfg.configured) {
    throw new ApiError(
      503,
      'AI Studio chưa được cấu hình khóa API phía máy chủ (thiếu GEMINI_API_KEY hoặc OPENAI_API_KEY).',
      'AI_PROVIDER_NOT_CONFIGURED'
    )
  }

  // Bounded retry: at most 1 retry on transient 5xx/network failure; never retry 429/4xx/timeout
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const rawPlan =
        cfg.provider === 'OPENAI'
          ? await invokeOpenAi(cfg, systemPrompt, userPrompt)
          : await invokeGemini(cfg, systemPrompt, userPrompt)
      return {
        rawPlan,
        provider: cfg.provider,
        model: cfg.model
      }
    } catch (err) {
      lastError = err
      const retryable =
        err instanceof ApiError &&
        (err.errorCode === 'AI_PROVIDER_UNAVAILABLE' || err.errorCode === 'AI_PROVIDER_UPSTREAM_ERROR')
      if (!retryable || attempt === 1) {
        throw err
      }
    }
  }
  throw lastError
}
