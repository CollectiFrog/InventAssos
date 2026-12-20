-- Reports (US-1.0.8, GDPR audit G7): anyone may report an item or its photo, members from the item
-- page, people without an account through a public form. Moderators decide; a decided report is
-- kept 12 months (US-1.0.6), an open one until decided.
create table reports (
  id uuid primary key default gen_random_uuid(),
  -- The item concerned; a public report may name none (it describes the page in `page`).
  item_id uuid references items (id) on delete set null,
  target text not null,
  reason text not null,
  note text,
  -- Public form only: the page or content, as typed, and an optional e-mail to answer.
  page text,
  contact text,
  -- The member who reported; null for the public form.
  reported_by uuid references users (id),
  status text not null default 'open',
  decided_by uuid references users (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint reports_target_ck check (target in ('item', 'photo', 'other')),
  constraint reports_reason_ck check (reason in ('image', 'personal_data', 'illegal', 'other')),
  constraint reports_status_ck check (status in ('open', 'removed', 'kept')),
  constraint reports_decided_ck check ((status = 'open') = (decided_at is null)),
  constraint reports_note_len_ck check (char_length(note) <= 1000),
  constraint reports_page_len_ck check (char_length(page) <= 500),
  constraint reports_contact_len_ck check (char_length(contact) <= 254)
);
create index reports_open_idx on reports (created_at) where status = 'open';
create index reports_item_idx on reports (item_id);
create index reports_decided_idx on reports (decided_at) where decided_at is not null;

-- A reported photo can be hidden while moderators look (US-1.0.8): only staff still see it.
alter table item_photos add column hidden_at timestamptz;
