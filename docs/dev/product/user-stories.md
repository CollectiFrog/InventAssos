---
title: User stories
description: Use cases and user stories with acceptance criteria, per version.
sidebar:
  order: 2
---

Each story reads "as a…, I want…, so that…" and lists its acceptance criteria. An issue is opened
per story when its version is planned; the issue links back here.

## Use cases

| ID   | Use case                                        | Main actor                    | Version |
|------|-------------------------------------------------|-------------------------------|---------|
| UC01 | Deploy a new version                            | Maintainer                    | V0.1    |
| UC02 | Sign up                                         | Visitor                       | V0.2    |
| UC03 | Sign in with an e-mail link                     | User                          | V0.2    |
| UC04 | Approve or reject an account                    | Admin                         | V0.2    |
| UC05 | Manage own profile (name, optional phone)       | Validated user                | V0.2    |
| UC06 | Disable an account                              | Admin                         | V0.2    |
| UC07 | Request a new collectif                         | Validated user                | V0.3    |
| UC08 | Request to become responsible of a collectif    | Validated user                | V0.3    |
| UC09 | Approve or reject a collectif or a responsible  | Admin                         | V0.3    |
| UC10 | Edit a collectif's profile                      | Responsible                   | V0.3    |
| UC11 | Remove a responsible                            | Admin                         | V0.3    |
| UC12 | Manage a collectif's locations                  | Responsible                   | V0.4    |
| UC13 | Manage own personal locations                   | Validated user                | V0.4    |
| UC14 | Add an item                                     | Validated user, responsible   | V0.5    |
| UC15 | Edit or move an item                            | Owner, location manager       | V0.5    |
| UC16 | Archive an item                                 | Owner, location manager       | V0.5    |
| UC17 | See an item's history                           | Validated user                | V0.5    |
| UC18 | Browse and search the inventory                 | Validated user                | V0.6    |
| UC30 | Browse the collectifs directory                 | Validated user                | V0.7    |
| UC19 | See an item and contact its owner               | Validated user                | V0.6    |
| UC20 | Add or change an item's photo                   | Owner, location manager       | V0.12   |
| UC21 | Import a CSV or Excel inventory                 | Responsible, validated user   | V0.10   |
| UC22 | Export an inventory                             | Responsible, validated user   | V0.10   |
| UC23 | Export own data or delete own account           | Validated user                | V1.0    |
| UC24 | Purge data 2 to 3 months after deletion         | System                        | V1.0    |
| UC25 | Find the way on a phone or a computer           | Validated user                | V0.7    |
| UC26 | Name or remove a moderator                      | Admin                         | V0.8    |
| UC27 | Ask to join a collectif                         | Validated user                | V0.8    |
| UC28 | Accept, reject or remove a member               | Responsible                   | V0.8    |
| UC29 | Make a member responsible, remove a responsible | Responsible, admin, moderator | V0.8    |
| UC30 | Leave a collectif                               | Member, responsible           | V0.8    |
| UC31 | Delete an item, or ask to delete it             | Responsible, owner, member    | V0.8    |
| UC32 | Name or remove an admin                         | Admin                         | V0.10.x |
| UC33 | Sign in with a password                         | User                          | V0.10.x |
| UC34 | Move pieces or record their condition           | Owner, location manager       | V0.11   |
| UC35 | Label a piece                                   | Owner, location manager       | V0.11   |
| UC36 | Group pieces in a kit, move or dissolve a kit   | Owner, location manager       | V0.11   |

## V0.1 — Foundations

- **US-0.1.1 Skeleton.** As a maintainer, I want a Remix 3 + PostgreSQL project that starts locally
  with one command, so that any contributor can run the app.
    - A home page answers; an initial migration creates the database.
    - Configuration comes only from environment variables, with `.env.example`.
- **US-0.1.2 Continuous integration.** As a maintainer, I want every PR checked automatically, so
  that `dev` never breaks.
    - `make check` (lint, typecheck, test, build) runs on each PR against a PostgreSQL service; a
      failure blocks the merge.
- **US-0.1.3 Delivery.** As a maintainer, I want a `vX.Y.Z` tag to produce the Docker image on
  GHCR, so that I deploy an identified version.
    - Image tagged `X.Y.Z`; no secret and no media inside it.
- **US-0.1.4 Deployment.** As a maintainer, I want to deploy the image on `inv.collecti-frog.fr` by
  changing its tag in the infra repository, so that a version goes live.
    - The app answers over HTTPS; migrations run at startup; rolling back is documented.

## V0.2 — Accounts

- **US-0.2.1 Sign up.** As a visitor, I want to sign up with my name and e-mail, so that I can ask
  for access.
    - The account is created *pending*; the admin gets an e-mail; a second sign-up with the same
      e-mail is refused.
- **US-0.2.2 Sign in.** As a user, I want to receive a sign-in link by e-mail, so that I sign in
  without a password.
    - Single-use link, short expiry (15 min proposed); the request never reveals whether the e-mail exists.
- **US-0.2.3 Wait for approval.** As a pending user, I want to see that my request is in progress,
  so that I know where I stand.
    - Any other page redirects to the "account under review" page.
- **US-0.2.4 Approve an account.** As an admin, I want to accept or reject pending accounts, so
  that I control access.
    - The person gets an e-mail; a rejection may carry a reason; the action is logged.
- **US-0.2.5 First admin.** As a maintainer, I want the e-mails listed in `PLATFORM_ADMIN_EMAILS`
  to become admin at first sign-in, so that the platform can start.
- **US-0.2.6 Profile.** As a validated user, I want to edit my name and optional phone, so that I
  can be reached.
    - A notice says who sees the phone: validated users in V0.6, from V0.7 the people who share a
      collectif with me (ADR 0021).
- **US-0.2.7 Disable.** As an admin, I want to disable an account, so that I cut access without
  losing data.
    - Its sessions are closed; its items stay visible.
- **US-0.2.8 Sign out.** As a user, I want to sign out, so that my account is safe on a shared device.

## V0.3 — Collectifs

- **US-0.3.1 Request a collectif.** As a validated user, I want to request a new collectif (name,
  description, optional contact phone), so that I can list its equipment.
    - The collectif is *pending*; names are unique; the admin is notified.
- **US-0.3.2 Approve a collectif.** As an admin, I want to accept or reject a collectif, so that I
  prevent duplicates and impersonation.
    - On acceptance the requester becomes responsible; they are e-mailed either way.
- **US-0.3.3 Become responsible.** As a validated user, I want to ask to become responsible of an
  existing collectif, so that I can manage its equipment.
    - The request appears in the admin queue; one open request per person and collectif.
- **US-0.3.4 Approve a responsible.** As an admin, I want to accept or reject a responsible
  request, so that I control who manages each collectif.
- **US-0.3.5 Edit profile.** As a responsible, I want to edit my collectif's description and
  contact phone, so that they stay current. Its name too, from V0.10.x (US-0.10.14).
- **US-0.3.6 Remove a responsible.** As an admin, I want to remove a responsible, so that I handle
  departures.
    - The last responsible of an active collectif cannot be removed without naming another.
- **US-0.3.7 Admin queue.** As an admin, I want one screen listing pending accounts, collectifs and
  responsibles, so that I handle everything in one place.

## V0.4 — Locations

- **US-0.4.1 Collectif locations.** As a responsible, I want to create, edit and delete my
  collectif's locations (name, city, address, notes), so that we know where equipment is stored.
    - A location that still holds items cannot be deleted.
