---
title: GDPR audit (V1.0)
description: What the app already does, what GDPR still asks, and the features V1.0 needs.
sidebar:
  order: 5
---

Audit of V0.13 against the GDPR rules base (`.ia/sources/rgpd/regles.md`, built from CNIL sources
read on 2026-12-15 by the GDPR expert agent, `.ia/agents/expert-rgpd.md`). Rules are cited by
their key (R5.4). It feeds the [GDPR checklist](../gdpr-checklist/) and the V1.0 user stories;
the [record of processing](../gdpr-register/) lists the data.

Not legal advice: the points under « Lawyer » need someone qualified.

## Already compliant

| Rule | What the app does |
|------|-------------------|
| Minimisation by default (R1.10, R7.3) | others see a place's city only; inventories within collectifs (ADR 0021). *But* a place's name (« Chez Paul ») is never hidden, a collectif's members see its places' addresses and notes, admins see every address |
| Photos (R6.1) | re-encoded, every metadata field and GPS removed (ADR 0041) |
| Passwords (R12.2, R12.3, R12.8) | 12 characters minimum, scrypt with salt, tries limited per address; sign-up and sign-in never reveal whether an account exists |
| Reset links (R12.14) | single use, 30 minutes, stored as hashes; the « account approved » link that sets a first password lasts 7 days (to justify or shorten) |
| Cookies (R8.1 to R8.3, R8.7) | two cookies only, both exempt: session (HttpOnly, Secure over https) and theme; no tracker, no third-party script, fonts self-hosted |
| Audit log (R5.6) | IDs only, never a name, e-mail or phone (ADR 0010) |
| TLS (R12.9) | HSTS when the public URL is https; no credential in a URL; no Referer leaves the site |
| Rectification (R4.5) | name and phone editable from Mon compte; the e-mail address cannot be changed (partial) |
| No transfer outside the EU (R16) | self-hosted in France; *mail host, photo bucket and backups to confirm*; the user guide (GitHub Pages) and the source link (github.com) send the reader's IP to GitHub when clicked: say so, or host the guide |
| No DPIA needed (R15.1, R15.2) | no listed processing, no sensitive data; to redo with booking (R15.3) |

## Gaps

| # | Gap | Rule | Severity |
|---|-----|------|----------|
| G1 | Legal notice page is empty | R9.1 | blocking |
| G2 | No privacy policy; nothing told at sign-up | R3.2, R3.3, R3.5, R3.6 | blocking |
| G3 | No terms of use (content rules, minimum age, suspension, reporting) | R10.2, R14.4 | blocking |
| G4 | Nobody can delete their account; nothing is ever purged | R4.6, R5.1, R5.3 | blocking |
| G5 | No copy of one's data (access, portability) | R4.4, R4.8, R4.12 | blocking |
| G6 | No retention set: inactive accounts, audit log, rejected requests, backups | R5.1, R5.4, R5.5, R5.8 | blocking |
| G7 | No way to report a photo or a content (right to one's image, illicit content) | R6.3, R6.4, R4.10 | important |
| G8 | Sign-ins are not logged; no « last sign-ins » for the person | R12.10 | important |
| G9 | Phone shown without an explicit choice (a hint only) | R2.8, R7.4 | important |
| G10 | No multi-factor sign-in for admins | R12.6 | recommended |
| G12 | Item history shows who moved what, when and where to everyone who sees the item: tracking of people, absent from the record | R1.9, R7.5 | important |
| G13 | A person's page shows their phone and whole personal inventory to every co-member of a collectif | R7.4, R7.5 | important |
| G14 | Staff (admins, moderators) see every inventory and admins every address, with no trace of what they consult | R12.10, R12.13 | important |
| G15 | Plain `smtp://` accepted in production: sign-in links and private messages could go unencrypted | R12.9 | important |
| G16 | A collectif's contact phone (often a responsible's mobile) is shown to anyone who sees its items, without a choice | R2.8, R7.4 | important |
| G17 | Free texts about people (descriptions, notes, condition reports with their author, place notes, refusal reasons) kept with no rule and no duration | R6.6, R5.1 | medium |
| G18 | `/compte/supprimer` promises an erasure no code performs, in 2 to 3 months | R3.1 (fairness), R4.13 | blocking |
| G19 | Rate-limit keys are unsalted SHA-256: an e-mail or IPv4 can be found again (pseudonymised, not anonymous) | R12.12 | low |
| G20 | Without SMTP outside production, whole e-mails (sign-in links included) go to the log | R12.16 | low |
| G11 | Organisation: GDPR contact, record kept, breach register and 72-hour procedure, rights procedure (one month), written terms with the volunteer host and the mail host, authorities' requests | R1.5, R3.7, R4.1, R11.3, R11.6, R12.13, R13.2, R13.6, R1.12 | blocking (outside the code) |

