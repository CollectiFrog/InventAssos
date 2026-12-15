// Keeps the photo bucket in step with the database (ADR 0041): files of replaced or deleted photos
// go a few minutes later; files no row knows (an upload cut short) go after a day.
import type { Database } from 'remix/data-table'
import type { FileStorage } from 'remix/file-storage'

import { forgetStorageGarbage, listStorageGarbage, photoKeysInUse } from '../data/photos.ts'
import { type Repeat, repeatWithTimer } from '../maintenance.ts'
import { removePhotoFiles } from './store.ts'

const garbageBatch = 200

/** Deletes the files queued in `storage_garbage`, then forgets them. Returns how many photos went. */
export async function sweepPhotoGarbage(db: Database, files: FileStorage): Promise<number> {
  let swept = 0
  for (;;) {
    const keys = await listStorageGarbage(db, garbageBatch)
    for (const key of keys) await removePhotoFiles(files, key)
    await forgetStorageGarbage(db, keys)
    swept += keys.length
    if (keys.length < garbageBatch) return swept
  }
}

/** A file older than this that no photo row names is left over from an interrupted upload. */
const orphanAgeMs = 24 * 60 * 60 * 1000

/** Deletes files under `items/` that no photo uses and that are more than a day old. */
export async function sweepOrphanPhotos(
  db: Database,
  files: FileStorage,
  now: Date = new Date(),
): Promise<number> {
  let removed = 0
  let cursor: string | undefined
  do {
    const page = await files.list({ prefix: 'items/', includeMetadata: true, limit: 1000, cursor })
    // items/<item>/<photo>/<size>.webp → items/<item>/<photo>
    const photoKeyOf = (fileKey: string) => fileKey.split('/').slice(0, 3).join('/')
    const inUse = await photoKeysInUse(db, [...new Set(page.files.map((f) => photoKeyOf(f.key)))])
    for (const file of page.files) {
      if (inUse.has(photoKeyOf(file.key))) continue
      if (now.getTime() - file.lastModified < orphanAgeMs) continue
      await files.remove(file.key)
      removed += 1
    }
    cursor = page.cursor
  } while (cursor)
  return removed
}

/** How often each sweep runs. */
export const garbageSweepIntervalMs = 5 * 60 * 1000
export const orphanSweepIntervalMs = 24 * 60 * 60 * 1000

/**
 * Runs both sweeps on their timers until the returned function is called; it resolves once a sweep
 * still running has finished. A failure is only logged: the next run tries again.
 */
export function startPhotoSweeps(
  db: Database,
  files: FileStorage,
  repeat: Repeat = repeatWithTimer,
): () => Promise<void> {
  const running = new Set<Promise<unknown>>()
  const schedule = (name: string, sweep: () => Promise<number>, intervalMs: number) => {
    let current: Promise<unknown> | null = null
    return repeat(() => {
      current ??= sweep()
        .catch((error: unknown) => console.error(`Photo ${name} sweep failed`, error))
        .finally(() => {
          if (current) running.delete(current)
          current = null
        })
      running.add(current)
      return current.then(() => undefined)
    }, intervalMs)
  }
  const cancels = [
    schedule('garbage', () => sweepPhotoGarbage(db, files), garbageSweepIntervalMs),
    schedule('orphan', () => sweepOrphanPhotos(db, files), orphanSweepIntervalMs),
  ]
  return async () => {
    for (const cancel of cancels) cancel()
    await Promise.all(running)
  }
}
