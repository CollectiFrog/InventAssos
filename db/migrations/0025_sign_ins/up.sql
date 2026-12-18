-- Sign-ins (US-1.0.7): a log apart from the audit log, kept 12 months, that also gives each account
-- its last activity, which the inactivity purge needs (US-1.0.6). No IP address is kept here.
create table sign_ins (
  id bigint generated always as identity primary key,
  user_id uuid not null references users (id) on delete cascade,
  method text not null,
  at timestamptz not null default now(),
  constraint sign_ins_method_ck check (method in ('link', 'password'))
);
create index sign_ins_user_idx on sign_ins (user_id, at desc);
create index sign_ins_at_idx on sign_ins (at);

alter table users add column last_active_at timestamptz;
alter table users add column inactivity_warned_at timestamptz;
-- Until now nobody's sign-ins were kept: the newest session, or the last change, stands in for them.
update users u
set last_active_at = coalesce(
  (select max(s.created_at) from sessions s where s.user_id = u.id), u.updated_at, u.created_at
);
