// The legal pages (US-1.0.1): legal notice, privacy policy and terms of use, open to everyone and
// linked from every page. Their content follows the GDPR audit and the record of processing
// (docs/dev/product/gdpr-audit.md, gdpr-register.md); change them together.
import type { Handle } from 'remix/component'

import { appName, sourceCodeUrl } from '../brand.ts'
import { host, legalUpdatedOn, minimumAge, privacyContact, publisher } from '../legal.ts'
import { routes } from '../routes.ts'
import { Layout, type Viewer } from '../ui/layout.tsx'

/** Mentions légales (LCEN): publisher, publication director, host. */
export function LegalPage(handle: Handle<{ viewer: Viewer }>) {
  return () => (
    <Layout title="Mentions légales" viewer={handle.props.viewer}>
      <div class="prose-block legal">
        <h1>Mentions légales</h1>
        <h2>Éditeur</h2>
        <p>
          {appName} est édité par <strong>{publisher.name}</strong>, {publisher.form.toLowerCase()}.
          <br />
          Siège social : {publisher.address}
          <br />
          RNA : {publisher.rna}
          <br />
          {publisher.journalOfficiel}
          <br />
          E-mail : {publisher.email}
          <br />
          Site : <a href={publisher.website}>{publisher.website.replace('https://', '')}</a>
        </p>
        <p>
          <strong>Directeur de la publication :</strong> {publisher.director}
        </p>
        <h2>Hébergement</h2>
        <p>
          {appName} est hébergé en France, à titre privé, par :
          <br />
          <strong>{host.name}</strong>
          <br />
          {host.address}
          <br />
          Téléphone : {host.phone}
        </p>
        <h2>Données personnelles</h2>
        <p>
          Ce qu’{appName} fait de vos données, et vos droits :{' '}
          <a href={routes.privacy.href()}>politique de confidentialité</a>. Pour toute question,
          membre ou non : {privacyContact}.
        </p>
        <h2>Propriété intellectuelle</h2>
        <p>
          Le code d’{appName} est libre, sous licence MIT : <a href={sourceCodeUrl}>voir le code</a>
          . Les contenus que vous publiez (descriptions, photos) restent les vôtres ; vous en êtes
          responsable (<a href={routes.terms.href()}>conditions d’utilisation</a>).
        </p>
      </div>
    </Layout>
  )
}

/** One activity of the record, as the policy tells it. */
interface Activity {
  what: string
  why: string
  basis: string
  who: string
  howLong: string
}

