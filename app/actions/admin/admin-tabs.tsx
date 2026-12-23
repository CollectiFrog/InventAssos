import type { Handle } from 'remix/component'

import { routes } from '../../routes.ts'
import type { Viewer } from '../../ui/layout.tsx'
import { Tabs } from '../../ui/tabs.tsx'

/** A section of Administration. */
export type AdminSection =
  'requests' | 'reports' | 'accounts' | 'collectifs' | 'team' | 'categories' | 'catalogue'

/** Sections of Administration, each at its own URL (ADR 0022); Équipe is for admins only. */
export function AdminTabs(handle: Handle<{ current: AdminSection; viewer: Viewer }>) {
  return () => {
    const { current, viewer } = handle.props
    const { queue } = viewer ?? {}
    const counted = (label: string, n = 0) => (n > 0 ? `${label} · ${n}` : label)
    const sections = [
      {
        key: 'requests',
        label: counted('Demandes', queue?.requests),
        href: routes.admin.requests.href(),
      },
      {
        key: 'reports',
        label: counted('Signalements', queue?.reports),
        href: routes.admin.reports.index.href(),
      },
      { key: 'accounts', label: 'Comptes', href: routes.admin.accounts.href() },
      { key: 'collectifs', label: 'Collectifs', href: routes.admin.collectifs.index.href() },
      ...(viewer?.isAdmin
        ? [{ key: 'team', label: 'Équipe', href: routes.admin.team.index.href() }]
        : []),
      { key: 'categories', label: 'Catégories', href: routes.admin.categories.index.href() },
      { key: 'catalogue', label: 'Catalogue', href: routes.admin.catalogue.index.href() },
    ]
    return (
      <Tabs
        label="Administration"
        tabs={sections.map(({ key, ...tab }) => ({ ...tab, current: key === current }))}
      />
    )
  }
}