- **US-0.4.2 Personal locations.** As a validated user, I want my own locations, so that I can list
  equipment kept at home.
- **US-0.4.3 Address privacy.** As a validated user, I want only the city of my locations shown to
  others, so that my home address is not exposed.
    - The full address is visible to the location's owner and the admin only, including in exports.

## V0.5 — Items

- **US-0.5.1 Add an item.** As a validated user, I want to add an item to a location I manage, so
  that it is listed.
    - Fields: name, category, quantity (≥ 1), brand, model, serial number, condition, estimated
      value, description. Owner: me, or a collectif I am responsible of.
- **US-0.5.2 A person's item at a collectif.** As a responsible, I want to store in my collectif's
  location an item owned by a person, so that deposits are reflected.
    - The owner must be a validated account; they can then edit their item.
- **US-0.5.3 Edit an item.** As the owner or the manager of its location, I want to edit an item,
  so that the inventory stays right.
- **US-0.5.4 Move an item.** As the owner or the manager of its location, I want to move an item to
  another location I manage, so that its moves are tracked.
- **US-0.5.5 Archive an item.** As the owner or the manager of its location, I want to archive an
  item sold, lost or broken, so that it leaves the inventory but keeps its history.
- **US-0.5.6 History.** As a validated user, I want an item's history (created, edited, moved), so
  that I know what happened to it.
    - The log stores IDs only; names are resolved at display while accounts exist.
- **US-0.5.7 Deny by default.** As a maintainer, I want any unauthorised action refused on the
  server, so that the UI is never the only barrier.
    - Each rule in [Permissions](../../architecture/permissions/) has an automated test.

## V0.6 — Browse

Built as a shared catalogue: every validated user sees every item. From V0.7 the inventory is seen
only within collectifs ([ADR 0021](../../adr/0021-inventory-within-collectifs/), US-0.7.11); the
stories below keep their wording as they shipped.

- **US-0.6.1 Browse.** As a validated user, I want to browse the whole inventory in a paginated
  list, so that I discover available equipment.
- **US-0.6.2 Search and filter.** As a validated user, I want text search (name, brand, model,
  description) and filters (category, collectif, city), so that I find an item fast.
- **US-0.6.3 Item page and contact.** As a validated user, I want an item page with its owner, the
  city of its location and a contact phone, so that I can arrange things with the owner.
    - Without a phone, the page says so (fallback contact: open point).
- **US-0.6.4 Collectif and person pages.** As a validated user, I want to see all equipment of a
  collectif or a person, so that I know what they can lend.
- **US-0.6.5 Re-enable an account** (patch, security review). As an admin, I want to re-enable a
  disabled account, so that a mistaken or temporary disable can be undone without SQL.
    - The person can sign in again; the action is logged. An admin listed in
      `PLATFORM_ADMIN_EMAILS` cannot be disabled from the app.

## V0.6.2 — Development environment

- **US-0.6.6 Docker only.** As a contributor, I want to run the app, its tests and the checks with
  only Docker installed, so that I do not install Node, PostgreSQL or a mail server myself.
    - `compose.yaml` gains an `app` service (Node ≥ 24.3, source mounted, reload on change) next to
      `db` and `mail`; `make dev`, `make test` and `make check` work in it.
    - A Dev Container (`.devcontainer/`) reuses the same Compose file for VS Code and Codespaces.
    - The current way (Node on the host, `make db`) keeps working.

## V0.7 — Interface

The pages, navigation and journeys are described in [UI](../../architecture/ui/); the conventions
in [ADR 0019](../../adr/0019-interface-conventions/). One responsive interface serves phones and
computers.

- **US-0.7.1 Navigation.** As a validated user, I want four entries (Accueil, Rechercher, Mon
  matériel, Collectifs), so that I always know where to go.
    - A tab bar at the bottom of the screen on a phone; on a computer a left rail (720–1099 px)
      then a sidebar with my collectifs and Administration (ADR 0022). A top bar holds the search
      field, "Ajouter du matériel" and the account.
- **US-0.7.2 Dashboard.** As a validated user, I want a home page with search first, my
  collectifs and the equipment recently added to them, so that every task starts from one place. *(until US-1.6.4)*
    - Without any collectif, the dashboard proposes the collectifs directory and "Demander un
      collectif" instead of an empty list.
    - Admins (and moderators from V0.8) see the number of pending requests, linked to the queue.
- **US-0.7.3 What I hold.** As a validated user, I want "Mon matériel" to list the equipment stored
  in my locations right now, so that I know what I am holding and for whom.
    - Three sections by owner: mine, my collectifs' (stored at my place), others' (borrowed: owned by
      someone else, stored at my place). Equipment I own but stored elsewhere is not listed here
      (until US-1.6.3).
    - Tab Lieux lists my own locations; a collectif's locations are on the collectif's page.
- **US-0.7.4 Create a location while adding.** As a validated user, I want to create a location
  from the add form, so that I am not blocked when I have none.
- **US-0.7.5 Collectif page.** As a person of a collectif, I want its page in tabs (Matériel,
  Lieux, Responsables), with "Ajouter du matériel" first for its responsibles, so that its
  management is grouped.
    - Someone outside the collectif sees its name, city and description only, with "Demander à
      devenir responsable" (and "Demander à rejoindre" from V0.8).
- **US-0.7.6 Item page.** As a person who sees an item, I want the owner and the city at the top of
  its page and Appeler / SMS / Écrire buttons within reach of the thumb, so that reaching whoever
  keeps it takes one tap.
    - From the dashboard to the owner's phone in three taps at most.
- **US-0.7.7 Clear feedback.** As a user, I want a confirmation after every action, an error in
  French under each wrong field and an empty state that proposes the next action, so that I
  never wonder what happened.
    - The add form recalls owner and location before saving.
- **US-0.7.8 Back where I was.** As a user who follows a link while signed out, I want to land on
  that page after signing in, so that I do not lose my way.
- **US-0.7.9 Accessible.** As a user, I want WCAG AA contrast, 44 px touch targets, a visible focus
  and labelled controls, so that the app works in a dark storage room, in the sun and with
  assistive technologies.
    - An automated accessibility check runs in CI on the key pages.
