import type { Handle, RemixNode } from 'remix/component'

import type { ItemDetails } from '../../data/items.ts'
import type { CatalogueModel } from '../../data/models.ts'
import { routes } from '../../routes.ts'
import { CsrfField } from '../../ui/form.tsx'
import { Icon, IconButton, IconLink } from '../../ui/icons.tsx'
import { archiveReasonLabels, formatEuros } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { StatusBadge } from '../../ui/status-badge.tsx'
import { PhotoFrame, type ShownPhoto } from './photo-frame.tsx'
import { PiecesList, type PiecesListProps } from './pieces/pieces-list.tsx'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })

/** Props of an item's page. */
export interface ItemPageProps {
  viewer: Viewer
  item: ItemDetails
  /** Whether the viewer owns it themselves. */
  mine?: boolean
  /** Whether the viewer may edit, move and archive the item (`canEditItem`). */
  canEdit?: boolean
  /** Whether the viewer may archive it as abusive (`canModerateItem`, US-0.8.2). */
  canModerate?: boolean
  /** Whether the viewer may delete it for good (`canDeleteItem`, US-0.8.9). */
  canDelete?: boolean
  /** A member's request to delete it (US-0.8.10): the form, or that it is already asked. */
  deletion?: { csrfToken: string; requested: boolean }
  /** Contact panel (US-0.6.3); absent on the viewer's own items and their collectifs'. */
  contact?: { csrfToken: string; sent?: boolean; error?: string }
  /** History section (US-0.5.6). */
  history?: RemixNode
  /** Its photo, at a signed URL (US-0.12.1); null when it has none or it is hidden from the viewer. */
  photo?: (ShownPhoto & { hidden?: boolean }) | null
  /** Its pieces (US-0.11.2); absent once archived. */
  pieces?: Omit<PiecesListProps, 'itemId' | 'itemName' | 'quantity'>
  /** Its photo is hidden while moderators look at a report, and the viewer may change it. */
  photoUnderReview?: boolean
  /** Who sees it, for whoever may choose (US-1.3.3). */
  visibilityForm?: {
    csrfToken: string
    current: 'private' | 'collectifs' | 'public' | null
    ownerDefault: 'private' | 'collectifs' | 'public'
    personal: boolean
  }
  /** Whether it shows when it is free, for whoever decides (US-1.4.1). */
  availabilityForm?: { csrfToken: string; shown: boolean; agendaHref: string }
  /** Its catalogue model, whose sheet completes the page (US-1.2.2). */
  model?: CatalogueModel | null
  /** The report form, for whoever sees the item without managing it (US-1.0.8). */
  reportHref?: string
  /** Where to add or change the photo, for those who may while photos are on. */
  photoHref?: string
  /** « Retour » on phones (`backHref`). */
  back?: string
}

/** Labels of an item's own visibility (US-1.3.3), by whose item it is. */
function visibilityLabel(level: 'private' | 'collectifs' | 'public', personal: boolean): string {
  if (level === 'public') return 'tous les membres de la plateforme, sans le lieu'
  if (level === 'private') return 'moi seulement'
  return personal ? 'les membres de mes collectifs' : 'les membres du collectif seulement'
}