## Features to build, and where they go

| Feature | Closes | Where in the app |
|---------|--------|------------------|
| **Legal notice** filled in | G1 | `/mentions-legales` (exists, empty); link in the footer of every page |
| **Privacy policy** (who, why, basis, who sees what, how long, rights, CNIL complaint, cookies) | G2 | new page `/confidentialite`; footer, sign-up form, Mon compte |
| **Terms of use** (service, content rules, photos of people, minimum age, suspension, reporting) | G3 | new page `/conditions`; sign-up says « En créant un compte, vous acceptez… » |
| **Notice at sign-up**: three lines (who, why, rights) and the two links | G2 | under the sign-up form |
| **Delete my account**: export proposed first; access cut at once; each item stored at a collectif goes to it **only if the person says so** (a gift, item by item or all at once), the others are deleted with their photos and the person's places; data purged **within a month** (GDPR art. 12.3, 17, R4.13); IDs left in the log are anonymised once the account is gone | G4 | `/compte/supprimer` (exists; it promises « 2 à 3 mois », to correct) |
| **Download my data** (JSON: profile, memberships, own places with address, items and pieces, photos, own actions, sign-ins, the phone choice; others' data masked, never another owner's address) | G5 | Mon compte › « Mes données » |
| **Automatic purges**: inactive accounts warned then deleted, security log entries, rejected requests, deleted accounts after 3 months | G4, G6 | no screen: the hourly maintenance job (`app/maintenance.ts`) |
| **Report a content**: a link under a photo and on an item page, read by moderators, who can hide the photo while they look | G7 | item page; moderators' queue in Admin |
| **GDPR contact open to all** (someone on a photo may have no account): an address in the policy and the legal notice, answered within a month | G7, G11 | legal notice and privacy policy |
| **Sign-in log** kept 12 months, last sign-ins shown | G8 | Mon compte › « Connexions récentes » |
| **Phone shared by choice**: an explicit « Partager mon téléphone » | G9 | Mon compte, phone row |
| **Admin second factor** (TOTP) | G10 | Mon compte, admins only; can follow V1.0 |

Outside the code (G11), for Collecti'FROG: name a GDPR contact with a dedicated address, keep the
record up to date, a breach register and its procedure, a procedure to answer requests within a
month, a written agreement with the volunteer host (art. 28.3, R11.6) and a copy of the mail
host's terms (R11.4).

## Design traps found by the counter-audit

- **Deleting an account cannot work today**: items, kits and bookings refer to their owner with
  `ON DELETE RESTRICT`, and pieces of others stored at the person's places block the cascade of
  their places. Deletion must first move others' pieces, settle the person's items (given or
  deleted), hand over a collectif whose last responsible leaves, then remove the person.
- **The audit log is also the item history**: a 12-month security log and « history while the item
  exists » are the same table. Sign-ins go to a table of their own; item entries follow their item.
- **Nobody's last activity is known**: sessions are purged and there is no `last_signed_in_at`, so
  inactive accounts cannot be found. The sign-in log (G8) comes before the inactivity purge (G6).
- **Hiding a reported photo needs a column** in `item_photos` (a migration).
- **The phone switch must cover the collectif's contact phone too** (G16).
- « Download my data » filters the log (other people's IDs, others' places) and includes the
  condition reports the person wrote and the refusal reasons about them.

## Corrections from the expert's review

- **Erasure within a month**, not 3 months (art. 12.3 and 17; CNIL page on erasure, R4.13).
- **No silent archive** of a deleted person's items: archiving needs a purpose and a duration
  (R5.2); they are deleted, unless given to a collectif.
- **Giving items to a collectif is property law, not GDPR**: a deleted account does not hand over
  what the person owns, and terms of use cannot replace a clear wish to give. So: an explicit
  choice, item by item or all at once, never by default; the decision of 2026-12-15 (« items
  stored at a collectif go to it ») needs that consent (R10.3, lawyer).
- Host duties for user content (LCEN, decree 2021-1362, DSA) may require keeping some data after
  an account is deleted: to check with a lawyer before setting the purges (R6.8).

## Decisions (2026-12-16)

The maintainer accepted the proposals:

1. **Legal identity**: taken from Collecti'FROG's own legal notice (collecti-frog.fr, read on
   2026-12-16): Collecti'Frog, association loi 1901, registered office in Chartres-de-Bretagne,
   RNA W353025361, published in the Journal officiel on 2025-08-12; contact
   contact@collecti-frog.fr; publication director: its president; hosted privately by a named
   volunteer, as on that site. The same wording goes on AssoMatos's legal notice (R9.3, R9.4: still
   for a lawyer).
