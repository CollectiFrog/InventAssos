---
title: Target data model (proposal)
description: The v2 architecture completed with today's features, one row per piece, kits that are stored and lent together, a computed bulk, item photos, sized for 100,000 items.
sidebar:
  order: 6
---

Status: **proposed** ([ADR 0040](../../adr/0040-target-data-model/)). Base: the v2 proposal
(`.ia/sources/data-model-v2-proposal.sql`), taken as the target architecture; completed with what
the app does today (migrations 0001 to 0020), fixed after its [audit](../data-model-v2-audit/),
and reworked so that every piece of equipment can carry its own label. Nothing here is applied:
`data-model.md` describes the database as it is.

## Item, piece, kit, bulk

| Word in the UI | What it is                                                 | Example                                        | In the database                   |
|----------------|------------------------------------------------------------|------------------------------------------------|-----------------------------------|
| Objet          | what an owner has, described once                          | LED strip 1 m                                  | `items`                           |
| Exemplaire     | each physical piece, labelled or not                       | STRIP-07; one of 200 XLR cables                | `item_units`, one row per piece   |
| Lot            | a named set of pieces, stored, moved and lent together     | LOT-A "red case": STRIP-01 to 08 + 10 XLR; STRIP-09 alone, a kit of one | `kits`              |
| Vrac           | the unlabelled pieces, counted                             | 190 XLR at the storage room, good condition    | view `item_stock`                 |

