import type { Handle, RemixNode } from 'remix/component'

import type { ItemDetails } from '../../data/items.ts'
import { routes } from '../../routes.ts'
import { conditionLabels } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import type { FreeDays } from '../availability/free-days.ts'
import { FreeDaysSection } from '../availability/free-days-view.tsx'
import { type Contact, ContactPanel } from './contact-panel.tsx'
import { PhotoFrame, type ShownPhoto } from './photo-frame.tsx'

/** Props of a shared item's card. */
export interface SharedItemPageProps {
  viewer: Viewer
  item: ItemDetails
  /** « Retour » on phones (`backHref`). */
  back: string
  photo: ShownPhoto | null
  /** Its free days, once its owner shows them (US-1.4.4). */
  freeDays: FreeDays | null
  contact: Contact
  reportHref: string
}

/**
 * The card someone outside the owner's collectifs sees of a shared item (US-1.3.4, ADR 0043): what
 * it is, its state, the city, when it is free, and a way to write. Never the place, the pieces, the
 * history, nor the owner's address.
 */
export function SharedItemPage(handle: Handle<SharedItemPageProps>) {
  return () => {
    const { viewer, item, back, photo, freeDays, contact, reportHref } = handle.props
    const model =
      item.model && item.model_id ? (
        <a href={routes.models.show.href({ modelId: item.model_id })}>{item.model}</a>
      ) : (
        item.model
      )
    const facts: [string, RemixNode][] = [
      ['Catégorie', item.categoryName],
      ['Marque', item.brand],
      ['Modèle', model],
      ['Quantité', item.quantity],
      ['État', item.condition ? conditionLabels[item.condition] : null],
      ['Ville', item.city],
    ]
    return (
      <Layout title={item.name} invalid={Boolean(contact.error)} viewer={viewer} back={back}>
        <h1 class="item-title">{item.name}</h1>
        <div class="detail">
          <div class={photo ? 'item-sheet with-photo' : 'item-sheet'}>
            {photo ? <PhotoFrame photo={photo} name={item.name} /> : null}
            <div class="item-sheet-text">
              <dl class="facts facts-columns">
                {facts
                  .filter(([, fact]) => fact)
                  .map(([term, fact]) => (
                    <div>
                      <dt>{term}</dt>
                      <dd>{fact}</dd>
                    </div>
                  ))}
              </dl>
              <p class="status">
                Un problème avec cet objet ? <a href={reportHref}>Signaler</a>
              </p>
            </div>
          </div>
          <div class="detail-side">
            {freeDays ? <FreeDaysSection data={freeDays} askHref="#ecrire" /> : null}
            <ContactPanel item={item} contact={contact} />
          </div>
        </div>
      </Layout>
    )
  }
}
