import type { Handle, RemixNode } from 'remix/component'

import type { ItemDetails } from '../../data/items.ts'
import type { CatalogueModel } from '../../data/models.ts'
import { routes } from '../../routes.ts'
import { CsrfField } from '../../ui/form.tsx'
import { Icon, IconButton, IconLink } from '../../ui/icons.tsx'
import { archiveReasonLabels, conditionLabels, formatEuros } from '../../ui/labels.ts'
import { Layout, type Viewer } from '../../ui/layout.tsx'
import { itemStatusOf, StatusBadge } from '../../ui/status-badge.tsx'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })

/** Props of an item's page. */
export interface ItemPageProps {
  viewer: Viewer
  item: ItemDetails
  /** Whether the viewer may edit, move and archive the item (`canEditItem`). */
  canEdit?: boolean
  /** Whether the viewer may archive it as abusive (`canModerateItem`, US-0.8.2). */
  canModerate?: boolean
  /** Whether the viewer may delete it for good (`canDeleteItem`, US-0.8.9). */
  canDelete?: boolean
  /** A member's request to delete it (US-0.8.10): the form, or that it is already asked. */
  deletion?: { csrfToken: string; requested: boolean }
  /** Contact section (US-0.6.3); absent on the viewer's own items. */
  contact?: { csrfToken: string; sent?: boolean; error?: string }
  /** History section (US-0.5.6). */
  history?: RemixNode
  /** Its photo, at a signed URL (US-0.12.1); null when it has none or it is hidden from the viewer. */
  photo?: { url: string; width: number; height: number; hidden?: boolean } | null
  /** Its photo is hidden while moderators look at a report, and the viewer may change it. */
  photoUnderReview?: boolean
  /** Who sees it, for whoever may choose (US-1.3.3). */
  visibilityForm?: {
    csrfToken: string
    current: 'private' | 'collectifs' | 'public' | null
    ownerDefault: 'private' | 'collectifs' | 'public'
    personal: boolean
  }
  /** Its catalogue model, whose sheet completes the page (US-1.2.2). */
  model?: CatalogueModel | null
  /** The report form, for whoever sees the item without managing it (US-1.0.8). */
  reportHref?: string
  /** The photo page, for those who may change the item while photos are on. */
  photoHref?: string
  /** « Retour » on phones (`backHref`). */
  back?: string
  notice?: string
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
        <select id="field-visibilite" name="visibilite">
          <option value="" selected={current === null}>
            {defaultLabel}
          </option>
          {levels.map((level) => (
            <option value={level} selected={current === level}>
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

/**
 * An item (US-0.7.6, detail template): owner and city at the top with Appeler / SMS / Écrire,
 * then its description beside a side panel (where it is, writing to its owner, managing it).
 */
export function ItemPage(handle: Handle<ItemPageProps>) {
  return () => {
    const {
      viewer,
      item,
      canEdit,
      canModerate,
      canDelete,
      deletion,
      contact,
      history,
      notice,
      back,
      photo,
      photoHref,
      photoUnderReview,
      reportHref,
      model,
      visibilityForm,
    } = handle.props
    // An item has no section of its own: the trail follows its owning collectif, else Rechercher.
    const trail = item.ownerSlug
      ? [
          { label: 'Collectifs', href: routes.collectifs.index.href() },
          { label: item.ownerName, href: routes.collectifs.show.href({ slug: item.ownerSlug }) },
          { label: item.name },
        ]
      : [{ label: 'Rechercher', href: routes.inventory.index.href() }, { label: item.name }]
    const reachable = contact !== undefined && !item.archived_at
    const tools =
      (canEdit && !item.archived_at) ||
      (canModerate && !item.archived_at) ||
      canDelete ||
      (deletion !== undefined && !deletion.requested)
    const phone = reachable ? item.contactPhone : null
    const status = itemStatusOf({
      archivedAt: item.archived_at ? new Date(String(item.archived_at)) : null,
      condition: item.condition,
    })
    return (
      <Layout title={item.name} viewer={viewer} trail={trail} back={back ?? trail.at(-2)?.href}>
        <div class="page-head item-head">
          <div>
            <h1>
              {item.name}
              {item.quantity > 1 ? ` × ${item.quantity}` : null}
            </h1>
            <p class="status">
              {status ? (
                <>
                  <StatusBadge
                    status={status}
                    label={
                      status === 'broken' && item.condition
                        ? conditionLabels[item.condition]
                        : undefined
                    }
                  />{' '}
                </>
              ) : null}
              {/* Computers show it in the side panel beside; phones only far below (US-0.10.22). */}
              <span class="item-where">
                À <OwnerLink item={item} /> · rangé à {item.city}
              </span>
            </p>
          </div>
          {tools ? (
            <div class="icon-toolbar">
              {canEdit && !item.archived_at ? (
                <>
                  <IconLink
                    icon="edit"
                    label="Modifier"
                    href={routes.items.edit.index.href({ itemId: item.id })}
                  />
                  <IconLink
                    icon="move"
                    label="Déplacer"
                    href={routes.items.move.index.href({ itemId: item.id })}
                  />
                  <IconLink
                    icon="archive"
                    label="Archiver"
                    href={routes.items.archive.index.href({ itemId: item.id })}
                  />
                </>
              ) : null}
              {canModerate && !canEdit && !item.archived_at ? (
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
              ) : deletion && !deletion.requested ? (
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
          ) : null}
          {reachable ? (
            <p class="actions contact-buttons">
              {phone ? (
                <>
                  <a class="button" href={`tel:${dialable(phone)}`}>
                    Appeler
                  </a>
                  <a class="button secondary" href={`sms:${dialable(phone)}`}>
                    SMS
                  </a>
                </>
              ) : null}
              <a class={phone ? 'button secondary' : 'button'} href="#ecrire">
                Écrire
              </a>
            </p>
          ) : null}
        </div>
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
        {notice ? (
          <p class="notice notice-success" role="status">
            {notice}
          </p>
        ) : null}
        <div class="detail">
          <div class="detail-main">
            {photo ? (
              <figure class="item-photo">
                <img src={photo.url} width={photo.width} height={photo.height} alt={item.name} />
                {photoHref || reportHref || photo.hidden ? (
                  <figcaption>
                    {photo.hidden ? (
                      <span class="status">Masquée pendant l’examen d’un signalement. </span>
                    ) : null}
                    {photoHref ? <a href={photoHref}>Changer la photo</a> : null}
                    {reportHref && !photo.hidden ? (
                      <a href={`${reportHref}?cible=photo`}>Signaler la photo</a>
                    ) : null}
                  </figcaption>
                ) : null}
              </figure>
            ) : photoUnderReview ? (
              <p class="notice">
                Votre photo est masquée le temps que les modérateurs examinent un signalement.{' '}
                {photoHref ? <a href={photoHref}>Changer la photo</a> : null}
              </p>
            ) : photoHref && !item.archived_at ? (
              <p>
                <a class="button secondary" href={photoHref}>
                  Ajouter une photo
                </a>
              </p>
            ) : null}
            <dl class="facts">
              {item.ref ? (
                <>
                  <dt>Référence</dt>
                  <dd>{item.ref}</dd>
                </>
              ) : null}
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
                    {model ? (
                      <a href={routes.models.show.href({ modelId: model.id })}>{item.model}</a>
                    ) : (
                      item.model
                    )}
                  </dd>
                </>
              ) : null}
              {item.serial_number ? (
                <>
                  <dt>Numéro de série</dt>
                  <dd>{item.serial_number}</dd>
                </>
              ) : null}
              {item.condition ? (
                <>
                  <dt>État</dt>
                  <dd>{conditionLabels[item.condition]}</dd>
                </>
              ) : null}
              {item.replacement_value !== null ? (
                <>
                  <dt>Valeur à neuf</dt>
                  <dd>{formatEuros(item.replacement_value)}</dd>
                </>
              ) : model?.replacementValue != null ? (
                <>
                  <dt>Valeur à neuf</dt>
                  <dd>
                    {formatEuros(model.replacementValue)}{' '}
                    <span class="status">(fiche du modèle)</span>
                  </dd>
                </>
              ) : null}
              {model?.specs.powerW != null ? (
                <>
                  <dt>Puissance</dt>
                  <dd>{model.specs.powerW} W</dd>
                </>
              ) : null}
              {model?.specs.weightKg != null ? (
                <>
                  <dt>Poids</dt>
                  <dd>{String(model.specs.weightKg).replace('.', ',')} kg</dd>
                </>
              ) : null}
              {model?.specs.dimensions ? (
                <>
                  <dt>Dimensions</dt>
                  <dd>{model.specs.dimensions}</dd>
                </>
              ) : null}
            </dl>
            {item.description ? (
              <p class="prose">
                <Linkified text={item.description} />
              </p>
            ) : null}
            {visibilityForm ? <VisibilityForm itemId={item.id} {...visibilityForm} /> : null}
            {reportHref ? (
              <p class="status">
                Un problème avec cet objet ? <a href={reportHref}>Signaler</a>
              </p>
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
          </div>
          <aside class="detail-side" aria-label="Où le trouver">
            <div class="panel">
              <dl class="facts">
                <dt>Appartient à</dt>
                <dd>
                  <OwnerLink item={item} />
                </dd>
                <dt>Rangé à</dt>
                <dd>
                  <a href={routes.locations.show.href({ locationId: item.location_id })}>
                    {item.locationName}
                  </a>{' '}
                  · {item.city}
                </dd>
                <dt>Exemplaires</dt>
                <dd>
                  <a href={routes.items.pieces.index.href({ itemId: item.id })}>
                    {item.quantity} · où ils sont
                  </a>
                </dd>
                {phone ? (
                  <>
                    <dt>Téléphone</dt>
                    <dd>
                      <a href={`tel:${dialable(phone)}`}>{phone}</a>
                    </dd>
                  </>
                ) : null}
              </dl>
            </div>
            {reachable && contact ? (
              <section id="ecrire" class="panel contact" aria-labelledby="ecrire-titre">
                <h2 id="ecrire-titre">Écrire à {item.ownerName}</h2>
                {phone ? null : <p>Pas de téléphone renseigné : écrivez-lui via la plateforme.</p>}
                {contact.sent ? (
                  <p class="notice notice-success" role="status">
                    Message envoyé. La réponse arrivera dans votre boîte e-mail.
                  </p>
                ) : null}
                <form
                  method="post"
                  action={routes.items.contact.href({ itemId: item.id })}
                  class="stack"
                >
                  <input type="hidden" name="_csrf" value={contact.csrfToken} />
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
            ) : null}
          </aside>
        </div>
      </Layout>
    )
  }
}
