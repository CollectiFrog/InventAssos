import { getCspNonce } from 'remix/middleware/csp'
import { getCsrfToken } from 'remix/middleware/csrf'

import { itemHistoryActions, readHistory } from '../../data/audit-log.ts'
import { listCategories } from '../../data/categories.ts'
import { hasDeletionRequest } from '../../data/deletion-requests.ts'
import type { ItemDetails } from '../../data/items.ts'
import { listKitsOf } from '../../data/kits.ts'
import { findModel, listCatalogueSuggestions } from '../../data/models.ts'
import { findItemPhoto } from '../../data/photos.ts'
import { getDefaultVisibility } from '../../data/sharing.ts'
import { listStockGroups } from '../../data/units.ts'
import type { CurrentUser } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'
import {
  canChangeItem,
  canDeleteItem,
  canEditItem,
  canManageAvailability,
  canModerateItem,
  canReportItem,
  canRequestItemDeletion,
  canSeeKit,
  canSeePerson,
  canSetItemVisibility,
  isActiveStaff,
} from '../../permissions.ts'
import { signedPhotoUrl } from '../../photos/store.ts'
import { routes } from '../../routes.ts'
import type { FieldErrors } from '../../ui/form.tsx'
import { itemOwnerAccount } from '../account-target.ts'
import { askMessage, keptBack, loadFreeDays } from '../availability/free-days.ts'
import { backHref } from '../back-link.ts'
import { viewerOf } from '../viewer.ts'
import { storableLocations } from './choices.ts'
import { ItemHistory } from './history.tsx'
import type { ItemFormProps } from './item-form.tsx'
import { editHref, ItemPage } from './item-page.tsx'
import { photoMegabytes } from './photo.ts'
import type { ShownPhoto } from './photo-frame.tsx'
import { managesKitsOf, pieceActionOf } from './pieces/operations.ts'
import type { OpenListForm, OpenPieceForm } from './pieces/pieces-list.tsx'
import { listActions, piecePlacesOf } from './pieces/rows.ts'
import { type ItemFormValues, sheetOf } from './schema.ts'

/** True when the item is the viewer's or one of their collectifs': its owner needs no contact. */
function isOfTheirs(actor: CurrentUser, item: ItemDetails): boolean {
  return (
    item.owner_user_id === actor.id ||
    (item.owner_collectif_id !== null && actor.memberCollectifIds.has(item.owner_collectif_id))
  )
}

/** The item as this viewer may see it: a person owner's phone and page only if they may see them. */
function shownTo(actor: CurrentUser, item: ItemDetails): ItemDetails {
  if (item.owner_user_id === null) return item
  const person = { id: item.owner_user_id, collectifIds: item.ownerCollectifIds }
  return canSeePerson(actor, person) ? item : { ...item, ownerUserId: null, contactPhone: null }
}

/** A flash value when it is text. */
export function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

/** The pieces list: what the viewer may do with each row, and the form asked for in the URL. */
async function piecesFor(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
  submitted?: OpenPieceForm | OpenListForm,
) {
  const { db } = context
  const places = piecePlacesOf(item.id, await listStockGroups(db, item.id))
  const owner = { ownerCollectifId: item.owner_collectif_id, ownerUserId: item.owner_user_id }
  const seesKits = canSeeKit(actor, owner)
  if (!canChangeItem(actor, item)) return { places, seesKits, choices: null }

  const managesKits = managesKitsOf(actor, item)
  const { searchParams } = context.url
  const asked = submitted?.action ?? searchParams.get('action') ?? ''
  const rowKey = submitted && 'row' in submitted ? submitted.row : searchParams.get('exemplaire')
  const row = places.flatMap((place) => place.rows).find((one) => one.key === rowKey)
  const action = row && pieceActionOf(asked, row, managesKits)
  // What concerns the whole list: a form above it, on no row.
  const whole = row ? undefined : listActions.find((one) => one === asked)
  return {
    places,
    seesKits,
    choices: {
      csrfToken: getCsrfToken(context),
      // Only the open form offers them.
      locations: action || whole ? await storableLocations(db, actor) : [],
      kits: managesKits ? (action === 'lot' ? await listKitsOf(db, [item.owner_id]) : []) : null,
    },
    open: row && action ? { ...submitted, row: row.key, action } : undefined,
    openList: whole ? { ...submitted, action: whole } : undefined,
    usualPlace: item.location_id,
  }
}

