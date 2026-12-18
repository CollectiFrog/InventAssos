-- Phones shown by choice (US-1.0.3, GDPR art. 7): a phone is only shown to others once its person
-- (or a collectif's responsible) switches sharing on; the date kept is the proof of that consent.
-- Phones already saved stay saved, unshared: silence is not consent.
alter table users add column phone_shared_at timestamptz;
alter table collectifs add column contact_phone_shared_at timestamptz;
