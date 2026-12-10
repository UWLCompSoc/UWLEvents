-- Hackathon home page: organiser-written FAQs per event, shown as an accordion to confirmed attendees.
-- Stored as [{ "q": "...", "a": "..." }]. Organisers already edit events under the existing row-level
-- security policies, so no new policy is needed. Agenda items may also carry an optional "day" number
-- (1 = first day of the event); that needs no schema change because agenda is already jsonb.

alter table public.events add column if not exists faqs jsonb not null default '[]';

alter table public.events drop constraint if exists events_faqs_shape;
alter table public.events add constraint events_faqs_shape check (
  jsonb_typeof(faqs) = 'array'
  and jsonb_array_length(faqs) <= 30
  and octet_length(faqs::text) <= 30000
);
