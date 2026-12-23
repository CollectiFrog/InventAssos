---
title: Data model
description: Entities, key fields and database constraints.
sidebar:
  order: 2
---

Ownership and storage are separate (ADR 0009): an item has one owner, a collectif **or** a user;
each of its pieces (`item_units`, V0.11) always sits in one location, itself owned by a collectif
**or** a user. From V0.11 every owner
is an **actor** (ADR 0040): a person and a collectif share one ID space, and `owner_id` points to
`actors`; the data modules split it back by kind for the permission rules.

```mermaid
erDiagram
  actors ||--o| users : "is"
  actors ||--o| collectifs : "is"
  users ||--o{ collectif_members : "belongs"
  collectifs ||--o{ collectif_members : "has"
  actors ||--o{ locations : "owns"
  actors ||--o{ items : "owns"
  items ||--o{ item_units : "has"
  locations ||--o{ item_units : "stores"
  kits ||--o{ item_units : "groups"
  locations ||--o{ kits : "stores"
  categories ||--o{ items : "classifies"
```

| Table            | Key fields                                                                                                                                                                                                             | Constraints                                                                                                                                                                                                   |
|------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `actors`         | id, kind, default_visibility, notice_period | kind ∈ person, collectif; one per account and per collectif, same ID (ADR 0040); visibility and notice period unused until V1.3 and V1.4; `default_visibility` in use from V1.3: who sees the owner's items (`collectifs` by default) |
| `users`          | id, kind, email, name, phone (optional), phone_shared_at (null: not shown; the date is the proof of consent, US-1.0.3), status, role, password_hash (optional, scrypt), rejection_reason, last_active_at (last sign-in, US-1.0.6), inactivity_warned_at, created_at, updated_at, deleted_at | (id, kind) → actors, created and deleted with its actor; email unique and lower-case; status ∈ pending, active, rejected, disabled, deleted; role ∈ member, moderator (V0.8), admin (named in the app, V0.10.x; `PLATFORM_ADMIN_EMAILS` adds the listed ones, read on every request, never stored) |
| `collectifs`     | id, kind, name, slug, city, description, contact_phone (optional), contact_phone_shared_at (null: not shown, US-1.0.3), status, requested_by, validated_by, validated_at, rejection_reason | (id, kind) → actors, created and deleted with its actor; slug unique among pending and active collectifs (a rejected request frees it); status ∈ pending, active, rejected |
| `collectif_members` | user_id, collectif_id, role, status, requested_at, validated_by, validated_at                                                                                                                                          | (user_id, collectif_id) primary key; role ∈ member, responsible; status ∈ pending, active, rejected, removed; an active collectif keeps ≥ 1 active responsible (checked in the removal transaction, rows locked `FOR UPDATE`)|
| `locations`      | id, name, city, address, notes, owner_id | owner_id → actors, deleted with it; name unique per owner, compared with `inv_fold` (US-0.11.1) |
| `categories`     | id (text key), name (French), position | seeded by migration 0007 (sound, lighting, video, structure, scenery, power, cabling, other); from V0.7 managed by admins; `name` unique; a category used by an item cannot be deleted (move its items first) |
| `items`          | id, name, description, category_id, brand, model, ref, replacement_value, owner_id, shows_availability, archived_at, archive_reason, created_by, created_at, updated_at, visibility | owner_id → actors, `RESTRICT`; archive_reason ∈ sold, lost, broken, other, moderated, set iff archived_at; ref (≤ 60 chars, stored NFC, no C0/DEL/C1 control character) unique per owner with `inv_fold`, archived items included (US-0.10.3). Quantity, location, condition and serial number are read from its pieces: count, most common location and condition, the single piece's serial; `inv_fold(name)` has a trigram index (`pg_trgm`) `visibility` (V1.3, ADR 0043): null follows the owner's `default_visibility`; `private`, `collectifs` or `public` overrides it ; `shows_availability` false until the owner turns it on (US-1.4.1) |
| `item_units`     | id, item_id, owner_id, label, serial_number, location_id, condition, kit_id, notes, acquired_at, retired_at, retire_reason, code, labelled_at, created_at, updated_at | one row per physical piece (US-0.11.1); (item_id, owner_id) → items; location required, `RESTRICT`; condition ∈ new, good, worn, repair, broken or null; label unique per owner with `inv_fold`; serial unique per item; a piece in a kit sits where the kit sits ((kit_id, location_id) → kits, `ON UPDATE CASCADE`); retired with a reason ∈ sold, lost, broken, other, never deleted once it has a history; at most 9,999 per item `code`: eight characters of Crockford's base 32, unique, from `inv_piece_code()` (US-1.1.1, ADR 0042); `labelled_at`: first time its QR label was printed, after which it is retired rather than deleted (US-1.1.4) |
| `kits`           | id, owner_id, label, location_id, lendable, notes, retired_at, created_at, updated_at | « lots » in the UI: a named set of pieces of one owner, possibly of several items; label unique per owner with `inv_fold`; lendable from a later version |
| `condition_reports` | id, item_id, unit_id, booking_id, condition, quantity, note, reported_by, reported_at | a dated condition with its author: one labelled piece (`unit_id`, quantity 1) or a number of unlabelled pieces of an item |
| `models`         | id, category_id, brand, product_line, model, replacement_value, specs, status, merged_into, created_by, validated_by, validated_at, updated_at | the shared catalogue; brand + model unique with `inv_fold`; status ∈ proposed, validated, merged; `items.model_id` → models, `SET NULL`; created empty in V0.11, how it is fed is an open point From V1.2 (US-1.2): items are linked by their brand + model (`syncItemModels`), an unknown pair becomes `proposed`; staff validate (`validated_by`) and merge (`merged_into`, the merged row kept as an alias); `specs` holds `powerW`, `weightKg`, `dimensions`, `note` |
| `item_photos`    | id, item_id, position, storage_key, width, height, bytes, created_by, hidden_at | V0.12; one per item (unique item_id); the file is in MinIO (ADR 0041), key `items/<item>/<photo>`; a replaced or deleted photo's key goes to `storage_garbage` (trigger) |
| `reports`        | id, item_id, target, reason, note, page, contact, reported_by, status, decided_by, decided_at, created_at | US-1.0.8; target ∈ item, photo, other (public form: `page` describes it, `contact` is an optional e-mail); reason ∈ image, personal_data, illegal, other; status ∈ open, removed, kept, `decided_at` set with the decision; item_id `SET NULL` when the item is deleted; deleted 12 months after the decision |
| `storage_garbage` | storage_key, queued_at | files left to delete from the object store |
| `shares`         | id, owner_id, item_id, grantee_id, access, expires_at, created_by | V1.3 in use (ADR 0043): a whole inventory shared with a partner collectif, access `see`; per-item shares and `borrow` wait for booking (a later version); V1.3; a whole inventory (owner_id) xor one item; access ∈ see, borrow (never edit); not to oneself |
| `bookings`       | id, owner_id, requester_id, requested_by, period, purpose, status, decided_*, cancelled_*, checked_out_at, returned_at | an outing its owner notes is a row already accepted, with no requester, its name in `purpose` and its author in `decided_by` (V1.4, ADR 0044), deleted 12 months after its end; requests from a later version; one owner per booking; status ∈ requested, accepted, refused, cancelled, out, returned, each with its dates |
| `booking_kits`   | booking_id, owner_id, kit_id, period, status | the kits lent; period and status copied from the booking by an `ON UPDATE CASCADE` key; exclusion (`btree_gist`): one kit is never accepted or out twice over overlapping periods; trigger: not retired and, for a request, lendable and asked within the owner's notice period |
| `booking_items`  | booking_id, owner_id, item_id, quantity, period, status | V1.4 (ADR 0044): pieces outside lots taken by count (1 to 9,999); period and status copied as in `booking_kits`; gone with the item, or when it changes owner |
| `booking_kit_units` | booking_id, kit_id, unit_id, returned_at | the pieces that left at check-out, ticked at return |
| `sessions`       | id, user_id, data (jsonb), expires_at, created_at                                                                                                                                                                      | signed-in sessions only (visitors' stay in the cookie); user_id → users, deleted with the user; expired rows purged hourly (ADR 0017)                                                                         |
| `sign_in_tokens` | token_hash, user_id, purpose, expires_at, used_at, created_at                                                                                                                                                          | only the SHA-256 of the token is stored; single use; purpose ∈ sign_in (15 min), password_reset (30 min)                                                                                                      |
| `sign_ins`       | id, user_id, method, at | one row per sign-in (US-1.0.7); method ∈ link, password; kept 12 months; the person sees their latest five on Mon compte |
| `rate_limits`    | key_hash, hits, reset_at                                                                                                                                                                                               | key_hash is a SHA-256 of an HMAC of the limited key, keyed with a server secret (no address stored, US-1.0.9); purged hourly once reset_at passed (ADR 0018)                                                                                                   |
| `item_deletion_requests` | item_id, requested_by, requested_at                                                                                                                                                                                    | one open request per item (item_id primary key); deleted with the item (US-0.8.10)                                                                                                                            |
| `imports`                | id, created_by, location_id, file_name, header, rows, row_count, column_mapping, value_mapping, forced_rows, created_at, expires_at                                                                                    | one per author (a new file replaces it); ≤ 2,000 rows; lives one hour, purged hourly; deleted with its author or location (ADR 0026)                                                                          |
| `import_templates`       | id, owner_id, column_map, value_map, updated_by, updated_at | one per owner (collectif xor person); the choices validated last, merged, at most 100 titles and 300 values per kind (ADR 0027)                                                                               |
| `audit_log`      | id, actor_id, action, entity, entity_id, payload (jsonb), at                                                                                                                                                           | append only; IDs only, no personal data (ADR 0010)                                                                                                                                                            |

`audit_log` actions so far: `account.approved|rejected|disabled|enabled`,
`user.moderator_named|moderator_removed`, `collectif.approved|rejected|updated`,
`member.requested|approved|rejected|removed|left`, `responsible.named`,
`responsible.approved|rejected|removed`, `location.created|updated|deleted`,
`item.created|updated|moved|archived|contacted|deleted|deletion_requested|deletion_rejected`. `photo.added|replaced|removed` (entity `item`, no payload) record an item's photo changes. `report.created` (entity `report`; payload: target, reason, item ID) and `report.decided` (payload: decision) record reports, with no note or contact; `photo.hidden` and `photo.shown` (entity `item`) a photo hidden during a report, `photo.removed` with `moderated: true` one removed after it (US-1.0.8). `collectif.sharing_changed` (payload: level, number of partners), `item.visibility_changed` and `user.visibility_changed` (payload: level) record sharing choices (US-1.3). `item.availability_changed` (payload: shown), `availability.changed` (entity `actor`, payload: the count), `outing.created` and `outing.deleted` (entity `booking`, never the outing's name) record the agenda (US-1.4). `model.validated` and `model.merged` (entity `model`; payload of a merge: the target and how many items moved) record the catalogue's curation (US-1.2.3, US-1.2.4). `synonyms.changed` (entity `platform`, payload: the count) records a change of the search's synonyms (US-1.5.3). `retention.applied` (no actor, entity `platform`, payload: counts only) records each hourly run that removed something (US-1.0.6); an account it deletes gets `account.deleted` with no actor and `retention: true`. `staff.viewed` (entity `item`, `collectif` or `location`, no payload) records an admin or moderator opening a page they could not open without that role (US-1.0.7). `account.data_exported` and `account.deleted` (entity `user`; the latter with the counts given and deleted) and `item.given` (entity `item`, payload: the collectif) record the rights of US-1.0.4 and US-1.0.5; a deleted account keeps its row, status `deleted`, named « Compte supprimé », with no e-mail, phone or password. `inventory.exported` (entity `collectif` or `user`, payload: the item count) records each CSV
export. `import.confirmed` (entity `import`, payload: owner, location and counts) records each
import; the items it creates, updates or moves carry `importId` in their own entries. A
deleted item's entries stay in the log (IDs only, ADR 0010); its page and history are gone. Entries are kept 12 months, except an existing item's history (`itemHistoryActions`), kept with the item; a deleted account's ID is removed from history lines older than 12 months (US-1.0.6). Payloads hold IDs, enum values and field names
only; `readHistory()` resolves names at display time. The item page shows an allow-list
(`itemHistoryActions`): `item.contacted` stays in the log for admins and is never displayed.

