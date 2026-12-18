-- 0004: human-review routing + strict department isolation.
-- Run after 0001, 0002 and 0003 in the Supabase SQL editor. Safe to run more than once.
--
-- Why this exists: until now "officers only see their agency" was enforced by a filter in the
-- browser code, while RLS let EVERY visitor read EVERY cluster (policy "public read clusters").
-- Anyone with the public anon key could read all agencies' issues and the AI routing internals.
-- This migration moves the boundary into Postgres, where the UI cannot bypass it.

-- ---------------------------------------------------------------------------------------------
-- 1. Two new columns on clusters
--    agency_code            = who owns the issue NOW (set only when the AI is confident, or a human decides)
--    suggested_agency_code  = the AI's best guess while a human still has to confirm
--    ai_agency_code         = what the AI picked first, kept so wrong routing can be measured and audited
-- ---------------------------------------------------------------------------------------------
alter table clusters add column if not exists suggested_agency_code text references agencies(code);
alter table clusters add column if not exists ai_agency_code text references agencies(code);

-- An officer account must always belong to an agency (NOT VALID: existing rows are not re-checked).
alter table profiles drop constraint if exists officer_needs_agency;
alter table profiles add constraint officer_needs_agency
  check (role <> 'officer' or agency_code is not null) not valid;

-- ---------------------------------------------------------------------------------------------
-- 2. Backfill existing issues to the new rule: unsure routing is NOT assigned to a department.
-- ---------------------------------------------------------------------------------------------
update clusters
   set ai_agency_code = case when agency_code = 'ALERTGOV_TRIAGE' then null else agency_code end
 where ai_agency_code is null and manually_routed = false and agency_code is not null;

update clusters
   set suggested_agency_code = ai_agency_code,
       agency_code = null
 where manually_routed = false
   and status = 'open'
   and agency_code is not null
   and (needs_review or jurisdiction_uncertain or agency_code = 'ALERTGOV_TRIAGE');

-- ---------------------------------------------------------------------------------------------
-- 3. Role helpers (security definer so policies can read profiles without recursion)
-- ---------------------------------------------------------------------------------------------
create or replace function is_triage_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where user_id = auth.uid() and role = 'triage_admin');
$$;

create or replace function my_agency() returns text
language sql stable security definer set search_path = public as $$
  select agency_code from profiles where user_id = auth.uid() and role = 'officer';
$$;

revoke all on function is_triage_admin() from public, anon;
revoke all on function my_agency() from public, anon;
grant execute on function is_triage_admin() to authenticated;
grant execute on function my_agency() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. Public data goes through a view that blanks every internal routing field.
--    Same column names as clusters, so the public screens keep working unchanged.
--    (The view runs with its owner's rights on purpose: that is how the public reads
--    clusters without having any access to the table itself.)
-- ---------------------------------------------------------------------------------------------
create or replace view public_issues as
select
  id, category, title, summary, lat, lng, lga, status,
  report_count, affected_count, priority_score, priority_level,
  '[]'::jsonb        as priority_factors,
  null::text         as agency_code,
  null::text         as routing_rationale,
  null::numeric      as routing_confidence,
  false              as jurisdiction_uncertain,
  false              as needs_review,
  null::text         as suggested_agency_code,
  null::text         as ai_agency_code,
  first_reported_at, updated_at
from clusters;

comment on view public_issues is 'Public, read-only projection of clusters. Routing internals are blanked on purpose.';

revoke all on public_issues from public;
grant select on public_issues to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. clusters: no public access; admins read all, officers read only their own agency
-- ---------------------------------------------------------------------------------------------
revoke all on clusters from anon;
revoke insert, update, delete, truncate on clusters from authenticated;
grant select on clusters to authenticated;

drop policy if exists "public read clusters" on clusters;
drop policy if exists "staff read clusters" on clusters;
create policy "staff read clusters" on clusters for select to authenticated
  using (is_triage_admin() or agency_code = my_agency());

-- ---------------------------------------------------------------------------------------------
-- 6. status_history: same scope as the issue it belongs to
-- ---------------------------------------------------------------------------------------------
drop policy if exists "staff read history" on status_history;
create policy "staff read history" on status_history for select to authenticated
  using (
    is_triage_admin()
    or exists (select 1 from clusters c where c.id = status_history.cluster_id and c.agency_code = my_agency())
  );

-- ---------------------------------------------------------------------------------------------
-- 7. Report photos: officers only get photos of reports inside their own agency's issues
-- ---------------------------------------------------------------------------------------------
create or replace function can_read_report_image(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_triage_admin() or exists (
    select 1 from reports r join clusters c on c.id = r.cluster_id
    where r.image_path = p_name and c.agency_code = my_agency()
  );
$$;
revoke all on function can_read_report_image(text) from public, anon;
grant execute on function can_read_report_image(text) to authenticated;

drop policy if exists "staff read report images" on storage.objects;
create policy "staff read report images" on storage.objects for select to authenticated
  using (bucket_id = 'report-images' and can_read_report_image(name));

-- ---------------------------------------------------------------------------------------------
-- 8. Admin reassignment: validates the target, clears the AI suggestion, and writes a clear audit note
--    (same signature as before, so existing grants stay in place)
-- ---------------------------------------------------------------------------------------------
create or replace function reassign_issue(p_cluster uuid, p_agency text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me profiles; c clusters; target agencies; new_status issue_status; what text;
begin
  select * into me from profiles where user_id = auth.uid();
  if me.role is distinct from 'triage_admin' then raise exception 'not authorised'; end if;

  select * into c from clusters where id = p_cluster;
  if c.id is null then raise exception 'not found'; end if;

  select * into target from agencies where code = p_agency;
  if target.code is null or target.level = 'triage' then raise exception 'unknown agency'; end if;

  new_status := case when c.status = 'open' then 'triaged'::issue_status else c.status end;

  what := case
    when c.agency_code is not null and c.agency_code <> p_agency then 'Reassigned from ' || c.agency_code || ' to ' || p_agency
    when c.agency_code is null and c.suggested_agency_code = p_agency then 'Assigned to ' || p_agency || ' (AI suggestion confirmed)'
    when c.agency_code is null and c.suggested_agency_code is not null then 'Assigned to ' || p_agency || ' (AI had suggested ' || c.suggested_agency_code || ')'
    else 'Assigned to ' || p_agency
  end;

  update clusters
     set agency_code = p_agency,
         suggested_agency_code = null,
         manually_routed = true,
         jurisdiction_uncertain = false,
         needs_review = false,
         status = new_status,
         updated_at = now(),
         routing_rationale = coalesce(routing_rationale, '') || ' | Human triage: ' || coalesce(p_note, 'reassigned')
   where id = p_cluster;

  insert into status_history (cluster_id, from_status, to_status, note, actor)
  values (p_cluster, c.status, new_status, what || coalesce(': ' || p_note, ''), auth.uid());
end $$;