- **US-0.7.10 Manage categories.** As a platform admin, I want to add a category, rename it and
  change the order of the list, so that the categories fit what associations really own without a
  new release (decided in #69).
    - A category has a fixed key and a French name; names are unique.
    - A category still used by items cannot be deleted: its items are first moved to another
      category; an unused one can be deleted.
    - Changes show at once in the add form, and in the search filters once an item uses them; each change is logged (IDs only).
    - One level for now; the data model keeps `parent_id` so that sub-categories can follow.
- **US-0.7.11 Inventory within collectifs.** As a collectif, I want our equipment seen only by our
  responsibles and members, so that we keep our inventory among ourselves until we choose to share
  it ([ADR 0021](../../adr/0021-inventory-within-collectifs/)).
    - I see an item when it is owned by a collectif I belong to, by me or by a person of one of my
      collectifs, or when it is stored in a location I manage; admins keep today's access.
    - Dashboard, search, filters (collectif filter limited to mine), collectif and person pages,
      history and contact only cover those items; an item or person page I may not see answers 404.
    - A person's page and phone are shown only to people who share a collectif with them.
    - The rule is one function (`canSeeItem`) mirrored in SQL by every listing, with matrix tests
      for a non-member; the user manual and the profile notice say who sees what.
- **US-0.7.12 Collectifs directory.** As a validated user, I want the list of collectifs with their
  name, city and description, so that I find mine and ask to manage or join it.
    - "Mes collectifs" first, then all collectifs, with a search by name or city; no item, location
      or member of a collectif I do not belong to is shown.
- **US-0.7.13 Use the whole screen.** As a user on a computer, I want pages that use the full
  width of my window, so that I see more of my inventory at once and manage it faster (ADR 0022).
    - No page-wide maximum width up to 2000 px; four templates (index, detail, settings, wizard),
      no phone-sized frame on any page.
    - Rechercher and a collectif's equipment are dense tables by default, sortable, with filters
      on the left and active filters removable; `?vue=grille` shows cards.
    - Mon compte is a settings page in sections; deleting the account goes through
      `/compte/supprimer`. Administration sections have their own URLs.
    - Nothing changes below 720 px.

## V0.8 — Roles

Platform roles: admin, moderator, member. Collectif roles: responsible, member
([ADR 0020](../../adr/0020-platform-and-collectif-roles/)).

- **US-0.8.1 Moderators.** As an admin, I want to name and remove moderators among validated
  users, so that I share the approval work.
    - Admins still come only from `PLATFORM_ADMIN_EMAILS`.
- **US-0.8.2 Moderate.** As a moderator, I want to handle the approval queue, disable or re-enable
  an account, archive an abusive item and manage categories (US-0.7.10), so that the platform stays
  clean.
    - A moderator cannot act on an admin or another moderator, nor name moderators.
    - The owner of an item archived by a moderator is e-mailed with the reason.
- **US-0.8.3 Join a collectif.** As a validated user, I want to ask to join a collectif from the
  directory or its page, so that I see and help keep its inventory.
    - Until accepted, I see only its name, city and description (ADR 0021).
    - One open request per person and collectif; its responsibles are e-mailed.
- **US-0.8.4 Accept a member.** As a responsible, I want to accept or reject membership requests
  and remove members, so that I control who manages our equipment.
    - The person is e-mailed either way; the action is logged (IDs only).
- **US-0.8.5 Member rights.** As a member of a collectif, I want to see its inventory, add, edit,
  move and archive its items and see the full address of its locations, so that I keep its
  inventory up to date.
    - Locations, members and the collectif's profile stay with its responsibles.
- **US-0.8.6 Name a responsible.** As a responsible, I want to make a member of my collectif
  responsible, or remove a responsible, so that the collectif runs without waiting for the platform.
    - Admins and moderators can do the same for any collectif, so that a collectif is never left
      without a responsible.
    - A removed responsible stays a member of the collectif.
- **US-0.8.7 Members tab.** As a responsible, I want a Membres tab on my collectif's page with the
  pending requests first, so that nobody waits.
- **US-0.8.8 Leave a collectif.** As a member or a responsible, I want to leave a collectif, so
  that I am no longer listed once I stop helping.
    - The last responsible cannot leave without naming a member as responsible first.
- **US-0.8.9 Delete an item.** As a responsible of its owning collectif, its personal owner, an
  admin or a moderator, I want to delete an item entered by mistake, so that the inventory holds
  only real equipment.
    - Deletion is final: the item and its history are erased; the audit log keeps the IDs only
      ([ADR 0010](../../adr/0010-personal-data-retention/)).
    - Archiving stays for equipment sold, lost or broken, whose history is worth keeping.
- **US-0.8.10 Ask to delete an item.** As a member of a collectif, I want to ask its responsibles
  to delete one of its items, so that a mistake is fixed without giving me final powers.
    - The request shows in the Membres tab next to membership requests; no e-mail is sent.
    - One open request per item; a responsible accepts (the item is deleted) or rejects it.
- **US-0.8.11 Deployment guide.** As the maintainer, I want the instructions to deploy a version on
  Kubernetes (image, environment, secrets, probes, migrations, first admin), so that V0.8 can be
  put in production from the docs alone.

## V0.10 — Import / export

- **US-0.10.1 Import.** As a responsible, I want to import a CSV or Excel file into my collectif's
  location, so that I do not retype the existing inventory.
    - I map file columns to fields; the mapping is saved for the collectif.
- **US-0.10.2 Preview.** As a responsible, I want to see valid, invalid and duplicate rows before
  importing, so that I can fix my file.
    - Nothing is written until I confirm; the import is all or nothing.
- **US-0.10.3 Re-import without duplicates.** As a responsible, I want an already imported item
  updated through its reference, so that I can re-import my file.
    - Adds `items.ref`, unique per owner.
- **US-0.10.4 Export.** As a responsible or validated user, I want to export the equipment I manage
  as CSV or Excel, in the import format, so that I can work in a spreadsheet.
    - A collectif's equipment: its responsibles and admins; everyone exports their own
      ([ADR 0027](../../adr/0027-import-export-rules/)).
    - An export never holds an item its author may not see (ADR 0021).
- **US-0.10.5 Import for myself.** As a validated user, I want to import into my personal
  locations, so that I list my own equipment at once.

## V0.10.x — Field feedback

Remarks gathered from the first weeks of use, shipped together as one patch.

- **US-0.10.6 Sign in from the link at once.** As a user, I want the link from the sign-in e-mail
  to sign me in without another click, so that signing in is quicker.
    - Opening the link signs in and lands on the home page, or on the page asked for (US-0.7.8).
    - The link stays single-use and valid 15 minutes; a used or expired link offers a new one.
- **US-0.10.7 Name admins in the app.** As an admin, I want to name and remove other admins in the
  app, so that sharing the role needs no deployment
  ([ADR 0028](../../adr/0028-admins-named-in-the-app/)).
    - Any admin names an admin or a moderator by the e-mail of a validated account, on
      Administration › Équipe (formerly Modérateurs), and removes them.
    - Admins of `PLATFORM_ADMIN_EMAILS` are shown but never removed nor disabled from the app;
      nobody changes their own role.
    - A named admin has every admin right; a moderator never acts on them. No e-mail is sent.
- **US-0.10.8 Sign in with a password.** As a user, I want to sign in with a password, so that I
  do not wait for an e-mail ([ADR 0029](../../adr/0029-password-sign-in/)).
    - The e-mailed link keeps working; the sign-in page offers both with one e-mail field.
    - A password is created or changed only through an e-mailed link (« Mot de passe oublié ? »,
      or Mon compte › Mot de passe), valid 30 minutes, single use; the validation e-mail carries
      the first one (US-0.10.16).
    - At least 12 characters, no other rule; no second factor, staff included.
    - The same answer for an unknown address, a wrong password or no password; 10 tries per address
      per hour.
    - Choosing a password closes the other sessions and e-mails the person.
- **US-0.10.9 A lighter shell.** As a user, I want a quieter top bar, so that the page content
  stands out ([ADR 0030](../../adr/0030-lighter-shell/)).
    - The search button is a magnifier and « Ajouter du matériel » a « + », both with hidden names
      (superseded by US-0.10.20: computers have no top bar).
    - Administration is a section of Mon compte for admins and moderators, with the pending count;
      it leaves the sidebar and the phone's top bar (superseded by US-0.10.11).
- **US-0.10.10 Lighter pages.** As a user, I want pages with fewer frames, words and repeats, so
  that I find what matters at a glance ([ADR 0031](../../adr/0031-icon-actions-and-fewer-frames/)).
    - Actions on an object are icons, one per kind of action, named on hover and for screen readers.
    - The top bar's « + » adds what the page is about; the page does not repeat it (superseded by
      US-0.10.20: the pages add).
    - Lists, panels, empty states and settings are not framed; field hints show on hover (until US-1.6.1).
    - The home page has one search field on computers; visitors no longer see the database status.
