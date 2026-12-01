import { CalendarEventDocument } from '../schemas/event.schema'

/** Bytes a line may hold (RFC 5545). */
const LINE_LIMIT = 75

const escapeText = (value: string) =>
  value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')

/** `20261205T013000Z` */
const utc = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '')

/** Splits a long line without cutting a character; the next ones start with a space. */
function fold(line: string): string {
  const parts = ['']
  let size = 0
  for (const char of line) {
    const bytes = Buffer.byteLength(char)
    if (size + bytes > LINE_LIMIT) {
      parts.push(' ')
      size = 1
    }
    parts[parts.length - 1] += char
    size += bytes
  }
  return parts.join('\r\n')
}

/** An iCalendar file, which calendar apps import. */
export function toCalendarFile(event: CalendarEventDocument, lang: 'vi' | 'en'): string {
  const location = [event.venue[lang], event.city[lang]].filter(Boolean).join(', ')
  const description = event.description[lang]
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//cms-base//events//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@cms-base`,
    `DTSTAMP:${utc(event.updatedAt)}`,
    `DTSTART:${utc(event.startAt)}`,
    `DTEND:${utc(event.endAt)}`,
    `SUMMARY:${escapeText(event.title[lang])}`,
    location && `LOCATION:${escapeText(location)}`,
    description && `DESCRIPTION:${escapeText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ]
  return lines.filter(Boolean).map(fold).join('\r\n') + '\r\n'
}
