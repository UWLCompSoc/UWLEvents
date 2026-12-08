-- Grant API roles the table privileges required for RLS policies to take effect.
-- RLS remains enabled and is still the row-level access control for these tables.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;

-- Cover public tables added by future SQL migrations run as the current migration role.
alter default privileges in schema public
  grant select on tables to anon, authenticated;
alter default privileges in schema public
  grant insert, update, delete on tables to authenticated;
