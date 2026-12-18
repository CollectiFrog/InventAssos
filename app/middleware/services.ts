import { createContextKey, type Middleware } from 'remix/router'

import type { Config } from '../config.ts'
import type { Mailer } from '../mail/mailer.ts'
import type { PhotoStore } from '../photos/store.ts'
import type { RateLimits } from '../rate-limits.ts'

/**
 * The part of the configuration actions may read; `rateLimits` defaults to production values and
 * `production` to false (it hides the design preview, ADR 0032).
 */
export type AppSettings = Pick<Config, 'appUrl' | 'adminEmails'> & {
  rateLimits?: RateLimits
  production?: boolean
  /** Keys the rate-limit counters (US-1.0.9); derived from the session secret. */
  rateLimitSecret?: string
}

/** Context key for the mailer; actions read it as `context.mailer`. */
export const MailerKey = createContextKey<Mailer>()
/** Context key for the settings; actions read them as `context.settings`. */
export const SettingsKey = createContextKey<AppSettings>()

/** Puts the mailer on every request context. */
export function provideMailer(mailer: Mailer): Middleware<{
  key: typeof MailerKey
  value: Mailer
  property: 'mailer'
}> {
  return (context, next) => {
    context.set(MailerKey, mailer, { property: 'mailer' })
    return next()
  }
}

/** Puts the application settings on every request context. */
export function provideSettings(settings: AppSettings): Middleware<{
  key: typeof SettingsKey
  value: AppSettings
  property: 'settings'
}> {
  return (context, next) => {
    context.set(SettingsKey, settings, { property: 'settings' })
    return next()
  }
}

/** Context key for the photo store; actions read it as `context.photos`, null when photos are off. */
export const PhotosKey = createContextKey<PhotoStore | null>()

/** Puts the photo store (or null) on every request context. */
export function providePhotos(photos: PhotoStore | null): Middleware<{
  key: typeof PhotosKey
  value: PhotoStore | null
  property: 'photos'
}> {
  return (context, next) => {
    context.set(PhotosKey, photos, { property: 'photos' })
    return next()
  }
}
