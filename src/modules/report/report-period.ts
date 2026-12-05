/** Vietnam has no daylight saving time, so a fixed offset is exact. */
export const REPORT_TIMEZONE = '+07:00'
const OFFSET_MS = 7 * 60 * 60 * 1000

export interface Month {
  /** `YYYY-MM` */
  key: string
  /** The first instant of the month in Vietnam. */
  start: Date
}

/** The last `count` months up to the one of `now`, oldest first. */
export function lastMonths(now: Date, count: number): Month[] {
  const local = new Date(now.getTime() + OFFSET_MS)
  return Array.from({ length: count }, (_, index) => {
    const first = Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - (count - 1 - index), 1)
    return { key: new Date(first).toISOString().slice(0, 7), start: new Date(first - OFFSET_MS) }
  })
}
