-- Pieces and kits (ADR 0040, US-0.11.1): an item's stock is one row per physical piece, labelled or
-- not; bulk is a count of the unlabelled ones. Kits (« lots ») group pieces stored, moved and later
-- lent together. Condition reports date each change of condition. Not reversible without a backup.

create table kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references actors (id) on delete restrict,
  label text not null,                       -- « LOT-A valise rouge »
  location_id uuid not null references locations (id) on delete restrict,
  lendable boolean not null default false,   -- V1.4
  notes text,
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kits_label_ck check (
    label = btrim(label) and length(label) between 1 and 60 and label !~ '[\u0001-\u001f\u007f-\u009f]'
  ),
  constraint kits_id_owner_uq unique (id, owner_id),
  constraint kits_id_location_uq unique (id, location_id)
);
-- A retired kit frees its name.
create unique index kits_label_uq on kits (owner_id, inv_fold(label)) where retired_at is null;
create index kits_location_idx on kits (location_id);

create table item_units (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null,
  owner_id uuid not null,
  label text,                                -- STRIP-07; null for an anonymous piece
  serial_number text,
  location_id uuid not null references locations (id) on delete restrict,
  condition text,                            -- null: not stated
  kit_id uuid,
  notes text,
  acquired_at date,
  retired_at timestamptz,
  retire_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The piece's owner is its item's: on update cascade follows a change of the item's owner.
  constraint item_units_item_fk foreign key (item_id, owner_id)
    references items (id, owner_id) on delete cascade on update cascade,
  constraint item_units_kit_owner_fk foreign key (kit_id, owner_id) references kits (id, owner_id),
  -- A piece in a kit sits where the kit sits; moving the kit moves it.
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
create unique index item_units_serial_uq on item_units (item_id, serial_number)
  where serial_number is not null;
create index item_units_item_idx on item_units (item_id, location_id, condition) where retired_at is null;
create index item_units_location_idx on item_units (location_id);
create index item_units_kit_idx on item_units (kit_id) where kit_id is not null;

create table condition_reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items (id) on delete cascade,
  unit_id uuid references item_units (id) on delete set null,
  booking_id uuid,                           -- V1.4, foreign key added with bookings
  condition text not null,
  quantity integer not null default 1,
  note text,
  reported_by uuid references users (id) on delete set null,
  reported_at timestamptz not null default now(),
  constraint condition_reports_condition_ck check (condition in ('new', 'good', 'worn', 'repair', 'broken')),
  constraint condition_reports_quantity_ck check (quantity >= 1),
  constraint condition_reports_unit_ck check (unit_id is null or quantity = 1)
);
create index condition_reports_item_idx on condition_reports (item_id, reported_at desc);
create index condition_reports_unit_idx on condition_reports (unit_id) where unit_id is not null;

-- One piece per unit of each item. A serial number goes to the piece when the item is a single
-- unit, else to every piece's notes; an archived item's pieces are retired, so its history stays.
insert into item_units (item_id, owner_id, serial_number, location_id, condition, notes,
                        retired_at, retire_reason, created_at)
select i.id, i.owner_id,
       case when i.quantity = 1 then i.serial_number end,
       i.location_id, i.condition,
       case when i.quantity > 1 and i.serial_number is not null
            then 'N° de série : ' || i.serial_number end,
       i.archived_at,
       case when i.archived_at is not null then
         case when i.archive_reason in ('sold', 'lost', 'broken') then i.archive_reason else 'other' end
       end,
       i.created_at
from items i, generate_series(1, i.quantity);

alter table items
  drop column quantity,
  drop column location_id,
  drop column condition,
  drop column serial_number;
