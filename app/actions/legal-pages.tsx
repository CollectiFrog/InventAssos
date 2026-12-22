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
          Téléphone : {publisher.phone}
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
    what: 'Votre compte : nom, e-mail, mot de passe si vous en choisissez un (jamais gardé en clair), rôle, date de création, date de dernière connexion',
    why: 'vous connecter, vous identifier, et supprimer les comptes inactifs',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous ; les administrateurs et modérateurs ; votre nom est vu par les membres de vos collectifs, et par tous les membres de la plateforme sur les fiches du matériel perso que vous leur ouvrez',
    howLong:
      'jusqu’à la suppression du compte. Un compte sans connexion depuis 2 ans est supprimé, après un e-mail d’avertissement un mois avant. Si quelque chose empêche la suppression (vous êtes le dernier responsable d’un collectif, ou du matériel d’autres personnes est rangé dans vos lieux), l’équipe vous contacte pour régler ce point, puis supprime le compte',
  },
  {
    what: 'Une demande d’inscription non validée (en attente ou refusée), et son motif',
    why: 'examiner la demande, vous dire pourquoi elle est refusée',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous ; les administrateurs et modérateurs',
    howLong: 'supprimée après 6 mois sans changement',
  },
  {
    what: 'Votre téléphone, si vous le donnez',
    why: 'que les membres de vos collectifs puissent vous appeler au sujet du matériel',
    basis:
      'votre consentement : il n’est montré que si vous choisissez « Montrer à mes collectifs » (nous gardons la date de ce choix), et vous pouvez l’arrêter à tout moment',
    who: 'les membres de vos collectifs, sur votre page et sur votre matériel ; jamais sur la fiche vue hors de vos collectifs ; les administrateurs et modérateurs',
    howLong: 'tant que vous le gardez dans votre compte',
  },
  {
    what: 'Le téléphone d’un collectif, si un responsable le donne',
    why: 'joindre le collectif au sujet de son matériel',
    basis:
      'le choix du responsable, qui active « Montrer ce téléphone » (nous gardons la date de ce choix) ; si c’est le numéro d’une personne, son accord',
    who: 'les membres du collectif ; les administrateurs et modérateurs. Il n’apparaît jamais sur la fiche vue hors du collectif',
    howLong: 'tant qu’il est dans la fiche du collectif',
  },
  {
    what: 'Vos collectifs : demandes d’adhésion, rôle (membre, responsable), qui a validé',
    why: 'faire vivre les collectifs et leur inventaire',
    basis: 'exécution des conditions d’utilisation',
    who: 'les membres du collectif ; les administrateurs et modérateurs',
    howLong: 'tant que vous en êtes membre et que le collectif existe',
  },
  {
    what: 'La déclaration d’un collectif : nom, ville, description, qui l’a demandé, et le motif d’un refus',
    why: 'créer et valider un collectif',
    basis: 'exécution des conditions d’utilisation',
    who: 'le nom, la ville et la description : les membres de la plateforme ; le reste : le demandeur, les responsables, les administrateurs et modérateurs',
    howLong:
      'tant que le collectif existe ; le motif d’un refus est effacé 6 mois après la décision',
  },
  {
    what: 'Vos lieux : nom, ville, adresse, notes',
    why: 'savoir où est rangé le matériel',
    basis: 'exécution des conditions d’utilisation',
    who: 'la ville : ceux qui voient le matériel qui y est rangé, y compris hors du collectif quand il est partagé. Le nom du lieu : ceux qui voient ce matériel dans ses collectifs. L’adresse et les notes : vous, les membres du collectif pour ses lieux, les administrateurs',
    howLong: 'tant que le lieu existe',
  },
  {
    what: 'Votre matériel et son historique : objets, exemplaires, photos, constats d’état, qui a ajouté, modifié ou déplacé quoi',
    why: 'tenir l’inventaire, savoir où sont les choses et dans quel état',
    basis: 'exécution des conditions d’utilisation',
    who: 'les membres des collectifs concernés, historique compris. Les membres d’un même collectif voient aussi le matériel perso les uns des autres, sauf si son propriétaire le garde pour lui. Les administrateurs et modérateurs voient tout l’inventaire. Hors du collectif, rien par défaut. Un responsable du collectif peut ouvrir le matériel du collectif à des collectifs partenaires ou à tous les membres de la plateforme. Vous pouvez ouvrir votre matériel perso à tous les membres de la plateforme (Mon compte › Mon matériel visible par), ou un seul objet depuis sa page. Ils voient alors une fiche, y compris en recherche : nom, photo, catégorie, marque, modèle, état, quantité, ville et propriétaire ; pour votre matériel perso, c’est votre nom. Jamais le lieu, l’adresse, les notes, les exemplaires ni l’historique. Le matériel n’est jamais visible sans compte',
    howLong:
      'tant que l’objet existe ; les photos remplacées ou supprimées sont effacées dans les minutes qui suivent. La position GPS et les autres informations des photos sont retirées à l’envoi',
  },
  {
    what: 'Les sorties notées dans un agenda : nom, dates, matériel, qui les a notées',
    why: 'savoir quand le matériel est libre',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous, pour votre matériel perso ; pour celui d’un collectif, ses membres et responsables, les administrateurs et modérateurs. Si vous affichez la disponibilité d’un objet, ceux qui voient l’objet ou sa fiche voient combien d’exemplaires sont libres chaque jour ; jamais le nom de la sortie, ni qui l’a notée',
    howLong: '12 mois après la fin de la sortie',
  },
  {
    what: 'Le catalogue des modèles : marque, modèle, gamme, catégorie, valeur, puissance, poids, dimensions, note, et le compte qui a ajouté le modèle',
    why: 'décrire le matériel avec des fiches communes, et modérer le catalogue',
    basis: 'exécution des conditions d’utilisation',
    who: 'la fiche d’un modèle : tous les membres de la plateforme ; elle ne nomme personne. Qui a ajouté un modèle : les administrateurs et modérateurs',
    howLong:
      'le modèle reste au catalogue ; le lien avec votre compte est effacé quand vous supprimez votre compte',
  },
  {
    what: 'Les messages de contact au sujet d’un objet',
    why: 'écrire au propriétaire d’un objet',
    basis: 'exécution des conditions d’utilisation',
    who: 'le propriétaire, ou chaque responsable du collectif propriétaire, qui reçoit aussi votre nom et votre e-mail pour vous répondre',
    howLong: 'non conservés par la plateforme : ils sont envoyés par e-mail',
  },
  {
    what: 'Les e-mails de service : liens de connexion, validation de compte, avis d’adhésion, décisions de modération',
    why: 'faire fonctionner votre compte',
    basis: 'exécution des conditions d’utilisation',
    who: 'vous ; les administrateurs et modérateurs pour les nouvelles demandes',
    howLong:
      'non conservés par la plateforme ; un lien de connexion ne sert qu’une fois et expire vite',
  },
  {
    what: 'Le journal des actions, des connexions et des consultations de l’équipe hors de ses collectifs (identifiants seulement, jamais de nom ni d’e-mail)',
    why: 'la sécurité, et prouver qui a fait quoi en cas de problème',
    basis: 'l’intérêt légitime de l’association à protéger la plateforme et ses membres',
    who: 'les administrateurs ; vous voyez vos connexions récentes',
    howLong:
      '12 mois. L’historique d’un objet est gardé tant que l’objet existe ; les actions d’un compte supprimé y apparaissent sous « Compte supprimé », puis tout lien avec ce compte est effacé au bout de 12 mois',
  },
  {
    what: 'Les signalements et les décisions de modération : le contenu visé, le motif, vos précisions, votre e-mail si vous le donnez (même sans compte), la décision',
    why: 'examiner le signalement, vous répondre, retirer vite ce qui pose problème',
    basis:
      'l’intérêt légitime de l’association à garder la plateforme sûre et à retirer vite les contenus illicites ou qui exposent des personnes ; pour une demande sur vos propres données, l’obligation légale d’y répondre',
    who: 'les modérateurs et administrateurs ; l’auteur du contenu reçoit la décision et son motif, jamais le nom de qui a signalé',
    howLong: 'jusqu’à la décision, puis 12 mois',
  },
  {
    what: 'La protection contre les abus : une empreinte pseudonymisée de votre adresse IP ou de votre e-mail',
    why: 'limiter les tentatives répétées (connexion, inscription, signalement, envois)',
    basis: 'l’intérêt légitime de l’association à protéger la plateforme',
    who: 'personne ; elle ne sert à rien d’autre',
    howLong: 'de 15 minutes à 24 heures selon la limite, puis effacée',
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
          {publisher.name}, {publisher.form.toLowerCase()}, {publisher.address}, responsable du
          traitement des données d’{appName}. Pour toute question sur vos données, membre ou non :{' '}
          {privacyContact}. Nous répondons sous un mois. Les administrateurs et modérateurs sont des
          bénévoles de l’association ; le bénévole qui héberge le serveur y a un accès technique.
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
          Le nom et l’e-mail sont nécessaires pour créer un compte : sans eux, pas de compte. Le mot
          de passe, le téléphone, les photos et les descriptions sont facultatifs. Nous ne vendons
          ni ne prêtons vos données, n’affichons aucune publicité et n’utilisons aucun outil de
          mesure d’audience.
        </p>
        <h2>Où sont vos données</h2>
        <p>
          En France, sur un serveur hébergé par un bénévole de l’association. Des sauvegardes
          chiffrées, hors du serveur, sont prévues ; elles seront effacées au bout de 30 jours. Les
          e-mails passent par la messagerie de l’association. Aucune donnée ne quitte l’Union
          européenne. Le guide d’utilisation et le code sont publiés sur GitHub : les ouvrir vous
          fait quitter {appName}.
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
          <li>Choisir qui voit votre matériel perso : Mon compte › Mon matériel visible par.</li>
          <li>
            En obtenir une copie, dans un fichier réutilisable : Mon compte › Mes données ; pour une
            copie complète, journal compris, écrivez-nous.
          </li>
          <li>
            Supprimer votre compte : Mon compte › Supprimer mon compte ; vos données sont effacées
            sous un mois.
          </li>
          <li>
            Retirer votre consentement au partage du téléphone : Mon compte › Téléphone visible.
          </li>
          <li>
            Demander la limitation d’un traitement, ou tout autre droit : écrivez à {privacyContact}
            . Nous répondons sous un mois, sans frais.
          </li>
          <li>
            Nous dire ce que nous devons faire de vos données après votre décès (les effacer, les
            garder, les transmettre à quelqu’un) : écrivez à {privacyContact}.
          </li>
        </ul>
        <p>
          <strong>Droit d’opposition.</strong> Vous pouvez vous opposer, pour des raisons tenant à
          votre situation, au journal et au traitement des signalements, qui reposent sur l’intérêt
          légitime de l’association. Écrivez à {privacyContact}. Nous arrêtons, sauf motif impérieux
          (sécurité de la plateforme, défense en justice), que nous vous expliquons.
        </p>
        <h2>Sans compte</h2>
        <p>
          Vous figurez sur une photo ou dans une description sans avoir de compte ? Utilisez{' '}
          <a href={routes.report.index.href()}>Signaler un contenu</a> ou écrivez à {privacyContact}{' '}
          ; nous répondons sous un mois.
        </p>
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
          Connexion chiffrée (HTTPS), mots de passe jamais gardés en clair, adresses exactes
          réservées à qui en a besoin, journal sans nom ni e-mail. Si une fuite de données vous
          expose à un risque, nous la signalons à la CNIL, si possible sous 72 heures, et nous vous
          prévenons.
        </p>
        <h2>Changements</h2>
        <p>
          Si cette politique change de façon importante, nous l’annonçons à la connexion ; la date
          en haut de page l’indique.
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
          <li>
            Chaque compte est personnel ; un administrateur ou un modérateur valide chaque demande.
          </li>
          <li>
            Les responsables d’un collectif acceptent ses membres. Accepter un membre lui montre le
            matériel du collectif, l’adresse exacte et les notes des lieux du collectif, le nom des
            autres membres et, s’ils les partagent, leur matériel perso et leur téléphone.
          </li>
        </ul>
        <h2>Ce que vous publiez</h2>
        <ul>
          <li>Vous êtes responsable de vos descriptions, photos et messages.</li>
          <li>
            Pas de photo où une personne est reconnaissable sans son accord, en lui disant qui la
            verra : un objet partagé peut être vu de toute la plateforme. Pas d’enfant
            reconnaissable.
          </li>
          <li>
            Le catalogue des modèles est commun à tous les membres : n’y mettez aucune donnée
            personnelle. Les modérateurs peuvent valider, corriger ou fusionner les modèles.
          </li>
          <li>
            Pas de données personnelles inutiles dans les descriptions et les notes (adresse d’un
            tiers, code d’accès d’un lieu en dehors de ses notes réservées…).
          </li>
          <li>Rien d’illégal, d’injurieux ou sans rapport avec le matériel.</li>
          <li>
            Comme téléphone d’un collectif, n’indiquez que votre numéro ou celui d’une personne
            d’accord.
          </li>
        </ul>
        <h2>Partager le matériel</h2>
        <p>
          Par défaut, le matériel n’est vu que dans ses collectifs. Un responsable peut ouvrir le
          matériel du collectif à des collectifs partenaires ou à tous les membres de la plateforme.
          Chacun peut ouvrir son matériel perso à tous les membres, avec son nom. Hors du collectif,
          on voit une fiche sans lieu, sans adresse ni historique, et on peut écrire au
          propriétaire. Le matériel n’est jamais visible sans compte.
        </p>
        <h2>Signaler, modérer</h2>
        <p>
          Chacun peut signaler une photo ou un objet : « Signaler » sur sa page, ou, sans compte, le
          formulaire <a href={routes.report.index.href()}>Signaler un contenu</a> en bas de chaque
          page, ou un e-mail à {privacyContact}. Les signalements sont examinés par des modérateurs
          bénévoles, sans outil automatique, sous un mois. Ils peuvent masquer une photo le temps de
          l’examen, retirer un contenu, archiver un objet abusif ou suspendre un compte. Chaque
          décision est motivée par e-mail à l’auteur du contenu, et à qui a signalé s’il a laissé
          son e-mail. Pour contester une décision, écrivez à {privacyContact} dans les 6 mois : un
          autre membre de l’équipe la réexamine.
        </p>
        <h2>Quitter {appName}</h2>
        <p>
          Vous pouvez supprimer votre compte depuis Mon compte. Si vous êtes le dernier responsable
          d’un collectif, ou si du matériel d’autres personnes est rangé dans vos lieux, réglez
          d’abord ce point, ou écrivez à {privacyContact} : nous supprimons le compte sous un mois.
          Un compte sans connexion depuis 2 ans est supprimé, après un e-mail d’avertissement. Pour
          chacun de vos objets rangés dans un lieu d’un collectif, vous choisissez de le{' '}
          <strong>donner au collectif</strong> (un don définitif) ou non ; les objets que vous ne
          donnez pas sont supprimés de l’inventaire. Vos biens physiques restent les vôtres :
          récupérez-les auprès du collectif.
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
