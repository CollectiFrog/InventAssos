import type { Handle } from 'remix/component'

import type { ItemDetails } from '../../data/items.ts'
import { routes } from '../../routes.ts'
import { CsrfField } from '../../ui/form.tsx'
import { PhoneLinks } from '../../ui/phone.tsx'

/** The message to the owner: `message` fills it in (US-1.4.5). */
export interface Contact {
  csrfToken: string
  sent?: boolean
  error?: string
  message?: string
}

/** Who owns the item, linked to their page when the viewer may open it. */
export function OwnerLink(handle: Handle<{ item: ItemDetails }>) {
  return () => {
    const { item } = handle.props
    if (item.ownerSlug) {
      return <a href={routes.collectifs.show.href({ slug: item.ownerSlug })}>{item.ownerName}</a>
    }
    if (item.ownerUserId) {
      return <a href={routes.people.show.href({ userId: item.ownerUserId })}>{item.ownerName}</a>
    }
    return <>{item.ownerName}</>
  }
}

/** How to reach the owner, for someone outside its people: phone, then the form (US-0.6.3). */
export function ContactPanel(handle: Handle<{ item: ItemDetails; contact: Contact }>) {
  return () => {
    const { item, contact } = handle.props
    const phone = item.contactPhone
    return (
      <aside class="contact-panel" aria-label="Contacter le propriétaire">
        <dl class="facts">
          <dt>Appartient à</dt>
          <dd>
            <OwnerLink item={item} />
          </dd>
          {phone ? (
            <>
              <dt>Téléphone</dt>
              <dd>
                <PhoneLinks phone={phone} />
              </dd>
            </>
          ) : null}
        </dl>
        <section id="ecrire" class="contact" aria-labelledby="ecrire-titre">
          <h2 id="ecrire-titre">Écrire à {item.ownerName}</h2>
          {contact.sent ? (
            <p class="notice notice-success" role="status">
              Message envoyé. La réponse arrivera dans votre boîte e-mail.
            </p>
          ) : null}
          <form method="post" action={routes.items.contact.href({ itemId: item.id })} class="stack">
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
                value={contact.message ?? ''}
              />
              {contact.error ? (
                <p class="error" id="field-message-error">
                  {contact.error}
                </p>
              ) : null}
            </div>
            <p class="hint">
              {item.owner_collectif_id
                ? 'Votre nom et votre e-mail seront transmis aux responsables du collectif.'
                : 'Votre nom et votre e-mail seront transmis au propriétaire.'}
            </p>
            <button type="submit">Envoyer</button>
          </form>
        </section>
      </aside>
    )
  }
}
