import type { Handle } from 'remix/component'

import { minimumAge, publisher } from '../../legal.ts'
import { routes } from '../../routes.ts'
import { CsrfField, ErrorSummary, type FieldErrors, hasErrors, TextField } from '../../ui/form.tsx'
import { Layout } from '../../ui/layout.tsx'

/** Values and errors re-displayed after a failed submission. */
export interface SignUpPageProps {
  csrfToken: string
  values?: { name: string; email: string; age?: string }
  errors?: FieldErrors
}

/** Sign-up form (US-0.2.1). */
export function SignUpPage(handle: Handle<SignUpPageProps>) {
  return () => {
    const { csrfToken, values, errors = {} } = handle.props
    return (
      <Layout invalid={hasErrors(errors)} title="Créer un compte">
        <h1>Créer un compte</h1>
        <p class="status">
          Déjà un compte ? <a href={routes.signIn.form.index.href()}>Se connecter</a>
        </p>
        <p>
          Votre demande sera examinée par l’équipe d’AssoMatos (administrateurs et modérateurs).
          Vous recevrez un e-mail quand votre compte sera validé.
        </p>
        <ErrorSummary errors={errors} />
        <form method="post" action={routes.signUp.form.action.href()} class="stack">
          <CsrfField token={csrfToken} />
          <TextField
            name="name"
            label="Nom et prénom"
            value={values?.name}
            error={errors.name}
            required
            autoComplete="name"
            maxLength={120}
          />
          <TextField
            name="email"
            label="Adresse e-mail"
            type="email"
            value={values?.email}
            error={errors.email}
            required
            autoComplete="email"
            maxLength={254}
          />
          <div class={errors.age ? 'field field-invalid' : 'field'}>
            <label class="check">
              <input
                type="checkbox"
                id="field-age"
                name="age"
                value="oui"
                required
                checked={values?.age === 'oui'}
                aria-invalid={errors.age ? 'true' : undefined}
                aria-describedby={errors.age ? 'field-age-error' : undefined}
              />
              J’ai {minimumAge} ans ou plus
            </label>
            {errors.age ? (
              <p class="error" id="field-age-error">
                {errors.age}
              </p>
            ) : null}
          </div>
          <p class="status">
            {publisher.name} utilise votre nom et votre e-mail pour gérer votre compte ; votre nom
            est vu par les membres de vos collectifs. Vous pouvez consulter, corriger ou supprimer
            vos données depuis Mon compte.{' '}
            <a href={routes.privacy.href()}>Politique de confidentialité</a>.
          </p>
          <p class="status">
            En créant un compte, vous acceptez les{' '}
            <a href={routes.terms.href()}>conditions d’utilisation</a>.
          </p>
          <button type="submit">Demander un compte</button>
        </form>
      </Layout>
    )
  }
}

/** Confirmation shown after any sign-up, whether the e-mail was new or not. */
export function SignUpSentPage() {
  return () => (
    <Layout title="Demande envoyée">
      <h1>Demande envoyée</h1>
      <p>
        Merci ! Si l’adresse est valide, vous allez recevoir un e-mail de confirmation. Un
        administrateur va examiner votre demande.
      </p>
      <p>
        <a href={routes.home.href()}>Retour à l’accueil</a>
      </p>
    </Layout>
  )
}