- **US-0.10.11 Administration in the navigation.** As an admin or a moderator, I want Administration
  in the main navigation, so that I reach it in one click
  ([ADR 0033](../../adr/0033-administration-in-the-navigation/)).
    - A fifth entry « Administration » for staff only, current on every admin page.
    - Mon compte no longer has an Administration section; the home page keeps the pending requests.
- **US-0.10.12 Lighter directory and categories.** As a user, I want cards that react as a whole and
  lists that fit the screen, so that I click less precisely and see more at once.
    - In Collectifs, the whole card of a collectif opens it, not only its name.
    - Administration › Catégories is a table by default (order, name, key, items, actions), or
      compact cards several to a row with « Grille »; the view stays after each change.
    - On a collectif's page, staff who are not members see « Demander à rejoindre » set apart from
      the inventory, as a secondary button.
- **US-0.10.13 Lighter Mon compte.** As a user, I want my account settings in one short list, so
  that I see my settings at a glance and change one without wading through explanations
  ([ADR 0034](../../adr/0034-mon-compte-in-one-column/)).
    - One column of rows « label · state | action », no table of contents, deletion last; version
      and guide in a footer line.
    - Name and phone are changed one at a time in their own row: the pencil turns the value into a
      field, with ✓ to save and ✕ to cancel; the rest of the page does not move.
    - On computers, Mon compte is at the foot of the sidebar, under the theme; phones keep the
      initials at the top right.
- **US-0.10.14 Rename a collectif.** As a responsible of C, a moderator or an admin, I want to change
  C's name, so that it follows the association
  ([ADR 0035](../../adr/0035-collectif-renamed-in-the-app/)).
    - The name is the first field of « Modifier la présentation »; moderators may now edit it all.
    - Its address follows the name; a name another collectif holds is refused (case and accents
      ignored); the rename is logged, IDs only.
- **US-0.10.15 Same cards everywhere, a lighter category form.** As a user, I want every card to
  open with one click anywhere, and as an admin a short form to add a category.
    - Equipment cards (grid and lists) open the item from anywhere on the card, like collectifs'.
    - « Ajouter une catégorie » is one field, « Nouvelle catégorie » as its placeholder, and a « + ».
- **US-0.10.16 Choose a password from the validation e-mail.** As a newly validated user, I want the
  e-mail that validates my account to open « Choisir votre mot de passe », so that I do not ask for
  another e-mail first ([ADR 0036](../../adr/0036-password-link-in-the-validation-email/)).
    - The link is single use, valid 7 days; GET shows the form, saving the password uses it up and
      signs in. An expired link offers a new one.
    - The e-mail also gives the sign-in page, for those who prefer the e-mailed link.
- **US-0.10.17 A clearer sign-in page.** As a user, I want the password first and the e-mailed link
  as the alternative, so that I see at once how to sign in.
    - Title, then « Pas encore de compte ? Créer un compte »; e-mail, password with « Mot de passe
      oublié ? » at the end of its label's line, « Se connecter »; then « ou » and « Recevoir un lien
      de connexion par e-mail ». The password is no longer marked « (facultatif) ».
    - The sign-up page answers with « Déjà un compte ? Se connecter »; the top bar no longer
      repeats « Se connecter » and « Créer un compte » for visitors.
- **US-0.10.18 Names not filled by the browser.** As a user, I want the name of the equipment I add
  left empty, so that my own name does not end up as the item's.
    - Item, place, collectif and category names turn browser autofill off; the item field is « Nom du
      matériel », with an example.
- **US-0.10.19 Value new.** As a user, I want to give the price of the item new, so that I enter a
  figure I know ([ADR 0038](../../adr/0038-replacement-value/)).
    - « Valeur estimée » becomes « Valeur à neuf » in the form, the item page, imports and exports;
      the values entered so far are kept. An estimated value may come back later.
- **US-0.10.20 No top bar on computers, adding in the pages.** As a user, I want each page to add
  what it lists and no title repeating the menu, so that the screen holds content
  ([ADR 0037](../../adr/0037-no-top-bar-on-computers/)).
    - Computers have no top bar; phones keep the brand and the account. Search is the Rechercher
      entry; the home page starts with its search field, without a title.
    - « + Matériel » in Mon matériel and in a collectif's Matériel tab (preset to the collectif),
      « + Lieu » in the Lieux tabs.
    - Pages reached from a navigation entry keep their title for screen readers only.
- **US-0.10.21 Search first.** As a user, I want the search field at the top of Rechercher and
  filters applied in one click, so that I see results sooner, on a phone too.
    - The field, then one menu per filter (category, collectif, city), each choice a link; the
      button names the filter's choice; chips remove them; results take the full width.
    - A new search keeps the filters, the view and the sort.
- **US-0.10.22 A lighter item page.** As a user, I want an item's page to show what matters first,
  so that I read it at a glance.
    - On computers, the owner and place appear once, in the side panel; phones keep them under the
      name.
    - « Avancé » folds the fuller sections: the history for now.
    - A web address in the description shows as a short link to its site.
- **US-0.10.23 A lighter collectif page.** As a member, I want the collectif's tabs to show their
  content without repeating themselves, so that the page reads at a glance.
    - Matériel, Lieux and Membres no longer repeat their title under the selected tab: a count
      (« 3 objets », « 1 lieu », « 4 membres ») stands in its place.
    - « Demander à rejoindre » and « Demander à devenir responsable » sit side by side, with no
      explanation; « Remplacer un responsable » has none either (both are in the user guide).
    - The tab bar no longer shows a vertical scrollbar on Windows.
- **US-0.10.24 A landing page that shows what AssoMatos is for.** As a collectif responsible who
  does not know the service, I want its home page to tell me at a glance what it does, so that I
  join with my collectif.
    - Visitors land on one screen, with no scroll on computers and phones: the Collecti'FROG logo
      and « AssoMatos », « À plusieurs, on a déjà tout le matériel. », « Qui a quoi ? Où est-il ?
      Puis-je l’utiliser samedi ? », then « Rejoindre AssoMatos » above « Se connecter ».
    - An animated isometric scene, without script (ADR 0039): gear in four places, coloured by
      place, lines up in a dashboard; six pieces from every place are chosen for a party, gather at
      the party hall, then go home. A neighbour outside the collectif's fence keeps its gear grey
      and out of the dashboard. With reduced motion, the scene stays on the village.
    - A footer line: « Importez votre tableur (CSV) », « Open source, licence MIT, sur GitHub »
      (link to the repository), « Un projet Collecti’FROG », « Mentions légales ».
    - « Mentions légales » opens `/mentions-legales`, a page under construction until V1.0.
    - Signed-in users keep their dashboard; pending accounts keep the short presentation.
- **US-0.10.25 Collecti'FROG's frog as the logo.** As a user, I want the same logo wherever I meet
  AssoMatos, so that I recognise the service and who runs it.
    - The frog, in the accent purple of the theme, replaces « AM » in the sidebar and the rail, and
      stands before « AssoMatos » in the top bar (phones, sign-in and sign-up pages).
    - The browser tab shows the frog in white on a purple square.

