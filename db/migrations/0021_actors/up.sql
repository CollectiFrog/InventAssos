-- Actors (ADR 0040, US-0.11.1): a person and a collectif share one ID space, so every owner is one
-- `owner_id` instead of a `collectif_id ⊕ user_id` pair. IDs do not change: an actor takes the ID of
-- its account or collectif. Not reversible without a backup (ADR 0040).
create table actors (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  default_visibility text not null default 'collectifs',
  -- How early the owner wants its kits requested (V1.3); 0 until then.
  notice_period interval not null default '0 days',
  constraint actors_kind_ck check (kind in ('person', 'collectif')),
  constraint actors_visibility_ck check (default_visibility in ('private', 'collectifs', 'public')),
  constraint actors_notice_ck check (notice_period >= interval '0'),
  constraint actors_id_kind_uq unique (id, kind)
);
create index actors_public_idx on actors (id) where default_visibility = 'public';

insert into actors (id, kind) select id, 'person' from users;
insert into actors (id, kind) select id, 'collectif' from collectifs;

-- (id, kind) ties each account and collectif to an actor of its own kind.
alter table users add column kind text not null default 'person'
  constraint users_kind_ck check (kind = 'person');
alter table users add constraint users_actor_fk foreign key (id, kind)
  references actors (id, kind) on delete cascade;
alter table collectifs add column kind text not null default 'collectif'
  constraint collectifs_kind_ck check (kind = 'collectif');
alter table collectifs add constraint collectifs_actor_fk foreign key (id, kind)
  references actors (id, kind) on delete cascade;

-- Locations: one owner.
alter table locations add column owner_id uuid references actors (id) on delete cascade;
update locations set owner_id = coalesce(collectif_id, user_id);
alter table locations alter column owner_id set not null;
alter table locations drop column collectif_id, drop column user_id;
create index locations_owner_idx on locations (owner_id);
-- Two locations of one owner may not share a name (case and accents ignored): an import maps a
-- location by its name. Existing duplicates get a number first, so the index can be built.
update locations l set name = l.name || ' (' || d.n || ')'
from (
  select id, row_number() over (partition by owner_id, inv_fold(trim(name)) order by created_at, id) as n
  from locations
) d
where d.id = l.id and d.n > 1;
create unique index locations_name_uq on locations (owner_id, inv_fold(trim(name)));

-- Items: one owner; the reference stays unique per owner.
alter table items add column owner_id uuid references actors (id) on delete restrict;
update items set owner_id = coalesce(owner_collectif_id, owner_user_id);
alter table items alter column owner_id set not null;
alter table items drop column owner_collectif_id, drop column owner_user_id;
alter table items add constraint items_id_owner_uq unique (id, owner_id);
create index items_owner_idx on items (owner_id);
create unique index items_ref_uq on items (owner_id, inv_fold(ref)) where ref is not null;

-- Import templates: one per owner.
alter table import_templates add column owner_id uuid references actors (id) on delete cascade;
update import_templates set owner_id = coalesce(collectif_id, user_id);
alter table import_templates alter column owner_id set not null;
alter table import_templates drop column collectif_id, drop column user_id;
alter table import_templates add constraint import_templates_owner_uq unique (owner_id);

-- Dead columns: never used for a decision (is_platform_admin, rights come from the e-mail list and
-- `role`), never set (parent_id).
alter table users drop column is_platform_admin;
alter table categories drop column parent_id;

-- An account or a collectif is an actor: created with it, deleted with it. Deleting the actor
-- cascades to locations and is refused while it owns items, as the old foreign keys did.
create function actor_for_row() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into actors (id, kind) values (new.id, tg_argv[0]) on conflict (id) do nothing;
    return new;
  end if;
  delete from actors where id = old.id;
  return old;
end $$;
create trigger users_actor before insert on users
  for each row execute function actor_for_row('person');
create trigger users_actor_delete after delete on users
  for each row execute function actor_for_row('person');
create trigger collectifs_actor before insert on collectifs
  for each row execute function actor_for_row('collectif');
create trigger collectifs_actor_delete after delete on collectifs
  for each row execute function actor_for_row('collectif');
