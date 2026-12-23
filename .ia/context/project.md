# Project context

## What and why

Volunteer associations doing scenography, sound, lighting and events each keep a private, more or
less complete inventory of their equipment. AssoMatos (repository `InventAssos`) is a web platform where each association
(a *collectif*) keeps its inventory with its members and responsibles: what it owns, where it is
stored, who holds it. An inventory is seen only inside its collectifs unless its owner shares it
with partner collectifs or the whole platform, as a card without the place
([ADR 0043](../../docs/adr/0043-sharing-beyond-collectifs.md)); sharing with other collectifs, so
they can arrange a loan, rental or swap directly with the owner, comes with fine-grained
visibility. Open source (MIT), self-hosted.

## Users

| Actor            | Situation                                                                      |
|------------------|--------------------------------------------------------------------------------|
| Visitor          | not signed in; can sign up and read the legal pages                            |
| Pending user     | signed up, waiting for platform-admin approval                                 |
| Validated user   | sees their collectifs' inventory, manages their own locations and equipment    |
| Collectif member | validated user who keeps a collectif's equipment (from V0.8)                   |
| Responsible      | validated user who manages one or more collectifs, their locations and members |
| Moderator        | handles the approval queue and moderation; named by an admin (from V0.8)       |
| Platform admin   | everything a moderator does, names admins and moderators; env list or in app   |

## Languages

| Scope                             | Language |
|-----------------------------------|----------|
| Code, comments, commits, dev docs | English  |
| User interface, user docs         | French   |

## Stack

- Remix 3 for UI and server, Node ≥ 24.3: [ADR 0006](../../docs/adr/0006-remix-3-full-stack.md).
- One responsive interface, rules in `docs/dev/architecture/ui.md`: [ADR 0019](../../docs/adr/0019-interface-conventions.md).
- PostgreSQL: [ADR 0007](../../docs/adr/0007-postgresql.md).
- Accounts managed by the app, sign-in by e-mail link or optional password: [ADR 0029](../../docs/adr/0029-password-sign-in.md).
- Photos from V0.11, once storage and backups are re-architected (MinIO or another store). E-mail through the Collecti'FROG Zimbra SMTP (`noreply@collecti-frog.fr`).

## Deployment

- Container image: `ghcr.io/collectifrog/inventassos:X.Y.Z`, built on each `vX.Y.Z` tag.
- Manifests: in Tristan's infra repository; the cluster pulls the image from GHCR. Tag updated by
  hand until Argo CD is ready ([ADR 0005](../../docs/adr/0005-deployment.md)).
- Production URL: `assomatos.collecti-frog.fr` (first release v0.10.0), published by Collecti'FROG, hosted by Tristan
  (legal host) on servers maintained by TFGL (informal group, no legal entity).

## Boundaries

- Availability from V1.4 is off by default, item by item (ADR 0044). No bookings before V1.6: users
  write to the owner, or call them.
- Sharing from V1.3 is a card only (ADR 0043): outsiders never see the place, the pieces or the
  history; every validated user sees the collectifs directory (name, city, description).
- No exact address shown to others: only the city of a location.
- Passwords are optional and stored as scrypt hashes only; no SSO before V1.0.

## Glossary

| Term           | Meaning                                                                                                               |
|----------------|-----------------------------------------------------------------------------------------------------------------------|
| Collectif      | an association registered on the platform                                                                             |
| Responsible    | user allowed to manage a collectif, its locations and its equipment                                                   |
| Location       | a place where equipment is stored, owned by a collectif or by a person                                                |
| Item           | one piece of equipment, or a batch of identical ones (`quantity` ≥ 1)                                                 |
| Owner          | the collectif or the person an item belongs to; may differ from the location                                          |
| Platform admin | listed in `PLATFORM_ADMIN_EMAILS` or named in the app ([ADR 0028](../../docs/adr/0028-admins-named-in-the-app.md))    |
| Moderator      | approves accounts and collectifs, moderates content (from V0.8)                                                       |
| Member         | of a collectif: keeps its equipment, approved by its responsibles (from V0.8)                                         |
