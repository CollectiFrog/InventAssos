import * as f from 'remix/data-schema/form-data'
import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'
import { logAction } from '../../../data/audit-log.ts'
import {
  getDefaultVisibility,
  setDefaultVisibility,
  visibilityLevels,
} from '../../../data/sharing.ts'
import { listRecentSignIns } from '../../../data/sign-ins.ts'
import { findUserById, setPhoneSharing, updateProfile } from '../../../data/users.ts'
import { canEditOwnProfile } from '../../../permissions.ts'
import { routes } from '../../../routes.ts'
import { formValue, optionalPhone, parseForm, requiredText } from '../../../validation.ts'
import { forbidden, requireUser } from '../../guards.tsx'
import { viewerOf } from '../../viewer.ts'
import { type EditableRow, editableRows, ProfilePage } from './profile-page.tsx'

/** The row `?modifier=` asks to edit, if it names one (ADR 0034). */
function editingFrom(url: URL): EditableRow | undefined {
  const asked = url.searchParams.get('modifier')
  return editableRows.find((row) => row === asked)
}

const profileSchema = f.object({
  name: f.field(requiredText(120)),
  phone: f.field(optionalPhone()),
})

export default createController(routes.account.profile, {
  actions: {
    async index(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditOwnProfile(actor)) return forbidden(context)

      const user = await findUserById(context.db, actor.id)
      if (user === null) return forbidden(context)
      return context.render(
        <ProfilePage
          viewer={viewerOf(context)}
          csrfToken={getCsrfToken(context)}
          email={user.email}
          values={{ name: user.name, phone: user.phone ?? '' }}
          phoneSharedAt={user.phone_shared_at ? new Date(String(user.phone_shared_at)) : null}
          itemVisibility={await getDefaultVisibility(context.db, actor.id)}
          signIns={await listRecentSignIns(context.db, actor.id)}
          collectifs={actor.collectifs}
          hasPassword={user.password_hash !== null}
          editing={editingFrom(context.url)}
          saved={context.session.get('profileSaved') === true}
        />,
      )
    },

    async action(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditOwnProfile(actor)) return forbidden(context)

      const user = await findUserById(context.db, actor.id)
      if (user === null) return forbidden(context)
      const sent = context.formData
      // US-1.0.3: the person shows or hides their phone; the date it starts is the proof of consent.
      if (formValue(sent, 'intent') === 'partage') {
        await setPhoneSharing(context.db, actor.id, formValue(sent, 'partager') === 'oui')
        context.session.flash('profileSaved', true)
        return redirect(`${routes.account.profile.index.href()}#partage-telephone`, 303)
      }
      // US-1.3.3: who sees the person's own equipment by default.
      if (formValue(sent, 'intent') === 'visibilite') {
        const level = visibilityLevels.find((one) => one === formValue(sent, 'visibilite'))
        if (level === undefined) return forbidden(context)
        await context.db.transaction(async (tx) => {
          await setDefaultVisibility(tx, actor.id, level)
          await logAction(tx, {
            actorId: actor.id,
            action: 'user.visibility_changed',
            entity: 'user',
            entityId: actor.id,
            payload: { level },
          })
        })
        context.session.flash('profileSaved', true)
        return redirect(`${routes.account.profile.index.href()}#visibilite`, 303)
      }
      // Mon compte edits one field at a time (ADR 0034): a field the form leaves out keeps its value.
      const values = {
        name: sent.has('name') ? formValue(sent, 'name') : user.name,
        phone: sent.has('phone') ? formValue(sent, 'phone') : (user.phone ?? ''),
      }
      const form = new FormData()
      form.set('name', values.name)
      form.set('phone', values.phone)
      const parsed = parseForm(profileSchema, form)
      if (!parsed.ok) {
        return context.render(
          <ProfilePage
            viewer={viewerOf(context)}
            csrfToken={getCsrfToken(context)}
            email={user.email}
            values={values}
            phoneSharedAt={user.phone_shared_at ? new Date(String(user.phone_shared_at)) : null}
            itemVisibility={await getDefaultVisibility(context.db, actor.id)}
            signIns={await listRecentSignIns(context.db, actor.id)}
            collectifs={actor.collectifs}
            hasPassword={user.password_hash !== null}
            editing={parsed.errors.phone ? 'telephone' : 'nom'}
            errors={parsed.errors}
          />,
          { status: 400 },
        )
      }

      // Always the signed-in person's own account: no user ID comes from the form.
      await updateProfile(context.db, actor.id, parsed.value)
      context.session.flash('profileSaved', true)
      return redirect(routes.account.profile.index.href(), 303)
    },
  },
})
