import type { Handle } from 'remix/component'
import { appName, appVersion } from '../../../brand.ts'
import { privacyContact } from '../../../legal.ts'
import { routes } from '../../../routes.ts'
import { CsrfField, ErrorSummary, type FieldErrors } from '../../../ui/form.tsx'
import { personalVisibilityLabels } from '../../../ui/labels.ts'
import { Layout, SignOutButton, ThemeSwitch, type Viewer } from '../../../ui/layout.tsx'
import { EditableSettingRow, SettingRow } from '../../../ui/settings.tsx'

/** « 16 décembre 2026 ». */
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Paris',
})

/** « 16 décembre 2026 à 14:05 », Paris time. */
const timeFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
})

/** The public user guide. */
const guideUrl = 'https://collectifrog.github.io/InventAssos/'

/** The rows of Mon compte edited in place, as `?modifier=` names them (ADR 0034). */
export const editableRows = ['nom', 'telephone'] as const
export type EditableRow = (typeof editableRows)[number]

/** Props of Mon compte. */
export interface ProfilePageProps {
  viewer: Viewer
  csrfToken: string
  email: string
  values: { name: string; phone: string }
  /** When the person chose to show their phone (US-1.0.3); null: not shown. */
  phoneSharedAt: Date | null
  /** Who sees the person's own equipment by default (US-1.3.3). */
  itemVisibility?: 'private' | 'collectifs' | 'public'
  /** The person's latest sign-ins (US-1.0.7). */
  signIns: readonly { at: Date; method: 'link' | 'password' }[]
  /** The person's collectifs, linked from their row. */
  collectifs: readonly { name: string; slug: string; city: string }[]
  /** Whether the person has chosen a password (US-0.10.8). */
  hasPassword: boolean
  /** The row showing its field instead of its value, if any. */
  editing?: EditableRow
  errors?: FieldErrors
  saved?: boolean
}

