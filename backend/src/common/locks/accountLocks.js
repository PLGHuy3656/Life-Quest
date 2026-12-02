/**
 * Canonical per-user transaction lock ordering for LifeQuest Economy & Heart domains.
 *
 * STRICT LOCK ACQUISITION ORDER (prevents deadlocks across concurrent operations):
 *   1. acquireUserEconomyLock(tx, userId) — Coin balance, XP, Shop purchase, Activity reward, Coin Heart recovery
 *   2. acquireUserHeartLock(tx, userId)   — HeartAccount, HeartDailyEvaluation, HeartLedger, Loss & Recovery
 *
 * Any transaction touching BOTH Economy and Heart (e.g., Coin Heart Recovery) MUST acquire
 * user_economy FIRST and user_heart SECOND.
 */
export async function acquireUserEconomyLock(tx, userId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user_economy:${userId}`}))`
}

export async function acquireUserHeartLock(tx, userId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user_heart:${userId}`}))`
}