## V0.11 — Data model

The whole database moves to the [target data model](../../architecture/data-model-target/) in one
release ([ADR 0040](../../adr/0040-target-data-model/)). Words used below, as on screen: an
**objet** (item) is what an owner has; an **exemplaire** (piece) is each physical piece, with an
optional label; a **lot** (kit) is a named set of pieces stored, moved and later lent together; the
**vrac** (bulk) is the unlabelled pieces, counted.

- **US-0.11.1 Same app, new model.** As a member, I want everything I did in V0.10 to work the same
  after the change, so that the migration goes unnoticed.
    - One migration creates the target model and moves the data; it runs at startup, inside one
      transaction.
    - Each item gets as many pieces as its quantity, at its location and in its condition; a serial
      number goes to the piece when the quantity is 1, else to every piece's notes; an archived
      item's pieces are retired. Proof queries after the move return 0 (`quantity_mismatch`, owners).
    - Owners and location owners become actors; who sees and edits what does not change, except
      "stored in a location I keep", which now reads "one of its pieces is in a location I keep".
      The permissions page and matrix follow.
    - The tables for photos, sharing and booking are created empty; no screen uses them yet.
    - Before deploying: a backup, and the migration rehearsed on a copy of production. Rolling back
      means restoring that backup with the previous image (ADR 0040).
- **US-0.11.2 Where the pieces are.** As a member, I want an item's page to show how many pieces are
  where and in which condition, so that I know there are 2 in Rennes, 7 in Chartres and 1 to repair.
    - Adding an item with a quantity creates that many unlabelled pieces at the chosen location,
      with the purchase date if given (optional field of the add form).
    - Lists show the total; the item page shows each group (place, condition, kit) and the labelled
      pieces.
- **US-0.11.3 Move pieces, record their condition.** As the owner or the manager of a location, I
  want to move some of an item's pieces, or mark some as to repair, so that the inventory says where
  and in which state each piece is.
    - Replaces "move an item" and the item's condition field.
    - A condition change writes a dated report with its author, shown in the item's history.
    - A piece in a kit moves only with its kit.
- **US-0.11.4 Label a piece.** As the owner or the manager of its location, I want to give one piece
  its own label (STRIP-07) and serial number, so that I follow that piece.
    - Optional; a label is unique per owner, case and accents ignored, like item references.
- **US-0.11.5 Kits.** As the owner or the manager of a location, I want to group pieces in a named
  kit (« lot »), so that a case and its content are stored and moved as one.
    - Create, rename (one name, « LOT-A valise rouge »), add or remove pieces (labelled ones, or a
      number of unlabelled ones), move the kit with its content, dissolve it.
    - A kit may hold pieces of several items, all of the same owner; a piece is in one kit at most.
    - « Mettre à part » turns one piece into a kit of one.
    - A kit page lists its content and the condition of each piece.
- **US-0.11.6 Pieces that leave.** As the owner or the manager of their location, I want to record
  pieces sold, lost or broken, or remove pieces entered by mistake, so that the count is right and the
  history kept.
    - Sold, lost or broken pieces are retired and stay in the history; a mistake is removed only if
      the piece has no history.
- **US-0.11.7 Import and export with pieces.** As a responsible, I want import and export to keep
  working, so that my spreadsheets still round-trip.
    - Import: the quantity column creates unlabelled pieces; re-import by reference is unchanged.
    - Export: one line per item, place and condition, labels in a column (decided 2026-12-15).
    - Import: rows sharing an Identifiant spread the item's pieces as they say (moved first,
      unlabelled before labelled, then added or removed); pieces in a kit only move with it.

## V0.12 — Photos

Needs no migration: the tables are created in V0.11. The store is a private MinIO bucket next to the
app ([ADR 0041](../../adr/0041-item-photos-in-minio/)).

- **US-0.12.1 Item photo.** As the owner or the manager of its location, I want to add or replace an
  item's photo, also from my phone, so that it is recognisable.
    - JPEG, PNG, WebP; size limit; resized; metadata (GPS included) stripped; deleted with the item.
    - One photo per item for now; several later need no restructuring.

## V1.0 — Compliance

From the [GDPR audit](../gdpr-audit/) (gaps G1 to G20) and the maintainer's decisions of
2026-12-16; the [record of processing](../gdpr-register/) lists the data. Built in four lots, in
this order: pages and information (US-1.0.1 to US-1.0.3), the person's rights (US-1.0.4,
US-1.0.5), retention and logs (US-1.0.6, US-1.0.7, US-1.0.9), reports (US-1.0.8). US-1.0.10 and
US-1.0.11 are outside the code. The GDPR expert agent reviews the texts before release.

- **US-1.0.1 Legal pages.** As a visitor, I want the legal notice, the privacy policy and the terms
  of use reachable from every page, so that I know who runs the platform and on which rules. (G1,
  G2, G3)
    - Footer of every page: « Mentions légales », « Confidentialité », « Conditions d'utilisation ».
    - Legal notice: Collecti'Frog (association loi 1901, registered office, RNA, Journal officiel),
      contact, publication director, private host, as on collecti-frog.fr.
    - Privacy policy: every point of GDPR art. 13 for each activity of the record, in plain French:
      who sees what (a collectif's members see each other's page, phone if shared and personal
      inventory; whoever sees an item sees its history and authors), how long, the rights, the GDPR
      contact open to everyone, the right to complain to the CNIL, the two cookies.
    - Terms: the service, content rules (no photo of a recognisable person without their consent,
      nothing illegal), minimum age 15, suspension, reporting; giving items to a collectif.
- **US-1.0.2 Information at sign-up.** As a visitor, I want to know before signing up who processes
  my data, why and my rights, so that I sign up knowingly. (G2)
    - Three lines under the form, links to the policy and the terms; « En créant un compte, vous
      acceptez les conditions d'utilisation ».
    - A required box « J'ai 15 ans ou plus »; no birth date asked.
- **US-1.0.3 Phone shared by choice.** As a member, I want to choose whether my phone is shown, so
  that it is never shown without my say. (G9, G16)
    - A switch « Partager mon téléphone » next to the phone, off by default, on the profile and on a
      collectif's contact phone.
    - Phones already saved stay saved but are not shown until their person switches sharing on
      (silence is not consent); Mon compte says so.
    - The date sharing was switched on is kept, as proof of consent (GDPR art. 7.1, R2.14).
- **US-1.0.4 Download my data.** As a member, I want a copy of my data, so that I can check it or
  take it elsewhere. (G5)
    - Mon compte › « Mes données »: one JSON file: profile, phone choice, memberships, my places
      with their address, my items and pieces, my photos (links valid an hour), the condition reports
      I wrote, my own actions in the log, my sign-ins, refusal reasons about me.
    - Other people appear by their collectif or not at all; never another owner's address.
    - It does not replace an answer to a full access request (art. 15), made to the GDPR contact.
- **US-1.0.5 Delete my account.** As a member, I want to delete my account, so that I exercise my
  right to erasure. (G4, G18)
    - `/compte/supprimer`: first the offer to download my data; then the list of my items stored at
      a collectif, each with « Donner au collectif » (a gift, said as such), the others to be deleted;
      then a confirmation by password or sign-in link.
    - Refused, with the reason and what to do, while my places hold another owner's pieces, or while
      I am the last responsible of an active collectif; a person who cannot clear the obstacle asks
      the GDPR contact, and the erasure still ends within a month (R4.16).
    - The sign-in link that confirms goes to the account's own address, once, and expires quickly.
    - At confirmation: access cut at once (sessions ended), given items change owner, the other
      items, their photos and my places are deleted; my data is purged within a month (US-1.0.6).
    - The page's current promise (« 2 à 3 mois ») becomes « sous un mois ».
