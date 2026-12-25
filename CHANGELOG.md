# Changelog

All notable changes to this project are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).
One change per line, written for users. Sections: Added, Changed, Deprecated, Removed, Fixed, Security.

## [Unreleased]

## [1.6.0] - 2026-12-25

### Added

- **+ Exemplaires** above an item's list adds some in a place and a state.
- **Ajouter et continuer**: the next item starts with the same place, owner and category.
- A photo can be sent while adding an item.

### Changed

- **Modifier** turns the item's page into the form, in place; how many, where and in which state is changed in **Exemplaires**, where **Tout déplacer** now opens too.
- **Adding an item** is the same page, empty: only the name is missing, the fields of a new place or of another person show when you choose them, and **Ajouter** is greyed until all is filled in.
- The photo is changed or removed with two buttons in its corner, and the one you choose shows at once.
- « * » marks the fields to fill in; « (facultatif) » is gone.
- **Retirer de l'inventaire…** replaces « Archiver… » and « Supprimer… » on an item: one page asks why; deleting for good is below, for an entry made by mistake.
- **No more home page**: you start on **Rechercher**. On a phone the menu is Rechercher, Mon matériel, Collectifs, Mon compte. **Administration** shows how many requests and reports wait.
- **Mon matériel** lists everything that is yours, wherever it is, with its place; then what you keep for others.
- **Choosing a password**: « 12 caractères minimum » shows under the field; when it is refused, the error says exactly why (« Trop court : 5 caractères sur 12 au minimum. Ajoutez-en 7. »).
- **Errors show once**, under the field they are about; the page opens on the first one.
- **Forms only show their fields**: no more explanations under them or behind an « i ».

## [1.5.0] - 2026-12-23

### Added

- **The search understands what you type**: several words in any order, plurals, « 3x6 » as « 3 x 6 », and small typos. It also reads the category, the city and the owner, and for your collectifs' equipment, the lots and places.
- The closest items come first; the columns still sort.
- **Synonyms**: « rallonge » also finds an « enrouleur », under « Proches de votre recherche ». Admins and moderators edit the list in Administration › Catalogue.
- **Never an empty page**: when nothing holds all your words, the search shows the nearest items, and says how many your filters hide.
- **Au moins 6**: filter by the number you need, free over your dates when they are known; and by condition.
- The search also shows your lots and the collectifs whose name you typed.

### Fixed

- **Retour** on an item goes back to your search even after choosing days on its calendar.
- A page number past the end of a search shows its last page.
- The numbers beside each category and city now count the items shared with you, and follow your search.
- The search and the lists stay fast with thousands of items.

### Security

- Someone who only gets an item's card can no longer find it by its reference or its description, which the card does not show.

## [1.4.0] - 2026-12-22

### Added

- **Agenda**: a new view of a collectif's equipment, and of yours in **Mon matériel**: how many of each item are free each day over four weeks, which lots are out and for what. **+ Sortie** notes lots or a number of pieces as taken between two dates; a lot already taken is refused.
- **Availability is your choice**: no item shows it until you turn it on, from its page or for several at once under the agenda.
- **Free days on an item's page**, once its owner shows them, as a month or as bars: numbers only, never what an outing is for.
- **Search with dates**, or without as before: each result then says how many are free over the whole period, with two weeks as a coloured line; « ? » when its owner does not show it.
- **Ask with dates**: choose a quantity and dates, see how many are free over the whole stay, and write to the owner with the message already filled in; your own equipment leads to **+ Sortie** instead.

### Changed

- The page of an item shared with you has the same layout and the same contact panel as any other item.
- **On a phone, far more fits on a screen**: smaller buttons, still as easy to touch, two-line rows, and the photo beside an item's facts.
- **One « ⋯ » menu** holds what you do to an item, a lot, a collectif or a member (edit, archive, export, labels, sharing…); what deletes is last, in red, and asks first.
- On a phone, the search has one **Filtrer et trier** button: lists for the category, collectif, city, sort and view, applied together.
- A lot is moved, renamed, emptied or dissolved from its « ⋯ » menu; **Lots** is now a tab of **Mon matériel**.
- **Mon compte** says each setting in a few words instead of paragraphs; on a phone it also holds the legal pages, no longer at the foot of every screen.
- The same words everywhere: « Appartient à » and « Lieu », for items, pieces, lots and places.
- A lot noted as out today or later cannot be dissolved until those outings are deleted.
- Accepting a deletion request, dissolving a lot, leaving a collectif and deleting a place now ask first, and say what will be lost.
- The search also finds a piece's label and serial number, and a code typed from a QR label opens its piece.
- A form with errors lists them at the top, each a link to its field; the tab's title says « Erreur ».
- A phone number is always a link to call or send an SMS.
- The browser tab says which view is open: « Lieux · Les Grenouilles », « Agenda · Mon matériel ».

