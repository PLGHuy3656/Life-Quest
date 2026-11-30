const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh'

const getTimeZoneOffsetMs = (date, timeZone) => {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  })

  const parts = dtf.formatToParts(date)
  const map = {}
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value)
    }
  }

  const asUtcMs = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second)
  return asUtcMs - Math.floor(date.getTime() / 1000) * 1000
}

const localMidnightToUtc = (year, month, day, timeZone) => {
  const approxUtc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
  const offset1 = getTimeZoneOffsetMs(approxUtc, timeZone)
  const candidate = new Date(approxUtc.getTime() - offset1)
  const offset2 = getTimeZoneOffsetMs(candidate, timeZone)
  return offset1 === offset2 ? candidate : new Date(approxUtc.getTime() - offset2)
}

export const getBusinessDayBoundaries = (now = new Date(), timeZone = process.env.CRON_TIMEZONE || DEFAULT_TIMEZONE) => {
  const d = new Date(now)
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  const parts = dtf.formatToParts(d)
  const map = {}
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value)
    }
  }

  const todayDateOnly = new Date(Date.UTC(map.year, map.month - 1, map.day, 0, 0, 0, 0))
  const yesterdayDateOnly = new Date(Date.UTC(map.year, map.month - 1, map.day - 1, 0, 0, 0, 0))

  const todayStartUtc = localMidnightToUtc(
    todayDateOnly.getUTCFullYear(),
    todayDateOnly.getUTCMonth() + 1,
    todayDateOnly.getUTCDate(),
    timeZone
  )
  const yesterdayStartUtc = localMidnightToUtc(
    yesterdayDateOnly.getUTCFullYear(),
    yesterdayDateOnly.getUTCMonth() + 1,
    yesterdayDateOnly.getUTCDate(),
    timeZone
  )

  return {
    timezone: timeZone,
    todayDateKey: todayDateOnly.toISOString().slice(0, 10),
    yesterdayDateKey: yesterdayDateOnly.toISOString().slice(0, 10),
    todayDateOnly,
    yesterdayDateOnly,
    todayStartUtc,
    yesterdayStartUtc
  }
}
