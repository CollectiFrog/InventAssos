---
title: UI
description: Pages, navigation and user journeys. Source of truth for the interface.
sidebar:
  order: 4
---

One responsive interface serves phones and computers: the same server-rendered pages, the same
URLs, a layout that adapts to the width ([ADR 0019](../../adr/0019-interface-conventions/), and
[ADR 0022](../../adr/0022-sidebar-navigation-on-computers/) for computers).
Pages and copy are in French; this page uses their French names.

## Principles

1. **Phone first, then the full width.** Volunteers use the app in a storage room or a van; every
   page is designed at 390 px wide first. On a computer it is rearranged to use the whole window,
   not widened as a centred column.
2. **Organised by task**, not by database table: find, list my equipment, manage a collectif.
3. **Search one tap away** from everywhere: it is task number one.
4. **Guide rather than block**: an empty list proposes the next action; a missing location is
   created from the add form.
5. **Owner and location always visible** on an item: ownership ≠ storage
   ([ADR 0009](../../adr/0009-ownership-and-locations/)), and only the city is shown to others.
6. **My collectifs first**: every list shows only what the user may see — their collectifs'
   equipment and what they hold — and the search adds what others shared with them, as a card
   without the place ([ADR 0043](../../adr/0043-sharing-beyond-collectifs/)).
7. **Plain French**, the words of the field ("Mon matériel", "Appartient à", "Lieu"), the same on every page.
8. **No client JavaScript, accessible**: plain links and forms (ADR 0015), WCAG AA. One exception: the
   preview of a chosen photo ([ADR 0049](../../adr/0049-one-script-photo-preview/)).

## Site map

```mermaid
flowchart TB
  subgraph visitor[Visitor]
    connexion["/connexion"] --> envoyee["/connexion/envoyee"]
    inscription["/inscription"] --> insc_env["/inscription/envoyee"]
  end
  subgraph pending[Pending or rejected account]
    statut["/compte/statut"]
  end
  insc_env -. approval by an admin or a moderator .-> rechercher
  subgraph app[Validated user · navigation bar]
    rechercher["Rechercher /inventaire"]
    mon["Mon matériel /materiel · /lieux"]
    collectifs["Collectifs /collectifs"]
  end
  rechercher --> fiche["/materiel/:id"]
  mon --> ajouter["/materiel/nouveau"]
  ajouter --> fiche
  collectifs --> collectif["/collectifs/:slug"]
  fiche --> collectif
  fiche --> personne["/personnes/:id"]
  rechercher -. account link .-> compte["/compte/profil"]
  rechercher -. admins and moderators .-> admin["/admin"]
```

## Navigation

| Entry        | URL                        | Holds                                                                              |
|--------------|----------------------------|------------------------------------------------------------------------------------|
| Rechercher   | `/inventaire`              | search field, then menus (category, collectif, city, condition, need) over the results |
| Mon matériel | `/materiel`, tabs `/lots`, `/lieux` | what is mine wherever it is, then what I keep for others; Lots; Lieux |
| Collectifs   | `/collectifs`              | my collectifs, then the directory of all (name, city); request a new one           |
| Administration | `/admin`                 | admins and moderators only: requests, accounts, collectifs, team, categories       |
| *Top bar*    | `/compte/profil`           | phones only: the brand and the account (initials)                                  |

- **Phone (< 720 px):** a tab bar fixed at the bottom with the three entries and Mon compte, icon and label. No
  footer once signed in: the legal pages end Mon compte (`siteLinks` in `app/ui/layout.tsx`).
- **Computer (≥ 720 px):** the same `<nav>` becomes a left rail of 88 px (icon and label) up to
  1099 px, then a sidebar of 240 px with "Mes collectifs" shortcuts (5 at most, then "Tous").
  Computers have no top bar: search is the Rechercher entry, adding is in the pages, Mon compte is
  at the foot of the rail and the sidebar, under the theme switch
  ([ADR 0034](../../adr/0034-mon-compte-in-one-column/),
  [ADR 0037](../../adr/0037-no-top-bar-on-computers/)).
