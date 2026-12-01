/** Seats one registration may take. */
export const MAX_ATTENDEES = 10

/** Dates without a time, such as the deadline, are days in Vietnam. */
const UTC_OFFSET = '+07:00'

/**
 * Registration closes when the event starts, or at the end of the deadline day if that is earlier.
 * `deadline` is `YYYY-MM-DD`; empty means there is none.
 */
export function registrationClosesAt(startAt: Date, deadline?: string): Date {
  if (!deadline) return startAt
  const endOfDay = new Date(`${deadline}T23:59:59.999${UTC_OFFSET}`)
  return endOfDay < startAt ? endOfDay : startAt
}