### Fixed

- **Retour** on an item shared with you goes back to your search with its filters, instead of an empty one.
- **Retour** goes to the list you came from or to the parent page: it no longer reopens the form you just left, nor sends you back and forth between an item and its collectif.
- Every action now shows its result, on lots too, and a refusal looks like an error instead of a success.
- An unknown address shows « Page introuvable » in French, with the menu.
- On a phone, no page is wider than the screen any more: members, lots and the administration tables show one block per row.
- On a phone, the whole row opens an item or a lot.
- On a phone, the keyboard no longer reaches a field hidden under the bottom bars, and « Enregistrer » leaves the room to the form when the screen is low.
- Lists ignore accents when sorting: « Écran » comes before « Enceinte ».
- « Annuler » is a button beside « Archiver », « Déplacer » and « Créer le lot », no longer a link touching them.
- The directory shows whether you are a member or a responsible of each of your collectifs.

## [1.3.0] - 2026-12-21

Includes the catalogue of models planned for V1.2, which has no release of its own.

### Changed

- **Item page**: the photo is a small frame you click to enlarge, beside the item's facts, and the pieces are listed on the page, by place. The contact panel (phone, SMS, message) only shows when the item is neither yours nor one of your collectifs'.
- **Exemplaires**: each row has a « … » menu (move, change state, label, put in a kit, remove) and the form opens under it. Labelled pieces and pieces in a kit can now be moved, corrected or removed one by one. The separate pieces page is gone; its address leads to the list.
- The photo of an item is added, replaced or removed in **Modifier**; its separate page is gone.
- An item's history also shows its pieces moved, labelled, removed or changing state.
- The privacy policy and the terms describe sharing and the catalogue of models after a GDPR review: who sees what, that a phone never appears on a shared card, and, when you open your own equipment to the platform, that your name goes with it. The home page announces the change. Deleting your account removes your link to the models you added; « Mes données » includes your sharing choice and those models.
- The server stops faster: a connection that never sent a request no longer holds it, and what is still open after 20 seconds is cut, before the 30 seconds Kubernetes allows.

### Added

