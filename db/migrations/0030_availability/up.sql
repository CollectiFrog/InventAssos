-- Availability (V1.4, ADR 0044): an item shows when it is free once its owner turns that on, and
-- its owner notes what goes out, as bookings already accepted. Off for every item: nothing changes
-- until someone chooses to.
alter table items add column shows_availability boolean not null default false;

-- Whole days in the platform's time zone, both included, as the range bookings store.
create function local_days(first_day date, last_day date) returns tstzrange
  language sql immutable strict parallel safe
  return tstzrange(
    first_day::timestamp at time zone 'Europe/Paris',
    (last_day + 1)::timestamp at time zone 'Europe/Paris'
  );

-- Pieces taken outside any kit, by count (« 12 cables »). Period and status are copies the foreign
-- key keeps in step, as in booking_kits.
create table booking_items (
  booking_id uuid not null,
  owner_id uuid not null,
  item_id uuid not null,
  quantity integer not null,
  period tstzrange not null,
  status text not null,
  primary key (booking_id, item_id),
  constraint booking_items_booking_fk foreign key (booking_id, period, status)
    references bookings (id, period, status) on update cascade on delete cascade,
  constraint booking_items_owner_fk foreign key (booking_id, owner_id) references bookings (id, owner_id),
  constraint booking_items_item_fk foreign key (item_id, owner_id)
    references items (id, owner_id) on delete cascade,
  constraint booking_items_quantity_ck check (quantity between 1 and 9999)
);
create index booking_items_item_idx on booking_items (item_id);

-- An item that changes owner leaves the outings of its former owner.
create function items_leave_bookings() returns trigger language plpgsql as $$
begin
  delete from booking_items where item_id = old.id;
  return new;
end $$;
create trigger items_leave_bookings before update of owner_id on items
  for each row when (old.owner_id is distinct from new.owner_id)
  execute function items_leave_bookings();

-- « Lendable » limits what others may ask for; an owner may note any kit of theirs as out.
create or replace function booking_kits_check() returns trigger language plpgsql as $$
declare k kits; v_notice interval;
begin
  select * into k from kits where id = new.kit_id;
  select notice_period into v_notice from actors where id = k.owner_id;
  if k.retired_at is not null or (new.status = 'requested' and not k.lendable) then
    raise exception 'kit % is not lendable', k.label using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and new.status = 'requested' and lower(new.period) < now() + v_notice then
    raise exception 'kit % needs % notice', k.label, v_notice using errcode = '23514';
  end if;
  return new;
end $$;
