import type { Handle } from 'remix/component'

import type { ItemDetails } from '../../data/items.ts'
import { routes } from '../../routes.ts'
import { CsrfField } from '../../ui/form.tsx'
import { conditionLabels } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { PhotoFrame, type ShownPhoto } from './photo-frame.tsx'

/** Props of a shared item's card. */
export interface SharedItemPageProps {
  viewer: Viewer
  item: ItemDetails
  photo: ShownPhoto | null
  contact: { csrfToken: string; sent?: boolean; error?: string }
  reportHref: string
  notice?: string
}

/**
 * The card someone outside the owner's collectifs sees of a shared item (US-1.3.4, ADR 0043): what
 * it is, its state, the city and its owner, and a way to write. Never the place, the pieces, the
 * history, nor the owner's address.
 */
export function SharedItemPage(handle: Handle<SharedItemPageProps>) {
  return () => {
    const { viewer, item, photo, contact, reportHref, notice } = handle.props
    const archived = item.archived_at != null
    return (
      <Layout title={item.name} viewer={viewer} back={routes.inventory.index.href()}>
        <div class="page-head item-head">
          <div>
            <h1>
              {item.name}
              {item.quantity > 1 ? ` × ${item.quantity}` : null}
            </h1>
            <p class="status">
              Partagé par{' '}
              {item.ownerSlug ? (
                <a href={routes.collectifs.show.href({ slug: item.ownerSlug })}>{item.ownerName}</a>
              ) : (
                item.ownerName
              )}{' '}
              · {item.city}
            </p>
          </div>
        </div>
        {notice ? (
          <p class="notice notice-success" role="status">
            {notice}
          </p>
        ) : null}
        <div class="detail">
          <div class={photo ? 'item-sheet with-photo' : 'item-sheet'}>
            {photo ? <PhotoFrame photo={photo} name={item.name} /> : null}
            <div class="item-sheet-text">
              <dl class="facts">
                <dt>Catégorie</dt>
                <dd>{item.categoryName}</dd>
                {item.brand ? (
                  <>
                    <dt>Marque</dt>
                    <dd>{item.brand}</dd>
                  </>
                ) : null}
                {item.model ? (
                  <>
                    <dt>Modèle</dt>
                    <dd>
                      {item.model_id ? (
                        <a href={routes.models.show.href({ modelId: item.model_id })}>
                          {item.model}
                        </a>
                      ) : (
                        item.model
                      )}
                    </dd>
                  </>
                ) : null}
                <dt>Quantité</dt>
                <dd>{item.quantity}</dd>
                {item.condition ? (
                  <>
                    <dt>État</dt>
                    <dd>{conditionLabels[item.condition]}</dd>
                  </>
                ) : null}
                <dt>Ville</dt>
                <dd>{item.city}</dd>
              </dl>
              <p class="status">
                Partagé hors de ses collectifs : le lieu exact reste connu de ses seuls membres.{' '}
                <a href={reportHref}>Signaler</a>
              </p>
            </div>
          </div>
          <aside class="detail-side" aria-label="Contacter">
            {archived ? null : (
              <section id="ecrire" class="panel contact" aria-labelledby="ecrire-titre">
                <h2 id="ecrire-titre">Écrire à {item.ownerName}</h2>
                {contact.sent ? (
                  <p class="notice notice-success" role="status">
                    Message envoyé.
                  </p>
                ) : null}
                <form
                  method="post"
                  action={routes.items.contact.href({ itemId: item.id })}
                  class="stack"
                >
                  <CsrfField token={contact.csrfToken} />
                  <div class={contact.error ? 'field field-invalid' : 'field'}>
                    <label for="field-message">Votre message</label>
                    <textarea
                      id="field-message"
                      name="message"
                      rows={4}
                      maxLength={2000}
                      required
                      aria-invalid={contact.error ? 'true' : undefined}
                      aria-describedby={contact.error ? 'field-message-error' : undefined}
                    />
                    {contact.error ? (
                      <p class="error" id="field-message-error">
                        {contact.error}
                      </p>
                    ) : null}
                  </div>
                  <p class="hint">
                    Votre nom et votre e-mail sont transmis au propriétaire (pour un collectif, à
                    chacun de ses responsables) pour qu’il vous réponde. Son e-mail reste caché.
                  </p>
                  <button type="submit">Envoyer</button>
                </form>
              </section>
            )}
          </aside>
        </div>
      </Layout>
    )
  }
}
