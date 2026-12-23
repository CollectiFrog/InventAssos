import { form, get, post, route } from 'remix/routes'

/** The URL contract of the application: every link, form and redirect is built from it. */
export const routes = route({
  home: '/',
  health: {
    live: get('/healthz'),
    ready: get('/readyz'),
  },
  signIn: {
    form: form('/connexion'),
    sent: get('/connexion/envoyee'),
    link: get('/connexion/lien/:token'),
    password: post('/connexion/mot-de-passe'),
  },
  password: {
    request: form('/mot-de-passe'),
    sent: get('/mot-de-passe/envoye'),
    choose: form('/mot-de-passe/nouveau/:token'),
  },
  signOut: post('/deconnexion'),
  /** Stores the light, dark or system theme in a cookie (ADR 0032). */
  appearance: post('/apparence'),
  /** Tokens and components in both themes, outside production only (ADR 0032). */
  designPreview: get('/dev/ui'),
  /** Legal notice, open to visitors; a placeholder until V1.0 (US-0.10.24). */
  legal: get('/mentions-legales'),
  /** Privacy policy and terms of use (US-1.0.1), open to everyone. */
  privacy: get('/confidentialite'),
  terms: get('/conditions'),
  /** Report a content without an account (US-1.0.8): the page is described in words. */
  report: form('/signaler'),
  account: {
    profile: form('/compte/profil'),
    /** Delete one's account (US-1.0.5), and the page that says it is done. */
    deletion: form('/compte/supprimer'),
    deleted: get('/compte/supprime'),
    /** Download one's data as JSON (US-1.0.4). */
    data: post('/compte/donnees'),
    status: get('/compte/statut'),
    reapply: post('/compte/statut/redemander'),
  },
  collectifs: {
    index: get('/collectifs'),
    request: form('/collectifs/nouveau'),
    show: get('/collectifs/:slug'),
    places: get('/collectifs/:slug/lieux'),
    people: get('/collectifs/:slug/membres'),
    /** The tab's address until V0.7, kept for bookmarks: redirects to `people`. */
    oldPeople: get('/collectifs/:slug/responsables'),
    edit: form('/collectifs/:slug/modifier'),
    /** Who sees C's equipment beyond its members (US-1.3.1, US-1.3.2). */
    sharing: form('/collectifs/:slug/partage'),
    requestResponsibility: post('/collectifs/:slug/devenir-responsable'),
    join: post('/collectifs/:slug/rejoindre'),
    members: {
      approve: post('/collectifs/:slug/membres/:userId/accepter'),
      reject: post('/collectifs/:slug/membres/:userId/refuser'),
      remove: post('/collectifs/:slug/membres/:userId/retirer'),
      promote: post('/collectifs/:slug/membres/:userId/nommer-responsable'),
      demote: post('/collectifs/:slug/membres/:userId/retirer-responsable'),
      leave: post('/collectifs/:slug/quitter'),
    },
    deletions: {
      approve: post('/collectifs/:slug/suppressions/:itemId/accepter'),
      reject: post('/collectifs/:slug/suppressions/:itemId/refuser'),
    },
  },
  inventory: {
    index: get('/inventaire'),
  },
  imports: {
    start: form('/import'),
    columns: form('/import/:importId/colonnes'),
    values: form('/import/:importId/valeurs'),
    preview: form('/import/:importId/apercu'),
    cancel: post('/import/:importId/abandonner'),
  },
  exports: {
    collectif: post('/collectifs/:slug/exporter'),
    mine: post('/materiel/exporter'),
  },
  people: {
    show: get('/personnes/:userId'),
  },
  items: {
    index: get('/materiel'),
    create: form('/materiel/nouveau'),
    show: get('/materiel/:itemId'),
    edit: form('/materiel/:itemId/modifier'),
    move: form('/materiel/:itemId/deplacer'),
    /** What to do with some of its pieces (US-0.11.2 to US-0.11.6); the item page lists them. */
    pieces: form('/materiel/:itemId/exemplaires'),
    /** « Retirer de l'inventaire » (US-1.6.2); the two pages it replaces lead to it. */
    withdraw: get('/materiel/:itemId/retirer'),
    archive: form('/materiel/:itemId/archiver'),
    remove: form('/materiel/:itemId/supprimer'),
    contact: post('/materiel/:itemId/contacter'),
    requestDeletion: post('/materiel/:itemId/demander-suppression'),
    /** Who sees this item, overriding its owner's default (US-1.3.3). */
    visibility: post('/materiel/:itemId/visibilite'),
    /** Show when this item is free, or stop (US-1.4.1). */
    availability: post('/materiel/:itemId/disponibilite'),
    /** Report the item or its photo to the moderators (US-1.0.8). */
    report: form('/materiel/:itemId/signaler'),
  },
  /**
   * What an owner does in their agenda (US-1.4.2, US-1.4.3), the « Agenda » view of their equipment
   * list: note an outing, remove one, choose which items show their availability.
   */
  availability: {
    add: post('/disponibilites/:ownerId/sorties'),
    remove: post('/disponibilites/:ownerId/sorties/:outingId/supprimer'),
    track: post('/disponibilites/:ownerId/suivi'),
  },
  /** A model of the shared catalogue (US-1.2.2): its data sheet. */
  models: {
    show: get('/modeles/:modelId'),
  },
  /** A piece's QR code (US-1.1.3): the short address its label points to, and acting on it. */
  pieces: {
    show: get('/q/:code'),
    act: post('/q/:code'),
  },
  /** QR label sheets to print (US-1.1.2): an item's pieces, or those stored at a place. */
  labels: {
    item: get('/materiel/:itemId/etiquettes'),
    location: get('/lieux/:locationId/etiquettes'),
  },
  /** A photo variant, signed for about an hour by the page that shows it (ADR 0041). */
  photos: {
    show: get('/photos/items/:itemId/:photoId/:size'),
  },
  /** Kits, « lots » on screen (US-0.11.5). */
  kits: {
    index: get('/lots'),
    create: form('/lots/nouveau'),
    show: get('/lots/:kitId'),
    add: post('/lots/:kitId/ajouter'),
    take: post('/lots/:kitId/sortir'),
    move: post('/lots/:kitId/deplacer'),
    rename: post('/lots/:kitId/renommer'),
    dissolve: post('/lots/:kitId/defaire'),
  },
  locations: {
    index: get('/lieux'),
    create: form('/lieux/nouveau'),
    edit: form('/lieux/:locationId/modifier'),
    remove: post('/lieux/:locationId/supprimer'),
    show: get('/lieux/:locationId'),
  },
  admin: {
    index: get('/admin'),
    requests: get('/admin/demandes'),
    accounts: get('/admin/comptes'),
    approveAccount: post('/admin/comptes/:userId/accepter'),
    rejectAccount: post('/admin/comptes/:userId/refuser'),
    disableAccount: post('/admin/comptes/:userId/desactiver'),
    enableAccount: post('/admin/comptes/:userId/reactiver'),
    collectifs: {
      index: get('/admin/collectifs'),
      approve: post('/admin/collectifs/:collectifId/accepter'),
      reject: post('/admin/collectifs/:collectifId/refuser'),
    },
    team: {
      index: get('/admin/equipe'),
      name: post('/admin/equipe'),
      remove: post('/admin/equipe/:userId/retirer'),
    },
    /** The shared catalogue (US-1.2.3, US-1.2.4): validate, correct and merge models. */
    catalogue: {
      index: get('/admin/catalogue'),
      /** The search's synonyms (US-1.5.3). */
      synonyms: get('/admin/catalogue/synonymes'),
      saveSynonyms: post('/admin/catalogue/synonymes'),
      show: get('/admin/catalogue/:modelId'),
      save: post('/admin/catalogue/:modelId'),
      merge: post('/admin/catalogue/:modelId/fusionner'),
    },
    /** Reports waiting for a decision, and the decision on one (US-1.0.8). */
    reports: {
      index: get('/admin/signalements'),
      decide: post('/admin/signalements/:reportId'),
    },
    /** The Modérateurs tab until V0.10, kept for bookmarks: redirects to `team`. */
    oldModerators: get('/admin/moderateurs'),
    categories: {
      index: get('/admin/categories'),
      create: post('/admin/categories'),
      rename: post('/admin/categories/:categoryId/renommer'),
      up: post('/admin/categories/:categoryId/monter'),
      down: post('/admin/categories/:categoryId/descendre'),
      remove: post('/admin/categories/:categoryId/supprimer'),
    },
    responsibles: {
      approve: post('/admin/collectifs/:collectifId/responsables/:userId/accepter'),
      reject: post('/admin/collectifs/:collectifId/responsables/:userId/refuser'),
      remove: post('/admin/collectifs/:collectifId/responsables/:userId/retirer'),
    },
  },
  signUp: {
    form: form('/inscription'),
    sent: get('/inscription/envoyee'),
  },
})