- **Scanning a QR code** lets those who manage the item say where the piece is now, or in which state.
- **Sharing**: a collectif's responsibles choose who sees its equipment: its members only (the default), chosen partner collectifs too, or everyone on the platform. An item can keep its own setting, and **Mon compte › Mon matériel perso** sets it for your own equipment. Outsiders see a card (name, photo, condition, city, owner, « Écrire »), never the place, the pieces or the history; the search lists what is shared with you.
- **Shared catalogue of models**: the item form suggests the brands and models already known; a new one joins the catalogue. Each model has a sheet (range, value, power, weight, dimensions) shown on its items' pages. Moderators validate, correct and merge duplicates in Administration › **Catalogue**. The items already in the inventory join the catalogue at once.
- **Photos in the grid**: in **Grille** view (Rechercher, a collectif's equipment), each card shows the item's photo, or a neutral placeholder when it has none; on a phone, a small square beside the name. The **Liste** view is unchanged.

## [1.1.0] - 2026-12-20

### Added

- **QR codes per piece**: every piece has its own code and QR code. **Étiquettes QR**, on an item's pieces page or on a place's page, prints an A4 sheet of 21 labels; scanning one shows that piece: its item, place, condition and kit. A piece whose label was printed is retired rather than deleted when a quantity goes down, so its QR code always answers.

### Fixed

- The links at the foot of the page stay at the bottom of the window on short pages, instead of right under the content.

## [1.0.0] - 2026-12-20

### Added

- **Signaler**: report an item or its photo from its page, or any content through the public form « Signaler un contenu » at the foot of every page, no account needed. Moderators answer within a month in Administration › **Signalements**: they can hide a photo while they look, remove it (the owner gets the reason) or keep it; whoever reported is told the decision.
- **Mes données**: download a copy of your data (account, collectifs, places, items, sign-ins, reports), as a file.
- **Supprimer mon compte** works: you choose which of your items stored at a collectif you give it, the rest is removed, your access ends and your data is erased at once (backups within 30 days).
- Legal notice, privacy policy and terms of use, linked at the foot of every page: who runs AssoMatos, what it does with your data, who sees it, how long it is kept, and your rights.
- Signing up asks to confirm being 15 or older, and says who processes your data and why.
- Data is deleted when its announced time is up, by the hourly job: an account without a sign-in for 2 years (after an e-mail a month before), a sign-up request never validated after 6 months, a collectif's refusal reason after 6 months, sign-ins, log entries and decided reports after 12 months. An item's history stays as long as the item.
- **Connexions récentes** on Mon compte: your last five sign-ins, with date and method. Sign-ins are kept 12 months and are part of **Mes données**.

### Changed

- The legal notice gives the association's phone number.
- The privacy policy, the terms and the e-mails were reviewed against the GDPR before V1.0: what is kept and for how long is complete and exact, the right to object and directives after death are stated, and backups are announced as planned, not as running.
- A moderator who keeps a reported content gives a reason; whoever reported gets it by e-mail, with how to contest. Moderation e-mails say how to contest a decision.
- Administration › Comptes lists the inactive accounts whose deletion something blocks, to contact the person.
- A phone number is shown only once its owner chooses to: « Partager mon téléphone » on Mon compte, « Montrer ce téléphone » for a collectif's contact phone. Numbers saved before stay saved but hidden until then.
- The link to choose your first password lasts 24 hours instead of 7 days.
- An account waiting for approval can read the legal pages and use the public report form.

### Security

- Pages an admin or moderator opens outside their own collectifs are logged, by ID only.
- In production, e-mail is sent only over an encrypted connection (`smtps://`, or `smtp://` with `requireTLS=true`); the server refuses to start otherwise.
- Anti-abuse counters are keyed with a server secret, so a stored counter cannot be matched to a known address.

## [0.13.0] - 2026-12-16

### Changed

- The CSV export has one line per item, place and condition, with the labels of those pieces in a new column « Étiquettes des exemplaires »: 10 LED strips, 7 at the Local and 3 at the Cave, make two lines. Re-importing the file spreads the pieces as its lines say.

## [0.12.0] - 2026-12-15

### Added

- An item can have a photo: **Ajouter une photo** on its page, JPEG, PNG or WebP up to 10 MB, taken straight from a phone. The photo is resized and stripped of its GPS position and every other detail of the file; whoever sees the item sees it, whoever may change the item replaces or removes it.

## [0.11.0] - 2026-12-14

### Added

- An item's page shows where its pieces are: how many at each place, in which condition, in which kit. From there, move some of them, record a change of condition with a dated note, give one its own label and serial number, or record pieces sold, lost or entered by mistake.
- Kits (« lots »): a named set of pieces stored and moved together, such as a case of 8 LED strips and 10 cables. Mon matériel › Lots lists them; a kit is created, filled, emptied, moved with its content, renamed or dissolved.

### Changed

- An item holds at most 9 999 pieces, and a serial number belongs to a single piece: an item of several pieces has none (existing ones are kept in the pieces' notes).
- Two places of the same owner can no longer share a name (case and accents ignored); existing duplicates get a number, « Local (2) ».
- Deployment: the database user must own the database, which now gets two trusted PostgreSQL extensions (`pg_trgm`, `btree_gist`). The tables for photos, sharing and booking are created, empty.
- Collecti'FROG's frog is the logo everywhere: sidebar, top bar, sign-in pages and the browser tab.

## [0.10.3] - 2026-11-19

### Added

- A new home page for visitors: an animated village shows what AssoMatos is for, with « Rejoindre AssoMatos » and « Se connecter » on one screen.

## [0.10.2] - 2026-11-18

### Added

- Responsibles, moderators and admins can rename a collectif in « Modifier la présentation »; its address follows the new name.
- A dark theme: choose Automatique, Clair or Sombre in Mon compte › Apparence or at the foot of the sidebar; the choice is kept on this device.
- Items to repair, out of order or archived show their state as a badge beside their name.
- The e-mail that validates an account opens « Choisir votre mot de passe » directly, valid 7 days, and signs in once the password is saved.
- « + Matériel » in Mon matériel and in a collectif's Matériel tab adds equipment where you are looking.
- A web address in an item's description shows as a short link to its site.

### Changed

- A new, calmer look in both themes: the Inter typeface, finer icons, denser lists, underlined fields and rounded buttons, smaller with a mouse and still large on phones and touch screens.
- The add and edit forms for equipment are one column, with « Ajouter » or « Enregistrer » and « Annuler » always in reach at the bottom.
- Equipment lists show the owner before the city, and on a phone each item takes one compact row.
- In Collectifs, a click anywhere on a collectif's card opens it, not only on its name.
- Admins and moderators find Administration in the main navigation again, after Collectifs; it leaves Mon compte.
- Mon compte is one short list, a setting per row with its state and one button; the name and the phone change in their own row, with the pencil, then ✓ or ✕. On a computer, Mon compte is at the bottom of the menu on the left.
- Administration › Catégories shows a compact table, or small cards side by side with « Grille »; moving a category up or down uses arrows.
- Adding a category takes one field, « Nouvelle catégorie », and a « + ».
- Equipment cards open the item from anywhere on the card, like collectifs' cards.
- In Mon matériel › Lieux, a place's « Modifier » and « Supprimer » buttons sit on the right of its card on a computer.
- Adding or editing a place no longer ends with a « Retour à mes lieux » link.
- The sign-in page puts the password first, « Mot de passe oublié ? » beside its label and « Créer un compte » under the title, then « ou » and the e-mailed link; the sign-up page links back to it with « Déjà un compte ? », and the top bar no longer repeats both links.
- Rechercher starts with its search field; each filter is a menu applied in one click, without « Appliquer ».
- On a computer, the top bar is gone: search through Rechercher, add from the pages; pages reached from the menu no longer repeat its name as a title, and the home page starts with its search field.
- « Valeur estimée » becomes « Valeur à neuf », in the form, on the item page and in imports and exports.
- An item's page no longer repeats its owner and place above the side panel on a computer, and its history is folded under « Avancé ».
- A collectif's tabs show a count instead of repeating their title; « Demander à rejoindre » and « Demander à devenir responsable » sit side by side, and the page drops two explanations kept in the guide.

### Fixed

- On a collectif's page, « Demander à rejoindre » no longer sticks to « Ajouter du matériel » for admins and moderators who are not members.
- Browsers no longer fill an item's, a place's, a collectif's or a category's name with your own name.
- Tabs inside a page no longer show a small vertical scrollbar on Windows.

## [0.10.1] - 2026-11-14

### Added

- Sign in with a password if you want one, chosen or changed through a link sent by e-mail; the e-mailed sign-in link keeps working.
- Admins can name and remove other admins in the app, on Administration › Équipe (formerly Modérateurs); admins from the server configuration stay out of reach.

### Changed

- The link from the sign-in e-mail signs you in at once, without the « Me connecter » page.
- A lighter top bar: a magnifier to search and a « + » to add equipment; Administration moves to a section of Mon compte.
- Lighter pages: actions on equipment, places and collectifs are icons named on hover, the « + » adds equipment (to the collectif on its page) and « + Lieu » adds a place, fewer frames, field help on hover, and one search field on the home page.

### Security

- After signing in, a crafted return address can no longer send you to another site.

## [0.10.0] - 2026-11-13

### Added

- Contributors can run the app, its tests and the checks with only Docker installed, or in a VS Code Dev Container.
- A guide to deploy a version on Kubernetes: manifests, variables and secrets, probes, migrations, first admin and rollback.
- Navigation with four entries (Accueil, Rechercher, Mon matériel, Collectifs): a tab bar at the bottom of the screen on a phone, a sidebar with your collectifs on a computer.
- On a computer, every page has a search field and an « Ajouter du matériel » button at the top.
- Collectifs page: your collectifs first, then a directory of all collectifs with their city, searchable by name or city.
- A collectif states its city, asked when it is declared and editable by its responsibles.
- Dashboard on the home page: search first, equipment recently added to your collectifs, your collectifs, and the pending requests for admins.
- A location can be created from the « Ajouter du matériel » form, so having no location yet no longer blocks you.
- A collectif's page has tabs Matériel, Lieux and Responsables, with « Ajouter du matériel » first for its responsibles; deposits in its locations are listed apart.
- An item's page shows its owner and city at the top with « Appeler », « SMS » and « Écrire » buttons; writing is offered even when a phone is known.
- After signing in from a link to a page of the app, you land on that page instead of the home page.
- Admins manage the categories: add, rename, reorder, and delete one after moving its equipment to another.
- Clearer feedback: a message after signing out and after moving a category, the contact form's error under its field, empty searches that propose what to do, and the add form recalls location and owner right above « Ajouter ».
- Rechercher and a collectif's equipment show as a sortable table on a computer (cards with « Grille »), with filters on the left, counts per category and city, and removable active filters.
- Administration is split into tabs at their own addresses: Demandes, Comptes, Collectifs (new overview of validated collectifs) and Catégories.
- « Mon compte » is a settings page in sections (profile, collectifs, session, about, delete) with contents; « Supprimer mon compte » explains what deletion will do in V1.0.
- Detail pages show a breadcrumb on a computer and a « Retour » link on a phone; the item forms use the width of a computer screen, two fields per row.
- Accessibility: every button, field and menu is at least 44 px high, the account button's name starts with its initials, and the logo link keeps its name on the narrow sidebar; an automated audit checks the key pages.
- Moderators: admins name and remove them in Administration › Modérateurs; moderators handle the requests, disable or re-enable accounts, manage categories and see every collectif's equipment, but never act on an admin or another moderator.
- Admins and moderators can archive an abusive item with « Retiré par la modération »; its owner receives their message by e-mail.
- « Demander à rejoindre » on a collectif's page: its responsibles accept or reject the request in the new Membres tab, which lists everyone with their role and the pending requests first; members see the collectif's equipment, locations and people.
- Members of a collectif add, edit, move and archive its equipment, store it in its locations and see their full address; its locations, members and profile stay with its responsibles.
- In the Membres tab, responsibles (and admins and moderators) make a member responsible or take the role back; a collectif always keeps one responsible, and a removed responsible stays a member.
- « Quitter le collectif » in the Membres tab; the last responsible names another one first.
- « Supprimer… » deletes an item entered by mistake for good, after a confirmation page: for its personal owner, its collectif's responsibles, admins and moderators. A member asks with « Demander la suppression », and a responsible accepts or rejects it in the Membres tab.
- An item can carry a reference (your code or inventory number), unique per owner and found by the search; it will let a file be imported again without duplicates.
- Export equipment as a CSV file that spreadsheets open directly: your own from « Mon matériel », a collectif's from its Matériel tab (responsibles); a cell that would run as a formula is made harmless.
- « Importer un fichier » adds or updates many items from a CSV file in four steps (file, columns, categories and conditions, check): columns and values are guessed, every choice can be changed and is remembered for the next file, nothing is written before the final check, and items are matched again by their reference or by the identifier of an export.

### Security

- A moderator can no longer make themselves responsible of a collectif: not by approving their own request or their own collectif, nor by naming or promoting themselves.
- A collectif can no longer be left with only a disabled responsible; disabling the only responsible of a collectif now says which collectifs need another one.
- « Nouvelle demande » e-mails go to each admin and moderator separately, so they no longer see each other's address.
- A name can no longer hold a line break, which could shape the e-mails that quote it.
- Form posts are limited in size and no longer accept files where none is expected, so an oversized request can no longer exhaust the server's memory; a malformed form is refused instead of causing a server error.
- A moderator can no longer take the responsible role from an admin or another moderator, nor archive or delete their personal items.
- An admin or moderator who deletes someone else's item must give a reason, sent by e-mail to its owner.

### Changed

- The application is now called **AssoMatos**, at `assomatos.collecti-frog.fr`; « Mon compte › À propos » shows the version.
- The account is reached from a round button with your initials; « Se déconnecter » moved to the account page.
- Pages use the whole width of a computer screen instead of a narrow centred column.
- « Mon matériel » lists what is stored at your places right now (yours, your collectifs', borrowed), with a Lieux tab for your own locations; a collectif's locations are on its page.
- Each collectif's equipment, locations and people are now seen only by its responsibles, the people who own the items and those who store them; other collectifs show only their name and presentation.
- A collectif's Responsables tab became Membres, at `/collectifs/<nom>/membres`; the former address redirects there.

## [0.6.1] - 2026-11-10

### Added

- First page of the application, in French, served from a Remix 3 + PostgreSQL skeleton.
- Sign-up: a visitor asks for an account with their name and e-mail; platform admins are notified by e-mail.
- Sign-in without password: a single-use link valid 15 minutes is sent by e-mail; sessions last 30 days.
- Sign-out button in the header; it closes the session on the server.
- "Votre compte" page: a pending or rejected person sees where their request stands and can apply again after a rejection.
- Platform admins are the e-mails listed in `PLATFORM_ADMIN_EMAILS`: their account is created and activated at their first sign-in.
- Administration page: admins accept or reject pending accounts, with an optional reason; the person is told by e-mail.
- Admins can disable an account: the person is signed out at once and can no longer sign in; nothing is deleted.
- Collectifs page; a validated user can request a new collectif, checked by an admin, with a unique name.
- Admins accept or reject collectif requests; on acceptance the requester becomes the collectif's responsible.
- Collectif page with its description, contact phone and responsibles; a validated user can ask to become responsible.
- Admins accept or reject requests to become responsible of a collectif.
- Responsibles edit their collectif's description and contact phone.
- Administration is one queue at `/admin` with pending accounts, collectifs and responsibles and their counts.
- Storage locations: responsibles create, edit and delete their collectif's locations from "Mes lieux".
- "Inventaire" page: the whole active inventory of the platform, paginated.
- Inventory search (name, brand, model, description; case and accents ignored) and filters by category, collectif and city.
- Item page shows the owner's contact phone; without one, a form e-mails the owner without revealing their address.
- Collectif and person pages list the equipment they own.
- Items: add equipment (category, quantity, brand, model, condition, value…) to a location you manage; "Mon matériel" lists it.
- A responsible can store in the collectif's location an item owned by a person (deposit), identified by their e-mail.
- Edit an item: its owner and the managers of its location.
- Move an item to another location you manage; each move is recorded.
- Archive a sold, lost or broken item: it leaves the inventory but keeps its page and history.
- Item history: created, edited, moved and archived, with date and author.
- Location page; only the city is shown to others, the address and notes stay with the location's managers and admins.
- Personal storage locations: every validated user lists the places where they keep equipment.
- Admins remove a responsible; the last one can only be removed by naming a replacement.
- Profile page: edit your name and an optional phone number, shown to validated users.
- Admins can re-enable a disabled account from the administration page.

### Fixed

- An admin can no longer disable another platform admin listed in `PLATFORM_ADMIN_EMAILS`.
- An archived item can no longer be edited or moved, even by a direct request.
- A malformed link (an ID that does not exist in any form) or a huge page number now shows "Page introuvable" or the last page instead of a server error.

### Security

- Visitors who are not signed in no longer create a stored session: their form token stays in the session cookie, and expired sessions and sign-in links are purged every hour.
- Signing in now issues a new form (CSRF) token and drops everything kept from before sign-in.
- E-mail sending is rate-limited: 5 sign-in or sign-up e-mails per address per hour, 20 sign-in or sign-up forms per network in 15 minutes, 10 contact messages and 5 requests to the admins per person per day; admins get at most 5 notifications per hour for each kind of request.
- Signing in or signing up answers in the same time whether or not the address has an account; the e-mails are sent after the answer.
- Signing up again with a rejected address no longer puts it back in the admin queue: the person is e-mailed to sign in and re-apply from their account page.
- Every response carries browser security headers: a script-free Content-Security-Policy that forbids framing, nosniff, a same-origin referrer policy, and HSTS when the app is served over https.
- The application refuses to start in production with the example session secret from `.env.example`.
- The item history no longer shows who wrote to the owner through the contact form.
- A message to a collectif is e-mailed to each responsible separately, so they no longer see each other's address.
- The phone of a person whose account is disabled is no longer shown on their items.

<!-- Compare links, one per release:
[Unreleased]: https://github.com/CollectiFrog/InventAssos/compare/vX.Y.Z...HEAD
[X.Y.Z]: https://github.com/CollectiFrog/InventAssos/compare/vX.Y.(Z-1)...vX.Y.Z
-->

[Unreleased]: https://github.com/CollectiFrog/InventAssos/compare/v1.6.0...HEAD
[1.6.0]: https://github.com/CollectiFrog/InventAssos/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/CollectiFrog/InventAssos/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/CollectiFrog/InventAssos/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/CollectiFrog/InventAssos/compare/v1.1.0...v1.3.0
[1.1.0]: https://github.com/CollectiFrog/InventAssos/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/CollectiFrog/InventAssos/compare/v0.13.0...v1.0.0
[0.13.0]: https://github.com/CollectiFrog/InventAssos/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/CollectiFrog/InventAssos/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/CollectiFrog/InventAssos/compare/v0.10.3...v0.11.0
[0.10.3]: https://github.com/CollectiFrog/InventAssos/compare/v0.10.2...v0.10.3
[0.10.2]: https://github.com/CollectiFrog/InventAssos/compare/v0.10.1...v0.10.2
[0.10.1]: https://github.com/CollectiFrog/InventAssos/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/CollectiFrog/InventAssos/compare/v0.6.1...v0.10.0
[0.6.1]: https://github.com/CollectiFrog/InventAssos/releases/tag/v0.6.1
