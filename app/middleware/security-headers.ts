// Browser hardening headers on every response (review F8). The app is server-rendered without
// client JavaScript (ADR 0015): the content policy allows no script, but one on an item's form.
import { csp } from 'remix/middleware/csp'
import type { Middleware } from 'remix/router'

import { showsItemForm } from './forms.ts'

/** One year, the usual HSTS lifetime. */
const hstsMaxAgeSeconds = 365 * 24 * 60 * 60

/**
 * Content-Security-Policy for HTML pages: own styles, fonts and favicon; forms post to us only. An
 * item's form may also run the script that bears its nonce, and show the chosen photo (ADR 0049).
 */
export function contentSecurityPolicy() {
  return csp({
    policy: ({ nonce, context }) => ({
      defaultSrc: ["'none'"],
      styleSrc: ["'self'"],
      ...(showsItemForm(context.url)
        ? { scriptSrc: [`'nonce-${nonce}'`], imgSrc: ["'self'", 'blob:'] }
        : { imgSrc: ["'self'"] }),
      fontSrc: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
    }),
  })
}

/**
 * nosniff, no framing, same-origin referrers on every response, static files included; HSTS only
 * when the public URL is https, since TLS ends at the ingress and the pod itself speaks http.
 */
export function securityHeaders(options: { https: boolean }): Middleware {
  return async (_context, next) => {
    // A fresh Response: some responses (e.g. static files) may carry immutable headers.
    const original = await next()
    const response = new Response(original.body, original)
    response.headers.set('X-Content-Type-Options', 'nosniff')
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set('Referrer-Policy', 'same-origin')
    if (options.https) {
      response.headers.set('Strict-Transport-Security', `max-age=${hstsMaxAgeSeconds}`)
    }
    return response
  }
}