- **US-1.0.6 Retention applied.** As the system, I want every piece of personal data deleted when
  its time is up, so that the announced durations hold. (G4, G6)
    - Deleted accounts purged within a month: name and e-mail erased. The ID left behind is a
      pseudonym, not anonymous (R5.14): it stays in the log until the log's own end, and leaves the
      item history at that end; every deleted account reads « un compte supprimé », with no number.
    - Inactive accounts: an e-mail after 23 months without a sign-in, deletion at 24 months; the
      e-mail says that items are not given to a collectif unless the person chooses it (R10.3).
    - Refusal reasons after 6 months; sign-up requests never validated after 6 months; sign-in log
      entries after 12 months; reports 12 months after their decision; audit log entries other than
      an item's history after 12 months. These durations are the association's choice, written in
      the record (R5.9).
    - Run by the hourly maintenance job; each purge is counted in the log (no personal data).
- **US-1.0.7 Sign-ins and staff access logged.** As a member, I want to see my recent sign-ins, and
  as the association, a trace of what staff consult outside their collectifs, so that misuse can be
  seen. (G8, G14)
    - A sign-in table apart from the audit log (date, method, no IP address kept beyond the rate
      limit), 12 months; « Connexions récentes » on Mon compte; it also gives each account's last
      activity for US-1.0.6.
    - An admin or moderator opening an inventory or a place outside their collectifs leaves an
      ID-only entry, kept 12 months; nobody, admins included, edits or deletes these entries from the
      app, and the policy and the record say they exist (legitimate interest, R12.10).
- **US-1.0.8 Report a content.** As anyone who sees an item, I want to report a photo or an item,
  so that a photo of me or an illegal content is removed quickly. (G7)
    - « Signaler » under a photo and on an item page: a reason and an optional note; moderators get a
      queue in Admin; they can hide the photo while they look, then remove it or keep it.
    - People without an account report through a public form (no account, no identity required)
      or the GDPR contact; answered within a month. The author of a removed content is told why
      (the DSA may require both: lawyer, R6.8).
- **US-1.0.9 Hardening from the audit.** As the association, I want the weaknesses the audit found
  fixed, so that the platform matches its policy. (G15, G19, G20)
    - Production refuses an SMTP URL without TLS (`smtps://` or STARTTLS required).
    - Rate-limit keys become an HMAC with a server secret instead of a bare SHA-256.
    - The first-password link of an approved account lasts 24 hours, like a reset link; a new one
      can be asked from the sign-in page.
- **US-1.0.10 Backups.** As a maintainer, I want encrypted off-server backups of the database and
  the photo bucket, kept 30 days, with a tested restore that replays the deletions made since, so
  that collectifs never lose their inventory and nobody deleted comes back. (infrastructure)
- **US-1.0.11 Organisation.** As the association, I want a GDPR contact, the record of processing
  kept, a breach register and its 72-hour procedure, a procedure for requests (one month), and a
  written agreement with the volunteer host and a copy of the mail host's terms, so that the
  [GDPR checklist](../gdpr-checklist/) is ticked. (G11, outside the code)

## V1.1 — QR codes

Decided on 2026-12-20: one QR code **per piece**, so that each physical piece is identified, not
only its item. A visitor who scans signs in first; a public page waits for sharing (V1.3). The QR
code holds the link, read by the phone's own camera; no scanner inside the site (validated the same
day).

- **US-1.1.1 A code per piece.** As a collectif, I want each piece to have its own short code, so
  that a label names that piece and no other.
    - Eight characters of Crockford's base 32 (no I, L, O, U), printed in two groups « 7K2M 9QXC »;
      given when the piece is created, never changed; existing pieces get one.
    - Typed by hand, lower case, spaces, dashes, O for 0 and I or L for 1 are read correctly.
- **US-1.1.2 Print the labels.** As whoever may change an item, or manages a place, I want a sheet
  of labels to print, so that I can stick a QR code on every piece.
    - « Étiquettes QR » on an item's page (its pieces) and on a place's page (the pieces
      stored there): A4, 3 × 7 labels of 63.5 × 38.1 mm (Avery L7160 and equivalents), each with
      the QR code, the item's name, the piece's label or the item's reference, and the code.
    - « Seulement les exemplaires jamais imprimés » prints the new pieces only; at most 420 labels
      at a time.
    - Printed by the browser, no script; the QR codes stay black on white in the dark theme.
- **US-1.1.3 Scan a piece.** As a member, I want scanning a label to show that piece, so that I know
  which one I hold, where it belongs and in what state.
    - `/q/<code>`: the item, the piece's label, code, serial number, place (name and city, never the
      address), condition, kit, and whether it was retired; links to the item and, for its
      managers, to its pieces.
    - Same rule as the item page: whoever sees the item; 404 otherwise, so a code tells nothing; a
      visitor signs in and comes back to the piece.
- **US-1.1.4 A labelled piece is never lost.** As a collectif, I want a piece whose label I printed
  to keep its identity, so that a sticker never points to nothing or to another piece.
    - Lowering a quantity, removing pieces entered by mistake or spreading pieces by import pick the
      never-printed pieces first; a printed piece that must go is retired, not deleted, and its
      code still answers, saying when it left.

## V1.2 — Shared catalogue

Decided on 2026-12-20: anyone feeds the catalogue by typing a brand and a model on an item;
moderators and admins validate, correct and merge; a model's sheet is simple (no photo).

- **US-1.2.1 A model from a brand and a model.** As a member, I want the item form to suggest the
  brands and models already known, and a new pair to join the catalogue, so that the same equipment
  is named the same way in every collectif.
    - « Marque » and « Modèle » suggest the catalogue as one types (no script); the item keeps its
      own texts.
    - Saving links the item to the model with that brand and model, case, accents and spaces
      ignored; an unknown pair becomes a « proposé » model with the item's category and value. The
      same goes for imports. Clearing the model unlinks the item.
    - The items already in the inventory join the catalogue when it opens.
- **US-1.2.2 A model's sheet.** As a member, I want to see what a model is, so that I know its value
  and its main data without searching elsewhere.
    - Brand, range, model, category, replacement value, power (W), weight (kg), dimensions, a note.
    - `/modeles/<id>` for every validated user: the catalogue names no one. An item's page links its
      model and shows its data, with the model's value when the item has none.
- **US-1.2.3 Validate and correct.** As a moderator, I want to check the proposed models, so that
  the catalogue stays clean.
    - Administration › Catalogue: proposed models first, a search, how many items use each one.
    - Saving a model validates it; a new brand or model name is applied to its items; a name
      another model has is refused, with merging proposed instead.
- **US-1.2.4 Merge duplicates.** As a moderator, I want to merge « Alto TS-212 » into « Alto TS212 »,
  so that one model counts all its items.
    - The duplicate's items move to the model chosen (the closest names first); the duplicate stays
      as an alias, so a later « TS-212 » joins the right model, and its page leads there.
    - Each validation and merge is in the log (IDs only).

## V1.3 — Sharing between collectifs

Decided on 2026-12-20: private by default; three levels for a collectif (members, chosen partner
collectifs, the whole platform) and an override per item; a person decides for their own items;
outsiders see a card without the place ([ADR 0043](../../adr/0043-sharing-beyond-collectifs/)).

