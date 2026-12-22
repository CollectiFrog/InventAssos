// Calendar days as « YYYY-MM-DD » texts in the platform's time zone: what date inputs send, what
// PostgreSQL reads, and what compares in order as plain text.

/** A calendar day, « 2027-04-10 ». */
export type Day = string

const timeZone = 'Europe/Paris'
const isoFormat = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' })

/** The current day in the platform's time zone. */
export function today(now: Date = new Date()): Day {
  return isoFormat.format(now)
}

/** Days are handled at noon UTC, far from any midnight or clock change. */
function toDate(day: Day): Date {
  return new Date(`${day}T12:00:00Z`)
}

/** Reads a day from a form or a URL; null for anything but a real date of this century. */
export function parseDay(value: string | null | undefined): Day | null {
  if (!value || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return null
  const date = toDate(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null
}

export function addDays(day: Day, count: number): Day {
  const date = toDate(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

/** `count` days in a row from `first`. */
export function daysFrom(first: Day, count: number): Day[] {
  return Array.from({ length: count }, (_, index) => addDays(first, index))
}

/** How many days from `first` to `last`, both included. */
export function dayCount(first: Day, last: Day): number {
  return Math.round((toDate(last).getTime() - toDate(first).getTime()) / 86_400_000) + 1
}

/** The Monday of the day's week. */
export function mondayOf(day: Day): Day {
  return addDays(day, -((toDate(day).getUTCDay() + 6) % 7))
}

/** The first day of the day's month. */
export function monthOf(day: Day): Day {
  return `${day.slice(0, 7)}-01`
}

/** The first day of the month `count` months after the day's. */
export function addMonths(day: Day, count: number): Day {
  const date = toDate(monthOf(day))
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 10)
}

/** The day's number in its month, 1 to 31. */
export function dayOfMonth(day: Day): number {
  return Number(day.slice(8))
}

const utc = { timeZone: 'UTC' } as const
const longFormat = new Intl.DateTimeFormat('fr-FR', { ...utc, day: 'numeric', month: 'long' })
const withYearFormat = new Intl.DateTimeFormat('fr-FR', { ...utc, dateStyle: 'long' })
const monthFormat = new Intl.DateTimeFormat('fr-FR', { ...utc, month: 'long', year: 'numeric' })

/** « 10 avril ». */
export function formatDay(day: Day): string {
  return longFormat.format(toDate(day))
}

/** « avril 2027 ». */
export function formatMonth(day: Day): string {
  return monthFormat.format(toDate(day))
}

/** « 10 avril 2027 », « 10 au 12 avril 2027 », « 30 avril au 2 mai 2027 ». */
export function formatDays(first: Day, last: Day): string {
  const end = withYearFormat.format(toDate(last))
  if (first === last) return end
  if (first.slice(0, 7) === last.slice(0, 7)) return `${dayOfMonth(first)} au ${end}`
  if (first.slice(0, 4) === last.slice(0, 4)) return `${formatDay(first)} au ${end}`
  return `${withYearFormat.format(toDate(first))} au ${end}`
}