- **Page titles**: a page reached from a navigation entry (Rechercher, Mon matériel,
  Collectifs, Administration) keeps its `<h1>` for screen readers only (`visually-hidden`): the
  current entry already says where one is. Other pages (a collectif, an item, a form) show theirs.
- **Administration** is one more navigation entry for admins and moderators only, with how much waits
  there (`countStaffQueue`), in the sidebar, the rail and the phone's tab bar ([ADR 0033](../../adr/0033-administration-in-the-navigation/)).
- **Actions on an object** are in one « ⋯ » (`ActionMenu`, `app/ui/action-menu.tsx`) on the
  « Retour » or breadcrumb row (`actions` of `Layout`): links and one-button forms, only those the
  viewer may use, the destructive one last, in red and confirmed in place. A rarely used form opens
  from it by URL: `?action=deplacer|sortir|renommer` on a lot (and `ajouter`, from its contents),
  `?regler=partage` on an item ([ADR 0045](../../adr/0045-compact-phone-and-action-menu/)).
  Places keep icon buttons (`IconLink`, `IconButton` in `app/ui/icons.tsx`), as does a field edited
  in its own settings row: pencil, then ✓ and ✕ (ADR 0034). A page adds with a labelled `IconLink`
  (`text`) where the list is: « + Matériel » in Mon matériel and a collectif's Matériel tab (preset
  to that owner), « + Lieu » in the Lieux tabs (ADR 0037).
  Cards keep a frame only in grids; lists, panels and settings sections are flat
  ([ADR 0031](../../adr/0031-icon-actions-and-fewer-frames/)).
- **Content is fluid**: no page-wide `max-width`, only running text (`68ch`) and form fields are
  limited; above 2000 px the content stops at 1760 px. Window breakpoints (720, 1100, 1440) drive
  the shell; components adapt to their container (`@container`, `auto-fill`).
