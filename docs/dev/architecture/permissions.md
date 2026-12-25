---
title: Permissions
description: Who can do what. Every rule is checked on the server and has a test.
sidebar:
  order: 3
---

**Moderator** means: an active account an admin named on `/admin/equipe` (`users.role`,
US-0.8.1). An admin is never treated as a moderator. A moderator never acts on an admin or
another moderator: not on their account (disable, re-enable), nor on their responsible role, nor on
the items they personally own (archive as abusive, delete). A moderator sees every inventory like an admin
([ADR 0025](../../adr/0025-staff-see-every-inventory/)), without any manager right.

**Platform admin** means: the account's e-mail is listed in `PLATFORM_ADMIN_EMAILS`. The variable
is read once at startup (`loadConfig()`), and every request checks the signed-in e-mail against
that list (`context.currentUser.isAdmin`). A listed e-mail becomes an active account at its first
sign-in, without approval. Adding or removing an e-mail takes effect when the app restarts, which
is how a changed environment variable reaches a container anyway; from then on, a removed e-mail
loses the rights at its next request. The list is never stored in the database.
An admin may also be **named in the app** (`users.role = 'admin'`, US-0.10.7,
[ADR 0028](../../adr/0028-admins-named-in-the-app/)), with the same rights; "Platform admin" below
means both. Nobody changes their own role, and a listed admin is never removed from the app.

Each row is a function in `app/permissions.ts`, tested in `app/permissions.test.ts`; controllers
call it before acting and answer 403 otherwise. `app/permissions.matrix.test.ts` then plays every
implemented row through the real router for nine actors (listed admin, named admin, moderator, responsible of C,
responsible of another collectif, member of C, validated user, pending user, visitor) and checks the effect happened or not:
each verb of a row ("create, edit, delete"), and each "if …" branch of the responsible and
member and validated-user columns, is a separate case. A new row, verb or branch needs a new matrix entry.

Import and export of a collectif are for its responsibles for now; members may come later
(ADR 0027). An import in progress (`/import/:importId/…`) is seen, changed and ended by its author
only, and only while they may still import into its location; anyone else gets the same 404 as
for an expired or unknown import.

Visibility ([ADR 0021](../../adr/0021-inventory-within-collectifs/), superseded by
[ADR 0043](../../adr/0043-sharing-beyond-collectifs/)), from V0.7: an item is seen only by the
people who keep it; from V1.3 its owner may also show it to partner collectifs or the whole
platform, as a card (see below). "A person of C" is a responsible of
C, and from V0.8 a member too; a user who belongs to several collectifs gets the union of their
rows. Every listing (search, Mon matériel, collectif page, person page, history, export) filters with
the same rule as `canSeeItem`, in SQL; a page for an item or a person one may not see answers 404,
not 403, so that its existence does not leak. `itemScopeOf(actor)` gives the listings the same
rule, and `app/data/items.visibility.test.ts` checks both sides agree on every branch. Admins and
moderators see everything ([ADR 0025](../../adr/0025-staff-see-every-inventory/)).

Everything is denied unless a row below allows it. Pending, rejected, disabled and deleted users
can only see their status page, the pages open to visitors (legal texts, the public report form)
and sign out; pending and rejected ones may also sign in again and choose a password (ADR 0029).