/** The sheet as a form (US-1.6.7): asked for in the URL, or refused; null when it only shows. */
async function sheetFor(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
  photo: ShownPhoto | null | undefined,
  submitted?: RefusedSheet,
): Promise<ItemFormProps | undefined> {
  const { searchParams } = context.url
  if (!submitted && searchParams.get('modifier') !== 'fiche') return undefined
  if (item.archived_at || !canChangeItem(actor, item)) return undefined
  const tooLarge = searchParams.get('erreur') === 'taille'
  return {
    csrfToken: getCsrfToken(context),
    nonce: getCspNonce(context),
    action: routes.items.edit.action.href({ itemId: item.id }),
    values: submitted?.values ?? sheetOf(item),
    errors:
      submitted?.errors ??
      (tooLarge
        ? { photo: `La photo dépasse ${photoMegabytes} Mo : rien n’a été enregistré.` }
        : undefined),
    categories: (await listCategories(context.db)).map((c) => ({ value: c.id, label: c.name })),
    catalogue: await listCatalogueSuggestions(context.db),
    single: item.quantity === 1,
    photo,
  }
}

/** The sheet as submitted, with what is wrong. */
export interface RefusedSheet {
  values: ItemFormValues
  errors: FieldErrors
}

/** The page of an item the caller checked the actor may see; `submitted` is a refused form. */
export async function renderItemPage(
  context: AppContext,
  actor: CurrentUser,
  item: ItemDetails,
  submitted?: OpenPieceForm | OpenListForm | RefusedSheet,
) {
  const { db, session, settings, photos: store } = context
  const pieceForm = submitted && 'action' in submitted ? submitted : undefined
  const sheet = submitted && !('action' in submitted) ? submitted : undefined
  const owner = await itemOwnerAccount(db, item, settings.adminEmails)
  // The caller checked who may see the item: the signed URL lets the browser fetch its photo.
  const stored = store ? await findItemPhoto(db, item.id) : null
  // A photo hidden after a report (US-1.0.8) is seen by the staff only.
  const seesPhoto = stored !== null && (!stored.hidden || isActiveStaff(actor))
  const photo =
    store && stored && seesPhoto
      ? {
          url: signedPhotoUrl(store.urlSecret, stored.storageKey, 'large'),
          width: stored.width,
          height: stored.height,
          hidden: stored.hidden,
        }
      : null
  const editable = canEditItem(actor, item)
  const back =
    keptBack(context) ??
    backHref(
      context,
      item.ownerSlug
        ? routes.collectifs.show.href({ slug: item.ownerSlug })
        : item.owner_user_id === actor.id
          ? routes.items.index.href()
          : routes.inventory.index.href(),
    )
  const freeDays = await loadFreeDays(context, actor, item, back)
  // A photo hidden after a report shows to the staff only (US-1.0.8), but can be replaced.
  const form = await sheetFor(
    context,
    actor,
    item,
    store ? (photo && !photo.hidden ? photo : null) : undefined,
    sheet,
  )
  return context.render(
    <ItemPage
      viewer={viewerOf(context)}
      item={shownTo(actor, item)}
      mine={item.owner_user_id === actor.id}
      back={back}
      canEdit={editable}
      model={item.model_id ? await findModel(db, item.model_id) : null}
      photo={photo}
      form={form}
      photoUnderReview={stored?.hidden === true && !seesPhoto && canChangeItem(actor, item)}
      pieces={item.archived_at ? undefined : await piecesFor(context, actor, item, pieceForm)}
      sharing={context.url.searchParams.get('regler') === 'partage'}
      visibilityForm={
        canSetItemVisibility(actor, item)
          ? {
              csrfToken: getCsrfToken(context),
              current: item.visibility ?? null,
              ownerDefault: await getDefaultVisibility(db, item.owner_id),
              personal: item.owner_user_id !== null,
            }
          : undefined
      }
      availabilityForm={
        !item.archived_at &&
        canManageAvailability(actor, {
          ownerCollectifId: item.owner_collectif_id,
          ownerUserId: item.owner_user_id,
        })
          ? {
              csrfToken: getCsrfToken(context),
              shown: item.shows_availability,
            }
          : undefined
      }
      freeDays={freeDays}
      reportHref={
        !editable && canReportItem(actor, item)
          ? routes.items.report.index.href({ itemId: item.id })
          : undefined
      }
      photoHref={store && canChangeItem(actor, item) ? `${editHref(item.id)}#photo` : undefined}
      canWithdraw={
        canDeleteItem(actor, item, owner) ||
        (!item.archived_at && (editable || canModerateItem(actor, item, owner)))
      }
      deletion={
        canRequestItemDeletion(actor, item)
          ? { requested: await hasDeletionRequest(db, item.id) }
          : undefined
      }
      contact={
        isOfTheirs(actor, item)
          ? undefined
          : {
              csrfToken: getCsrfToken(context),
              sent: session.get('contactSent') === true,
              error: stringOrUndefined(session.get('contactError')),
              message: askMessage(item.name, freeDays?.asked),
            }
      }
      history={<ItemHistory entries={await readHistory(db, 'item', item.id, itemHistoryActions)} />}
    />,
    { status: submitted || form?.errors ? 400 : 200 },
  )
}
