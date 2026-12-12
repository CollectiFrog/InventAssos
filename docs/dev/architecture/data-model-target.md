---
title: Target data model (proposal)
description: The v2 architecture completed with today's features, one row per piece, kits and a computed bulk, and the two releases that lead to it.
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
| Lot            | a named set of pieces, stored and moved together           | LOT-A "red case": STRIP-01 to 08 + 10 XLR      | `kits`                            |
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
| `actors`                 | `acteur`            | v2           | text + check values; replaces the `collectif_id ⊕ user_id` pairs                                 |
| `users`                  | `personne`          | v2 + today   | `status`, `role`, `password_hash`, `phone`, `deleted_at` instead of `compte_valide`              |
| `collectifs`             | `collectif`         | v2 + today   | approval life cycle, description, contact phone; city required; slug unique unless rejected     |
| `collectif_members`      | `membre`            | v2 + today   | `status` (requests), roles member and responsible, `requested_at`/`validated_at`                |
| `locations`              | `lieu`              | v2 + today   | city required, notes, name unique per owner with `inv_fold`                                      |
| `categories`             | enum `categorie`    | today        | admin-managed table kept (E2)                                                                    |
| `models`                 | `modele`            | v2           | `category_id`, identity with `inv_fold`, merge check                                             |
| `items`                  | `objet`             | v2 + today   | archive and reason, free brand and model, `ref` with `inv_fold`, `photo_key`, `unique (id, owner_id)`; no stock column |
| `item_units`             | `lot`, reworked     | v2           | one row per piece; optional label (unique per owner) and serial; location required, `RESTRICT`; retired, not deleted |
| `kits`                   | —                   | added        | "lot" in the UI; its pieces sit where it sits (composite key, `ON UPDATE CASCADE`); may mix items |
| `item_deletion_requests` | —                   | today        | unchanged                                                                                        |
| `shares`                 | `partage`           | v2           | `created_by`, no self share                                                                      |
| `bookings`               | `reservation`       | v2           | one `owner_id`, requester set null, `cancelled_by/at` (S6, S7, E5)                               |
| `booking_lines`          | `reservation_ligne` | v2           | `owner_id` and two composite keys: lines on the owner's items only                               |
| `booking_line_units`     | —                   | added        | labelled pieces named at check-out; a piece is out once at a time; no more than the line's quantity |
| `condition_reports`      | `constat`           | v2           | one labelled piece or n anonymous pieces of an item; copies the location (S2)                    |
| `sessions`, `sign_in_tokens`, `rate_limits`, `audit_log` | — | today | unchanged                                                                                     |
| `imports`                | —                   | today        | unchanged; the import plan creates pieces                                                        |
| `import_templates`       | —                   | today        | `owner_id` instead of `collectif_id ⊕ user_id`                                                   |

## Rules the database keeps

- **Visibility.** `visible_items(user)` is the SQL scope of `canSeeItem`: staff; mine or my
  collectifs'; a co-member's own item in `collectifs` visibility (the default); one of its pieces in
  a location I keep; `public` (any active account, V1.1); a share to me or my collectifs, not
  expired (V1.1). Inactive accounts see nothing.
- **Stock.** A piece always has a location; a piece in a kit sits where the kit sits, and
  `move_kit` moves the whole content. Anonymous pieces are handled by number (`move_units`,
  `report_units`, `remove_units`), labelled ones one by one (`report_unit`, plain updates). A sold,
  lost or broken piece is retired and keeps its history; a typo (`'error'`) is deleted.
- **Bookings.** `requested → accepted | refused | cancelled`, `accepted → out → returned`,
  `accepted → cancelled` keeping the decision. A booking asks for a quantity; at check-out labelled
  pieces are named (`booking_line_units`), anonymous ones only counted. At commit, an `accepted` or
  `out` booking never promises more than the lendable pieces: the guard writes each item row in id
  order, so two acceptances run one after the other in READ COMMITTED and fail with a
  serialization error in REPEATABLE READ or SERIALIZABLE (tested). A repair is never refused;
  `booking_conflicts` lists what it breaks.

## Verification

On PostgreSQL 16: the script below loads; 50 labelled strips, 200 anonymous XLR and a kit holding
both behave as described (kit moved with its content, a kit piece cannot move alone, 50 anonymous
pieces moved, 3 reported for repair, 10 deleted as a typo and 10 retired as lost, labels unique per
owner); the audit's T4 to T10 give the expected result (peak, overbooking refused, repair shown as a
conflict, cancel keeps the decision, foreign line refused, location with stock not deletable); a
piece cannot be named twice at check-out nor beyond the line's quantity; two concurrent
acceptances: one refused at each isolation level; visibility returns the expected items before and
after a share. Phase 1 and 2 below applied on migrations 0001 to 0020 with sample data
(`quantity_mismatch = 0`). Production data not checked.