| Action                                                    | Platform admin                   | Moderator                           | Responsible of C                                      | Member of C                                           | Validated user               |
|-----------------------------------------------------------|----------------------------------|-------------------------------------|-------------------------------------------------------|-------------------------------------------------------|------------------------------|
| Approve or reject an account                              | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Add, rename, reorder, delete an unused category           | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Disable an account                                        | yes                              | yes, except an admin or a moderator | no                                                    | no                                                    | no                           |
| Re-enable a disabled account                              | yes, except a listed admin       | yes, except an admin or a moderator | no                                                    | no                                                    | no                           |
| Name or remove a moderator or an admin                    | except self or a listed admin    | no                                  | no                                                    | no                                                    | no                           |
| Edit own profile (name, phone)                            | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Download own data (US-1.0.4)                              | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Delete own account (US-1.0.5)                             | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Choose the interface theme (a cookie on this device)      | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Request a new collectif                                   | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Approve or reject a collectif                             | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Ask to join C                                             | yes                              | yes                                 | —                                                     | —                                                     | yes                          |
| Request to become responsible of C                        | —                                | yes                                 | —                                                     | no (asks C's responsibles)                            | if not a person of C         |
| Approve, reject or remove a responsible of C              | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Accept, reject or remove a member of C                    | no                               | no                                  | yes                                                   | no                                                    | no                           |
| Make a member of C responsible, remove a responsible of C | yes                              | yes                                 | yes                                                   | no                                                    | no                           |
| Leave C                                                   | —                                | —                                   | yes, unless the last responsible                      | yes                                                   | —                            |
| Edit C's profile, its name included                       | yes                              | yes                                 | yes                                                   | no                                                    | no                           |
| Create, edit, delete C's locations                        | yes                              | no                                  | yes                                                   | no                                                    | no                           |
| Create, edit, delete own personal locations               | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Add an item to a location                                 | yes                              | if own location                     | if C's location                                       | if C's location or own location                       | if own location              |
| Edit, move, archive an item                               | yes                              | if owner, or in own location        | if in C's location or owned by C                      | if owned by C, or owner, or in own location           | if owner, or in own location |
| Move an item to a location                                | yes                              | if own location                     | if C's location                                       | if C's location or own location                       | if own location              |
| Add pieces to an item                                     | yes                              | if owner, or in own location        | if in C's location or owned by C                      | if owned by C, or owner, or in own location           | if owner, or in own location |
| Move, re-state, label or remove some of an item's pieces  | yes                              | if owner, or in own location        | if in C's location or owned by C                      | if owned by C, or owner, or in own location           | if owner, or in own location |
| Add, replace or remove an item's photo                    | yes                              | if owner, or in own location        | if in C's location or owned by C                      | if owned by C, or owner, or in own location           | if owner, or in own location |
| Edit, move or archive an archived item                    | no                               | no                                  | no                                                    | no                                                    | no                           |
| Create, fill, move, rename or dissolve C's kit            | yes                              | no                                  | yes                                                   | yes                                                   | no                           |
| Create, fill, move, rename or dissolve own kit            | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| See C's kit                                               | yes                              | yes                                 | yes                                                   | yes                                                   | no                           |
| Show when an item is free, or stop (US-1.4.1)             | yes                              | if owner                            | if owned by C, or owner                               | if owned by C, or owner                               | if owner                     |
| Note or remove an outing of C's equipment (US-1.4.2)      | yes                              | no                                  | yes                                                   | yes                                                   | no                           |
| Choose which of C's items show their availability         | yes                              | no                                  | yes                                                   | yes                                                   | no                           |
| See an item's free days (US-1.4.4)                        | yes                              | yes                                 | if they see the item or its card                      | if they see the item or its card                       | if they see the item or its card |
| See C's agenda, with what each outing is for              | yes                              | yes                                 | yes                                                   | yes                                                   | no                           |
| Keep the agenda of own equipment                          | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Give or change an item's reference                        | yes                              | if owner                            | if owned by C, or owner                               | if owned by C, or owner                               | if owner                     |
| Choose who sees C's equipment (US-1.3.1, US-1.3.2)        | yes                              | no                                  | yes                                                   | no                                                    | no                           |
| Choose who sees one item (US-1.3.3)                       | yes                              | if owner                            | if owned by C, or owner                               | if owner                                              | if owner                     |
| See a shared item's card (US-1.3.4)                       | full page instead                | full page instead                   | if shared with C or public                            | if shared with C or public                            | if public, or shared with their collectif |
| See a model of the shared catalogue (US-1.2.2)            | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Edit the search's synonyms (US-1.5.3)                     | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Validate, correct or merge a catalogue model              | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| See a piece from its QR code (US-1.1.3)                   | yes                              | yes                                 | if they see the item                                  | if they see the item                                  | if they see the item         |
| Print an item's QR labels (US-1.1.2)                      | yes                              | if owner                            | if owned by C or stored in C                          | if owned by C, or owner                               | if owner                     |
| Print the QR labels of a place's pieces                   | yes                              | own places                          | C's places, own places                                | own places                                            | own places                   |
| Report an item or its photo (US-1.0.8)                    | yes                              | yes                                 | if they see it                                        | if they see it                                        | if they see it               |
| Report a content through the public form                  | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| Review reports                                            | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Hide, show or remove a reported photo                     | yes                              | yes, except an admin or a moderator | no                                                    | no                                                    | no                           |
| Archive an abusive item (owner e-mailed)                  | yes                              | yes                                 | no                                                    | no                                                    | no                           |
| Delete an item (final)                                    | yes                              | yes                                 | if owned by C, or owner                               | if owner                                              | if owner                     |
| Ask to delete an item of C                                | no                               | no                                  | no                                                    | yes                                                   | no                           |
| Accept or reject a request to delete an item of C         | no                               | no                                  | yes                                                   | no                                                    | no                           |
| See the collectifs directory (name, city, text)           | yes                              | yes                                 | yes                                                   | yes                                                   | yes                          |
| See C's equipment, locations and people                   | yes                              | yes                                 | yes                                                   | yes                                                   | no                           |
| See an item, its owner, the city of its location          | yes                              | yes                                 | if owned by C or by a person of C, or in C's location | if owned by C or by a person of C, or in C's location | if owner, or in own location |
| See a person's page and phone                             | yes                              | yes                                 | if the person belongs to C                            | if the person belongs to C                            | if it is their own           |
| See a location (name, city)                               | yes                              | yes                                 | if C's location, or it stores an item seen            | if C's location, or it stores an item seen            | if own, or stores one seen   |
| See a location's full address                             | yes                              | if own location                     | if C's location                                       | if C's location or own location                       | if own location              |
| Import a file into a location                             | any collectif's location, or own | if own location                     | if C's location or own location                       | if own location                                       | if own location              |
| Export an owner's equipment (CSV)                         | any collectif's, or own          | own only                            | C's, or own                                           | own only                                              | own only                     |

Pieces are added or moved only to a location the person may store items in (`canStoreItemsIn`), besides
changing their item.

Nobody but an admin gives themselves a collectif: a moderator never approves their own request to
become responsible or their own collectif, never names themselves as a replacement, and never
promotes themselves in a collectif they belong to (`canMakeResponsibleByPlatform`,
`canApproveCollectif`, `canPromoteToResponsible`; security review of V0.8).

When an admin or a moderator deletes an item that is neither theirs nor their collectif's
(`deletesAsPlatform`), they give a reason, e-mailed to the owner (each responsible apart for a
collectif) and stored nowhere, as for the moderation archive.

A collectif always keeps one active responsible **with an active account**: a disabled responsible
does not count, and disabling the only one tells the staff which collectifs need another. Decisions
on a membership row carry the state they expect in their `UPDATE`, so two at once cannot both apply.

A collectif always keeps one active responsible: removing the role from the last one, or the last
one leaving, is refused until another member is named (checked in the transaction, rows locked
`FOR UPDATE`). A removed responsible stays a member of the collectif (US-0.8.6).

An admin can never disable their own account, nor the account of another admin listed in
`PLATFORM_ADMIN_EMAILS` (one admin must not lock the others out; remove them from the list instead).
An admin named in the app may be disabled by another admin, never by a moderator. A location's notes follow the full-address rule
(they often hold access codes): `redactLocation()` blanks both before rendering.

Rules from ADR 0009: the owner of an item stored in a collectif's location may edit it without
being responsible of that collectif; to put an item in a location, you must manage that location
or, from V0.8, belong to its collectif (US-0.8.5). A member of C keeps C's own equipment; the items
others deposited in C's locations, C's locations, its members and its profile stay with its
responsibles.

An item's reference (US-0.10.3) is unique in its owner's namespace, so only the owner sets it: the
person, a person of the owning collectif, or an admin. A responsible who deposits or edits someone
else's item leaves it as it is; the refusal comes before the uniqueness check, so it never tells
which references that person uses.

What "edit, move, archive" covers: whoever may edit an item may change **every** property of it
(name, category, quantity, condition, value, description…), archive it, and move it to **any**
location they manage. So a responsible of C may change the condition of a person's item deposited
in C's location, or move it to another of C's locations or to their own home; the person stays the
owner, and still sees and edits the item. Only the owner never changes.

Pieces (US-0.11.3 to US-0.11.6) follow their item, whether in bulk, labelled or in a kit, from the
item's page or from a piece's QR page (`/q/<code>`, moves and conditions only). Two more checks:
the destination must be a place the person may store in, and whatever touches a kit (putting a
piece in, taking it out, moving the kit) is for those who manage its owner's kits. So a responsible
who may change a person's deposit does not touch that person's kits.

An item's photo (US-0.12.1, ADR 0041) follows the item: whoever may change the item adds, replaces
or removes it; whoever may see the item sees it. The page that shows the item signs the photo's
URL for one to two hours, so the photo route itself checks the signature only, with no session and
no query; a URL copied elsewhere works until it expires.

Sharing (US-1.3, [ADR 0043](../../adr/0043-sharing-beyond-collectifs/)): an item's effective
visibility is its own `visibility`, else its owner's `default_visibility` (`collectifs` by default:
nothing is shared until chosen). A person's `private` items leave their co-members' sight (only the
places that keep them still show them). `public`, or a whole inventory shared with a collectif
(`shares`), opens a **card** to the others: `canSeeSharedItem`, never `canSeeItem`, so the place,
its notes, the pieces, the QR code, the kits and the history stay closed. When the item shows its
availability, the card gives the number of free pieces per day (`canSeeFreeDays`), never what an
outing is for. An item set to
`collectifs` stays with its owner's people whatever the owner shares. A collectif's sharing is
chosen by its responsibles or an admin, never a moderator; a person's items by the person.

