import ApiError from '../../common/errors/ApiError.js'

const buckets = new Map()

export function resetAiRateLimiterForTests() {
  buckets.clear()
}

export function aiRateLimiter(req, _res, next) {
  const userId = req.user?.id || req.ip || 'anonymous'
  const maxRequests = Math.max(1, Number(process.env.AI_RATE_LIMIT_MAX) || 10)
  const windowMs = Math.max(1000, Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60000)
  const now = Date.now()
  const cutoff = now - windowMs

  const timestamps = (buckets.get(userId) || []).filter((ts) => ts > cutoff)
  if (timestamps.length >= maxRequests) {
    buckets.set(userId, timestamps)
    return next(
      new ApiError(
        429,
        'Bạn đã gửi quá nhiều yêu cầu AI trong thời gian ngắn. Vui lòng thử lại sau ít phút.',
        'AI_RATE_LIMIT_EXCEEDED'
      )
    )
  }

  timestamps.push(now)
  buckets.set(userId, timestamps)

  // Bound map size to prevent memory leaks under many distinct users
  if (buckets.size > 5000) {
    const oldestKey = buckets.keys().next().value
    if (oldestKey) buckets.delete(oldestKey)
  }

  return next()
}
