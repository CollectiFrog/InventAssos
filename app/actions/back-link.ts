// ui.md « Retour »: back to the list one came from, read in the Referer header (sent for same-origin
// navigation only, Referrer-Policy: same-origin), never off the site; the parent page otherwise.
import { createMultiMatcher } from 'remix/route-pattern/match'

import type { AppContext } from '../middleware/index.ts'
import { routes } from '../routes.ts'
import { safeReturnPath } from './return-path.ts'

/** How deep a page sits: the entries of the navigation are 1, an item is 4. */
const depths = createMultiMatcher<number>()
for (const [depth, pages] of [
  [
    1,
    [
      routes.home,
      routes.inventory.index,
      routes.items.index,
      routes.collectifs.index,
      routes.admin.index,
      routes.admin.accounts,
      routes.admin.reports.index,
      routes.admin.collectifs.index,
    ],
  ],
  [
    2,
    [
      routes.locations.index,
      routes.kits.index,
      routes.collectifs.show,
      routes.collectifs.places,
      routes.collectifs.people,
    ],
  ],
  [3, [routes.locations.show, routes.kits.show, routes.people.show]],
  [4, [routes.items.show]],
] as const) {
  for (const page of pages) depths.add(page.pattern, depth)
}

/** The page of this site the browser says it comes from, as a path; null when it says none. */
export function previousPath(context: AppContext): string | null {
  const referer = context.request.headers.get('Referer')
  if (!referer) return null
  let url: URL
  try {
    url = new URL(referer)
  } catch {
    return null
  }
  // TLS ends at the ingress: the public origin is APP_URL's, not always the request's.
  const ours = new Set([context.url.origin, new URL(context.settings.appUrl).origin])
  return ours.has(url.origin) ? safeReturnPath(url.pathname + url.search) : null
}

/**
 * Where « Retour » goes: the previous page when it sits above this one, else `fallback`. Always
 * going up, it never reopens a form nor circles between two pages.
 */
export function backHref(context: AppContext, fallback: string): string {
  const previous = previousPath(context)
  if (previous === null) return fallback
  const depthOf = (path: string) => depths.match(new URL(path, context.url))?.data
  const from = depthOf(previous)
  const here = depthOf(context.url.pathname)
  return from !== undefined && here !== undefined && from < here ? previous : fallback
}
