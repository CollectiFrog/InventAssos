import type { Handle } from 'remix/component'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { findActiveCollectifBySlug } from '../../../data/collectifs.ts'
import {
  getDefaultVisibility,
  listPartnerChoices,
  listPartners,
  type PartnerCollectif,
  setDefaultVisibility,
  setPartners,
} from '../../../data/sharing.ts'
import type { AppContext } from '../../../middleware/index.ts'
import { canShareCollectifInventory } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import { CsrfField } from '../../../ui/form.tsx'
import { collectifSharingLabels } from '../../../ui/labels.ts'
import { Layout, type Viewer } from '../../../ui/layout.tsx'
import { forbidden, notFound, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'

type SharingLevel = keyof typeof collectifSharingLabels

interface SharingPageProps {
  viewer: Viewer
  csrfToken: string
  collectif: { name: string; slug: string }
  level: SharingLevel
  partners: PartnerCollectif[]
  choices: PartnerCollectif[]
  error?: string
}

/** Who sees C's equipment (US-1.3.1, US-1.3.2): its members, its partners too, or everyone. */
function SharingPage(handle: Handle<SharingPageProps>) {
  return () => {
    const { viewer, csrfToken, collectif, level, partners, choices, error } = handle.props
    const chosen = new Set(partners.map((partner) => partner.id))
    return (
      <Layout
        title={`Partage · ${collectif.name}`}
        viewer={viewer}
        back={routes.collectifs.show.href({ slug: collectif.slug })}
      >
        <h1>Qui voit le matériel de {collectif.name} ?</h1>
        <p>
          Hors des membres du collectif, on voit une fiche de chaque objet : nom, photo, catégorie,
          marque, modèle, état, quantité, ville et nom du collectif. « Écrire » envoie le message à
          chaque responsable, avec le nom et l’e-mail de l’expéditeur. Jamais le lieu exact, ses
          notes, les exemplaires ni l’historique. Avant de partager, vérifiez qu’aucune personne
          n’est reconnaissable sur les photos. Un objet peut garder son propre réglage, depuis sa
          page.
        </p>
        <form
          method="post"
          action={routes.collectifs.sharing.action.href({ slug: collectif.slug })}
          class="stack"
        >
          <CsrfField token={csrfToken} />
          <fieldset class={error ? 'field field-invalid' : 'field'}>
            <legend>Le matériel du collectif est visible de</legend>
            {(Object.keys(collectifSharingLabels) as SharingLevel[]).map((value) => (
              <label class="check">
                <input type="radio" name="niveau" value={value} checked={value === level} />
                {collectifSharingLabels[value]}
              </label>
            ))}
            {error ? <p class="error">{error}</p> : null}
          </fieldset>
          <fieldset class="field">
            <legend>Collectifs partenaires</legend>
            <p class="hint">
              Pris en compte avec « les collectifs partenaires choisis ». Leurs membres voient la
              fiche de votre matériel ; vous ne voyez pas le leur pour autant.
            </p>
            {choices.length === 0 ? (
              <p>Aucun autre collectif sur la plateforme pour l’instant.</p>
            ) : (
              choices.map((choice) => (
                <label class="check">
                  <input
                    type="checkbox"
                    name="partenaires"
                    value={choice.id}
                    checked={chosen.has(choice.id)}
                  />
                  <span>
                    {choice.name}
                    {choice.city ? <span class="status"> · {choice.city}</span> : null}
                  </span>
                </label>
              ))
            )}
          </fieldset>
          <button type="submit">Enregistrer</button>
        </form>
      </Layout>
    )
  }
}

/** Loads the collectif whose sharing the actor may set, or the answer to send instead. */
async function load(context: AppContext, slug: string) {
  const actor = requireUser(context)
  if (actor instanceof Response) return actor
  const collectif = await findActiveCollectifBySlug(context.db, slug)
  if (collectif === null) return notFound(context)
  if (!canShareCollectifInventory(actor, collectif.id)) return forbidden(context)
  return { actor, collectif }
}

async function render(
  context: AppContext,
  collectif: { id: string; name: string; slug: string },
  error?: string,
) {
  const { db } = context
  const partners = await listPartners(db, collectif.id)
  const visibility = await getDefaultVisibility(db, collectif.id)
  const level: SharingLevel =
    visibility === 'public' ? 'public' : partners.length > 0 ? 'partners' : 'members'
  return context.render(
    <SharingPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      collectif={collectif}
      level={level}
      partners={partners}
      choices={await listPartnerChoices(db, collectif.id)}
      error={error}
    />,
    { status: error ? 400 : 200 },
  )
}

/** C's sharing settings (US-1.3.1, US-1.3.2): its responsibles, or an admin. */
export default createController(routes.collectifs.sharing, {
  actions: {
    async index(context) {
      const loaded = await load(context, context.params.slug)
      if (loaded instanceof Response) return loaded
      return render(context, loaded.collectif)
    },

    async action(context) {
      const loaded = await load(context, context.params.slug)
      if (loaded instanceof Response) return loaded
      const { actor, collectif } = loaded
      const { db, formData, session } = context
      const level = (Object.keys(collectifSharingLabels) as SharingLevel[]).find(
        (value) => value === formData.get('niveau'),
      )
      if (level === undefined) return render(context, collectif, 'Choisissez qui voit le matériel.')
      const chosen = formData.getAll('partenaires').map(String)
      if (level === 'partners' && chosen.length === 0) {
        return render(context, collectif, 'Cochez au moins un collectif partenaire.')
      }
      const partners = await db.transaction(async (tx) => {
        await setDefaultVisibility(tx, collectif.id, level === 'public' ? 'public' : 'collectifs')
        const count = await setPartners(
          tx,
          collectif.id,
          level === 'members' ? [] : chosen,
          actor.id,
        )
        await logAction(tx, {
          actorId: actor.id,
          action: 'collectif.sharing_changed',
          entity: 'collectif',
          entityId: collectif.id,
          payload: { level, partners: count },
        })
        return count
      })
      session.flash(
        'notice',
        level === 'members'
          ? 'Le matériel est de nouveau visible des seuls membres.'
          : level === 'public'
            ? 'Le matériel est visible de tous les membres de la plateforme, sans le lieu.'
            : `Le matériel est partagé avec ${partners} collectif${partners > 1 ? 's' : ''} partenaire${partners > 1 ? 's' : ''}.`,
      )
      return redirect(routes.collectifs.show.href({ slug: collectif.slug }), 303)
    },
  },
})
