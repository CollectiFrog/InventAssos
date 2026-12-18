// Housekeeping of rows that expire: run at startup, then on a timer while the server runs.
import type { Database } from 'remix/data-table'

import { deleteExpiredImports } from './data/imports.ts'
import { deleteExpiredRateLimits } from './data/rate-limits.ts'
import { applyRetention, type RetentionMail } from './data/retention.ts'
import { deleteExpiredSessions } from './data/sessions.ts'
import { deleteStaleSignInTokens } from './data/sign-in-tokens.ts'

/** How often the server purges expired rows. */
export const purgeIntervalMs = 60 * 60 * 1000

/**
 * Deletes expired sessions, used or expired sign-in tokens, ended rate-limit windows and imports
 * past their hour (ADR 0026), then applies the personal-data retention durations (US-1.0.6).
 * Without `mail`, inactive accounts are neither warned nor deleted.
 */
export async function purgeExpiredData(
  db: Database,
  mail: RetentionMail | null = null,
): Promise<void> {
  await deleteExpiredSessions(db)
  await deleteStaleSignInTokens(db)
  await deleteExpiredRateLimits(db)
  await deleteExpiredImports(db)
  await applyRetention(db, mail)
}

/** Calls `run` every `intervalMs` until the returned function is called. Tests pass their own. */
export type Repeat = (run: () => Promise<void>, intervalMs: number) => () => void

/** The real scheduler: `setInterval`, which never keeps the process alive on its own. */
export const repeatWithTimer: Repeat = (run, intervalMs) => {
  const timer = setInterval(run, intervalMs)
  // Optional: the test runner's fake timers return a handle without unref.
  timer.unref?.()
  return () => clearInterval(timer)
}

/**
 * Purges every `intervalMs` until the returned function is called; it resolves once a purge still
 * running has finished. A failure is only logged.
 */
export function startPeriodicPurge(
  db: Database,
  {
    mail = null,
    intervalMs = purgeIntervalMs,
    repeat = repeatWithTimer,
  }: { mail?: RetentionMail | null; intervalMs?: number; repeat?: Repeat } = {},
): () => Promise<void> {
  let running: Promise<void> | null = null
  const cancel = repeat(() => {
    // A slow purge makes the next tick wait for it instead of running a second one alongside.
    running ??= purgeExpiredData(db, mail)
      .catch((error: unknown) => console.error('Periodic purge failed', error))
      .finally(() => {
        running = null
      })
    return running
  }, intervalMs)
  return async () => {
    cancel()
    await running
  }
}
