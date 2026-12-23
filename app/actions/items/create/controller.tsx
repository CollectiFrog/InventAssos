import { getCspNonce } from 'remix/middleware/csp'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../../data/audit-log.ts'
import { listCategories } from '../../../data/categories.ts'
import { createItem, type ItemOwner, isRefConflict, refTaken } from '../../../data/items.ts'
import {
  createLocation,
  findLocationById,
  type LocationOwner,
  locationNameTaken,
  locationNameTakenMessage,
} from '../../../data/locations.ts'
import { listCatalogueSuggestions } from '../../../data/models.ts'
import { findUserByEmail, normalizeEmail } from '../../../data/users.ts'
import type { CurrentUser } from '../../../middleware/current-user.ts'
import type { AppContext } from '../../../middleware/index.ts'
import {
  canDepositForPerson,
  canSetItemRef,
  canStoreItemsIn,
  isValidatedUser,
} from '../../../permissions.ts'
import { removePhotoFiles } from '../../../photos/store.ts'
import { hitPhotoUpload } from '../../../rate-limits.ts'
import { routes } from '../../../routes.ts'
import type { FieldErrors } from '../../../ui/form.tsx'
import { formValue, parseForm } from '../../../validation.ts'
import { forbidden, requireUser, tooManyRequests } from '../../guards.tsx'
import { ownerOptionsFor, parseOwner } from '../../locations/owners.ts'
import { viewerOf } from '../../viewer.ts'
import { ownerOptions, parseItemOwner, storableLocations } from '../choices.ts'
import {
  applyPhotoChange,
  photoMegabytes,
  readPhotoChange,
  sentPhoto,
  storePhotoFiles,
} from '../photo.ts'
import {
  type ItemFormValues,
  itemFieldsSchema,
  newLocationChoice,
  newLocationSchema,
  refOwnerOnlyMessage,
  refTakenMessage,
  serialNumberQuantityMessage,
  serialNumberShared,
  submittedSheet,
} from '../schema.ts'
import { AddItemPage, type AddItemPageProps } from './add-page.tsx'

/** Fields of the add form besides the item's own (owner, location, new location). */
const placeFieldNames = [
  'owner',
  'locationId',
  'ownerEmail',
  'newLocationOwner',
  'newLocationName',
  'newLocationCity',
] as const

async function renderForm(
  context: AppContext,
  actor: CurrentUser,
  values: AddItemPageProps['values'],
  errors?: FieldErrors,
) {
  const { db } = context
  const categories = (await listCategories(db)).map((c) => ({ value: c.id, label: c.name }))
  const existing = await storableLocations(db, actor)
  // US-0.7.4: without any location yet, the form starts on « Un nouveau lieu ».
  const locationId =
    existing.length === 0 && !values.locationId ? newLocationChoice : values.locationId
  return context.render(
    <AddItemPage
      viewer={viewerOf(context)}
      csrfToken={getCsrfToken(context)}
      values={{ ...values, locationId }}
      errors={errors}
      categories={categories}
      catalogue={await listCatalogueSuggestions(db)}
      locations={[...existing, { value: newLocationChoice, label: 'Un nouveau lieu' }]}
      locationOwners={await ownerOptionsFor(db, actor)}
      owners={await ownerOptions(db, actor)}
      photos={Boolean(context.photos)}
      nonce={getCspNonce(context)}
      continued={context.url.searchParams.has('categorie')}
    />,
    { status: errors ? 400 : 200 },
  )
}