const activities: Activity[] = [
  {
    what: 'Votre compte : nom, e-mail, mot de passe (stocké sous forme chiffrée)',
    why: 'vous connecter et vous identifier sur la plateforme',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous ; les administrateurs et modérateurs ; votre nom est vu par les membres de vos collectifs et par ceux qui voient votre matériel',
    howLong:
      'jusqu’à la suppression du compte, effacé sous un mois ; un compte sans connexion depuis 2 ans est supprimé, après un e-mail de prévenance un mois avant',
  },
  {
    what: 'Votre téléphone, si vous le donnez',
    why: 'que les membres de vos collectifs puissent vous appeler au sujet du matériel',
    basis:
      'votre consentement : il n’est montré que si vous activez « Partager mon téléphone » (nous gardons la date de ce choix), et vous pouvez l’arrêter à tout moment',
    who: 'les membres de vos collectifs, sur votre page et sur votre matériel',
    howLong: 'tant que vous le gardez dans votre compte',
  },
  {
    what: 'Vos collectifs : demandes d’adhésion, rôle (membre, responsable), qui a validé',
    why: 'faire vivre les collectifs et leur inventaire',
    basis: 'exécution des conditions d’utilisation',
    who: 'les membres du collectif ; les administrateurs et modérateurs',
    howLong: 'tant que vous en êtes membre et que le collectif existe',
  },
  {
    what: 'Vos lieux : nom, ville, adresse, notes',
    why: 'savoir où est rangé le matériel',
    basis: 'exécution des conditions d’utilisation',
    who: 'le nom et la ville : ceux qui voient le matériel qui y est rangé. L’adresse et les notes : vous, les membres du collectif pour ses lieux, les administrateurs',
    howLong: 'tant que le lieu existe',
  },
  {
    what: 'Votre matériel et son historique : objets, exemplaires, photos, constats d’état, qui a ajouté, modifié ou déplacé quoi',
    why: 'tenir l’inventaire, savoir où sont les choses et dans quel état',
    basis: 'exécution des conditions d’utilisation',
    who: 'les membres des collectifs concernés, historique compris ; les administrateurs et modérateurs voient tout l’inventaire. Les membres d’un même collectif voient aussi le matériel personnel les uns des autres',
    howLong:
      'tant que l’objet existe ; les photos remplacées ou supprimées sont effacées dans les minutes qui suivent. La position GPS et les autres informations des photos sont retirées à l’envoi',
  },
  {
    what: 'Les messages de contact au sujet d’un objet',
    why: 'écrire au propriétaire d’un objet',
    basis: 'exécution des conditions d’utilisation',
    who: 'le propriétaire, ou chaque responsable du collectif propriétaire, qui reçoit aussi votre nom et votre e-mail pour vous répondre',
    howLong: 'non conservés par la plateforme : ils sont envoyés par e-mail',
  },
  {
    what: 'Les e-mails de service : liens de connexion, validation de compte, avis d’adhésion',
    why: 'faire fonctionner votre compte',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous ; les administrateurs pour les nouvelles demandes',
    howLong:
      'non conservés par la plateforme ; un lien de connexion ne sert qu’une fois et expire vite',
  },
  {
    what: 'Le journal des actions, des connexions et des consultations de l’équipe hors de ses collectifs (identifiants seulement, jamais de nom ni d’e-mail)',
    why: 'la sécurité, et prouver qui a fait quoi en cas de problème',
    basis: 'l’intérêt légitime de l’association à protéger la plateforme et ses membres',
    who: 'les administrateurs ; vous voyez vos connexions récentes',
    howLong:
      '12 mois ; l’historique d’un objet tant qu’il existe. Après la suppression d’un compte, ses actions apparaissent sous « un compte supprimé »',
  },
  {
    what: 'Les signalements et les décisions de modération',
    why: 'retirer vite une photo ou un contenu qui pose problème',
    basis: 'l’intérêt légitime de l’association',
    who: 'les modérateurs et administrateurs',
    howLong: '12 mois après la décision',
  },
  {
    what: 'Une demande d’inscription refusée, et son motif',
    why: 'vous dire pourquoi, et traiter une nouvelle demande',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous ; les administrateurs',
    howLong: '6 mois',
  },
]

/** Politique de confidentialité (GDPR art. 13), in plain French. */
export function PrivacyPage(handle: Handle<{ viewer: Viewer }>) {
  return () => (
    <Layout title="Confidentialité" viewer={handle.props.viewer}>
      <div class="prose-block legal">
        <h1>Politique de confidentialité</h1>
        <p class="status">Mise à jour le {legalUpdatedOn}.</p>
        <h2>Qui traite vos données</h2>
        <p>
          {publisher.name}, {publisher.form.toLowerCase()}, {publisher.address}, responsable de{' '}
          {appName}. Pour toute question sur vos données, membre ou non : {privacyContact}. Nous
          répondons sous un mois.
        </p>
        <h2>Ce que nous traitons, pourquoi, pour qui et combien de temps</h2>
        {activities.map((activity) => (
          <section class="legal-activity">
            <h3>{activity.what}</h3>
            <dl class="facts">
              <dt>Pourquoi</dt>
              <dd>{activity.why}</dd>
              <dt>Sur quelle base</dt>
              <dd>{activity.basis}</dd>
              <dt>Qui les voit</dt>
              <dd>{activity.who}</dd>
              <dt>Combien de temps</dt>
              <dd>{activity.howLong}</dd>
            </dl>
          </section>
        ))}
        <p>
          Le nom, l’e-mail et le mot de passe sont nécessaires pour créer un compte ; le téléphone,
          la photo et les descriptions sont facultatifs. Nous ne vendons ni ne prêtons vos données,
          n’affichons aucune publicité et n’utilisons aucun outil de mesure d’audience.
        </p>
        <h2>Où sont vos données</h2>
        <p>
          En France, sur un serveur hébergé par un bénévole de l’association, sauvegardé, chiffré,
          hors du serveur ; les sauvegardes tournent sur 30 jours. Les e-mails passent par la
          messagerie de l’association. Aucune donnée ne quitte l’Union européenne. Le guide
          d’utilisation et le code sont publiés sur GitHub : les ouvrir vous fait quitter {appName}.
        </p>
        <h2>Cookies</h2>
        <p>
          Deux cookies seulement, nécessaires au service, donc sans consentement à demander : la
          session, qui vous garde connecté (30 jours), et le thème clair ou sombre choisi (un an).
          Aucun traceur, aucun script ou police d’un autre site.
        </p>
        <h2>Vos droits</h2>
        <ul>
          <li>Voir et corriger vos données : Mon compte.</li>
          <li>En obtenir une copie, dans un fichier réutilisable : Mon compte › Mes données.</li>
          <li>
            Supprimer votre compte : Mon compte › Supprimer mon compte ; vos données sont effacées
            sous un mois.
          </li>
          <li>
            Retirer votre consentement au partage du téléphone : l’interrupteur de Mon compte.
          </li>
          <li>
            Vous opposer à un traitement, en demander la limitation, ou tout autre droit : écrivez à{' '}
            {privacyContact}. Nous répondons sous un mois, sans frais.
          </li>
        </ul>
        <p>
          Si vous pensez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL :{' '}
          <a href="https://www.cnil.fr/fr/adresser-une-plainte">cnil.fr/fr/adresser-une-plainte</a>.
        </p>
        <h2>Âge minimum</h2>
        <p>
          {appName} est ouvert à partir de {minimumAge} ans. Un compte créé par une personne plus
          jeune est supprimé ; ses parents peuvent nous le demander à {privacyContact}.
        </p>
        <h2>Sécurité</h2>
        <p>
          Connexion chiffrée (HTTPS), mots de passe stockés sous forme chiffrée, adresses exactes
          réservées à qui en a besoin, journal sans données d’identité. En cas de fuite qui vous
          expose à un risque, nous prévenons la CNIL sous 72 heures et vous informons.
        </p>
      </div>
    </Layout>
  )
}

