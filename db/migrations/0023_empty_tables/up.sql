-- The rest of the target model (ADR 0040, US-0.11.1): the tables for the models catalogue, item
-- photos (V0.12), sharing (V1.1) and booking (V1.3 to V1.4), created empty so that these versions
-- need no migration; and the indexes the target model counts on at 100,000 items.
-- Both extensions are trusted: the database owner installs them, no superuser needed.

create extension if not exists btree_gist;   -- booking_kits: one kit, no overlapping periods
create extension if not exists pg_trgm;      -- search inside names

-- The shared catalogue (brand, range, model, data sheet). How it is fed and curated is an open point.
create table models (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references categories (id),
  brand text,
  product_line text,                         -- « gamme »
  model text not null,
  replacement_value numeric(10, 2),
  specs jsonb not null default '{}',
  status text not null default 'proposed',
  merged_into uuid references models (id),
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint models_model_ck check (length(trim(model)) > 0),
  constraint models_value_ck check (replacement_value is null or replacement_value >= 0),
  constraint models_status_ck check (status in ('proposed', 'validated', 'merged')),
  constraint models_merge_ck check ((status = 'merged') = (merged_into is not null))
);
create unique index models_identity_uq on models (inv_fold(trim(coalesce(brand, ''))), inv_fold(trim(model)));
create index models_category_idx on models (category_id);
create index models_search_trgm on models using gin (
  (inv_fold(coalesce(brand, '') || ' ' || coalesce(product_line, '') || ' ' || model)) gin_trgm_ops
);

alter table items add column model_id uuid references models (id) on delete set null;
create index items_category_idx on items (category_id);
create index items_model_idx on items (model_id);
create index items_name_trgm on items using gin (inv_fold(name) gin_trgm_ops);

-- Item photos (US-0.12.1): one per item for now (the unique key on item_id; several later means
-- dropping it). The file lives in a private MinIO bucket (ADR 0041); the database knows its key.
create table item_photos (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items (id) on delete cascade,
  position integer not null default 0,       -- 0: the main photo
  storage_key text not null unique,
  width integer not null,
  height integer not null,
  bytes integer not null,                    -- both variants
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint item_photos_one_per_item_uq unique (item_id),
  constraint item_photos_key_ck check (storage_key ~ '^items/[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  constraint item_photos_size_ck check (
    width between 1 and 1600 and height between 1 and 1600 and bytes between 1 and 3000000
  )
);

-- Files to delete from the object store: a photo replaced, or gone with its item.
create table storage_garbage (
  storage_key text primary key,
  queued_at timestamptz not null default now()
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

-- Sharing (V1.1): a whole inventory or one item, to see or to borrow; never to edit.
create table shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references actors (id) on delete cascade,
  item_id uuid references items (id) on delete cascade,
  grantee_id uuid not null references actors (id) on delete cascade,
  access text not null default 'see',
  expires_at timestamptz,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint shares_target_ck check (num_nonnulls(owner_id, item_id) = 1),
  constraint shares_access_ck check (access in ('see', 'borrow')),
  constraint shares_self_ck check (owner_id is distinct from grantee_id)
);
create unique index shares_inventory_uq on shares (owner_id, grantee_id, access) where owner_id is not null;
create unique index shares_item_uq on shares (item_id, grantee_id, access) where item_id is not null;
create index shares_grantee_idx on shares (grantee_id);
create index shares_owner_idx on shares (owner_id) where owner_id is not null;

-- Bookings (V1.3 to V1.4). What is lent is a kit; one booking, one owner.
create table bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references actors (id) on delete restrict,
  requester_id uuid references actors (id) on delete set null,   -- a person or a whole collectif
  requested_by uuid references users (id) on delete set null,    -- who clicked
  period tstzrange not null,
  purpose text,
  status text not null default 'requested',
  decided_by uuid references users (id) on delete set null,
  decided_at timestamptz,
  decision_note text,
  cancelled_by uuid references users (id) on delete set null,
  cancelled_at timestamptz,
  checked_out_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz not null default now(),
  constraint bookings_id_owner_uq unique (id, owner_id),
  constraint bookings_id_period_status_uq unique (id, period, status),
  constraint bookings_period_ck check (not isempty(period) and not lower_inf(period) and not upper_inf(period)),
  constraint bookings_status_ck check (
    status in ('requested', 'accepted', 'refused', 'cancelled', 'out', 'returned')
  ),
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

-- The kits of a booking. Period and status are copies the foreign key keeps in step, so that one
-- exclusion constraint forbids two accepted or out bookings of the same kit that overlap.
create table booking_kits (
  booking_id uuid not null,
  owner_id uuid not null,
  kit_id uuid not null,
  period tstzrange not null,
  status text not null,
  primary key (booking_id, kit_id),
  constraint booking_kits_booking_fk foreign key (booking_id, period, status)
    references bookings (id, period, status) on update cascade on delete cascade,
  constraint booking_kits_owner_fk foreign key (booking_id, owner_id) references bookings (id, owner_id),
  constraint booking_kits_kit_fk foreign key (kit_id, owner_id) references kits (id, owner_id),
  constraint booking_kits_no_overlap exclude using gist (kit_id with =, period with &&)
    where (status in ('accepted', 'out'))
);
create index booking_kits_kit_idx on booking_kits (kit_id);

-- What actually left, taken from the kits at check-out: the list to check at return.
create table booking_kit_units (
  booking_id uuid not null,
  kit_id uuid not null,
  unit_id uuid not null references item_units (id) on delete restrict,
  returned_at timestamptz,
  primary key (booking_id, unit_id),
  constraint booking_kit_units_kit_fk foreign key (booking_id, kit_id)
    references booking_kits (booking_id, kit_id) on delete cascade
);
create index booking_kit_units_unit_idx on booking_kit_units (unit_id);

-- A request names only a lendable kit, not retired, asked early enough (the owner's notice period).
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

alter table condition_reports
  add constraint condition_reports_booking_fk foreign key (booking_id) references bookings (id) on delete set null;
