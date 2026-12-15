---
title: Record of processing
description: What personal data AssoMatos processes, why, for whom and how long (GDPR art. 30).
sidebar:
  order: 4
---

The record GDPR art. 30 asks of the controller, drawn from the code on 2026-12-15 (V0.12). It
follows the CNIL's simplified model: one row per processing activity. Values in *italics* are not
decided yet: the [GDPR audit](../gdpr-audit/) lists them.

**Controller**: Collecti'FROG (association), *address and representative to fill in*.
**GDPR contact**: *dedicated address to create*. No DPO is required (CNIL criteria).
**Processors**: the volunteer who hosts the servers (*status to settle*), the Collecti'FROG
Zimbra mail host (e-mails), no other. No transfer outside the EU.

| # | Activity | Purpose | Legal basis | People | Data | Who sees it | Kept |
|---|----------|---------|-------------|--------|------|-------------|------|
| 1 | Accounts | let people sign in and be identified on the platform | contract (terms of use) | members, applicants | name, e-mail, status, role, password hash (scrypt, optional), rejection reason, dates | the person; admins and moderators (review); members of the same collectifs see the name | *until deletion; inactive accounts: to set*; no deletion exists yet |
| 2 | Phone | let members of the same collectifs call about equipment | *consent (optional field, withdrawn by emptying it)* | members who give it | phone | members of the person's collectifs; anyone who may see one of their items | while given |
| 3 | Collectifs and memberships | run collectifs, their members and responsibles | contract | members, responsibles | membership, role, status, who validated, dates; a collectif's contact phone | the collectif's members; admins and moderators | while the collectif exists; *after leaving: to set* |
| 4 | Places | say where equipment is kept | contract | people who keep equipment at home | place name, city, street address, notes | city: whoever sees an item there; address and notes: the place's owner and managers only | while the place exists |
| 5 | Inventory | list, move and lend equipment | contract | owners, members | items and pieces linked to their owner (person or collectif), free texts, serial numbers, condition reports with their author | the owner's collectifs (ADR 0021); staff | while the item exists; archived items kept for their history |
| 6 | Item photos | make equipment recognisable | contract | owners; *people shown on a photo* | the photo (re-encoded, metadata and GPS removed), its author | as the item | until replaced or deleted (files swept within minutes) |
| 7 | Contact between members | write to an item's owner about it | contract | sender, owner | message, sender's name and e-mail, sent by e-mail; only an ID entry in the audit log | the owner (or the collectif's responsibles) | not stored by the app; in the mailboxes |
| 8 | Transactional e-mails | sign-in links, account and membership notices | contract | members, applicants | e-mail address, name, message | the person; admins for new requests | not stored by the app (mail host logs: *to check*) |
| 9 | Audit log | history of items, proof of who did what, abuse handling | legitimate interest (*balance to write*) | every actor | actor ID, action, object ID, payload of IDs and field names (no name, e-mail or phone, ADR 0010) | item history: those who see the item; full log: admins | *forever today; to set* |
| 10 | Sessions and sign-in links | keep people signed in; one-use links | contract | members | session ID, user ID, expiry; SHA-256 of links | nobody | sessions 30 days, links 15 to 30 min; purged hourly |
| 11 | Rate limits | protect against abuse | legitimate interest | anyone using forms | SHA-256 of an address or e-mail, counters | nobody | until the window ends; purged hourly |
| 12 | Imports | turn a spreadsheet into items | contract | the person importing; *anyone named in the file* | the uploaded rows, as typed | the person importing | 1 hour, purged |
| 13 | Deletion requests | a member asks responsibles to delete an item | contract | members | item ID, requester, date | the collectif's responsibles | until decided |
| 14 | Cookies | session; light or dark theme | strictly necessary (exempt from consent, *theme: to confirm*) | visitors, members | session cookie (30 days), theme cookie (1 year) | nobody | 30 days; 1 year |
| 15 | Backups and server logs | restore after an incident | legitimate interest | everyone | copies of 1 to 14; ingress logs with IP addresses (*infrastructure, not in this repository*) | the host | *to set* |

## Security measures in place

- HTTPS (HSTS when the public URL is https), CSP without scripts, nosniff, no framing.
- Passwords hashed with scrypt; one-use sign-in links stored as hashes; sessions server-side.
- Deny by default: every action checked on the server, a permissions matrix tested in CI.
- Exact addresses only for their owner (`redactLocation`); inventories only within collectifs.
- Rate limits on sign-in, sign-up, contact, export, import and photo upload.
- Audit log holds IDs only (ADR 0010).
- Photos re-encoded without metadata; files served through signed, short-lived URLs (ADR 0041).