/** Add an item to a location the actor manages, or to a new one (US-0.5.1, US-0.7.4). */
export default createController(routes.items.create, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)

      const locationId = context.url.searchParams.get('lieu') ?? ''
      // « Ajouter du matériel » on a collectif's page preselects it as owner (US-0.7.5).
      const asked = context.url.searchParams.get('pour') ?? ''
      const owner = asked === 'person' || parseItemOwner(asked, actor) ? asked : 'me'
      const empty: ItemFormValues = { name: '', quantity: '1' }
      const tooLarge = context.url.searchParams.get('erreur') === 'taille'
      const values = {
        ...empty,
        // Kept from the item before by « Ajouter et continuer » (US-1.6.9).
        categoryId: context.url.searchParams.get('categorie') ?? 'other',
        owner,
        ownerEmail: '',
        locationId,
        newLocationOwner: 'me',
        newLocationName: '',
        newLocationCity: '',
      }
      const errors = tooLarge
        ? { photo: `La photo dépasse ${photoMegabytes} Mo : rien n’a été enregistré.` }
        : undefined
      return renderForm(context, actor, values, errors)
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!isValidatedUser(actor)) return forbidden(context)

      const { db, formData, session, photos: store } = context
      const errors: FieldErrors = {}
      // Where the item goes: an existing location, or a new one described in the form.
      let location: { id: string | null; collectif_id: string | null; user_id: string | null }
      let newLocation: { owner: LocationOwner; name: string; city: string } | null = null
      if (formValue(formData, 'locationId') === newLocationChoice) {
        // The new location's owner follows the location rules: me, or a collectif I manage.
        const owner = parseOwner(formValue(formData, 'newLocationOwner'), actor)
        if (owner === null) return forbidden(context)
        location = {
          id: null,
          collectif_id: 'collectifId' in owner ? owner.collectifId : null,
          user_id: 'userId' in owner ? owner.userId : null,
        }
        const described = parseForm(newLocationSchema, formData)
        if (described.ok) {
          const { newLocationName: name, newLocationCity: city } = described.value
          // US-0.11.1: two locations of one owner never share a name.
          if (await locationNameTaken(db, owner, name)) {
            errors.newLocationName = locationNameTakenMessage
          }
          newLocation = { owner, name, city }
        } else Object.assign(errors, described.errors)
      } else {
        // To put an item in a location you must manage it (ADR 0009): refused, not ignored.
        const existing = await findLocationById(db, formValue(formData, 'locationId'))
        if (existing === null || !canStoreItemsIn(actor, existing)) return forbidden(context)
        location = existing
      }
      const ownerChoice = formValue(formData, 'owner')
      let owner: ItemOwner | null = null
      if (ownerChoice === 'person') {
        // US-0.5.2: only into a collectif's location the actor manages, for a validated account.
        if (!canDepositForPerson(actor, location)) return forbidden(context)
        const person = await findUserByEmail(db, normalizeEmail(formValue(formData, 'ownerEmail')))
        if (person?.status === 'active') owner = { userId: person.id }
        else errors.ownerEmail = 'Aucun compte validé avec cette adresse.'
      } else {
        owner = parseItemOwner(ownerChoice, actor)
        if (owner === null) return forbidden(context)
      }

      const parsed = parseForm(itemFieldsSchema, formData)
      const categoryIds = new Set((await listCategories(db)).map((c) => c.id))
      if (!parsed.ok) Object.assign(errors, parsed.errors)
      if (parsed.ok && !categoryIds.has(parsed.value.categoryId)) {
        errors.categoryId = 'Catégorie inconnue.'
      }
      if (parsed.ok && serialNumberShared(parsed.value)) {
        errors.serialNumber = serialNumberQuantityMessage
      }
      // US-0.10.3: a reference names one object of its owner, archived ones included.
      if (parsed.ok && owner !== null && parsed.value.ref !== null) {
        // Checked before uniqueness, so a deposit never tells whether the person uses a reference.
        if (!canSetItemRef(actor, owner)) errors.ref = refOwnerOnlyMessage
        else if (await refTaken(db, owner, parsed.value.ref)) errors.ref = refTakenMessage
      }
      // Before decoding the file, which costs the most.
      if (store && sentPhoto(formData)) {
        const limit = await hitPhotoUpload(db, context.settings, actor.id)
        if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)
      }
      const photo = store ? await readPhotoChange(formData) : null
      if (typeof photo === 'string') errors.photo = photo
      const redisplay = () => {
        // A browser never sends a chosen file back to its field.
        if (store && sentPhoto(formData)) errors.photo ??= 'Choisissez de nouveau la photo.'
        const places = Object.fromEntries(placeFieldNames.map((n) => [n, formValue(formData, n)]))
        const values = { ...submittedSheet(formData), ...places } as AddItemPageProps['values']
        return renderForm(context, actor, values, errors)
      }
      if (!parsed.ok || owner === null || typeof photo === 'string') return redisplay()
      if (Object.keys(errors).length > 0) return redisplay()

      // The photo's files are named after the item, and written before the transaction that says so.
      const itemId = crypto.randomUUID()
      const photoKey = store ? await storePhotoFiles(store, itemId, photo) : null

      const item = await db
        .transaction(async (tx) => {
          let locationId = location.id
          if (newLocation !== null) {
            const { owner: placeOwner, name, city } = newLocation
            const place = await createLocation(tx, placeOwner, {
              name,
              city,
              address: null,
              notes: null,
            })
            await logAction(tx, {
              actorId: actor.id,
              action: 'location.created',
              entity: 'location',
              entityId: place.id,
              payload:
                'collectifId' in placeOwner
                  ? { collectifId: placeOwner.collectifId }
                  : { userId: placeOwner.userId },
            })
            locationId = place.id
          }
          if (locationId === null) throw new Error('No location for the new item')
          const created = await createItem(tx, {
            id: itemId,
            fields: parsed.value,
            locationId,
            owner,
            createdBy: actor.id,
          })
          await logAction(tx, {
            actorId: actor.id,
            action: 'item.created',
            entity: 'item',
            entityId: created.id,
            payload: { locationId },
          })
          await applyPhotoChange(tx, actor.id, itemId, photo, photoKey)
          return created
        })
        .catch(async (error: unknown) => {
          // Nothing was written: the photo's files would be orphans.
          if (store && photoKey) await removePhotoFiles(store.files, photoKey)
          // Another request took the reference meanwhile: same message as the check above.
          if (!isRefConflict(error)) throw error
          errors.ref = refTakenMessage
          return null
        })
      if (item === null) return redisplay()
      session.flash('notice', `« ${item.name} » ajouté.`)
      if (formValue(formData, 'suite') === '1') {
        // Another person's e-mail is asked again: an address never goes in a URL.
        const next = new URLSearchParams({
          lieu: item.location_id,
          categorie: item.category_id,
          pour: ownerChoice,
        })
        return redirect(`${routes.items.create.index.href()}?${next}`, 303)
      }
      return redirect(routes.items.show.href({ itemId: item.id }), 303)
    },
  },
})
