// How availability shows (US-1.4, ADR 0044): blue when everything is free, amber when part of it
// is, red when nothing is. The number always says the same, so colour is never alone.
import type { Handle } from 'remix/component'

import { type Day, dayOfMonth, formatDays } from '../days.ts'

/** How free something is, as the colours and tests name it. */
export type FreeLevel = 'all' | 'some' | 'none'

export function freeLevel(free: number, total: number): FreeLevel {
  if (free <= 0) return 'none'
  return free >= total ? 'all' : 'some'
}

/** One day of an item in a table: how many are free. */
export function FreeCell(handle: Handle<{ free: number; total: number; current?: boolean }>) {
  return () => {
    const { free, total, current } = handle.props
    return (
      <td class={`free free-${freeLevel(free, total)}${current ? ' free-today' : ''}`}>{free}</td>
    )
  }
}

/** Whole days someone wants equipment for, both included. */
export interface Stay {
  first: Day
  last: Day
}

/** An item's usable pieces: free over the whole stay, then each day of the strip. */
export interface FreeInStay {
  total: number
  free: number
  perDay: number[]
}

/** A list of items seen for a stay (US-1.4.6): those whose owner does not show it are absent. */
export interface StayResults {
  stay: Stay
  /** How many pieces were asked for, passed on to an item's page. */
  quantity?: number
  /** The days of every strip. */
  days: Day[]
  byItem: ReadonlyMap<string, FreeInStay>
}

/** « 0 / 7 » over the stay; « ? » when the owner does not show it. */
export function FreeInStayCount(handle: Handle<{ free?: FreeInStay; quantity: number }>) {
  return () => {
    const { free, quantity } = handle.props
    if (!free) {
      return (
        <span class="free-unknown">
          <span aria-hidden="true">?</span>
          <span class="visually-hidden">Non indiqué</span> / {quantity}
        </span>
      )
    }
    return (
      <span class={`free-${freeLevel(free.free, free.total)}`}>
        {free.free} / {free.total}
      </span>
    )
  }
}

/** The strip in words: one part per run of days with the same number. */
function stripText(days: readonly Day[], perDay: readonly number[]): string {
  const runs: { first: Day; last: Day; free: number }[] = []
  days.forEach((day, index) => {
    const free = perDay[index] ?? 0
    const run = runs.at(-1)
    if (run?.free === free) run.last = day
    else runs.push({ first: day, last: day, free })
  })
  return runs.map((run) => `${formatDays(run.first, run.last)} : ${run.free}`).join(', ')
}

/** Two weeks as a thin coloured line, the stay highlighted; a grey line when it is not shown. */
export function FreeStrip(handle: Handle<{ results: StayResults; free?: FreeInStay }>) {
  return () => {
    const { results, free } = handle.props
    const { stay, days } = results
    const text = free ? stripText(days, free.perDay) : ''
    return (
      <svg
        class="free-strip"
        viewBox={`0 0 ${days.length * 10} 32`}
        preserveAspectRatio="none"
        role={free ? 'img' : undefined}
        aria-label={free ? text : undefined}
        aria-hidden={free ? undefined : 'true'}
      >
        {free ? <title>{text}</title> : null}
        {days.map((day, index) => {
          const level = free ? freeLevel(free.perDay[index] ?? 0, free.total) : 'unknown'
          const height = level === 'unknown' ? 1 : level === 'none' ? 3 : 8
          return (
            <>
              {day >= stay.first && day <= stay.last ? (
                <rect class="strip-stay" x={index * 10} width="10" height="32" />
              ) : null}
              <rect
                class={`bar-${level}`}
                x={index * 10 + 0.4}
                y={16 - height / 2}
                width="9.2"
                height={height}
              />
            </>
          )
        })}
      </svg>
    )
  }
}

/** The days above the strips, for the eye: each strip says its own. */
export function StripDays(handle: Handle<{ results: StayResults }>) {
  return () => {
    const { stay, days } = handle.props.results
    return (
      <span class="strip-days" aria-hidden="true">
        {days.map((day) => (
          <span class={day >= stay.first && day <= stay.last ? 'free-asked' : undefined}>
            {dayOfMonth(day)}
          </span>
        ))}
      </span>
    )
  }
}