Why one row per piece rather than a stored quantity (the v2's lot): a label can be given to any
piece without a second model; stock, bulk and kit contents are all counts of one table, so they
cannot disagree; history attaches to a row that never splits or merges. Cost measured on 100,000
pieces: an item's bulk by place and condition in 0.1 ms, 400 items in 2 ms. A quantity change picks
rows (`pick_units`: unlabelled, not out on a booking, outside kits first); "200" in an import
creates 200 rows.

## Tables

| Table                    | v2 name             | Origin       | What changes from the v2                                                                         |
|--------------------------|---------------------|--------------|--------------------------------------------------------------------------------------------------|
| `actors`                 | `acteur`            | v2           | text + check values; replaces the `collectif_id ⊕ user_id` pairs; no `created_at` (the subtype's); `notice_period`: how early the owner wants kit requests |
| `users`                  | `personne`          | v2 + today   | `status`, `role`, `password_hash`, `phone`, `deleted_at` instead of `compte_valide`; `is_platform_admin` dropped (written, never used for a decision) |
| `collectifs`             | `collectif`         | v2 + today   | approval life cycle, description, contact phone; city required; slug unique unless rejected     |
| `collectif_members`      | `membre`            | v2 + today   | `status` (requests), roles member and responsible, `requested_at`/`validated_at`                |
| `locations`              | `lieu`              | v2 + today   | city required, notes, name unique per owner with `inv_fold`                                      |
| `categories`             | enum `categorie`    | today        | admin-managed table kept (E2); `parent_id` dropped (never set, never read)                       |
| `models`                 | `modele`            | v2           | the shared catalogue: brand, `product_line` (« gamme »), model, data sheet (`specs`), never copied into items; identity brand + model with `inv_fold`; a trigram index lets the add form find a model before creating one; curation open |
| `items`                  | `objet`             | v2 + today   | archive and reason, free brand and model, `ref` with `inv_fold`, `unique (id, owner_id)`; no stock column; lending settings moved to kits; no `fiche` (the description covers it; an override of the model's sheet comes with a story) |
| `item_units`             | `lot`, reworked     | v2           | one row per piece; optional label (unique per owner) and serial; purchase date (`acquired_at`, asked when adding an item); location required, `RESTRICT`; retired, not deleted |
| `kits`                   | —                   | added        | "lot" in the UI and the unit of lending; one name (`label`, « LOT-A valise rouge »); its pieces sit where it sits (composite key, `ON UPDATE CASCADE`); may mix items; `lendable` |
| `item_deletion_requests` | —                   | today        | unchanged                                                                                        |
| `item_photos`            | —                   | added (V0.11) | one photo per item for now (unique `item_id`, dropped to allow several); the file in a private MinIO bucket ([ADR 0041](../../adr/0041-item-photos-in-minio/)) |
| `storage_garbage`        | —                   | added (V0.11) | object-store keys to delete, queued by a trigger when a photo is replaced or its item deleted    |
| `shares`                 | `partage`           | v2           | rights `see` and `borrow` (the v2's `editer` dropped); `created_by`, no self share |
| `bookings`               | `reservation`       | v2           | one `owner_id`, requester set null, `cancelled_by/at`, `checked_out_at`, `returned_at` (S6, S7, E5) |
| `booking_kits`           | `reservation_ligne` | v2, reworked | the kits a booking lends; period and status copied and kept in step by the foreign key, so an exclusion constraint forbids two accepted bookings of a kit that overlap |
| `booking_kit_units`      | —                   | added        | the content of each kit recorded at check-out; a piece not returned keeps `returned_at` empty    |
| `condition_reports`      | `constat`           | v2           | one labelled piece or n anonymous pieces of an item; pieces are retired, never deleted, so history survives (S2) |
| `sessions`, `sign_in_tokens`, `rate_limits`, `audit_log` | — | today | unchanged                                                                                     |
| `imports`                | —                   | today        | unchanged; the import plan creates pieces                                                        |
| `import_templates`       | —                   | today        | `owner_id` instead of `collectif_id ⊕ user_id`                                                   |

## Rules the database keeps

- **Visibility.** `visible_items(user)` is the SQL scope of `canSeeItem`, one indexed branch per
  rule (its cost follows what the reader may see, not the inventory's size): staff; mine or my
  collectifs'; a co-member's own item in `collectifs` visibility (the default); one of its pieces in
  a location I keep; `public` (any active account, V1.1); a share to me or my collectifs, not
  expired (V1.1). Inactive accounts see nothing.
- **Stock.** A piece always has a location; a piece in a kit sits where the kit sits, and
  `move_kit` moves the whole content. Anonymous pieces are handled by number (`move_units`,
  `report_units`, `remove_units`), labelled ones one by one (`report_unit`, plain updates). A sold,
  lost or broken piece is retired and keeps its history; a typo (`'error'`) is deleted.
- **Bookings.** What is lent is a kit; lending one piece means a kit of one (`kit_of_one`).
  `requested → accepted | refused | cancelled`, `accepted → out → returned`, `accepted → cancelled`
  keeping the decision. Requests may overlap; acceptance is exclusive: an exclusion constraint on
  `(kit_id, period)` refuses a second accepted or out booking of the same kit over overlapping dates.
  PostgreSQL enforces it under concurrency at every isolation level (tested). A kit that is not
  lendable, retired, or asked for within its owner's notice period is refused. At check-out
  (`check_out_booking`) the content of each kit is recorded in `booking_kit_units` and frozen until
  return: nothing enters or leaves the kit, the kit does not move. `return_booking` closes the
  booking and lists the missing pieces (`missing_after_return`). A booked kit holding a piece to
  repair is shown in `booked_kit_warnings`, never blocked.

## Verification

On PostgreSQL 16: the script below loads; 50 labelled strips, 200 anonymous XLR and a kit holding
both behave as described (kit moved with its content, a kit piece cannot move alone, anonymous
pieces moved, reported, deleted as a typo or retired as lost, labels unique per owner). Bookings:
LOT-A and a kit of one lent from 10 to 13 April; an overlapping request accepted second is refused;
a kit that is not lendable, or asked within its owner's 7-day notice, is refused; a kit of another owner
cannot join the booking; the borrower search lists the kits holding an item with their next free
date; a piece reported broken shows a warning; while out the kit's content and place are frozen
and anonymous picks never take its pieces; a missing piece shows after return; cancelling keeps the
decision; a location with pieces cannot be deleted. Two concurrent acceptances of the same kit:
one refused in READ COMMITTED, REPEATABLE READ and SERIALIZABLE. Parts 1 to 3 of the migration below applied on
migrations 0001 to 0020 with sample data (`quantity_mismatch = 0`). Production data not checked.

## Sized for 100,000 items

Target: about 100,000 items, 1,000 people, 200 collectifs. The schema was filled at that scale on
PostgreSQL 16 (300,000 pieces, 10,200 kits, 61,200 bookings, 50,000 reports: 244 MB) and the
queries behind each page were timed:

| Query                                                        | Time          |
|--------------------------------------------------------------|---------------|
| Visibility, member of 3 collectifs (2,250 items visible)      | 570 → 12 ms   |
| First page sorted by name, member / admin (100,000 items)     | 13 ms / 31 ms |
| Search "lyre 12", admin                                       | 133 → 1 ms    |
| Search "con", member                                          | 35 ms         |
| Collectif page: 50 items with their piece counts              | 2 ms          |
| Item page: bulk by place and condition                        | 0.4 ms        |
| Lendable kits holding an item, free or not                    | 0.6 ms        |
| Kit free? next free date?                                     | 1.8 ms        |
| Accept a request (exclusion check)                            | 0.1 ms        |
| Warnings for every booked kit                                 | 67 ms         |

Two changes came from it. `visible_items` tested every rule on every item (570 ms for a member);
it now unions one indexed branch per rule, and returns the same items as before for the 400 people
compared (public and private items, item and inventory shares, an expired share, a disabled
account). Name search uses a trigram index on `inv_fold(name)` (`pg_trgm`). Listings still page
(keyset on the sort key): no page loads a whole inventory.

Photos (ADR 0041): about 250 KB per item for both sizes, 25 GB at 100,000 photos, in MinIO next to
the app; pages render signed app URLs, so thumbnails cost no database query.

## Path from today

All in **V0.11**, one release (decided on 2026-12-13, ADR 0040): one migration moves the database
to this model, and the app moves with it, without dual writing.

| Release | Change |
|---------|--------|
| V0.11   | the migration below; tables for photos, sharing and booking created empty |
| V0.12   | photos (ADR 0041): no migration |
| V1.1    | sharing: no migration |
| V1.3–V1.4 | availability and booking of kits: no migration |

Before deploying V0.11: count duplicate location names per owner (`inv_fold(trim(name))`, the new
unique index would refuse them), take a backup, rehearse the migration on a copy of production.
Rolling back means restoring that backup with the V0.10 image: the migration cannot keep V0.10
running, which ADR 0013 otherwise asks (exception recorded in ADR 0040).

The migration, in order (parts 1 to 3 tested on migrations 0001 to 0020 with sample data; the
creation of the remaining tables, functions and views is the schema below, not yet assembled into
one file: its proof will be a schema dump equal to this page's):

Part 1, actors:

```sql
-- Phase 1 (release N): actors and lots, old columns kept and written by the app
create table actors (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  default_visibility text not null default 'collectifs',
  notice_period interval not null default '0 days',
  constraint actors_kind_ck check (kind in ('person', 'collectif')),
  constraint actors_visibility_ck check (default_visibility in ('private', 'collectifs', 'public')),
  constraint actors_id_kind_uq unique (id, kind)
);
insert into actors (id, kind) select id, 'person' from users;
insert into actors (id, kind) select id, 'collectif' from collectifs;

alter table users add column kind text not null default 'person'
  constraint users_kind_ck check (kind = 'person');
alter table users add constraint users_actor_fk foreign key (id, kind) references actors (id, kind) on delete cascade;
alter table collectifs add column kind text not null default 'collectif'
  constraint collectifs_kind_ck check (kind = 'collectif');
alter table collectifs add constraint collectifs_actor_fk foreign key (id, kind) references actors (id, kind) on delete cascade;

alter table locations add column owner_id uuid references actors (id) on delete cascade;
update locations set owner_id = coalesce(collectif_id, user_id);
alter table locations alter column owner_id set not null;

alter table items add column owner_id uuid references actors (id) on delete restrict;
update items set owner_id = coalesce(owner_collectif_id, owner_user_id);
alter table items alter column owner_id set not null;
alter table items add constraint items_id_owner_uq unique (id, owner_id);
create index items_owner_idx on items (owner_id);

alter table import_templates add column owner_id uuid references actors (id) on delete cascade;
update import_templates set owner_id = coalesce(collectif_id, user_id);
alter table import_templates alter column owner_id set not null;
```

Part 2, pieces and kits (a serial number goes to the piece when the item is a single unit, else
to every piece's notes; an archived item's pieces are retired):

```sql
-- Phase 1 (release N), after the actors part: kits and pieces, one row per unit of each item
create table kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references actors (id) on delete restrict,
  label text not null,
  location_id uuid not null references locations (id) on delete restrict,
  lendable boolean not null default false,
  notes text,
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kits_label_ck check (label = btrim(label) and length(label) between 1 and 60),
  constraint kits_id_owner_uq unique (id, owner_id),
  constraint kits_id_location_uq unique (id, location_id)
);
create unique index kits_label_uq on kits (owner_id, inv_fold(label));

create table item_units (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null,
  owner_id uuid not null,
  label text,
  serial_number text,
  location_id uuid not null references locations (id) on delete restrict,
  condition text,
  kit_id uuid,
  notes text,
  acquired_at date,
  retired_at timestamptz,
  retire_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint item_units_item_fk foreign key (item_id, owner_id) references items (id, owner_id) on delete cascade,
  constraint item_units_kit_owner_fk foreign key (kit_id, owner_id) references kits (id, owner_id),
  constraint item_units_kit_place_fk foreign key (kit_id, location_id) references kits (id, location_id) on update cascade,
  constraint item_units_id_item_uq unique (id, item_id),
  constraint item_units_condition_ck check (condition in ('new', 'good', 'worn', 'repair', 'broken')),
  constraint item_units_label_ck check (label is null or (label = btrim(label) and length(label) between 1 and 60 and label !~ '[\u0001-\u001f\u007f-\u009f]')),
  constraint item_units_retire_ck check ((retired_at is null and retire_reason is null)
    or (retired_at is not null and retire_reason in ('sold', 'lost', 'broken', 'other')))
);
create unique index item_units_label_uq on item_units (owner_id, inv_fold(label)) where label is not null;
create unique index item_units_serial_uq on item_units (item_id, serial_number) where serial_number is not null;
create index item_units_item_idx on item_units (item_id, location_id, condition) where retired_at is null;
create index item_units_location_idx on item_units (location_id);

-- One piece per unit. A serial number goes to the piece when the item is a
-- single unit, else to every piece's notes. Archived items keep their pieces
-- retired, so their history stays whole.
insert into item_units (item_id, owner_id, serial_number, location_id, condition, notes, retired_at, retire_reason, created_at)
select i.id, i.owner_id,
       case when i.quantity = 1 then i.serial_number end,
       i.location_id, i.condition,
       case when i.quantity > 1 and i.serial_number is not null then 'N° de série : ' || i.serial_number end,
       i.archived_at,
       case when i.archived_at is not null then
         case when i.archive_reason in ('sold', 'lost', 'broken') then i.archive_reason else 'other' end end,
       i.created_at
from items i, generate_series(1, i.quantity);

-- Proof
select count(*) as quantity_mismatch from items i
 where quantity <> (select count(*) from item_units u where u.item_id = i.id);
```

Part 3, old columns and dead columns dropped:

```sql
-- Part 3: the old columns go
create unique index locations_name_uq on locations (owner_id, inv_fold(trim(name)));
alter table locations drop column collectif_id, drop column user_id;
create unique index items_ref_uq on items (owner_id, inv_fold(ref)) where ref is not null;
alter table items drop column owner_collectif_id, drop column owner_user_id;   -- drops items_ref_*_uq too
alter table import_templates drop column collectif_id, drop column user_id;
alter table import_templates add constraint import_templates_owner_uq unique (owner_id);
-- Dead columns today: never read (is_platform_admin is only compared with itself), never set (parent_id)
alter table users drop column is_platform_admin;
alter table categories drop column parent_id;
alter table items drop column quantity, drop column location_id, drop column condition, drop column serial_number;
```

## Decisions and questions

Decided on 2026-12-13: the whole migration in V0.11; stock, lending and visibility rules that must
be atomic or filter listings live in SQL functions, called from one data module per entity; any
member of a collectif may book kits for it; one photo per item for now (`item_photos` keeps a
unique key on `item_id`: allowing several means dropping it).

Decided on 2026-12-14: shares grant `see` or `borrow`, no `edit`; the catalogue (`models`) stays,
with a range (`product_line`) and a search index, its curation to define; the purchase date stays on
pieces and is asked when adding an item; the notice period is the owner's (`actors`), not each
kit's; a kit has one name (`label`).

Open: how the catalogue is fed and kept free of duplicates (proposed, validated, merged: by whom);
display views kept in SQL or moved to the data modules.

Decided by default: English names, `users` and `collectifs` keep theirs; `text` + `check`, no
`citext`, `btree_gist` only for the booking exclusion; a nullable condition means "not stated"; "lot" in the UI is a kit, which
may mix items and is what is lent (a piece alone becomes a kit of one, leaving its kit); a kit's
content is recorded at check-out and frozen until return, a change before check-out is allowed and
shown by the app; a kit holding a piece to repair stays lendable, with a warning; bulk outside a kit
is not lent;
two collectif roles; `public` means any active account; search compares with `inv_fold`, through a trigram index.

## Full schema

```sql
-- =====================================================================
-- AssoMatos: target data model (v2 architecture, completed)
--
-- Base: the v2 proposal (.ia/sources/data-model-v2-proposal.sql):
--   actors as a supertype of people and collectifs, models, items,
--   shares, bookings, condition reports.
-- Reworked: an item's stock is one row per piece (item_units), labelled
--   or anonymous; pieces can be grouped in kits (« lots » in the UI);
--   bulk (« vrac ») is a view that counts anonymous pieces. What is lent
--   is a kit: lending one piece means a kit of one.
-- Completed with what the app does today (migrations 0001 to 0020):
--   account and collectif life cycles, roles, sessions, sign-in tokens,
--   rate limits, audit log, archiving, references, imports, categories.
-- Fixed: the defects found in the v2 audit (codes B, S and E in
--   docs/dev/architecture/data-model-v2-audit.md).
--
-- Conventions kept from the repository: English names, text + check
-- instead of enums, "exactly one" as num_nonnulls, inv_fold for
-- comparisons, IDs only in the audit log. PostgreSQL 15+ (NULLS NOT
-- DISTINCT); the project runs 17.
-- =====================================================================

create extension if not exists btree_gist;   -- kit + period exclusion
create extension if not exists pg_trgm;      -- search inside names at 100,000 items

create function inv_fold(value text) returns text
language sql immutable parallel safe
as $$
  select translate(
    lower(coalesce(value, '')),
    'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ',
    'aaaaaaceeeeiiiinooooouuuuyyoa'
  )
$$;

-- ---------------------------------------------------------------------
-- 1. Actors: whoever owns, stores, borrows or receives a share
-- ---------------------------------------------------------------------
create table actors (
  id                 uuid primary key default gen_random_uuid(),
  kind               text not null,
  default_visibility text not null default 'collectifs',
  notice_period      interval not null default '0 days',   -- how early to ask for a kit
  constraint actors_notice_ck check (notice_period >= interval '0'),
  constraint actors_kind_ck check (kind in ('person', 'collectif')),
  constraint actors_visibility_ck check (default_visibility in ('private', 'collectifs', 'public')),
  constraint actors_id_kind_uq unique (id, kind)
);

create index actors_public_idx on actors (id) where default_visibility = 'public';
-- A person with an account (v2: personne). Life cycle and roles as today.
create table users (
  id                uuid primary key,
  kind              text not null default 'person',
  email             text not null,
  name              text not null,
  phone             text,
  status            text not null default 'pending',
  role              text not null default 'member',
  password_hash     text,
  rejection_reason  text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  constraint users_actor_fk foreign key (id, kind) references actors (id, kind) on delete cascade,
  constraint users_kind_ck check (kind = 'person'),
  constraint users_email_uq unique (email),
  constraint users_email_lower_ck check (email = lower(email) and position('@' in email) > 1),
  constraint users_name_ck check (length(trim(name)) > 0),
  constraint users_status_ck check (status in ('pending', 'active', 'rejected', 'disabled', 'deleted')),
  constraint users_role_ck check (role in ('member', 'moderator', 'admin')),
  constraint users_deleted_ck check ((status = 'deleted') = (deleted_at is not null))
);

-- A collectif (v2: collectif), approved by staff before it is active.
create table collectifs (
  id               uuid primary key,
  kind             text not null default 'collectif',
  name             text not null,
  slug             text not null,
  city             text not null default '',
  description      text not null default '',
  contact_phone    text,
  status           text not null default 'pending',
  requested_by     uuid references users (id) on delete set null,
  validated_by     uuid references users (id) on delete set null,
  validated_at     timestamptz,
  rejection_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint collectifs_actor_fk foreign key (id, kind) references actors (id, kind) on delete cascade,
  constraint collectifs_kind_ck check (kind = 'collectif'),
  constraint collectifs_name_ck check (length(trim(name)) > 0),
  constraint collectifs_slug_ck check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint collectifs_status_ck check (status in ('pending', 'active', 'rejected'))
);
create unique index collectifs_slug_uq on collectifs (slug) where status <> 'rejected';

-- Membership (v2: membre) with its request and approval.
create table collectif_members (
  collectif_id uuid not null references collectifs (id) on delete cascade,
  user_id      uuid not null references users (id) on delete cascade,
  role         text not null default 'member',
  status       text not null default 'pending',
  requested_at timestamptz not null default now(),
  validated_by uuid references users (id) on delete set null,
  validated_at timestamptz,
  primary key (collectif_id, user_id),
  constraint collectif_members_role_ck check (role in ('member', 'responsible')),
  constraint collectif_members_status_ck check (status in ('pending', 'active', 'rejected', 'removed'))
);
create index collectif_members_user_idx on collectif_members (user_id, status);

-- ---------------------------------------------------------------------
-- 2. Accounts plumbing (unchanged from today)
-- ---------------------------------------------------------------------
create table sessions (
  id         text primary key,
  user_id    uuid references users (id) on delete cascade,
  data       jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sessions_user_id_idx on sessions (user_id);

create table sign_in_tokens (
  token_hash text primary key,
  user_id    uuid not null references users (id) on delete cascade,
  purpose    text not null default 'sign_in',
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  constraint sign_in_tokens_purpose_ck check (purpose in ('sign_in', 'password_reset'))
);
create index sign_in_tokens_user_id_idx on sign_in_tokens (user_id);

create table rate_limits (
  key_hash text primary key,
  hits     integer not null,
  reset_at timestamptz not null
);
create index rate_limits_reset_at_idx on rate_limits (reset_at);

-- IDs only, no foreign keys: rows outlive what they mention (ADR 0010).
create table audit_log (
  id        bigint generated always as identity primary key,
  actor_id  uuid,
  action    text not null,
  entity    text not null,
  entity_id text not null,
  payload   jsonb not null default '{}',
  at        timestamptz not null default now()
);
create index audit_log_entity_idx on audit_log (entity, entity_id, at);

-- ---------------------------------------------------------------------
-- 3. Reference data: categories (admin-managed) and models (v2: modele)
-- ---------------------------------------------------------------------
create table categories (
  id        text primary key,
  name      text not null,
  position  integer not null default 0
);
create unique index categories_name_uq on categories (inv_fold(trim(name)));

-- The shared catalogue: what a model of equipment is (brand, range, model,
-- data sheet). Open to every user, with no duplicate: identity is brand +
-- model, case and accents ignored, and the trigram index lets the add form
-- find an existing model before creating one. How it is curated is an open
-- point (proposed, validated, merged).
create table models (
  id                 uuid primary key default gen_random_uuid(),
  category_id        text not null references categories (id),
  brand              text,
  product_line       text,                         -- « gamme »
  model              text not null,
  replacement_value  numeric(10, 2),
  specs              jsonb not null default '{}',   -- the model's data sheet, shared
  status             text not null default 'proposed',
  merged_into        uuid references models (id),
  created_by         uuid references users (id) on delete set null,
  created_at         timestamptz not null default now(),
  constraint models_model_ck check (length(trim(model)) > 0),
  constraint models_value_ck check (replacement_value is null or replacement_value >= 0),
  constraint models_status_ck check (status in ('proposed', 'validated', 'merged')),
  constraint models_merge_ck check ((status = 'merged') = (merged_into is not null))
);
create unique index models_identity_uq on models (inv_fold(trim(coalesce(brand, ''))), inv_fold(trim(model)));
create index models_category_idx on models (category_id);
create index models_search_trgm on models using gin ((inv_fold(coalesce(brand, '') || ' ' || coalesce(product_line, '') || ' ' || model)) gin_trgm_ops);

-- ---------------------------------------------------------------------
-- 4. Inventory: locations, items, kits, pieces
-- ---------------------------------------------------------------------
-- Where equipment is kept (v2: lieu). Owner and storage stay separate (ADR 0009).
create table locations (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references actors (id) on delete cascade,
  name       text not null,
  city       text not null,                      -- the only part others see
  address    text,                               -- owner only
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint locations_name_ck check (length(trim(name)) > 0),
  constraint locations_city_ck check (length(trim(city)) > 0)
);
create unique index locations_name_uq on locations (owner_id, inv_fold(trim(name)));

-- What an owner has (v2: objet). How many, where and in which condition: its pieces.
create table items (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references actors (id) on delete restrict,
  model_id          uuid references models (id) on delete set null,
  name              text not null,
  description       text,
  category_id       text not null references categories (id),
  brand             text,                         -- free text, also when no model fits
  model             text,
  ref               text,                         -- the owner's own label
  replacement_value numeric(10, 2),
  visibility        text,                         -- null: the owner's default
  archived_at       timestamptz,
  archive_reason    text,
  created_by        uuid references users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint items_id_owner_uq unique (id, owner_id),
  constraint items_name_ck check (length(trim(name)) > 0),
  constraint items_value_ck check (replacement_value is null or replacement_value >= 0),
  constraint items_visibility_ck check (visibility in ('private', 'collectifs', 'public')),
  constraint items_ref_ck check (
    ref is null
    or (ref = btrim(ref) and length(ref) between 1 and 60 and ref !~ '[\u0001-\u001f\u007f-\u009f]')
  ),
  constraint items_archive_ck check (
    (archived_at is null and archive_reason is null)
    or (archived_at is not null and archive_reason in ('sold', 'lost', 'broken', 'other', 'moderated'))
  )
);
create unique index items_ref_uq on items (owner_id, inv_fold(ref)) where ref is not null;
create index items_owner_idx on items (owner_id);
create index items_category_idx on items (category_id);
create index items_model_idx on items (model_id);
create index items_public_idx on items (id) where visibility = 'public';
create index items_name_trgm on items using gin (inv_fold(name) gin_trgm_ops);

-- One row per physical piece (v2: lot, reworked). A piece may carry a label
-- (STRIP-07) and a serial number; most pieces have neither. Counting rows
-- gives every stock figure: bulk ("vrac") is a view, not a table.
create table kits (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references actors (id) on delete restrict,
  label       text not null,                    -- « LOT-A valise rouge »
  location_id uuid not null references locations (id) on delete restrict,
  lendable    boolean not null default false,
  notes       text,
  retired_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint kits_label_ck check (label = btrim(label) and length(label) between 1 and 60),
  constraint kits_id_owner_uq unique (id, owner_id),
  constraint kits_id_location_uq unique (id, location_id)
);
create unique index kits_label_uq on kits (owner_id, inv_fold(label));

create table item_units (
  id            uuid primary key default gen_random_uuid(),
  item_id       uuid not null,
  owner_id      uuid not null,
  label         text,                           -- null: an anonymous piece
  serial_number text,
  location_id   uuid not null references locations (id) on delete restrict,
  condition     text,                           -- null: not stated
  kit_id        uuid,
  notes         text,
  acquired_at   date,
  retired_at    timestamptz,
  retire_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint item_units_item_fk foreign key (item_id, owner_id)
    references items (id, owner_id) on delete cascade,
  constraint item_units_kit_owner_fk foreign key (kit_id, owner_id) references kits (id, owner_id),
  -- a piece in a kit sits where the kit sits; moving the kit moves it
  constraint item_units_kit_place_fk foreign key (kit_id, location_id)
    references kits (id, location_id) on update cascade,
  constraint item_units_id_item_uq unique (id, item_id),
  constraint item_units_condition_ck check (condition in ('new', 'good', 'worn', 'repair', 'broken')),
  constraint item_units_label_ck check (
    label is null
    or (label = btrim(label) and length(label) between 1 and 60 and label !~ '[\u0001-\u001f\u007f-\u009f]')
  ),
  constraint item_units_retire_ck check (
    (retired_at is null and retire_reason is null)
    or (retired_at is not null and retire_reason in ('sold', 'lost', 'broken', 'other'))
  )
);
create unique index item_units_label_uq on item_units (owner_id, inv_fold(label)) where label is not null;
create unique index item_units_serial_uq on item_units (item_id, serial_number) where serial_number is not null;
create index item_units_item_idx on item_units (item_id, location_id, condition) where retired_at is null;
create index item_units_location_idx on item_units (location_id);
create index item_units_kit_idx on item_units (kit_id) where kit_id is not null;

-- A member asks the responsibles to delete an item (US-0.8.10).
create table item_deletion_requests (
  item_id      uuid primary key references items (id) on delete cascade,
  requested_by uuid not null references users (id) on delete cascade,
  requested_at timestamptz not null default now()
);

-- Item photos (US-0.12.1): one per item for now, enforced by the unique key
-- on item_id; allowing several later means dropping that key, nothing else.
-- The file lives in the object store (MinIO), private; the database only
-- knows its key. A replaced photo gets a new key, so a cached copy is never
-- stale. Variants: <key>/1600.webp and <key>/320.webp.
create table item_photos (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references items (id) on delete cascade,
  position    integer not null default 0,      -- 0: the main photo
  storage_key text not null unique,
  width       integer not null,
  height      integer not null,
  bytes       integer not null,              -- both variants
  created_by  uuid references users (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint item_photos_one_per_item_uq unique (item_id),
  constraint item_photos_key_ck check (storage_key ~ '^items/[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  constraint item_photos_size_ck check (width between 1 and 1600 and height between 1 and 1600 and bytes between 1 and 3000000)
);

-- Files to delete from the object store: a photo replaced, or gone with its
-- item. A job empties the queue every few minutes.
create table storage_garbage (
  storage_key text primary key,
  queued_at   timestamptz not null default now()
);

create function item_photos_garbage() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' or new.storage_key <> old.storage_key then
    insert into storage_garbage (storage_key) values (old.storage_key) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger item_photos_garbage after update of storage_key or delete on item_photos
  for each row execute function item_photos_garbage();

-- ---------------------------------------------------------------------
-- 5. Sharing (v2: partage), V1.1
-- ---------------------------------------------------------------------
create table shares (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid references actors (id) on delete cascade,   -- a whole inventory
  item_id     uuid references items (id) on delete cascade,    -- or one item
  grantee_id  uuid not null references actors (id) on delete cascade,
  access      text not null default 'see',
  expires_at  timestamptz,
  created_by  uuid references users (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint shares_target_ck check (num_nonnulls(owner_id, item_id) = 1),
  constraint shares_access_ck check (access in ('see', 'borrow')),
  constraint shares_self_ck check (owner_id is distinct from grantee_id)
);
create unique index shares_inventory_uq on shares (owner_id, grantee_id, access) where owner_id is not null;
create unique index shares_item_uq on shares (item_id, grantee_id, access) where item_id is not null;
create index shares_grantee_idx on shares (grantee_id);
create index shares_owner_idx on shares (owner_id) where owner_id is not null;

-- ---------------------------------------------------------------------
-- 6. Bookings (v2: reservation, reservation_ligne), V1.3 to V1.4
--    What is lent is a kit. Lending one piece = a kit of one.
-- ---------------------------------------------------------------------
-- One booking = one owner: each owner decides for their own equipment.
create table bookings (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references actors (id) on delete restrict,
  requester_id   uuid references actors (id) on delete set null,  -- a person or a whole collectif
  requested_by   uuid references users (id) on delete set null,   -- who clicked
  period         tstzrange not null,
  purpose        text,
  status         text not null default 'requested',
  decided_by     uuid references users (id) on delete set null,
  decided_at     timestamptz,
  decision_note  text,
  cancelled_by   uuid references users (id) on delete set null,
  cancelled_at   timestamptz,
  checked_out_at timestamptz,
  returned_at    timestamptz,
  created_at     timestamptz not null default now(),
  constraint bookings_id_owner_uq unique (id, owner_id),
  constraint bookings_id_period_status_uq unique (id, period, status),
  constraint bookings_period_ck check (not isempty(period) and not lower_inf(period) and not upper_inf(period)),
  constraint bookings_status_ck check (status in ('requested', 'accepted', 'refused', 'cancelled', 'out', 'returned')),
  -- a decision exists once past "requested"; a cancelled booking keeps the one it had
  constraint bookings_decision_ck check (
    (status = 'requested' and decided_at is null)
    or (status in ('accepted', 'refused', 'out', 'returned') and decided_at is not null)
    or status = 'cancelled'
  ),
  constraint bookings_cancel_ck check ((status = 'cancelled') = (cancelled_at is not null)),
  constraint bookings_out_ck check ((status in ('out', 'returned')) = (checked_out_at is not null)),
  constraint bookings_returned_ck check ((status = 'returned') = (returned_at is not null))
);
create index bookings_period_idx on bookings using gist (period);
create index bookings_owner_idx on bookings (owner_id, status);
create index bookings_requester_idx on bookings (requester_id);

-- The kits of a booking. Period and status are copies kept in step by the
-- foreign key (ON UPDATE CASCADE), so that one exclusion constraint forbids
-- two accepted or out bookings of the same kit that overlap. PostgreSQL
-- enforces it under concurrency, at every isolation level.
create table booking_kits (
  booking_id uuid not null,
  owner_id   uuid not null,
  kit_id     uuid not null,
  period     tstzrange not null,
  status     text not null,
  primary key (booking_id, kit_id),
  constraint booking_kits_booking_fk foreign key (booking_id, period, status)
    references bookings (id, period, status) on update cascade on delete cascade,
  constraint booking_kits_owner_fk foreign key (booking_id, owner_id) references bookings (id, owner_id),
  constraint booking_kits_kit_fk foreign key (kit_id, owner_id) references kits (id, owner_id),
  constraint booking_kits_no_overlap exclude using gist (kit_id with =, period with &&)
    where (status in ('accepted', 'out'))
);
create index booking_kits_kit_idx on booking_kits (kit_id);

-- What actually left, taken from the kits at check-out: the list to check
-- at return. A piece not returned keeps returned_at empty.
create table booking_kit_units (
  booking_id  uuid not null,
  kit_id      uuid not null,
  unit_id     uuid not null references item_units (id) on delete restrict,
  returned_at timestamptz,
  primary key (booking_id, unit_id),
  constraint booking_kit_units_kit_fk foreign key (booking_id, kit_id)
    references booking_kits (booking_id, kit_id) on delete cascade
);
create index booking_kit_units_unit_idx on booking_kit_units (unit_id);

-- A request may only name a lendable kit, not retired, asked early enough
-- (the owner's notice period).
create function booking_kits_check() returns trigger language plpgsql as $$
declare k kits; v_notice interval;
begin
  select * into k from kits where id = new.kit_id;
  select notice_period into v_notice from actors where id = k.owner_id;
  if not k.lendable or k.retired_at is not null then
    raise exception 'kit % is not lendable', k.label using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and new.status = 'requested' and lower(new.period) < now() + v_notice then
    raise exception 'kit % needs % notice', k.label, v_notice using errcode = '23514';
  end if;
  return new;
end $$;
create trigger booking_kits_check before insert on booking_kits
  for each row execute function booking_kits_check();

-- A dated condition with its author (v2: constat): one labelled piece, or a
-- number of anonymous pieces of an item ("3 XLR, sheath cut").
create table condition_reports (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references items (id) on delete cascade,
  unit_id     uuid references item_units (id) on delete set null,
  booking_id  uuid references bookings (id) on delete set null,
  condition   text not null,
  quantity    integer not null default 1,
  note        text,
  reported_by uuid references users (id) on delete set null,
  reported_at timestamptz not null default now(),
  constraint condition_reports_condition_ck check (condition in ('new', 'good', 'worn', 'repair', 'broken')),
  constraint condition_reports_quantity_ck check (quantity >= 1),
  constraint condition_reports_unit_ck check (unit_id is null or quantity = 1)
);
create index condition_reports_item_idx on condition_reports (item_id, reported_at desc);
create index condition_reports_unit_idx on condition_reports (unit_id) where unit_id is not null;

-- ---------------------------------------------------------------------
-- 7. Imports (unchanged, owner as an actor)
-- ---------------------------------------------------------------------
create table imports (
  id             uuid primary key default gen_random_uuid(),
  created_by     uuid not null references users (id) on delete cascade,
  location_id    uuid not null references locations (id) on delete cascade,
  file_name      text not null,
  header         jsonb not null,
  rows           jsonb not null,
  row_count      integer not null,
  column_mapping jsonb not null,
  value_mapping  jsonb not null default '{"category": {}, "condition": {}, "location": {}}',
  forced_rows    integer[] not null default '{}',
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '1 hour',
  constraint imports_author_uq unique (created_by),
  constraint imports_row_count_ck check (row_count between 1 and 2000),
  constraint imports_expiry_ck check (expires_at <= created_at + interval '1 hour'),
  constraint imports_size_ck check (octet_length(rows::text) <= 6291456)
);
create index imports_expires_at_idx on imports (expires_at);

create table import_templates (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references actors (id) on delete cascade,
  column_map jsonb not null default '{}',
  value_map  jsonb not null default '{}',
  updated_by uuid references users (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint import_templates_owner_uq unique (owner_id)
);

-- ---------------------------------------------------------------------
-- 8. Stock and availability
-- ---------------------------------------------------------------------
create function item_quantity(p_item uuid) returns integer
language sql stable as $$
  select count(*)::int from item_units where item_id = p_item and retired_at is null
$$;

-- Pieces in a state to leave (a null condition counts).
create function item_lendable_quantity(p_item uuid) returns integer
language sql stable as $$
  select count(*)::int from item_units
  where item_id = p_item and retired_at is null
    and (condition is null or condition not in ('repair', 'broken'))
$$;

-- Is the kit free over a period? (accepted or out bookings only)
create function kit_free(p_kit uuid, p_period tstzrange) returns boolean
language sql stable as $$
  select not exists (select 1 from booking_kits
                     where kit_id = p_kit and status in ('accepted', 'out') and period && p_period)
$$;

-- First start, from p_from, when the kit is free for p_duration: p_from or
-- the end of a booking.
create function kit_next_free(p_kit uuid, p_duration interval, p_from timestamptz default now())
returns timestamptz language sql stable as $$
  select min(t) from (
    select p_from as t
    union select upper(period) from booking_kits
    where kit_id = p_kit and status in ('accepted', 'out') and upper(period) > p_from
  ) starts
  where kit_free(p_kit, tstzrange(t, t + p_duration))
$$;

-- While a kit is out, its content is frozen: no piece in or out, no move.
create function frozen_kit_check() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'kits' then
    if new.location_id <> old.location_id
       and exists (select 1 from booking_kits where kit_id = old.id and status = 'out') then
      raise exception 'kit % is out on a booking', old.label using errcode = '23514';
    end if;
    return new;
  end if;
  if (tg_op = 'DELETE' or new.kit_id is distinct from old.kit_id or new.retired_at is distinct from old.retired_at)
     and exists (select 1 from booking_kits where status = 'out'
                 and kit_id in (old.kit_id, case when tg_op = 'UPDATE' then new.kit_id end)) then
    raise exception 'this piece''s kit is out on a booking' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger item_units_frozen before update of kit_id, retired_at or delete on item_units
  for each row execute function frozen_kit_check();
create trigger kits_frozen before update of location_id on kits
  for each row execute function frozen_kit_check();

-- Check-out: the booking leaves, the content of each kit is recorded.
create function check_out_booking(p_booking uuid) returns integer
language plpgsql as $$
declare n integer;
begin
  update bookings set status = 'out', checked_out_at = now()
  where id = p_booking and status = 'accepted';
  if not found then raise exception 'only an accepted booking can leave'; end if;
  insert into booking_kit_units (booking_id, kit_id, unit_id)
  select bk.booking_id, bk.kit_id, u.id
  from booking_kits bk join item_units u on u.kit_id = bk.kit_id and u.retired_at is null
  where bk.booking_id = p_booking;
  get diagnostics n = row_count;
  return n;
end $$;

-- Return: everything is back except the pieces listed as missing.
create function return_booking(p_booking uuid, p_missing uuid[] default '{}') returns integer
language plpgsql as $$
declare n integer;
begin
  update bookings set status = 'returned', returned_at = now()
  where id = p_booking and status = 'out';
  if not found then raise exception 'only a booking that is out can come back'; end if;
  update booking_kit_units set returned_at = now()
  where booking_id = p_booking and unit_id <> all (p_missing);
  get diagnostics n = row_count;
  return n;
end $$;

-- Booked kits whose content cannot all leave: shown, never blocking.
create view booked_kit_warnings as
select bk.booking_id, bk.kit_id, k.label, lower(bk.period) as starts_at,
       count(u.id)::int as pieces,
       count(u.id) filter (where u.condition in ('repair', 'broken'))::int as not_lendable
from booking_kits bk
join kits k on k.id = bk.kit_id
left join item_units u on u.kit_id = bk.kit_id and u.retired_at is null
where bk.status = 'accepted' and upper(bk.period) > now()
group by bk.booking_id, bk.kit_id, k.label, bk.period
having count(u.id) = 0 or count(u.id) filter (where u.condition in ('repair', 'broken')) > 0;

-- Pieces that did not come back.
create view missing_after_return as
select b.id as booking_id, b.owner_id, b.requester_id, bku.kit_id, bku.unit_id, u.item_id, u.label, b.returned_at
from booking_kit_units bku
join bookings b on b.id = bku.booking_id and b.status = 'returned'
join item_units u on u.id = bku.unit_id
where bku.returned_at is null;

-- ---------------------------------------------------------------------
-- 9. Piece operations. Labelled pieces are updated one by one; these
--    functions act on n anonymous pieces, picked outside kits first.
-- ---------------------------------------------------------------------
-- « Lend it alone »: a piece leaves its kit for a new kit of one, lendable.
create function kit_of_one(p_unit uuid, p_label text) returns uuid
language plpgsql as $$
declare u item_units; k uuid;
begin
  select * into u from item_units where id = p_unit and retired_at is null;
  if u.id is null then raise exception 'unknown or retired piece'; end if;
  insert into kits (owner_id, label, location_id, lendable)
  values (u.owner_id, p_label, u.location_id, true) returning id into k;
  update item_units set kit_id = k, updated_at = now() where id = p_unit;
  return k;
end $$;

-- Empty a kit (its pieces stay where they are) and retire it.
create function dissolve_kit(p_kit uuid) returns void
language plpgsql as $$
begin
  update item_units set kit_id = null, updated_at = now() where kit_id = p_kit;
  update kits set retired_at = now(), lendable = false, updated_at = now() where id = p_kit;
end $$;

-- Add n anonymous pieces (creation, import, purchase), with their purchase
-- date when it is known.
create function add_units(p_item uuid, p_location uuid, p_qty integer,
                          p_condition text default null, p_kit uuid default null,
                          p_acquired_at date default null) returns integer
language plpgsql as $$
declare n integer;
begin
  if p_qty < 1 then raise exception 'quantity must be at least 1'; end if;
  insert into item_units (item_id, owner_id, location_id, condition, kit_id, acquired_at)
  select i.id, i.owner_id, p_location, p_condition, p_kit, p_acquired_at
  from items i, generate_series(1, p_qty) where i.id = p_item;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'unknown item'; end if;
  return n;
end $$;

-- n anonymous pieces of one place and condition, free to act on: not in a kit
-- that is out, outside kits first. Locked, so two edits never pick the same rows.
create function pick_units(p_item uuid, p_location uuid, p_condition text, p_qty integer)
returns setof uuid language plpgsql as $$
declare ids uuid[];
begin
  if p_qty < 1 then raise exception 'quantity must be at least 1'; end if;
  select array_agg(id) into ids from (
    select u.id from item_units u
    where u.item_id = p_item and u.location_id = p_location
      and u.condition is not distinct from p_condition
      and u.label is null and u.retired_at is null
      and not exists (select 1 from booking_kits bk where bk.kit_id = u.kit_id and bk.status = 'out')
    order by u.kit_id nulls first, u.created_at desc
    limit p_qty
    for update of u skip locked
  ) picked;
  if coalesce(array_length(ids, 1), 0) < p_qty then
    raise exception 'only % free piece(s) there', coalesce(array_length(ids, 1), 0);
  end if;
  return query select unnest(ids);
end $$;

-- Move n anonymous pieces (they leave their kit, if any).
create function move_units(p_item uuid, p_from uuid, p_condition text, p_qty integer, p_to uuid)
returns integer language plpgsql as $$
declare n integer;
begin
  update item_units set location_id = p_to, kit_id = null, updated_at = now()
  where id in (select pick_units(p_item, p_from, p_condition, p_qty));
  get diagnostics n = row_count;
  return n;
end $$;

-- n anonymous pieces change condition: one report for the group.
create function report_units(p_item uuid, p_location uuid, p_from text, p_qty integer,
                             p_condition text, p_note text, p_by uuid, p_booking uuid default null)
returns integer language plpgsql as $$
declare n integer;
begin
  update item_units set condition = p_condition, updated_at = now()
  where id in (select pick_units(p_item, p_location, p_from, p_qty));
  get diagnostics n = row_count;
  insert into condition_reports (item_id, booking_id, condition, quantity, note, reported_by)
  values (p_item, p_booking, p_condition, n, p_note, p_by);
  return n;
end $$;

-- One labelled piece changes condition.
create function report_unit(p_unit uuid, p_condition text, p_note text, p_by uuid,
                            p_booking uuid default null) returns void
language plpgsql as $$
declare u item_units;
begin
  update item_units set condition = p_condition, updated_at = now()
  where id = p_unit and retired_at is null returning * into u;
  if u.id is null then raise exception 'unknown or retired piece'; end if;
  insert into condition_reports (item_id, unit_id, booking_id, condition, quantity, note, reported_by)
  values (u.item_id, u.id, p_booking, p_condition, 1, p_note, p_by);
end $$;

-- n anonymous pieces leave the inventory: sold, lost, broken, other. A typo is
-- 'error': those pieces are deleted, which only works if they have no history.
create function remove_units(p_item uuid, p_location uuid, p_condition text, p_qty integer, p_reason text)
returns integer language plpgsql as $$
declare n integer;
begin
  if p_reason = 'error' then
    delete from item_units where id in (select pick_units(p_item, p_location, p_condition, p_qty));
  else
    update item_units set retired_at = now(), retire_reason = p_reason, kit_id = null, updated_at = now()
    where id in (select pick_units(p_item, p_location, p_condition, p_qty));
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

-- A kit moves with everything in it (the foreign key cascades).
create function move_kit(p_kit uuid, p_to uuid) returns void
language sql as $$
  update kits set location_id = p_to, updated_at = now() where id = p_kit and retired_at is null
$$;

-- Put a piece in a kit: it goes where the kit is.
create function put_in_kit(p_unit uuid, p_kit uuid) returns void
language plpgsql as $$
begin
  update item_units u set kit_id = k.id, location_id = k.location_id, updated_at = now()
  from kits k where u.id = p_unit and k.id = p_kit and k.retired_at is null and u.retired_at is null;
  if not found then raise exception 'unknown piece or kit'; end if;
end $$;

-- ---------------------------------------------------------------------
-- 10. Visibility: the SQL scope of canSeeItem (app/permissions.ts stays the
--     rule's home; listings filter through this one function)
-- ---------------------------------------------------------------------
-- Each rule is a branch that starts from an index (my collectifs, my
-- locations, my shares) instead of testing every item: the cost follows
-- what I may see, not the size of the inventory.
create function visible_items(p_user uuid) returns setof items
language plpgsql stable as $$
declare v_role text;
begin
  select role into v_role from users where id = p_user and status = 'active';
  if not found then return; end if;                        -- inactive accounts see nothing
  if v_role in ('moderator', 'admin') then                 -- staff (ADR 0025)
    return query select * from items;
    return;
  end if;
  return query
  with my_collectifs as (
    select m.collectif_id from collectif_members m
    join collectifs c on c.id = m.collectif_id and c.status = 'active'
    where m.user_id = p_user and m.status = 'active'
  ),
  my_actors as (                                           -- me and the collectifs I belong to
    select p_user as id union select collectif_id from my_collectifs
  ),
  co_members as (                                          -- people who share a collectif with me
    select distinct m.user_id from collectif_members m
    where m.status = 'active' and m.collectif_id in (select collectif_id from my_collectifs)
  ),
  ids as (
    select i.id from items i where i.owner_id in (select id from my_actors)            -- mine, my collectifs'
    union
    select i.id from items i join actors a on a.id = i.owner_id                       -- a co-member's own
    where i.owner_id in (select user_id from co_members)
      and coalesce(i.visibility, a.default_visibility) in ('collectifs', 'public')
    union
    select u.item_id from item_units u join locations lo on lo.id = u.location_id     -- I keep a piece
    where u.retired_at is null and lo.owner_id in (select id from my_actors)
    union
    select i.id from items i where i.visibility = 'public'                            -- V1.1
    union
    select i.id from items i join actors a on a.id = i.owner_id
    where i.visibility is null and a.default_visibility = 'public'
    union
    select s.item_id from shares s                                                    -- V1.1: one item
    where s.item_id is not null and s.grantee_id in (select id from my_actors)
      and (s.expires_at is null or s.expires_at > now())
    union
    select i.id from shares s join items i on i.owner_id = s.owner_id                 -- V1.1: an inventory
    where s.grantee_id in (select id from my_actors)
      and (s.expires_at is null or s.expires_at > now())
  )
  select i.* from items i where i.id in (select id from ids);
end $$;


-- ---------------------------------------------------------------------
-- 11. Display views
-- ---------------------------------------------------------------------
-- Bulk ("vrac") and labelled pieces, per item, place, condition and kit.
create view item_stock as
select item_id, location_id, condition, kit_id,
       count(*)::int as quantity,
       count(label)::int as labelled,
       (count(*) - count(label))::int as anonymous
from item_units
where retired_at is null
group by item_id, location_id, condition, kit_id;

create view item_summary as
select i.id as item_id,
       item_quantity(i.id) as total,
       item_lendable_quantity(i.id) as in_state,
       (select count(*) from item_units u join kits k on k.id = u.kit_id
        where u.item_id = i.id and u.retired_at is null and k.lendable and k.retired_at is null)::int as in_lendable_kits,
       (select count(*) from booking_kit_units bku join bookings b on b.id = bku.booking_id
        join item_units u on u.id = bku.unit_id
        where u.item_id = i.id and b.status = 'out')::int as out_now
from items i
where i.archived_at is null;

-- What a kit holds, per item.
create view kit_contents as
select k.id as kit_id, k.label as kit_label, u.item_id,
       count(*)::int as quantity,
       count(*) filter (where u.condition in ('repair', 'broken'))::int as not_lendable,
       array_agg(u.label order by u.label) filter (where u.label is not null) as labels
from kits k join item_units u on u.kit_id = k.id and u.retired_at is null
where k.retired_at is null
group by k.id, k.label, u.item_id;

-- For a borrower: the lendable kits holding an item, and whether each is free.
create function kits_for_item(p_item uuid, p_period tstzrange)
returns table (kit_id uuid, label text, quantity integer, in_state integer, free boolean, next_free timestamptz)
language sql stable as $$
  select k.id, k.label, count(*)::int,
         count(*) filter (where u.condition is null or u.condition not in ('repair', 'broken'))::int,
         kit_free(k.id, p_period),
         kit_next_free(k.id, upper(p_period) - lower(p_period), lower(p_period))
  from kits k join item_units u on u.kit_id = k.id and u.retired_at is null
  where u.item_id = p_item and k.lendable and k.retired_at is null
  group by k.id, k.label
$$;

create view loan_history as
select bk.kit_id, k.label as kit_label, b.id as booking_id, b.owner_id, b.requester_id, b.requested_by,
       lower(b.period) as starts_at, upper(b.period) as ends_at,
       b.checked_out_at, b.returned_at, b.status, b.purpose, b.decided_at, b.decision_note
from booking_kits bk join bookings b on b.id = bk.booking_id join kits k on k.id = bk.kit_id;
```
