-- Sharing beyond one's collectifs (US-1.3, ADR 0043): an item may override its owner's default
-- visibility (`actors.default_visibility`, ADR 0040). Null follows the owner; every item starts so,
-- and every owner starts at « collectifs »: nothing is shared until someone chooses to.
alter table items add column visibility text;
alter table items add constraint items_visibility_ck
  check (visibility in ('private', 'collectifs', 'public'));
create index items_public_idx on items (id) where visibility = 'public';