- **Breadcrumb** above the page title on computers (Collectifs › Collecti'FROG › item); « Retour »
  on phones.
- The current entry carries `aria-current="page"`; the bar is a `<nav aria-label>`. It is one
  `<nav>`, which CSS turns into the bottom tab bar, the rail or the sidebar; each page passes its
  `section` to `Layout` (detail pages reached from several sections pass none).
- The account link shows the initials: in the top bar on phones, at the foot of the sidebar with
  « Mon compte » on computers; « Se déconnecter » is on the account page. Pending and
  rejected accounts have no navigation, only « Se déconnecter » in the top bar.
- **Rechercher**: the search field first, then one menu per filter (`FilterMenu`, a `<details>`
  of links: one click applies a filter, no script), the active filters as chips, then the results.
  A new search keeps the filters, the view and the sort (US-0.10.21). With words typed, the default
  order is « Pertinence » (US-1.5.2); a column's header still sorts. On a phone the menus give way
  to one closed « Filtrer et trier »: native lists, applied together (ADR 0045). « Dates et
  quantité » adds what is free then; only « Au moins » hides what is too few (US-1.4.6, US-1.5.5).
- **Item page**: its photo beside its facts, which « Modifier » turns into fields in place
  (`?modifier=fiche`; « Nouvel objet » is the same form, empty: `app/actions/items/item-form.tsx`,
  [ADR 0048](../../adr/0048-item-page-is-its-form/)), then its pieces by place, then « Avancé »
  (`<details class="more">`) folds the history. The side panel is only for people the item does not
  belong to: its owner, their phone and « Écrire à… » (before the pieces on a phone). Each fact shows
  once. Web addresses in a description show as « site ↗ » links
  (US-0.10.22).
- **Actions on a row** (a member, an item's pieces): the same « ⋯ » at its end. For pieces, links listing only what
  applies to the row, the destructive one last and in red. A choice reloads the page with its form
  open under the row (`?exemplaire=…&action=…`), or above the list for « + Exemplaires » and « Tout
  déplacer » (`?action=ajouter|tout-deplacer`); a refused form comes back open, as typed. No script
  (ADR 0015). The rules are in `app/actions/items/pieces/rows.ts`, shared with a piece's QR page.
- Detail pages have one link labelled « Retour ». It goes back to the list one came from, with its
  filters, read in the `Referer` header (sent for same-origin navigation, `Referrer-Policy:
  same-origin`), else to the parent page. It only ever goes **up** (`app/actions/back-link.ts` ranks
  the pages): never back to a form, never in circles between two pages, never off the site. No
  JavaScript.
- **Result messages** show once, above the content of whichever page follows the action, from
  `Layout`: an action flashes `notice` when it did something, `refusal` when it did not (shown as an
  error). Pages do not show them themselves.
- **Form errors** show once, under their field, never in a summary (ADR 0047). `refused(id, error)`
  (`app/ui/form.tsx`) links the message to the control and opens the page on the first one; an error
  that is about no field shows above the form. The page passes `invalid={hasErrors(errors)}` to
  `Layout`, whose title then starts with « Erreur : ».
- **Fields to fill in** are marked « * » by the CSS, in a form where others may stay empty. In the item's form
  the submit button looks greyed until they are filled (`.waits`), without being disabled (ADR 0048).
- **Tab titles** say the view: « Lieux · <collectif> », « Agenda · Mon matériel ».
- **Tables on a phone**: wrap a `.data-table` in `.index-results`, give each cell a `data-label` and
  the main one `cell-name`: each row becomes a block, and its link covers the whole of it.
- **Destructive actions** without a page of their own use `Confirm` (`app/ui/confirm.tsx`): a first
  tap opens a sentence saying what will be lost and the real button.
- An unknown address gets the same « Page introuvable » as a hidden one.
- Tabs inside a page (Mon matériel: Matériel, Lots, Lieux; collectif: Matériel, Lieux, Membres) are
  links to distinct URLs, so they work without JavaScript and can be shared. Membres
  (`/collectifs/:slug/membres`, which replaced Responsables in V0.8) lists everyone with their
  role, the pending requests first for its responsibles, and counts them in the tab's label.
  The selected tab names its list: the list's `<h2>` is for screen readers only and a count
  (« 3 objets ») stands in its place. The bar draws its baseline as an inset shadow, so it only
  ever scrolls sideways.
- A collectif page seen from outside (not responsible, not member) shows its name, city and
  description and the request buttons only, side by side without explanation (« Demander à
  rejoindre », « Demander à devenir responsable »; the user guide explains them): no tabs, no
  equipment.

## Journeys

Deduced from the user stories V0.2 to V0.8. Coloured steps wait for a person with approval rights.

```mermaid
flowchart LR
  subgraph j1[1 · Join · new volunteer]
    a1[Sign up] --> a2[E-mail: request received] --> a3{{Approval}} --> a4[Choose a password] --> a5[Dashboard]
  end
  subgraph j2[2 · Find · in my collectifs]
    b1[Dashboard] --> b2[Search my collectifs] --> b3[Item page] --> b4[Call, SMS or write]
  end
  subgraph j3[3 · List · own equipment]
    c1[Mon matériel] --> c2[Add] --> c3[No location? create one] --> c4[Fill the form] --> c5[Item visible]
  end
  subgraph j4[4 · Collectif · responsible]
    d1[Collectifs directory] --> d2[Request or join] --> d3{{Approval}} --> d4[Collectif page] --> d5[Locations and equipment]
  end
  subgraph j5[5 · Approve · admin or moderator]
    e1[Number on Administration] --> e2[Queue] --> e3[Accept or refuse] --> e4[E-mail to the person]
  end
```

| Journey     | Stories                                  | What must hold                                                         |
|-------------|------------------------------------------|------------------------------------------------------------------------|
| 1 Join      | US-0.2.1 → US-0.2.5                      | the pending page says how long it takes and whom to contact            |
| 2 Find      | US-0.6.1 → US-0.6.3, US-0.7.6, US-0.7.11 | three taps at most from Rechercher to the keeper's phone               |
| 3 List      | US-0.4.2, US-0.5.1, US-0.7.4             | a location is created without leaving the add form                     |
| 4 Collectif | US-0.3.1 → US-0.3.5, US-0.8.3            | a responsible lands on the collectif page, « + Matériel » in its tab   |
| 5 Approve   | US-0.2.4, US-0.3.7, US-0.8.4             | one table in `/admin`, Accept and Refuse on each row, undo right after |

From V0.8, a request to join a collectif is approved by its responsibles, not by the platform.

## Pages

| Zone         | Pages                                                                                                                        |
|--------------|------------------------------------------------------------------------------------------------------------------------------|
| Visitor      | `/` (landing page, ADR 0039), `/connexion`, `/connexion/envoyee`, `/connexion/lien/:token`, `/inscription`, `/inscription/envoyee`, `/mentions-legales` |
| Password     | POST `/connexion/mot-de-passe`; `/mot-de-passe`, `/mot-de-passe/envoye`, `/mot-de-passe/nouveau/:token`                      |
| Pending      | `/compte/statut`, `/compte/statut/redemander`                                                                                |
| Rechercher   | `/inventaire`                                                                                                                |
| Item         | `/materiel/:itemId` (`?modifier=fiche` to edit it, photo included), POST `/modifier` and `/deplacer` (GET leads to the item page), `/retirer` (`/archiver` and `/supprimer` lead to it), `/contacter`, POST `/exemplaires` (GET leads to the list) |
| Mon matériel | `/materiel`, `/materiel/nouveau`, `/lieux`, `/lieux/nouveau`, `/lieux/:locationId` (+ `/modifier`, `/supprimer`)             |
| Exports     | POST `/materiel/exporter` (one's own), POST `/collectifs/:slug/exporter` (its responsibles): CSV files, never links (US-0.10.4) |
| Import      | `/import` (file), `/import/:importId/colonnes`, `/valeurs`, `/apercu` (preview, force an archived row, confirm), POST `/abandonner`; wizard steps, one import per person (US-0.10.1) |
| Collectifs   | `/collectifs`, `/collectifs/nouveau`, `/collectifs/:slug` (+ `/lieux`, `/responsables`, `/modifier`, `/devenir-responsable`) |
| People       | `/personnes/:userId`                                                                                                         |
| Account      | `/compte/profil` (rows: e-mail, nom, téléphone, visibilité, apparence, collectifs, mot de passe, dernière connexion, données, session, supprimer), `/compte/supprimer`, `/deconnexion`, POST `/apparence` |
| Design       | `/dev/ui`: tokens and components, outside production only (ADR 0032)                                                         |
| Admin        | `/admin` (= `/admin/demandes`), `/admin/comptes`, `/collectifs`, `/equipe`, `/categories`, `/instance`                       |

URLs are a contract: V0.7 changes what the pages show and how they are reached, not their URLs.
It adds a few ([ADR 0022](../../adr/0022-sidebar-navigation-on-computers/)):

- `?vue=liste|grille` (and `agenda` where one owner's equipment is listed) and `?tri=<column>` on `/inventaire` and on a collectif's equipment; a filter
  is a GET parameter, so an active filter is a link that removes it;
- `?du=&au=&combien=` on `/inventaire`: the days and the number wanted (US-1.4.6, US-1.5.5), passed on
  to an item's page; `?etat=` its condition;
- `?retour=<path>` on an item's page: where « Retour » leads while days are chosen, an internal path
  only (`safeReturnPath`);
- on an item's page, `?vue=mois|barres`, `?mois=YYYY-MM` and `?combien=&du=&au=`: its free days and
  the stay asked about (US-1.4.4, US-1.4.5);
- `/collectifs/:slug/lieux` and `/collectifs/:slug/responsables`, the tabs of a collectif's page
  (`/collectifs/:slug` is its Matériel tab);
- `?suite=<path>` on `/connexion` and on the e-mailed link: the page a visitor asked for, followed
  after sign-in (US-0.7.8); only an internal path is kept (`safeReturnPath`), never an off-site URL;
- `/compte/supprimer`, a confirmation page instead of a modal window; until US-1.0.4 (V1.0) it only
  explains what deleting will do;
- `/admin/demandes` (also `/admin`), `/admin/comptes`, `/admin/collectifs`, `/admin/moderateurs`,
  `/admin/categories`, `/admin/instance`. Demandes, comptes, collectifs and categories are open to
  admins and moderators; `/admin/moderateurs` (V0.8) to admins only; `/admin/instance` waits for a
  story. V0.10.x renames `/admin/moderateurs` to `/admin/equipe` (admins and moderators, US-0.10.7);
  the old URL redirects.

## Page templates

From 720 px every page uses one of four templates; below 720 px each falls back to one column in
the same DOM order.

| Template | Used by                                  | Computer layout                                                                        |
|----------|------------------------------------------|----------------------------------------------------------------------------------------|
| Index    | Rechercher, Mon matériel, collectif page | filters on the left (sticky, with counts), active filters, sort, list or grid          |
| Detail   | item page, collectif page, person page   | content on the left, sticky side panel on the right: free days, then the person to contact |
| Settings | Mon compte                               | one column (~40rem) of rows « label · state \| action » (`app/ui/settings.tsx`), a field edited in its own row (pencil, then ✓ ✕), deletion last (ADR 0034) |
| Wizard   | import, add and edit forms               | import: steps, wide tables; item form: the item page itself (ADR 0048) |

- Lists are **dense tables by default on computers** (`?vue=liste`), cards with `?vue=grille`;
  photos may change the default later. Below 720 px they are cards. When photos are on, a grid
  card shows the item's small photo (signed URL, ADR 0041) or a placeholder; the table shows none.
- Equipment owned by one collectif or person has a third view, `?vue=agenda` ([ADR 0044](../../adr/0044-availability-and-outings/)):
  one line per item, 28 days from a Monday (`debut`), lots under it, shown or hidden
  by one « Lots et sorties » box. It scrolls sideways on a
  phone, names fixed.
- No modal window: a confirmation is a page or a `<details>` in place.

## Components

Every page is built from a few shared pieces in `app/ui/`, styled by `public/styles.css` from the
tokens of `public/tokens.css`; how they look, in both themes, is in the
[UI guidelines](../../design/ui-guidelines/) ([ADR 0032](../../adr/0032-linear-style-design-system/)),
and `/dev/ui` shows them all outside production:

| Piece       | Rule                                                                                                                          |
|-------------|-------------------------------------------------------------------------------------------------------------------------------|
| Button      | a pill; one primary per screen; a verb ("Enregistrer"); 30 px with a mouse, 44 px on touch screens, 32 px seen and 44 px tapped on phones (ADR 0045)      |
| Field       | underlined; visible label above, error in French under it (`aria-describedby`); no hint but the approved ones: « 12 caractères minimum » (ADR 0047)                            |
| Item card   | name, quantity, category, owner · city; the whole card is the link                                                            |
| Collectif card | name, city, description; the whole card is the link (the name's `card-link` stretches over the card)                     |
| Action menu | « ⋯ », one per object, one open at a time (`ActionMenu`)                                                                       |
| Tabs        | links to distinct URLs, current one marked                                                                                    |
| Data table  | dense rows, sortable headers as links (`?tri=`), columns hidden by container query as space shrinks; cards below 720 px       |
| Side panel  | sticky on computers, after the content in the DOM, so it comes after it on phones                                             |
| Empty state | says why it is empty and offers the next action                                                                               |
| Notice      | confirmation after every action (flash message), `role="status"`                                                              |
| State badge | an item's state as icon, word and tint (`StatusBadge`): « Archivé », « À réparer », « Hors service »                          |
| Theme       | Automatique, Clair, Sombre: Mon compte › Apparence and the sidebar's foot; a cookie, rendered by the server (ADR 0032)        |

## Lessons from the Matosthèque audit

The UX audit ([.ia/sources/matostheque-ux-audit.md](https://github.com/CollectiFrog/InventAssos/blob/dev/.ia/sources/matostheque-ux-audit.md))
ran the Matosthèque with test data. What it changes here: owner choice limited to me and my
collectifs and recalled before saving, accent-insensitive search (done), useful empty states,
errors as text, feedback after every action, return to the requested page after sign-in,
one-tap call and SMS, accessible contrast checked in CI, archive instead of delete (done).
QR labels, kits and check-lists are for later versions.
