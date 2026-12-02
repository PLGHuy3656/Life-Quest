/**
 * Strictly isolated test-clock resolver.
 * Never active in production, development, or Primary Docker runtime.
 * Requires ALL FOUR conditions:
 *   1. process.env.NODE_ENV === 'test'
 *   2. process.env.ALLOW_TEST_CLOCK === 'true'
 *   3. process.env.TEST_CLOCK_SECRET is a non-empty server secret (>= 16 chars)
 *   4. Request header 'x-test-clock-secret' matches process.env.TEST_CLOCK_SECRET
 */
export function resolveTestClock(req) {
  if (process.env.NODE_ENV !== 'test') return undefined
  if (process.env.ALLOW_TEST_CLOCK !== 'true') return undefined
  const secret = process.env.TEST_CLOCK_SECRET
  if (typeof secret !== 'string' || secret.length < 16) return undefined
  if (!req || typeof req.get !== 'function') return undefined
  if (req.get('x-test-clock-secret') !== secret) return undefined
  const raw = req.get('x-test-now')
  return raw || undefined
}