- **US-1.3.1 Open a collectif's equipment.** As a responsible of C, I want to choose who sees C's
  equipment beyond its members, so that other collectifs can find what we can lend.
    - « Partage » on C's page: members only (the default), members and chosen partner collectifs,
      or every member of the platform. Responsibles of C or an admin; never a moderator.
- **US-1.3.2 Partner collectifs.** As a responsible of C, I want to pick the collectifs we work
  with, so that only they see our equipment.
    - A list of the active collectifs to tick; « partners » needs at least one. Partnering is one
      way: C's partners see C's equipment, not the other way round.
- **US-1.3.3 Keep one item apart, or a person's items.** As an owner, I want one item to differ
  from the rest, and my own equipment to follow my choice, so that I share only what I mean to.
    - On an item's page, for whoever chooses: like its owner, its owner's people only, or every
      member (a person's item also: only me). In Mon compte, « Mon matériel perso »: only me, my
      collectifs (the default), or every member.
- **US-1.3.4 A shared item's card.** As someone outside the owner's collectifs, I want to see what
  is shared with me and write to its owner, so that we can arrange a loan.
    - Search lists shared items with their city, never their place. The card shows name, photo,
      category, brand, model, condition, quantity, city and owner, « Écrire » and « Signaler »; never
      the place, its notes, the pieces, the QR codes, the kits or the history, which still answer
      404.

### Item page and pieces

Field feedback of 2026-12-20 and 21, from the
[study](../../design/item-and-pieces-pages-study/): the photo was too big, the same facts showed
twice, and managing pieces took four forms on a page apart.

- **US-1.3.5 One page for an item.** As a member, I want an item's photo, facts and pieces on one
  page, each fact once, so that I find them without scrolling or changing page.
    - The photo in a small frame, opened large by a click; changed in « Modifier », with the rest.
    - The pieces by place, with their condition, label and kit; the former pieces page leads there.
    - A contact panel only for those the item does not belong to (its owner's phone, then a message).
- **US-1.3.6 Act on any piece.** As whoever may change the item, I want to move, re-state, label,
  put in a kit or remove any piece, also a labelled one or one in a kit, so that the inventory
  follows what we do.
    - A menu per row, with only what applies; the form opens under the row.
    - A piece leaves its kit to move alone; it may stay where it is. The kit moves as a whole.
    - Accepted for now: a mix moves in several goes; QR labels print for all the pieces or none.
- **US-1.3.7 Act on a scanned piece.** As whoever may change the item, I want to say where a piece
  is, or its condition, right after scanning it, so that I do it in the storage room.

## V1.4 — Availability

[ADR 0044](../../adr/0044-availability-and-outings/). No sentence repeats what the screen shows: a
number, a colour, a date.

- **US-1.4.1 Show when an item is free, or not.** As whoever manages an item's owner (the person;
  the collectif's members and responsibles), I want to turn availability on for an item, so that
  only what I follow claims to be free.
    - Off by default, for every item. Turned on from the item's page, or for several at once
      (US-1.4.3).
    - The change is logged with IDs only.
- **US-1.4.2 Agenda.** As the same people, I want one table of my equipment by day, so that I know
  what is out, for what, and what is left.
    - « Agenda », a third view beside « Liste » and « Grille » on the collectif's page, and in Mon
      matériel for my own items wherever they are; four weeks, then the weeks before or after.
    - One line per item: how many are free each day, blue (all), amber (part) or red (none).
      Underneath, its lots and the pieces outside lots, with what they are out for.
    - Pieces to repair or out of order never count as free.
    - « + Sortie »: a name, two dates (both included, a year at most), lots, a number of pieces
      outside lots. A lot already out, or more pieces than are left, is refused with the reason.
    - An outing is deleted, not edited. A lot expected out cannot be dissolved.
    - Admins and moderators see a collectif's agenda; only admins change it.
- **US-1.4.3 Choose the items followed.** As the same people, I want to tick them in one list under
  the agenda, so that I set them up in one go.
- **US-1.4.4 Free days on the item page.** As anyone who sees an item or its card, I want its free
  days as a month or as bars, so that I know when to ask.
    - A « Disponibilité » block on the page and on the card, only once the owner shows it; never on
      an archived item. This month to 24 months ahead; days gone by have no number.
    - « Mois » or « Barres » (`?vue=`): the same colours as the agenda. Numbers only: outsiders never
      see what an outing is for, nor who noted it.
- **US-1.4.5 Ask with dates.** As the same person, I want to choose dates and a quantity and write
  to the owner with both filled in, so that they answer at once. Accepting comes with booking.
    - Two touches on the month choose a stay, or the « Combien », « Du », « Au » fields. The answer is
      how many pieces are free **over the whole stay**: a lot out on one of the days does not count.
    - When enough are free, « Demander » leads to the message, already written and editable. When
      they are not, the message stays empty.
    - The owner's people get « Noter une sortie » over the same days instead.
- **US-1.4.6 Search with dates, or without.** As a member, I want to add dates to a search when I
  need them, so that I see what is free; without dates the search only says what exists around me,
  as before.
    - Dates hide nothing: every result stays, with « 0 / 7 » (free over the whole stay) and two weeks
      as a thin line, the stay highlighted. « ? » when the owner does not show it.
    - An item opened from there keeps the dates, ready to ask (US-1.4.5).

### Compact phone (before V1.4 closes)

[ADR 0045](../../adr/0045-compact-phone-and-action-menu/), from the phone audit of December 2026.

- **US-1.4.7 See more at once on my phone.** As anyone in a storage room, I want smaller controls
  that I still hit with a thumb, so that I scroll less.
    - Every page: controls look 32 px and are tapped at 44; the agenda has rows of 32 px.
    - Signed in, no footer: the legal pages are at the end of Mon compte.
- **US-1.4.8 Find an object's actions in one place.** As whoever manages an item, a lot, a
  collectif or its members, I want one « ⋯ » with words, so that the page shows the equipment first.
    - Only what I may do, the destructive action last, asked twice.
    - A lot is moved, renamed, emptied and dissolved from it.
- **US-1.4.9 Filter and sort on a phone.** As a member, I want one closed panel of lists above the
  results, so that the choices take no room until I need them.
- **US-1.4.10 Read less.** As anyone, I want a setting to be a name, a value and a button, and the
  same words on every page (« Appartient à », « Lieu »).

## V1.5 — Search

From the [search audit](../search-audit/) of December 2026: 31 of 41 trial searches found nothing.
[ADR 0046](../../adr/0046-word-search-in-postgresql/). Booking is put off (2026-12-22).

- **US-1.5.1 Type as I speak.** As a member, I want « enceintes », « micro shure », « barnum 3x6 » or
  « barnun » to find the item, so that I need not guess how it was written.
    - Every word counts, in any order; plurals, accents, small words and spaces in sizes do not.
    - Read: name, brand, range, model, category, city, owner; and for whoever sees the item, not only its
      card: reference, description, labels, serial numbers, lots and places.
    - A typo is accepted from five letters, only for a word that no item holds; what it finds comes
      under « Proches de votre recherche ».
- **US-1.5.2 Best answer first.** As a member, I want the closest items first, so that I read one
  line instead of a page. A word in the name counts most; a chosen column still sorts.
    - The counts of the categories and cities include the items shared with me.
- **US-1.5.3 Say it my way.** As a member, I want « rallonge » to find an « enrouleur », so that I use
  my own words; as a moderator, I want to edit these synonyms, so that the search speaks our trade.
    - Administration › Catalogue › « Synonymes de la recherche »: one group per line, both ways, or
      « sono : enceinte, ampli » from the first word only. A starting list comes with V1.5.
    - What matches only through a synonym comes after, under « Proches de votre recherche ».
- **US-1.5.4 Never a dead end.** As a member, I want the nearest items when nothing holds all my words,
  and to know when my filters hide the answer, so that I go on searching.
    - « 2 objets sans les filtres » is a link; below, up to twelve
      items that hold the most words, within the filters.
- **US-1.5.5 Narrow to what I need.** As a member, I want to filter by condition and to say how many I
  need, so that I skip what cannot do.
    - The condition is the one an item shows: that of most of its pieces.
    - « Au moins 6 »: fewer pieces, or fewer free over the dates, are hidden; an item whose owner does
      not show its availability stays, with « ? ». Dates alone still hide nothing (US-1.4.6).
    - The counts of the menus follow the words and the other filters; empty choices are not offered.
- **US-1.5.6 Lots and collectifs too.** As a member, I want the lots I manage and the collectifs whose
  name I typed above the items, so that one search is enough.

## V1.6 — Fewer pages, less text

The four choices left open by the interface audit, decided on 2026-12-23
([ADR 0047](../../adr/0047-fewer-pages-no-field-hints/)).

- **US-1.6.1 Read labels only.** As anyone filling a form, I want no explanation around the fields, so
  that I see the fields.
    - No hint under a field nor behind an icon, on any page. One comes back only with the
      maintainer's explicit approval.
- **US-1.6.2 One way out.** As whoever manages an item, I want one « Retirer de l'inventaire… », so that I
  need not know the difference between archiving and deleting.
    - It asks why. Sold or given, lost, broken, other: archived, page and history kept.
    - Below, folded and in red: deleted for good, for an entry made by mistake; a member of the
      collectif asks its responsibles there. Who may do what does not change (US-0.8.9, US-0.8.10).
- **US-1.6.3 What is mine, then what I keep.** As a person, I want « Mon matériel » to list what I own
  wherever it is, then what I keep for others, so that the list and the agenda say the same.
    - Mine with its place; the rest with whose it is, counting only the pieces at my places.
- **US-1.6.4 Start where I search.** As a member, I want to land on Rechercher, so that I do not cross a
  page to do what I came for.
    - `/` leads there; the phone's menu is Rechercher, Mon matériel, Collectifs, Mon compte.
    - Administration shows how many requests and reports wait, and its tabs which.
    - What was added recently is no longer listed (US-0.7.2 ends here).
- **US-1.6.5 Know why my password is refused.** As anyone choosing a password, I want the one
  rule under the field, then an error that says exactly what is wrong, so that I fix it at once.
    - « 12 caractères minimum », the only field hint, approved by the maintainer on 2026-12-23; the
      error takes its place.
    - Too short or too long: how many characters I typed, how many are allowed, how many to change.
    - A confirmation that differs: missing, other capitals, a space too many, or another password.
    - A password too long is refused, never cut in silence.
- **US-1.6.6 Read an error once.** As anyone whose form is refused, I want each error once, under its
  field, so that nothing is said twice.
    - No red box above the form; the page opens on the first field to correct.
- **US-1.6.7 Edit where I read.** As whoever may change an item, I want « Modifier » to turn its page into the
  form, so that I do not leave it ([ADR 0048](../../adr/0048-item-page-is-its-form/)).
    - Each fact becomes a field on its line, the photo included; the rest of the page stays put.
    - How many pieces, where and in which state is changed in Exemplaires only. The serial number shows when
      there is one piece.
    - « * » marks a field to fill in; the button looks greyed until it is, and a click leads to it.
- **US-1.6.8 Add and move pieces in the list.** As whoever may change an item, I want « + Exemplaires » and
  « Tout déplacer » above its list, so that everything about pieces is in one place.
    - Adding asks the place (one I may store in), the condition and how many.
    - Opened while the sheet is being edited, they save it first.
- **US-1.6.9 Add with the same page.** As a validated user, I want the page of a new item to be the item page,
  empty, so that I learn one page.
    - The name is the only field to type; place, owner, category and number are filled in.
    - The photo can be sent at once. A new place or another person's e-mail is asked only when chosen.
    - « Ajouter et continuer » keeps the place, the owner and the category.
- **US-1.6.10 Change the photo on the photo.** As whoever may change an item, I want two buttons in the photo's
  corner, so that nothing is written twice around it.
    - A pencil changes it, a bin removes it; without a photo, a « + » adds one.
    - To be removed, it fades and the bin becomes « Garder »; nothing is deleted before « Enregistrer ».
    - The chosen photo shows at once, before « Enregistrer » ([ADR 0049](../../adr/0049-one-script-photo-preview/)).

## Open points

| Story     | Question                                         | Proposal                                                                     |
|-----------|--------------------------------------------------|------------------------------------------------------------------------------|
| US-1.0.5  | What happens to a leaving person's items?        | decided: given to a collectif only by an explicit choice; the others deleted (2026-12-16) |
| US-0.11.7 | Export format once items have pieces?            | decided: one line per item, place and condition; labels in a column (2026-12-15) |
| US-0.11.5 | Who manages a collectif's kits?                  | as for its items: its members and responsibles                               |
| Booking   | Who books kits for a collectif?                  | decided: any member of the collectif (2026-12-13)                            |
| V1.3      | Can a share let another collectif edit an item?  | decided: no; shares grant seeing or borrowing (2026-12-14)                   |
| V1.2      | How is the models catalogue fed and kept clean?  | decided: anyone proposes by typing; moderators and admins validate and merge (2026-12-20) |
| V1.4      | How early must a kit be requested?               | decided: a notice period per owner (collectif or person), not per kit        |
| US-0.6.3  | Contact when there is no phone?                  | a form that e-mails the owner without revealing their address                |
| US-0.2.4  | Can a rejected account apply again?              | yes                                                                          |
| US-0.2.2  | Link and session duration?                       | link 15 min, single use; session 30 days                                     |
| US-0.5.5  | Archive only, or also hard delete?               | decided: archive until V0.7; final deletion from V0.8 (US-0.8.9, US-0.8.10)  |
| US-0.10.1 | One file per location, or a location column?     | optional location column; otherwise the chosen location                      |
| US-0.10.1 | CSV and Excel, or CSV first?                     | decided: CSV first ([ADR 0026](../../adr/0026-csv-import-export/))           |
| US-0.10.1 | Who imports for a collectif?                     | decided: its responsibles for now; members maybe later                       |
| US-0.10.2 | What is a duplicate row?                         | decided: by reference; same name only warns (ADR 0026)                       |
| US-0.10.3 | Blank cells, archived items, round trip?         | decided: blank keeps; archived not imported unless forced; Identifiant column (ADR 0027) |
| US-0.8.5  | Can a member delete an item, or only archive it? | decided: a member archives, and asks a responsible to delete (US-0.8.10)     |
| US-0.7.11 | Do admins and moderators see every inventory?    | decided: yes, both ([ADR 0025](../../adr/0025-staff-see-every-inventory/))   |
| US-0.8.3  | Could responsibles approve new accounts alone?   | later, maybe: admins and moderators approve accounts for now                 |
