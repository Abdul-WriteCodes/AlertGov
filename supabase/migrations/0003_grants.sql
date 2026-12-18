-- Table privileges for the Supabase API roles.
-- Row-level security decides WHICH rows; these grants decide whether a role may touch the table at all.
-- Newer Supabase projects do not grant these automatically ("permission denied for table ...").
-- Safe to run more than once.

grant usage on schema public to anon, authenticated, service_role;

-- Public transparency data: readable by everyone (RLS policies in 0001 still apply)
grant select on clusters, agencies, categories, jurisdiction_rules to anon, authenticated;

-- Staff only (RLS limits rows further)
grant select on profiles, status_history to authenticated;

-- Server side: the service role runs the AI pipeline and writes reports
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Tables and functions added later get the same server access
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
