---
title: Record of processing
description: What personal data AssoMatos processes, why, for whom and how long (GDPR art. 30).
sidebar:
  order: 4
---

The record GDPR art. 30 asks of the controller, drawn from the code on 2026-12-15 (V0.12), updated on 2026-12-21 (V1.3). It
follows the CNIL's simplified model: one row per processing activity. Values in *italics* are not
decided yet: the [GDPR audit](../gdpr-audit/) lists them.

**Controller**: Collecti'FROG (association), *address and representative to fill in*.
**GDPR contact**: *dedicated address to create*. No DPO is required (CNIL criteria).
**Processors**: the volunteer who hosts the servers (*status to settle*), the Collecti'FROG
Zimbra mail host (e-mails), the photo bucket (MinIO, same host). No transfer outside the EU; the
user guide (GitHub Pages) and the source link (github.com) are links the reader chooses to follow.

| # | Activity | Purpose | Legal basis | People | Data | Who sees it | Kept |
|---|----------|---------|-------------|--------|------|-------------|------|
| 1 | Accounts | let people sign in and be identified on the platform | contract (terms of use) | members, applicants | name, e-mail, status, role, password hash (scrypt, optional), rejection reason, dates | the person; admins and moderators (review); members of the same collectifs see the name; every account sees the name on the cards of personal items the person opens to the platform (V1.3) | until the person deletes it (erased at once); without a sign-in for 24 months, deleted after an e-mail a month before, or, if an obstacle blocks it, listed for the staff to contact the person; a request never validated, 6 months |
| 2 | Phone | let members of the same collectifs call about equipment | consent: shown only once the person switches sharing on, the date kept as proof (US-1.0.3) | members who give it | phone, date sharing started | members of the person's collectifs (on their page and their items), only while shared; never on a card shown outside their collectifs | while given |
| 2b | Collectif contact phone | reach a collectif about its equipment | consent of the responsible who shares it (often their own mobile), date kept | responsibles | phone, date sharing started | the collectif's members; admins and moderators; never on a card shown outside the collectif | while given |
| 3 | Collectifs and memberships | run collectifs, their members and responsibles | contract | members, responsibles | membership, role, status, who validated, dates; a collectif's contact phone | the collectif's members; admins and moderators | while the collectif exists; *after leaving: to set* |
| 4 | Places | say where equipment is kept | contract | people who keep equipment at home | place name, city, street address, notes (door codes) | city: whoever sees an item there, outsiders included on a shared card; place name: those who see the item within its collectifs; address and notes: the owner, the collectif's members for its places, admins | while the place exists |
| 5 | Inventory and its history | list, move and lend equipment; show who did what to it | contract; sharing: contract, the owner asks for it (art. 25.2: never opened without their act) | owners, members | items and pieces linked to their owner, free texts, serial numbers, condition reports with their author; the history of moves and changes with their authors; sharing level chosen by a responsible or an admin (collectif items) or by the person (own items), default members only / own collectifs, changes logged with IDs and level; card: name, photo, category, brand, model, condition, quantity, city, owner name (a person's name for own items opened to the platform), listed in search | the owner's collectifs (ADR 0021), history included; staff see every inventory; from V1.3, what the owner shares: a card (no place, pieces or history) for partner collectifs' members or every account (ADR 0043); a person's private items leave their co-members' sight | while the item exists; archived items kept for their history |
| 5b | Outings (agenda) | say when equipment is free | contract | the owner's people; *anyone named in an outing's name* | name of the outing (free text, the form advises against names of people), dates, lots and numbers of pieces, who noted it | the owner's people (the person; the collectif's members and responsibles); admins and moderators for collectifs | 12 months after the outing ends; `decided_by` unlinked when the account is deleted, a person's own outings deleted with it |
| 6 | Item photos | make equipment recognisable | contract | owners; *people shown on a photo* | the photo (re-encoded, metadata and GPS removed), its author | as the item | until replaced or deleted (files swept within minutes) |
| 7 | Contact between members | write to an item's owner about it | contract | any account writing about an item it sees or that is shared with it; the owner, or each responsible of the owning collectif | message, sender's name and e-mail, sent by e-mail; only an ID entry in the audit log | the owner, or each responsible of the owning collectif | not stored by the app; in the mailboxes |
| 8 | Transactional e-mails | sign-in links, account and membership notices | contract | members, applicants | e-mail address, name, message | the person; admins for new requests | not stored by the app (mail host logs: *to check*) |
| 9 | Audit log | history of items, proof of who did what, abuse handling | legitimate interest (*balance to write*) | every actor | actor ID, action, object ID, payload of IDs and field names (no name, e-mail or phone, ADR 0010) | item history: those who see the item; full log: admins | 12 months; an existing item's history as long as the item (a deleted account's ID leaves it after 12 months) |
| 10 | Sessions and sign-in links | keep people signed in; one-use links | contract | members | session ID, user ID, expiry, CSRF token, flash messages (may name other people); SHA-256 of links | nobody | sessions 30 days; links 15 to 30 min, 24 hours for the first password; purged hourly |
| 10b | Sign-in log | show a person their recent sign-ins; spot an account used by someone else; date the last activity for the inactivity purge | legitimate interest (security) | members | user ID, method (link or password), date; no IP address | the person (latest five); admins | 12 months |
| 11 | Rate limits | protect against abuse | legitimate interest | anyone using forms | SHA-256 of an HMAC of the IP address or e-mail, keyed with a server secret (pseudonymised), counters | nobody | until the window ends; purged hourly |
| 12 | Imports | turn a spreadsheet into items | contract | the person importing; *anyone named in the file* | the uploaded rows, as typed; the owner's saved column and value choices, with who saved them | the person importing | rows 1 hour, purged; saved choices: a collectif's reason 6 months after the decision; a person's, with the never-validated request, 6 months |
| 12b | Refusals | tell a person or a collectif why their request is refused | contract | applicants | free-text reason, e-mailed | the person; admins | *no limit today* |
| 12c | Reports | remove quickly a photo of someone, personal data or an illegal content (US-1.0.8) | legitimate interest | the person who reports (member, or anyone through the public form); the owner of the content; *anyone shown or named in it* | target, reason, free note, reporter's ID or optional e-mail, decision, who decided, dates; audit entries hold IDs only | admins and moderators; the reporter is never shown to the owner | open until decided (answered within a month); 12 months after the decision |
| 13 | Deletion requests | a member asks responsibles to delete an item | contract | members | item ID, requester, date | the collectif's responsibles | until decided |
| 14 | Cookies | session; light or dark theme | strictly necessary (exempt from consent, *theme: to confirm*) | visitors, members | session cookie (30 days), theme cookie (1 year) | nobody | 30 days; 1 year |
| 15 | Backups and server logs | restore after an incident | legitimate interest | everyone | copies of 1 to 14; ingress logs with IP addresses (*infrastructure, not in this repository*) | the host | *to set* |
| 16 | Catalogue of models | describe equipment with shared sheets; moderate the catalogue | contract (sheet); `created_by` for moderation | members | brand, model, range, category, value, power, weight, dimensions, note; creator's account ID | sheet: every account, names no one; creator: admins and moderators | model: while useful; `created_by`: unlinked when the account is deleted (the audit log keeps the ID 12 months) |

## Security measures in place

- HTTPS (HSTS when the public URL is https), CSP without scripts, nosniff, no framing.
- Passwords hashed with scrypt; one-use sign-in links stored as hashes; sessions server-side.
- Deny by default: every action checked on the server, a permissions matrix tested in CI.
- Exact addresses only for their owner (`redactLocation`); inventories only within collectifs.
- Rate limits on sign-in, sign-up, contact, export, import and photo upload.
- Audit log holds IDs only (ADR 0010); staff consultations outside their own reach are logged (`staff.viewed`).
- Production e-mail goes over TLS only: `smtps://`, or `smtp://` with `requireTLS=true`.
- Photos re-encoded without metadata; files served through signed, short-lived URLs (ADR 0041).
