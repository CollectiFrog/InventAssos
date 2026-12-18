import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { loadConfig, parseEmailList } from './config.ts'

const base = {
  DATABASE_URL: 'postgres://localhost/x',
  SESSION_SECRET: 'x'.repeat(32),
}

describe('configuration', () => {
  it('defaults APP_URL to localhost outside production and logs e-mails', () => {
    const config = loadConfig({ ...base, PORT: '4000' })

    assert.equal(config.appUrl, 'http://localhost:4000')
    assert.equal(config.smtpUrl, null)
  })

  it('trusts forwarded client addresses only when TRUST_PROXY is true', () => {
    assert.equal(loadConfig(base).trustProxy, false)
    assert.equal(loadConfig({ ...base, TRUST_PROXY: 'true' }).trustProxy, true)
    assert.throws(() => loadConfig({ ...base, TRUST_PROXY: 'yes' }), /TRUST_PROXY/)
  })

  it('requires APP_URL and SMTP_URL in production', () => {
    assert.throws(() => loadConfig({ ...base, NODE_ENV: 'production' }), /APP_URL.*SMTP_URL/)
  })

  it('refuses a short session secret', () => {
    assert.throws(() => loadConfig({ ...base, SESSION_SECRET: 'short' }), /SESSION_SECRET/)
  })

  it('refuses the .env.example session secret in production only', () => {
    const production = {
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'https://inv.example.org',
      SMTP_URL: 'smtps://mail.example.org',
    }
    const example = 'dev-only-change-me-dev-only-change-me'
    assert.throws(() => loadConfig({ ...production, SESSION_SECRET: example }), /SESSION_SECRET/)
    assert.equal(loadConfig({ ...base, SESSION_SECRET: example }).sessionSecret, example)
    assert.equal(loadConfig(production).production, true)
  })

  it('parses admin e-mails, ignoring case and blanks', () => {
    assert.deepEqual([...parseEmailList(' A@x.org, ,b@X.org ')], ['a@x.org', 'b@x.org'])
  })
  it('turns photos on with all four S3 variables, and refuses half of them', () => {
    assert.equal(loadConfig(base).photoBucket, null)
    const bucket = loadConfig({
      ...base,
      S3_ENDPOINT: 'http://minio:9000',
      S3_BUCKET: 'photos',
      S3_ACCESS_KEY_ID: 'app',
      S3_SECRET_ACCESS_KEY: 'secret',
    }).photoBucket
    assert.deepEqual(bucket, {
      endpoint: 'http://minio:9000',
      bucket: 'photos',
      region: 'us-east-1',
      accessKeyId: 'app',
      secretAccessKey: 'secret',
    })
    assert.throws(() => loadConfig({ ...base, S3_BUCKET: 'photos' }), /S3_ENDPOINT/)
    assert.throws(
      () =>
        loadConfig({
          ...base,
          S3_ENDPOINT: 'minio',
          S3_BUCKET: 'photos',
          S3_ACCESS_KEY_ID: 'app',
          S3_SECRET_ACCESS_KEY: 'secret',
        }),
      /absolute URL/,
    )
  })
  it('wants encrypted mail in production: smtps://, or smtp:// that requires TLS', () => {
    const production = {
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'https://inv.example.org',
      SESSION_SECRET: 'a-real-secret-a-real-secret-a-real-secret',
    }
    assert.throws(
      () => loadConfig({ ...production, SMTP_URL: 'smtp://mail.example.org:587' }),
      /smtps:\/\//,
    )
    assert.equal(
      loadConfig({ ...production, SMTP_URL: 'smtp://mail.example.org:587?requireTLS=true' })
        .production,
      true,
    )
    assert.equal(
      loadConfig({ ...production, SMTP_URL: 'smtps://mail.example.org' }).production,
      true,
    )
    // Outside production, a local catcher such as Mailpit speaks plain SMTP.
    assert.equal(
      loadConfig({ ...base, SMTP_URL: 'smtp://localhost:1025' }).smtpUrl,
      'smtp://localhost:1025',
    )
  })
})