/** Mon compte (US-0.2.6, US-0.10.13): one column of rows, the profile first, deletion last. */
export function ProfilePage(handle: Handle<ProfilePageProps>) {
  return () => {
    const {
      viewer,
      csrfToken,
      email,
      values,
      phoneSharedAt,
      itemVisibility = 'collectifs',
      signIns,
      collectifs,
      hasPassword,
      editing,
      errors = {},
      saved,
    } = handle.props
    const page = routes.account.profile.index.href()
    const row = {
      action: routes.account.profile.action.href(),
      csrfToken,
      cancelHref: page,
    }
    return (
      <Layout title="Mon compte" viewer={viewer} headerLink="account">
        <h1>Mon compte</h1>
        {saved ? (
          <p class="notice notice-success" role="status">
            Profil enregistré.
          </p>
        ) : null}
        <ErrorSummary errors={errors} />
        <div class="setting-rows" id="profil">
          <SettingRow id="e-mail" label="Adresse e-mail" value={email} />
          <EditableSettingRow
            {...row}
            id="nom"
            label="Nom et prénom"
            value={values.name}
            empty="Non renseigné"
            editing={editing === 'nom' || Boolean(errors.name)}
            editHref={`${page}?modifier=nom#nom`}
            name="name"
            required
            autoComplete="name"
            maxLength={120}
            error={errors.name}
          />
          <EditableSettingRow
            {...row}
            id="telephone"
            label="Téléphone"
            value={values.phone}
            empty="Non partagé"
            editing={editing === 'telephone' || Boolean(errors.phone)}
            editHref={`${page}?modifier=telephone#telephone`}
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={25}
            hint="Montré seulement si vous activez le partage ci-dessous."
            error={errors.phone}
          />
          <SettingRow
            id="partage-telephone"
            label="Partager mon téléphone"
            value={
              values.phone === ''
                ? 'Ajoutez d’abord un numéro.'
                : phoneSharedAt
                  ? `Montré aux membres de vos collectifs depuis le ${dateFormat.format(phoneSharedAt)}.`
                  : 'Non montré : personne d’autre ne le voit.'
            }
          >
            {values.phone === '' ? null : (
              <form method="post" action={routes.account.profile.action.href()}>
                <CsrfField token={csrfToken} />
                <input type="hidden" name="intent" value="partage" />
                <input type="hidden" name="partager" value={phoneSharedAt ? 'non' : 'oui'} />
                <button type="submit" class="secondary small">
                  {phoneSharedAt ? 'Ne plus partager' : 'Partager'}
                </button>
              </form>
            )}
          </SettingRow>
          <SettingRow
            id="visibilite"
            label="Mon matériel perso"
            value={personalVisibilityLabels[itemVisibility]}
          >
            <form method="post" action={routes.account.profile.action.href()} class="inline-form">
              <CsrfField token={csrfToken} />
              <input type="hidden" name="intent" value="visibilite" />
              <label for="field-visibilite" class="visually-hidden">
                Qui voit mon matériel perso
              </label>
              <select id="field-visibilite" name="visibilite">
                {(['private', 'collectifs', 'public'] as const).map((level) => (
                  <option value={level} selected={level === itemVisibility}>
                    {personalVisibilityLabels[level]}
                  </option>
                ))}
              </select>
              <button type="submit" class="secondary small">
                Enregistrer
              </button>
            </form>
            <p class="hint">
              « Moi seulement » : les membres de vos collectifs ne le voient plus. « Tous les
              membres » : chaque membre connecté voit vos objets, et les trouve en recherche, avec
              votre nom, leurs photos et leur ville ; jamais le lieu, l’adresse ni votre téléphone.
              Vous pouvez changer d’avis à tout moment. Les administrateurs et modérateurs voient
              tout l’inventaire.
            </p>
          </SettingRow>
        </div>
        <div class="setting-rows">
          <SettingRow id="apparence" label="Apparence">
            <ThemeSwitch csrfToken={csrfToken} theme={viewer?.theme ?? 'system'} />
          </SettingRow>
          <SettingRow
            id="collectifs"
            label="Mes collectifs"
            value={
              collectifs.length === 0
                ? 'Aucun pour l’instant'
                : collectifs.map((c, index) => (
                    <>
                      {index > 0 ? ', ' : null}
                      <a href={routes.collectifs.show.href({ slug: c.slug })}>{c.name}</a>
                    </>
                  ))
            }
          >
            <a class="button secondary small" href={routes.collectifs.index.href()}>
              Rejoindre ou déclarer
            </a>
          </SettingRow>
          <SettingRow
            id="mot-de-passe"
            label="Mot de passe"
            value={hasPassword ? 'Défini' : 'Aucun'}
          >
            <a class="button secondary small" href={routes.password.request.index.href()}>
              {hasPassword ? 'Changer' : 'Choisir'}
            </a>
          </SettingRow>
          <SettingRow
            id="connexions"
            label="Connexions récentes"
            value={
              signIns.length === 0 ? (
                'Aucune enregistrée.'
              ) : (
                <ul class="plain-list">
                  {signIns.map((signIn) => (
                    <li>
                      {timeFormat.format(signIn.at)} ·{' '}
                      {signIn.method === 'password' ? 'mot de passe' : 'lien par e-mail'}
                    </li>
                  ))}
                </ul>
              )
            }
          />
          <SettingRow
            id="donnees"
            label="Mes données"
            value={`Une copie de vos données : compte, collectifs, lieux, matériel, connexions, signalements (fichier JSON). Pour une copie complète, journal compris, écrivez à ${privacyContact}.`}
          >
            <form method="post" action={routes.account.data.href()}>
              <CsrfField token={csrfToken} />
              <button type="submit" class="secondary small">
                Télécharger
              </button>
            </form>
          </SettingRow>
          <SettingRow id="session" label="Session">
            <SignOutButton csrfToken={csrfToken} small />
          </SettingRow>
          <SettingRow
            id="supprimer"
            label="Supprimer mon compte"
            value="Votre accès s’arrête et vos données sont effacées."
          >
            <a class="button danger small" href={routes.account.deletion.index.href()}>
              Supprimer…
            </a>
          </SettingRow>
        </div>
        <p class="setting-foot" id="a-propos">
          {appName}, version {appVersion} · <a href={guideUrl}>Guide d’utilisation</a>
        </p>
      </Layout>
    )
  }
}