Added later:

| Version | Change                                                                                                                                         |
|---------|------------------------------------------------------------------------------------------------------------------------------------------------|
| V0.11   | the [target data model](../data-model-target/): actors, pieces, kits, condition reports; empty tables for photos, sharing, booking (ADR 0040) |
| V0.12   | photos in `item_photos`, files in a private MinIO bucket ([ADR 0041](../../adr/0041-item-photos-in-minio/))                         |
| V1.3    | `items.visibility`; `actors.default_visibility` and `shares` in use (ADR 0043) |
| V1.5    | `search_fold()`, how the search writes a text; an index on every piece of an item; `search_synonyms` (position, terms, one_way), one row per line of the moderators' page (ADR 0046) |
| V1.4    | `items.shows_availability`, `booking_items`, `local_days()`; `bookings` and `booking_kits` in use (ADR 0044) |
| V1.2    | the catalogue in use: items linked to `models`, seeded from their brand and model; `models.validated_by`, `validated_at`, `updated_at` |
| V1.1    | `item_units.code` and `labelled_at`, QR labels per piece (ADR 0042)                                                                          |
| V1.0    | `reports`, `item_photos.hidden_at` (US-1.0.8); `sign_ins`, `users.last_active_at` and `inactivity_warned_at` (US-1.0.6, US-1.0.7)                                                          |
| V1.3    | sharing tables (defaults per collectif, circles, per-item overrides); until then visibility derives from membership (ADR 0021)                 |

References are compared as `inv_fold` does: case and the accents of its list are ignored (`É`,
`é` and `e` collide), other characters stay distinct (`ø` and `o`, `ß` and `ss`, a no-break space
and a space). Values are normalised to NFC before they are stored or compared, so an accent typed
as one character or as a letter plus a combining mark is the same. A lookup by reference must
spell out `ref is not null`, as `refTaken` does: `inv_fold(null)` is `''`, and the partial unique
indexes are only used with that predicate.

"Exactly one" rules are written as `CHECK (num_nonnulls(a, b) = 1)` in the migration, not only in
code.