The shared catalogue (US-1.2): typing a brand and a model on an item links it to a model, created
« proposed » when new; the catalogue holds no personal data, so every validated user reads a
model's sheet. Admins and moderators validate, correct (a renamed model renames its items) and
merge (the duplicate's items move; its name stays as an alias).

QR labels (US-1.1, ADR 0042): every piece has a code, and `/q/<code>` shows the piece to whoever
sees its item, with the item page's 404 otherwise; a visitor signs in first. Printing a sheet
follows changing the item (or managing the place, for a place's sheet), because a printed piece is
never deleted to lower a quantity: it is retired and its code keeps answering.

Reports (US-1.0.8): whoever sees an item may report it or its photo from its page; anyone, signed in
or not, may use the public form « Signaler un contenu », which names no item (visitors and pending
accounts included: it is the only way in for someone who sees themselves on a photo shared
elsewhere). Admins and moderators decide in Administration › Signalements. A hidden photo is shown
to the staff only, and left out of every list; URLs signed before it was hidden still work until
they expire (two hours at most), since the photo route reads no database. A moderator never hides
or removes the photo of an admin's or another moderator's own item, as for the moderation archive.


Deleting one's account (US-1.0.5) is always one's own, and waits while one's places keep another
owner's equipment or one is the only active responsible of an active collectif: the page says what
to settle, or to write to the GDPR contact, who ends the erasure within a month. An item is given to
the collectif that keeps it only when the person ticks it; everything else of theirs is deleted.
