import type { Handle } from 'remix/component'

import type { DeletionObstacles, GiftableItem } from '../../../data/account-deletion.ts'
import { privacyContact } from '../../../legal.ts'
import { routes } from '../../../routes.ts'
import { CsrfField } from '../../../ui/form.tsx'
import { Layout, type Viewer } from '../../../ui/layout.tsx'

export interface DeleteAccountPageProps {
  viewer: Viewer
  csrfToken: string
  obstacles: DeletionObstacles
  giftable: GiftableItem[]
  /** Every item the person owns, archived ones included. */
  ownItems: number
  error?: string
}

/** /compte/supprimer (US-1.0.5): download first, what blocks, what to give, then confirm. */
export function DeleteAccountPage(handle: Handle<DeleteAccountPageProps>) {
  return () => {
    const { viewer, csrfToken, obstacles, giftable, ownItems, error } = handle.props
    const blocked = obstacles.othersAtMyPlaces.length > 0 || obstacles.lastResponsibleOf.length > 0
    const lost = ownItems - giftable.length
    return (
      <Layout title="Supprimer mon compte" viewer={viewer} headerLink="account">
        <div class="prose-block">
          <h1>Supprimer mon compte</h1>
          <p>
            La suppression coupe votre accès tout de suite. Elle efface votre nom, votre e-mail,
            votre téléphone, votre mot de passe, vos connexions, vos lieux et le matériel que vous
            ne donnez pas, avec ses photos. Dans l’historique et les journaux, vos actions restent
            signées « Compte supprimé », sans nom, 12 mois au plus. Les sauvegardes s’effaceront
            sous 30 jours. C’est définitif.
          </p>

          <h2>1. Garder une copie</h2>
          <form method="post" action={routes.account.data.href()}>
            <CsrfField token={csrfToken} />
            <button type="submit" class="secondary">
              Télécharger mes données
            </button>
          </form>

          {blocked ? (
            <>
              <h2>2. Avant de pouvoir supprimer</h2>
              <div class="notice" role="status">
                {obstacles.othersAtMyPlaces.length > 0 ? (
                  <>
                    <p>Du matériel d’autres propriétaires est rangé dans vos lieux :</p>
                    <ul>
                      {obstacles.othersAtMyPlaces.map((o) => (
                        <li>
                          {o.count > 0 ? `${o.count} × ` : 'Lot '}« {o.itemName} » de {o.ownerName},
                          à « {o.placeName} »
                        </li>
                      ))}
                    </ul>
                    <p>Rendez-le, ou demandez à ses propriétaires de le déplacer.</p>
                  </>
                ) : null}
                {obstacles.lastResponsibleOf.length > 0 ? (
                  <>
                    <p>Vous êtes le dernier responsable de :</p>
                    <ul>
                      {obstacles.lastResponsibleOf.map((c) => (
                        <li>
                          <a href={routes.collectifs.people.href({ slug: c.slug })}>{c.name}</a>
                        </li>
                      ))}
                    </ul>
                    <p>Nommez d’abord un autre responsable.</p>
                  </>
                ) : null}
                <p>
                  Si vous ne pouvez pas régler cela, écrivez à {privacyContact} : votre compte sera
                  supprimé sous un mois.
                </p>
              </div>
            </>
          ) : (
            <form method="post" action={routes.account.deletion.action.href()} class="stack">
              <CsrfField token={csrfToken} />
              {giftable.length > 0 ? (
                <>
                  <h2>2. Votre matériel rangé dans un collectif</h2>
                  <p>
                    Cochez ce que vous donnez au collectif qui le garde : c’est un don définitif,
                    l’objet devient le sien. Ce que vous ne cochez pas est retiré de l’inventaire ;
                    récupérez-le auprès du collectif.
                  </p>
                  {giftable.map((item) => (
                    <label class="check">
                      <input type="checkbox" name="donner" value={item.id} />
                      Donner « {item.name} »{item.quantity > 1 ? ` (× ${item.quantity})` : ''} à{' '}
                      {item.collectifName}
                    </label>
                  ))}
                </>
              ) : null}
              <h2>{giftable.length > 0 ? '3' : '2'}. Confirmer</h2>
              {lost > 0 ? (
                <p>
                  {lost} objet{lost > 1 ? 's' : ''} non donné{lost > 1 ? 's' : ''} sera
                  {lost > 1 ? 'ont' : ''} supprimé{lost > 1 ? 's' : ''} de l’inventaire, avec photos
                  et historique.
                </p>
              ) : null}
              <div class={error ? 'field field-invalid' : 'field'}>
                <label class="check">
                  <input
                    type="checkbox"
                    name="confirmer"
                    value="oui"
                    required
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? 'field-confirmer-error' : undefined}
                  />
                  Je comprends que la suppression est définitive
                </label>
                {error ? (
                  <p class="error" id="field-confirmer-error">
                    {error}
                  </p>
                ) : null}
              </div>
              <p>
                <button type="submit" class="danger">
                  Supprimer mon compte
                </button>
              </p>
            </form>
          )}
          <p>
            <a href={routes.account.profile.index.href()}>Retour à mon compte</a>
          </p>
        </div>
      </Layout>
    )
  }
}

/** /compte/supprime: what happened, once the session is gone. */
export function AccountDeletedPage(handle: Handle<{ viewer: Viewer }>) {
  return () => (
    <Layout title="Compte supprimé" viewer={handle.props.viewer}>
      <div class="prose-block">
        <h1>Votre compte est supprimé</h1>
        <p>
          Vos données personnelles sont effacées ; les sauvegardes le seront sous 30 jours. Le
          matériel que vous avez donné appartient désormais au collectif.
        </p>
        <p>
          <a href={routes.home.href()}>Retour à l’accueil</a>
        </p>
      </div>
    </Layout>
  )
}