/** Conditions d'utilisation. */
export function TermsPage(handle: Handle<{ viewer: Viewer }>) {
  return () => (
    <Layout title="Conditions d’utilisation" viewer={handle.props.viewer}>
      <div class="prose-block legal">
        <h1>Conditions d’utilisation</h1>
        <p class="status">Mise à jour le {legalUpdatedOn}.</p>
        <h2>Le service</h2>
        <p>
          {appName} est une plateforme gratuite, éditée par {publisher.name}, où des collectifs et
          leurs membres tiennent l’inventaire de leur matériel (son, lumière, scène, outils…) : où
          il est, dans quel état, qui le garde. {appName} ne vend rien, ne garantit pas l’état du
          matériel et n’intervient pas dans les arrangements entre membres.
        </p>
        <h2>Votre compte</h2>
        <ul>
          <li>Il faut avoir {minimumAge} ans ou plus pour créer un compte.</li>
          <li>Chaque compte est personnel ; un administrateur valide chaque demande.</li>
          <li>
            Les responsables d’un collectif acceptent ses membres. Accepter un membre lui montre le
            matériel du collectif, le nom des autres membres, leur matériel personnel et, s’ils le
            partagent, leur téléphone.
          </li>
        </ul>
        <h2>Ce que vous publiez</h2>
        <ul>
          <li>Vous êtes responsable de vos descriptions, photos et messages.</li>
          <li>
            Pas de photo où une personne est reconnaissable sans son accord ; pas d’enfant
            reconnaissable.
          </li>
          <li>
            Pas de données personnelles inutiles dans les descriptions et les notes (adresse d’un
            tiers, code d’accès d’un lieu en dehors de ses notes réservées…).
          </li>
          <li>Rien d’illégal, d’injurieux ou sans rapport avec le matériel.</li>
        </ul>
        <h2>Signaler, modérer</h2>
        <p>
          Chacun peut signaler une photo ou un objet : « Signaler » sur sa page, ou, sans compte, le
          formulaire <a href={routes.report.index.href()}>Signaler un contenu</a> en bas de chaque
          page, ou un e-mail à {privacyContact}. Les modérateurs répondent sous un mois ; ils
          peuvent masquer une photo le temps de l’examen, retirer un contenu, archiver un objet
          abusif ou suspendre un compte, en disant pourquoi.
        </p>
        <h2>Quitter {appName}</h2>
        <p>
          Vous pouvez supprimer votre compte à tout moment. Pour chacun de vos objets rangés dans un
          lieu d’un collectif, vous choisissez de le <strong>donner au collectif</strong> (un don
          définitif) ou non ; les objets que vous ne donnez pas sont supprimés de l’inventaire. Vos
          biens physiques restent les vôtres : récupérez-les auprès du collectif.
        </p>
        <h2>Changements</h2>
        <p>
          Ces conditions peuvent évoluer ; la date en haut de page l’indique, et un changement
          important est annoncé à la connexion. Elles relèvent du droit français.
        </p>
        <p>
          Voir aussi : <a href={routes.privacy.href()}>politique de confidentialité</a>,{' '}
          <a href={routes.legal.href()}>mentions légales</a>.
        </p>
      </div>
    </Layout>
  )
}
