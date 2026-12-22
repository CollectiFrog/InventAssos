// How availability shows (US-1.4, ADR 0044): blue when everything is free, amber when part of it
// is, red when nothing is. The number always says the same, so colour is never alone.
import type { Handle } from 'remix/component'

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
