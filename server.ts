import { createHmac } from 'node:crypto'

import { serve } from 'remix/node-fetch-server'

import { createBackgroundTasks } from './app/background.ts'
import { appName } from './app/brand.ts'
import { setClientAddress } from './app/client-address.ts'
import { loadConfig } from './app/config.ts'
import { migrateDatabase, openDatabase } from './app/db.ts'
import { createLogMailer, createSmtpMailer, type Mail } from './app/mail/mailer.ts'
import { purgeExpiredData, startPeriodicPurge } from './app/maintenance.ts'
import { createPhotoStore } from './app/photos/store.ts'
import { startPhotoSweeps } from './app/photos/sweep.ts'
import { createAppRouter } from './app/router.ts'
import { routes } from './app/routes.ts'

const config = loadConfig()
const db = openDatabase(config.databaseUrl)

// Migrate before listening, so no request ever sees an old schema.
await migrateDatabase(db)
const mailer = config.smtpUrl
  ? createSmtpMailer(config.smtpUrl, config.mailFrom)
  : createLogMailer()
if (!config.smtpUrl) console.log('SMTP_URL is not set: e-mails are written to this log.')

// Retention (US-1.0.6) warns inactive accounts by e-mail before it deletes them.
const retentionMail = {
  send: (mail: Mail) => mailer.send(mail),
  signInUrl: `${config.appUrl}${routes.signIn.form.index.href()}`,
}
await purgeExpiredData(db, retentionMail)
const stopPurge = startPeriodicPurge(db, { mail: retentionMail })

if (config.production && !config.trustProxy) {
  console.warn('TRUST_PROXY is not set: per-client rate limits see the ingress, not the visitor.')
}

// Item photos need the MinIO bucket (ADR 0041); without it the app runs, with photos off.
const photos = config.photoBucket
  ? createPhotoStore(config.photoBucket, config.sessionSecret)
  : null
if (!photos) console.log('S3_* are not set: item photos are off.')
const stopPhotoSweeps = photos ? startPhotoSweeps(db, photos.files) : async () => {}

const background = createBackgroundTasks()
const router = createAppRouter({
  db,
  mailer,
  settings: {
    appUrl: config.appUrl,
    adminEmails: config.adminEmails,
    production: config.production,
    rateLimitSecret: createHmac('sha256', config.sessionSecret).update('rate limits').digest('hex'),
  },
  sessionSecret: config.sessionSecret,
  background,
  photos,
})
const server = await serve({
  port: config.port,
  trustProxy: config.trustProxy,
  fetch(request, client) {
    setClientAddress(request, client.address)
    return router.fetch(request)
  },
})
console.log(`${appName} listening on http://localhost:${server.port}`)

/** Below the 30 s Kubernetes waits before killing the pod, to leave time to close the database. */
const forcedStopMs = 20_000

let shuttingDown = false

async function shutdown() {
  if (shuttingDown) return
  shuttingDown = true
  const purgeStopped = stopPurge()
  const sweepsStopped = stopPhotoSweeps()
  const forcedStop = setTimeout(() => {
    console.warn('Closing the connections still open')
    void server.stop(true)
  }, forcedStopMs)
  try {
    await server.stop()
    clearTimeout(forcedStop)
    // E-mails still being sent after their response, and a running purge, finish before the database closes.
    await Promise.all([background.idle(), purgeStopped, sweepsStopped])
    await db.close()
  } catch (error) {
    console.error('Error while shutting down', error)
  } finally {
    process.exit(0)
  }
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
