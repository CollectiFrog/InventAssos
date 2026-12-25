import type { Handle } from 'remix/component'
import { appName } from '../brand.ts'
import { Layout, type Viewer } from '../ui/layout.tsx'
import { LandingPage } from './landing-page.tsx'

/** `/` for who is not a member yet: the landing page for visitors (US-0.10.24), else a presentation. */
export function HomePage(
  handle: Handle<{
    databaseOk: boolean
    viewer: Viewer
    /** Just signed out: the landing page says so (US-0.7.7). */
    signedOut?: boolean
  }>,
) {
  return () => {
    const { databaseOk, viewer, signedOut } = handle.props
    if (!viewer) return <LandingPage databaseOk={databaseOk} signedOut={signedOut} />
    // Signed in but not validated yet: what the service is, with the way to sign out.
    return (
      <Layout title="Accueil" viewer={viewer}>
        <h1>{appName}</h1>
        <p>
          Inventaire de matériel partagé entre associations : chaque collectif référence son
          matériel, ses membres le trouvent et contactent qui le garde.
        </p>
        {databaseOk ? null : (
          <p class="notice notice-error">Le service est momentanément indisponible.</p>
        )}
      </Layout>
    )
  }
}