/** « Visible de » for whoever chooses: the owner's default, or this item's own (US-1.3.3). */
function VisibilityForm(
  handle: Handle<{
    itemId: string
    csrfToken: string
    current: 'private' | 'collectifs' | 'public' | null
    ownerDefault: 'private' | 'collectifs' | 'public'
    personal: boolean
  }>,
) {
  return () => {
    const { itemId, csrfToken, current, ownerDefault, personal } = handle.props
    const levels = personal
      ? (['private', 'collectifs', 'public'] as const)
      : (['collectifs', 'public'] as const)
    const defaultLabel = personal
      ? `Comme mon réglage (${visibilityLabel(ownerDefault, true)})`
      : `Comme le collectif (${ownerDefault === 'public' ? 'toute la plateforme' : 'ses membres et partenaires'})`
    return (
      <form
        method="post"
        action={routes.items.visibility.href({ itemId })}
        class="inline-form visibility-form"
      >
        <CsrfField token={csrfToken} />
        <label for="field-visibilite">Visible de</label>
        <select id="field-visibilite" name="visibilite" defaultValue={current ?? ''}>
          <option value="">{defaultLabel}</option>
          {levels.map((level) => (
            <option value={level}>
              {visibilityLabel(level, personal).replace(/^./, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
        <button type="submit" class="secondary small">
          Enregistrer
        </button>
      </form>
    )
  }
}

/** « Disponibilité »: shown or not (US-1.4.1), and the way to the agenda once it is. */
function AvailabilityForm(
  handle: Handle<{ itemId: string; csrfToken: string; shown: boolean; agendaHref: string }>,
) {
  return () => {
    const { itemId, csrfToken, shown, agendaHref } = handle.props
    return (
      <form
        method="post"
        action={routes.items.availability.href({ itemId })}
        class="inline-form visibility-form"
      >
        <CsrfField token={csrfToken} />
        <span>Disponibilité</span>
        <input type="hidden" name="suivi" value={shown ? 'non' : 'oui'} />
        <button type="submit" class="secondary small">
          {shown ? 'Ne plus afficher' : 'Afficher'}
        </button>
        {shown ? <a href={agendaHref}>Agenda</a> : null}
      </form>
    )
  }
}

/** Digits and "+" only, for tel: and sms: links. */
function dialable(phone: string): string {
  return phone.replace(/[^0-9+]/g, '')
}

const urlPattern = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)»]/g

/**
 * A description with its web addresses as short links, « shop.example ↗ » (US-0.10.22): pasted
 * shop links run over several lines otherwise. Only http(s) addresses become links.
 */
export function Linkified(handle: Handle<{ text: string }>) {
  return () => {
    const { text } = handle.props
    const parts: RemixNode[] = []
    let last = 0
    for (const match of text.matchAll(urlPattern)) {
      let host: string
      try {
        host = new URL(match[0]).host
      } catch {
        continue
      }
      parts.push(text.slice(last, match.index))
      parts.push(
        <a href={match[0]} title={match[0]} rel="nofollow noopener noreferrer" class="url-link">
          {host} ↗
        </a>,
      )
      last = match.index + match[0].length
    }
    parts.push(text.slice(last))
    return <>{parts}</>
  }
}

/** Who owns the item, linked to their page when the viewer may open it. */
function OwnerLink(handle: Handle<{ item: ItemDetails }>) {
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

/** The descriptive facts; the pieces list says where the pieces are and in which state. */
function Facts(
  handle: Handle<{ item: ItemDetails; model?: CatalogueModel | null; showsOwner: boolean }>,
) {
  return () => {
    const { item, model, showsOwner } = handle.props
    const value =
      item.replacement_value !== null ? (
        formatEuros(item.replacement_value)
      ) : model?.replacementValue != null ? (
        <>
          {formatEuros(model.replacementValue)} <span class="status">(fiche du modèle)</span>
        </>
      ) : null
    const modelName =
      item.model && model ? (
        <a href={routes.models.show.href({ modelId: model.id })}>{item.model}</a>
      ) : (
        item.model
      )
    const weight = model?.specs.weightKg
    const facts: [string, RemixNode][] = [
      ['Appartient à', showsOwner ? <OwnerLink item={item} /> : null],
      ['Catégorie', item.categoryName],
      ['Référence', item.ref],
      ['Marque', item.brand],
      ['Modèle', modelName],
      ['Numéro de série', item.serial_number],
      ['Valeur à neuf', value],
      ['Puissance', model?.specs.powerW != null ? `${model.specs.powerW} W` : null],
      ['Poids', weight != null ? `${String(weight).replace('.', ',')} kg` : null],
      ['Dimensions', model?.specs.dimensions],
      ['Quantité', item.archived_at ? String(item.quantity) : null],
    ]
    return (
      <dl class="facts facts-columns">
        {facts
          .filter(([, fact]) => fact != null && fact !== '')
          .map(([term, fact]) => (
            <div>
              <dt>{term}</dt>
              <dd>{fact}</dd>
            </div>
          ))}
      </dl>
    )
  }
}

/** How to reach the owner, for someone outside its people: phone, then the form (US-0.6.3). */
function ContactPanel(
  handle: Handle<{ item: ItemDetails; contact: NonNullable<ItemPageProps['contact']> }>,
) {
  return () => {
    const { item, contact } = handle.props
    const phone = item.contactPhone
    return (
      <aside class="detail-side contact-panel" aria-label="Contacter le propriétaire">
        <dl class="facts">
          <dt>Appartient à</dt>
          <dd>
            <OwnerLink item={item} />
          </dd>
          {phone ? (
            <>
              <dt>Téléphone</dt>
              <dd>
                <a href={`tel:${dialable(phone)}`}>{phone}</a> ·{' '}
                <a href={`sms:${dialable(phone)}`}>SMS</a>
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
              />
              {contact.error ? (
                <p class="error" id="field-message-error">
                  {contact.error}
                </p>
              ) : null}
            </div>
            <p class="hint">
              Votre nom et votre e-mail sont transmis au propriétaire (pour un collectif, à chacun
              de ses responsables) pour qu’il vous réponde. Son e-mail reste caché.
            </p>
            <button type="submit">Envoyer</button>
          </form>
        </section>
      </aside>
    )
  }
}

/** The icon actions on the item, beside « Retour »; null when the viewer has none. */
function itemTools(props: ItemPageProps): RemixNode {
  const { item, canEdit, canModerate, canDelete, deletion } = props
  const active = !item.archived_at
  const asks = deletion !== undefined && !deletion.requested && !canDelete
  if (!(active && (canEdit || canModerate)) && !canDelete && !asks) return null
  return (
    <div class="icon-toolbar">
      {canEdit && active ? (
        <>
          <IconLink
            icon="edit"
            label="Modifier"
            href={routes.items.edit.index.href({ itemId: item.id })}
          />
          <IconLink
            icon="archive"
            label="Archiver"
            href={routes.items.archive.index.href({ itemId: item.id })}
          />
        </>
      ) : null}
      {canModerate && !canEdit && active ? (
        <IconLink
          icon="moderate"
          label="Retirer (modération)"
          href={routes.items.archive.index.href({ itemId: item.id })}
        />
      ) : null}
      {canDelete ? (
        <IconLink
          icon="remove"
          label="Supprimer…"
          danger
          href={routes.items.remove.index.href({ itemId: item.id })}
        />
      ) : asks ? (
        <form method="post" action={routes.items.requestDeletion.href({ itemId: item.id })}>
          <CsrfField token={deletion.csrfToken} />
          <IconButton
            icon="askRemoval"
            label="Demander la suppression aux responsables du collectif"
            danger
          />
        </form>
      ) : null}
    </div>
  )
}

/**
 * An item (US-0.7.6): its photo beside its facts, how to reach its owner for someone outside its
 * people, then its pieces, managed in place.
 */
export function ItemPage(handle: Handle<ItemPageProps>) {
  return () => {
    const {
      viewer,
      item,
      deletion,
      contact,
      history,
      back,
      photo,
      pieces,
      photoHref,
      photoUnderReview,
      reportHref,
      model,
      visibilityForm,
      availabilityForm,
      mine,
    } = handle.props
    // An item has no section of its own: the trail follows its owner, else Rechercher.
    const trail = item.ownerSlug
      ? [
          { label: 'Collectifs', href: routes.collectifs.index.href() },
          { label: item.ownerName, href: routes.collectifs.show.href({ slug: item.ownerSlug }) },
          { label: item.name },
        ]
      : mine
        ? [{ label: 'Mon matériel', href: routes.items.index.href() }, { label: item.name }]
        : [{ label: 'Rechercher', href: routes.inventory.index.href() }, { label: item.name }]
    const panel = contact !== undefined && !item.archived_at ? contact : null
    const framed = photo || photoUnderReview || (photoHref && !item.archived_at)
    return (
      <Layout
        title={item.name}
        viewer={viewer}
        trail={trail}
        back={back ?? trail.at(-2)?.href}
        actions={itemTools(handle.props)}
      >
        <h1 class="item-title">
          {item.name}
          {item.archived_at ? <StatusBadge status="archived" /> : null}
        </h1>
        {item.archived_at && item.archive_reason ? (
          <p class="notice">
            Archivé le {dateFormat.format(new Date(String(item.archived_at)))} :{' '}
            {archiveReasonLabels[item.archive_reason].toLowerCase()}. Il n’apparaît plus dans
            l’inventaire.
          </p>
        ) : null}
        {deletion?.requested ? (
          <p class="status">Suppression demandée aux responsables du collectif.</p>
        ) : null}
        <div class={panel ? 'detail' : undefined}>
          <div class={framed ? 'item-sheet with-photo' : 'item-sheet'}>
            {framed ? (
              <PhotoFrame photo={photo ?? null} name={item.name}>
                {photo?.hidden ? (
                  <span class="status">Masquée pendant l’examen d’un signalement.</span>
                ) : photo && reportHref ? (
                  <a href={`${reportHref}?cible=photo`}>Signaler la photo</a>
                ) : photoUnderReview ? (
                  <span class="status">
                    Votre photo est masquée le temps que les modérateurs examinent un signalement.{' '}
                    {photoHref ? <a href={photoHref}>Changer la photo</a> : null}
                  </span>
                ) : !photo && photoHref ? (
                  <a href={photoHref}>Ajouter une photo</a>
                ) : null}
              </PhotoFrame>
            ) : null}
            <div class="item-sheet-text">
              <Facts item={item} model={model} showsOwner={panel === null} />
              {item.description ? (
                <p class="prose">
                  <Linkified text={item.description} />
                </p>
              ) : null}
              {visibilityForm ? <VisibilityForm itemId={item.id} {...visibilityForm} /> : null}
              {availabilityForm ? (
                <AvailabilityForm itemId={item.id} {...availabilityForm} />
              ) : null}
              {reportHref ? (
                <p class="status">
                  Un problème avec cet objet ? <a href={reportHref}>Signaler</a>
                </p>
              ) : null}
            </div>
          </div>
          {panel ? <ContactPanel item={item} contact={panel} /> : null}
        </div>
        {pieces ? (
          <PiecesList itemId={item.id} itemName={item.name} quantity={item.quantity} {...pieces} />
        ) : null}
        {history ? (
          <details class="more">
            <summary>
              Avancé
              <Icon name="chevronDown" size={14} />
            </summary>
            {history}
          </details>
        ) : null}
      </Layout>
    )
  }
}