## Path from today

| Phase | Release     | Change                                                                                                     |
|-------|-------------|------------------------------------------------------------------------------------------------------------|
| 1     | N (v0.12)   | expand: `actors` from current ids, `owner_id` columns, `item_units` (one piece per unit), `kits`, `condition_reports`, `models`; old columns kept and written |
| 2     | N+1 (v0.13) | contract: owner pairs and item stock columns dropped, unique indexes on `owner_id` (backup first, maintainer's call) |
| 3     | V1.1        | `shares`, visibility defaults and overrides                                                                |
| 4     | V1.3–V1.4   | `bookings`, `booking_lines`, `booking_line_units`, availability functions, guard, conflicts view           |

Before phase 2: count duplicate location names per owner (`inv_fold(trim(name))`).

Phase 1, actors:

```sql
-- Phase 1 (release N): actors and lots, old columns kept and written by the app
create table actors (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  default_visibility text not null default 'collectifs',
  created_at timestamptz not null default now(),
  constraint actors_kind_ck check (kind in ('person', 'collectif')),
  constraint actors_visibility_ck check (default_visibility in ('private', 'collectifs', 'public')),
  constraint actors_id_kind_uq unique (id, kind)
);
insert into actors (id, kind, created_at) select id, 'person', created_at from users;
insert into actors (id, kind, created_at) select id, 'collectif', created_at from collectifs;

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

Phase 1, pieces and kits (a serial number goes to the piece when the item is a single unit, else
to every piece's notes; an archived item's pieces are retired):

```sql
-- Phase 1 (release N), after the actors part: kits and pieces, one row per unit of each item
create table kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references actors (id) on delete restrict,
  label text not null,
  name text,
  location_id uuid not null references locations (id) on delete restrict,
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

Phase 2:

```sql
-- Phase 2 (release N+1): the old columns go
create unique index locations_name_uq on locations (owner_id, inv_fold(trim(name)));
alter table locations drop column collectif_id, drop column user_id;
create unique index items_ref_uq on items (owner_id, inv_fold(ref)) where ref is not null;
alter table items drop column owner_collectif_id, drop column owner_user_id;   -- drops items_ref_*_uq too
alter table import_templates drop column collectif_id, drop column user_id;
alter table import_templates add constraint import_templates_owner_uq unique (owner_id);
alter table items drop column quantity, drop column location_id, drop column condition, drop column serial_number;
```

## Questions

1. **Phases 1 and 2 before V1.0?** Recommendation: yes, v0.12 then v0.13, after V0.11 photos.
2. **Stock and visibility logic in SQL** (guard, availability, piece and kit operations,
   `visible_items`), called from one data module per entity? Recommendation: yes for these.
3. **Keep the `edit` share right?** Recommendation: keep the value, expose it only with a story.
4. **Who books on behalf of a collectif?** Recommendation: responsibles create and cancel, all
   members see.

Decided by default: English names, `users` and `collectifs` keep theirs; `text` + `check`, no
`citext` or `btree_gist`; a nullable condition means "not stated"; "lot" in the UI is a kit, which
may mix items and lends whole or in part; anonymous pieces out on a booking are counted, not named;
two collectif roles; `public` means any active account; search keeps `inv_fold`.

## Full schema

```sql
-- =====================================================================
-- AssoMatos: target data model (v2 architecture, completed)
--
-- Base: the v2 proposal (.ia/sources/data-model-v2-proposal.sql):
--   actors as a supertype of people and collectifs, models, items,
--   shares, bookings with lines, condition reports.
-- Reworked: an item's stock is one row per piece (item_units), labelled
--   or anonymous; pieces can be grouped in kits (« lots » in the UI);
--   bulk (« vrac ») is a view that counts anonymous pieces.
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
  created_at         timestamptz not null default now(),
  constraint actors_kind_ck check (kind in ('person', 'collectif')),
  constraint actors_visibility_ck check (default_visibility in ('private', 'collectifs', 'public')),
  constraint actors_id_kind_uq unique (id, kind)
);

-- A person with an account (v2: personne). Life cycle and roles as today.
create table users (
  id                uuid primary key,
  kind              text not null default 'person',
  email             text not null,
  name              text not null,
  phone             text,
  status            text not null default 'pending',
  role              text not null default 'member',
  is_platform_admin boolean not null default false,  -- last known PLATFORM_ADMIN_EMAILS state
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
  parent_id text references categories (id),
  position  integer not null default 0
);
create unique index categories_name_uq on categories (inv_fold(trim(name)));

create table models (
  id                 uuid primary key default gen_random_uuid(),
  category_id        text not null references categories (id),
  brand              text,
  model              text not null,
  replacement_value  numeric(10, 2),
  specs              jsonb not null default '{}',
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
  specs             jsonb not null default '{}',
  photo_key         text,                         -- V0.11
  visibility        text,                         -- null: the owner's default
  lendable          boolean not null default false,
  notice_period     interval not null default '0 days',
  archived_at       timestamptz,
  archive_reason    text,
  created_by        uuid references users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint items_id_owner_uq unique (id, owner_id),
  constraint items_name_ck check (length(trim(name)) > 0),
  constraint items_value_ck check (replacement_value is null or replacement_value >= 0),
  constraint items_visibility_ck check (visibility in ('private', 'collectifs', 'public')),
  constraint items_notice_ck check (notice_period >= interval '0'),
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

-- One row per physical piece (v2: lot, reworked). A piece may carry a label
-- (STRIP-07) and a serial number; most pieces have neither. Counting rows
-- gives every stock figure: bulk ("vrac") is a view, not a table.
create table kits (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references actors (id) on delete restrict,
  label       text not null,                    -- LOT-A
  name        text,                             -- « Strips scène, valise rouge »
  location_id uuid not null references locations (id) on delete restrict,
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
  constraint shares_access_ck check (access in ('see', 'borrow', 'edit')),
  constraint shares_self_ck check (owner_id is distinct from grantee_id)
);
create unique index shares_inventory_uq on shares (owner_id, grantee_id, access) where owner_id is not null;
create unique index shares_item_uq on shares (item_id, grantee_id, access) where item_id is not null;
create index shares_grantee_idx on shares (grantee_id);

-- ---------------------------------------------------------------------
-- 6. Bookings (v2: reservation, reservation_ligne), V1.3 to V1.4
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
  created_at     timestamptz not null default now(),
  constraint bookings_id_owner_uq unique (id, owner_id),
  constraint bookings_period_ck check (not isempty(period) and not lower_inf(period) and not upper_inf(period)),
  constraint bookings_status_ck check (status in ('requested', 'accepted', 'refused', 'cancelled', 'out', 'returned')),
  -- a decision exists once past "requested"; a cancelled booking keeps the one it had
  constraint bookings_decision_ck check (
    (status = 'requested' and decided_at is null)
    or (status in ('accepted', 'refused', 'out', 'returned') and decided_at is not null)
    or status = 'cancelled'
  ),
  constraint bookings_cancel_ck check ((status = 'cancelled') = (cancelled_at is not null))
);
create index bookings_period_idx on bookings using gist (period);
create index bookings_owner_idx on bookings (owner_id, status);
create index bookings_requester_idx on bookings (requester_id);

-- owner_id is repeated so that two composite keys force every line onto
-- the booking owner's own items.
create table booking_lines (
  id                 uuid primary key default gen_random_uuid(),
  booking_id         uuid not null,
  owner_id           uuid not null,
  item_id            uuid not null,
  quantity           integer not null,
  pickup_location_id uuid references locations (id) on delete set null,
  checked_out_at     timestamptz,
  returned_at        timestamptz,
  returned_quantity  integer,
  constraint booking_lines_booking_fk foreign key (booking_id, owner_id)
    references bookings (id, owner_id) on delete cascade,
  constraint booking_lines_item_fk foreign key (item_id, owner_id)
    references items (id, owner_id) on delete restrict,
  constraint booking_lines_quantity_ck check (quantity >= 1),
  constraint booking_lines_return_ck check (returned_at is null or checked_out_at is not null),
  constraint booking_lines_returned_qty_ck check (returned_quantity is null or returned_quantity between 0 and quantity),
  constraint booking_lines_item_uq unique (booking_id, item_id),
  constraint booking_lines_id_item_uq unique (id, item_id)
);
create index booking_lines_item_idx on booking_lines (item_id);

-- Which pieces left for a booking line. Labelled pieces are named at
-- check-out; anonymous ones are only counted on the line.
create table booking_line_units (
  booking_line_id uuid not null,
  item_id         uuid not null,
  unit_id         uuid not null,
  checked_out_at  timestamptz not null default now(),
  returned_at     timestamptz,
  primary key (booking_line_id, unit_id),
  constraint booking_line_units_line_fk foreign key (booking_line_id, item_id)
    references booking_lines (id, item_id) on delete cascade,
  constraint booking_line_units_unit_fk foreign key (unit_id, item_id)
    references item_units (id, item_id) on delete restrict
);
-- a piece is out in one place at a time
create unique index booking_line_units_out_uq on booking_line_units (unit_id) where returned_at is null;

-- A dated condition with its author (v2: constat): one labelled piece, or a
-- number of anonymous pieces of an item ("3 XLR, sheath cut").
create table condition_reports (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references items (id) on delete cascade,
  unit_id     uuid references item_units (id) on delete set null,
  location_id uuid references locations (id) on delete set null,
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

-- What can leave: pieces not to repair or broken (a null condition counts).
create function item_lendable_quantity(p_item uuid) returns integer
language sql stable as $$
  select count(*)::int from item_units
  where item_id = p_item and retired_at is null
    and (condition is null or condition not in ('repair', 'broken'))
$$;

-- Peak quantity promised over a period (v2 algorithm): the load is a step
-- function, so its maximum is reached at the start of a booking.
create function item_committed(p_item uuid, p_period tstzrange) returns integer
language sql stable as $$
  with lines as (
    select l.quantity, b.period
    from booking_lines l join bookings b on b.id = l.booking_id
    where l.item_id = p_item and b.status in ('accepted', 'out') and b.period && p_period
  ),
  starts as (
    select lower(p_period) as t
    union select lower(period) from lines where lower(period) > lower(p_period)
  )
  select coalesce(max(load), 0)::int from (
    select s.t, coalesce(sum(l.quantity), 0) as load
    from starts s left join lines l on l.period @> s.t
    group by s.t
  ) loads
$$;

create function item_available(p_item uuid, p_period tstzrange) returns integer
language sql stable as $$
  select item_lendable_quantity(p_item) - item_committed(p_item, p_period)
$$;

-- First start, from p_from, where p_quantity units are free for p_duration.
-- Availability only rises when a booking ends, so those ends are the candidates.
create function item_next_availability(p_item uuid, p_quantity integer, p_duration interval,
                                       p_from timestamptz default now())
returns timestamptz language plpgsql stable as $$
declare t timestamptz;
begin
  for t in
    select p_from
    union
    select upper(b.period) from booking_lines l join bookings b on b.id = l.booking_id
    where l.item_id = p_item and b.status in ('accepted', 'out') and upper(b.period) > p_from
    order by 1
  loop
    if item_available(p_item, tstzrange(t, t + p_duration)) >= p_quantity then return t; end if;
  end loop;
  return null;
end $$;

-- Guard, at COMMIT: an accepted or out booking never promises more than the
-- lendable stock. Each item row is written (a no-op update), in id order:
-- two bookings on the same item then run one after the other, without
-- deadlock, and REPEATABLE READ fails with a serialization error instead of
-- overbooking (a plain FOR UPDATE does not, audit finding S5).
create function check_booking_stock(p_booking uuid) returns void
language plpgsql as $$
declare b bookings; it record; free integer;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null or b.status not in ('accepted', 'out') then return; end if;
  for it in
    select distinct i.id, i.name from booking_lines l join items i on i.id = l.item_id
    where l.booking_id = p_booking order by i.id
  loop
    update items set id = id where id = it.id;
    free := item_available(it.id, b.period);
    if free < 0 then
      raise exception 'overbooking on "%": % unit(s) missing over the period', it.name, -free
        using errcode = '23514';
    end if;
  end loop;
end $$;

create function bookings_stock_trigger() returns trigger language plpgsql as $$
begin
  perform check_booking_stock(new.id);
  return null;
end $$;

create function booking_lines_stock_trigger() returns trigger language plpgsql as $$
begin
  perform check_booking_stock(new.booking_id);
  return null;
end $$;

create constraint trigger bookings_stock
  after insert or update of status, period on bookings
  deferrable initially deferred for each row execute function bookings_stock_trigger();
create constraint trigger booking_lines_stock
  after insert or update of quantity, item_id on booking_lines
  deferrable initially deferred for each row execute function booking_lines_stock_trigger();

-- A repair or a loss never fails because of bookings: it shows up here.
create view booking_conflicts as
select b.id as booking_id, b.owner_id, l.item_id, b.period,
       item_available(l.item_id, b.period) as available
from bookings b join booking_lines l on l.booking_id = b.id
where b.status in ('accepted', 'out') and upper(b.period) > now()
  and item_available(l.item_id, b.period) < 0;

-- ---------------------------------------------------------------------
-- 9. Piece operations. Labelled pieces are updated one by one; these
--    functions act on n anonymous pieces, picked outside kits first.
-- ---------------------------------------------------------------------
-- No more pieces named at check-out than the line's quantity.
create function booking_line_units_check() returns trigger language plpgsql as $$
begin
  if (select count(*) from booking_line_units where booking_line_id = new.booking_line_id)
     > (select quantity from booking_lines where id = new.booking_line_id) then
    raise exception 'more pieces than the line''s quantity' using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger booking_line_units_count
  after insert on booking_line_units
  deferrable initially deferred for each row execute function booking_line_units_check();

-- Add n anonymous pieces (creation, import, purchase).
create function add_units(p_item uuid, p_location uuid, p_qty integer,
                          p_condition text default null, p_kit uuid default null) returns integer
language plpgsql as $$
declare n integer;
begin
  if p_qty < 1 then raise exception 'quantity must be at least 1'; end if;
  insert into item_units (item_id, owner_id, location_id, condition, kit_id)
  select i.id, i.owner_id, p_location, p_condition, p_kit
  from items i, generate_series(1, p_qty) where i.id = p_item;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'unknown item'; end if;
  return n;
end $$;

-- n anonymous pieces of one place and condition, free to act on: not out on a
-- booking, outside kits first. Locked, so two edits never pick the same rows.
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
      and not exists (select 1 from booking_line_units b where b.unit_id = u.id and b.returned_at is null)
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
  insert into condition_reports (item_id, location_id, booking_id, condition, quantity, note, reported_by)
  values (p_item, p_location, p_booking, p_condition, n, p_note, p_by);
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
  insert into condition_reports (item_id, unit_id, location_id, booking_id, condition, quantity, note, reported_by)
  values (u.item_id, u.id, u.location_id, p_booking, p_condition, 1, p_note, p_by);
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
create function visible_items(p_user uuid) returns setof items
language sql stable as $$
  with me as (
    select id, role from users where id = p_user and status = 'active'
  ),
  my_collectifs as (
    select m.collectif_id from collectif_members m
    join collectifs c on c.id = m.collectif_id and c.status = 'active'
    where m.user_id = p_user and m.status = 'active'
  ),
  my_actors as (                      -- me and the collectifs I belong to
    select id from me union select collectif_id from my_collectifs
  ),
  co_members as (                     -- people who share a collectif with me
    select distinct m.user_id from collectif_members m
    where m.status = 'active' and m.collectif_id in (select collectif_id from my_collectifs)
  )
  select i.* from items i join actors a on a.id = i.owner_id
  where exists (select 1 from me)
    and (
      exists (select 1 from me where role in ('moderator', 'admin'))           -- staff (ADR 0025)
      or i.owner_id in (select id from my_actors)                             -- mine, my collectifs'
      or (coalesce(i.visibility, a.default_visibility) = 'collectifs'         -- a co-member's own
          and i.owner_id in (select user_id from co_members))
      or coalesce(i.visibility, a.default_visibility) = 'public'              -- V1.1
      or exists (select 1 from item_units u join locations lo on lo.id = u.location_id
                 where u.item_id = i.id and u.retired_at is null
                   and lo.owner_id in (select id from my_actors))                     -- I keep a piece
      or exists (select 1 from shares s                                       -- V1.1
                 where (s.item_id = i.id or s.owner_id = i.owner_id)
                   and s.grantee_id in (select id from my_actors)
                   and (s.expires_at is null or s.expires_at > now()))
    )
$$;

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
       item_lendable_quantity(i.id) as lendable,
       coalesce((select sum(l.quantity - coalesce(l.returned_quantity, 0))
                 from booking_lines l join bookings b on b.id = l.booking_id
                 where l.item_id = i.id and b.status = 'out'), 0)::int as out_now,
       item_available(i.id, tstzrange(now(), now() + interval '1 day')) as free_today
from items i
where i.archived_at is null;

create view kit_contents as
select k.id as kit_id, k.label as kit_label, u.item_id,
       count(*)::int as quantity,
       count(*) filter (where u.condition in ('repair', 'broken'))::int as not_lendable,
       array_agg(u.label order by u.label) filter (where u.label is not null) as labels
from kits k join item_units u on u.kit_id = k.id and u.retired_at is null
group by k.id, k.label, u.item_id;

create view loan_history as
select l.item_id, b.id as booking_id, b.owner_id, b.requester_id, b.requested_by,
       lower(b.period) as starts_at, upper(b.period) as ends_at,
       l.quantity, l.checked_out_at, l.returned_at, l.returned_quantity,
       b.status, b.purpose, b.decided_at, b.decision_note
from booking_lines l join bookings b on b.id = l.booking_id;
```