2. **Items of a deleted account**: given to a collectif only by an explicit choice, the others
   deleted; data purged within a month (R4.13).
3. **Retention**:
   - inactive accounts deleted after 2 years, warned a month before (R5.4);
   - refusal reasons 6 months;
   - sign-in log 12 months (R5.5);
   - item history while the item exists;
   - deleted accounts purged within a month;
   - backups rotated over 30 days, a restore replaying the deletions since (R5.8);
   - still to set, with the V1.0 stories: reports and moderation decisions, never validated
     sign-up requests (R5.7).
4. **Phone**: an explicit « Partager mon téléphone » switch, off by default, for a person's phone
   and a collectif's contact phone (R2.8).
5. **Minimum age 15**, said in the terms; at sign-up a required box « J'ai 15 ans ou plus », no
   birth date asked (minimisation, R14.3, R14.4); an account found to belong to someone younger is
   deleted.
6. **Admin second factor**: after V1.0 (V1.0.x); sign-in links already go by e-mail.

## Final review of the texts (2026-12-19)

The expert read every page and e-mail a person sees, against what the platform does (base: R3.8,
R3.9, R4.17, R4.18 added; R5.4, R6.8, R9.3 updated). Done in the code:

- **Blocking, fixed**: backups are no longer announced as running, only as planned (B1); keeping a
  reported content needs a reason, e-mailed to the reporter with the ways to contest, CNIL included
  (B2, GDPR art. 12.4); directives after death (B3, loi Informatique et Libertés art. 48); breach
  notice « si possible sous 72 heures » (B4).
- **Fixed**: inactive accounts an obstacle blocks are listed in Administration › Comptes and the
  texts say the team contacts the person (C1); moderators named as recipients of sign-up requests,
  never-validated requests deleted after 6 months (C2); password optional, account data listed in
  full (C3); right to object set apart, legitimate interests named (C4); reports, rate limits and a
  collectif's phone described (C5 to C7); staff named for shared phones (C8); what stays after a
  deletion, 12 months at most (C9); « Mes données » no longer says « everything », last activity
  added (C10); moderation e-mails give a way to contest, through the contact address since e-mails
  come from a no-reply one (C11); terms on members, leaving and moderation (C12); a notice under
  the public report form (C13); people without an account; the policy's own changes.
- **Open, not code**, needed before V1.0 because the policy promises them:
  1. a written agreement with the volunteer host (art. 28.3 or 29, lawyer);
  2. a breach register, even empty, and a written 72-hour procedure (art. 33.5);
  3. a named person who reads the contact address and answers within a month;
  4. checks: the mail provider and its subprocessors stay in the EU and keep no copy of contact
     messages; the web server keeps no access log with IP addresses (or the policy names it);
  5. ~~the association's phone in the legal notice~~: done, a member's mobile (2026-12-20).
- **Open, lawyer**: whether the DSA applies to a free service with no advertising (point of contact,
  report form fields, acknowledgement of receipt); the volunteer host's personal details in the
  legal notice (R9.4).

## Review of sharing and the catalogue (2026-12-21)

The expert reviewed the V1.2 and V1.3 texts (base: R1.13, R1.14, R2.15, R5.15, R7.6 added). Fixed:
the person is told, when choosing « Tous les membres », that their name, photos and city go with
each item, in search too (blocking); the policy names the new recipients and the catalogue, and
says a phone never appears on a card (a collectif's phone was shared for a narrower audience);
the place's name stays inside, only the city goes out; the contact form says the sender's name and
e-mail reach the owner or each responsible; the terms describe sharing and warn about photos; the
home page announces the change until 2027-02-28, as the policy promises; account deletion unlinks
the models the person added; « Mes données » adds the sharing choice and the models added; the
record of processing gets a catalogue row and the sharing recipients. Checked in the code: no
phone on a card or a page linked from it, no free text copied into seeded models, no count of
owners on a model's sheet, no search by a person's name. Open, lawyer: whether a responsible who
sets a collectif's audience becomes a joint controller (CJUE C-210/16; low stake, Collecti'FROG
stays sole controller for now).

## Lawyer

From the rules base: status of collectifs (R1.11) and of the volunteer host (R11.6), exact LCEN
wording after the SREN law (R9.3), host duties for user content (R6.5), legal basis of the phone
and of the log (R2.8, R2.9), what is kept after an account is deleted (R5.3).
