-- 0008: location accuracy. Run after 0007. Safe to run more than once.
-- RUN THIS BEFORE DEPLOYING THE NEW CODE: the dashboards read loc_radius_m, so they fail until it exists.
--
-- Why: a pin is only as good as the phone's GPS or the resident's tap, and until now nobody could tell
-- how good. We now keep (a) how each report's pin was made and how accurate it was, and (b) for each issue
-- a best-estimate position plus a radius ("the true spot is within this many metres of the dot").

-- 1. Per report: how the pin was made, and the accuracy the phone reported (metres, GPS only).
alter table reports add column if not exists loc_source text;       -- gps | pin | adjusted
alter table reports add column if not exists loc_accuracy_m numeric; -- null when the pin was placed by hand

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'reports_loc_source_chk') then
    alter table reports add constraint reports_loc_source_chk
      check (loc_source is null or loc_source in ('gps', 'pin', 'adjusted'));
  end if;
end $$;

-- 2. Per issue: the radius of doubt around the dot.
alter table clusters add column if not exists loc_radius_m numeric;

-- 3. Work out an issue's position from ALL its reports, trusting accurate ones more.
--    Each report's weight is 1 / accuracy^2. A hand-placed pin counts as about 25 m; an old report with
--    no accuracy recorded counts as about 60 m. The radius is the larger of (a) the combined uncertainty and
--    (b) the weighted spread of the reports around the estimate. Because the spread is weighted too, a pin
--    that admitted it was rough (say 600 m) does not widen the doubt, but two confident pins that disagree do.
create or replace function refresh_cluster_location(p_cluster uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_lat double precision; v_lng double precision; v_sigma double precision; v_spread double precision; v_n int;
begin
  select sum(lat * w) / sum(w), sum(lng * w) / sum(w), sqrt(1.0 / sum(w)), count(*)
    into v_lat, v_lng, v_sigma, v_n
  from (
    select lat, lng,
           1.0 / power(greatest(coalesce(loc_accuracy_m,
                                         case loc_source when 'pin' then 25 when 'adjusted' then 25 else 60 end), 5), 2) as w
    from reports where cluster_id = p_cluster
  ) t;

  if v_n is null or v_n = 0 or v_lat is null then return; end if;

  select coalesce(sqrt(sum(w * power(d, 2)) / sum(w)), 0)
    into v_spread
  from (
    select st_distance(geog, st_setsrid(st_makepoint(v_lng, v_lat), 4326)::geography) as d,
           1.0 / power(greatest(coalesce(loc_accuracy_m,
                                         case loc_source when 'pin' then 25 when 'adjusted' then 25 else 60 end), 5), 2) as w
    from reports where cluster_id = p_cluster
  ) t;

  update clusters
     set lat = v_lat, lng = v_lng,
         loc_radius_m = round(least(greatest(v_sigma, v_spread), 5000)::numeric, 0)
   where id = p_cluster;
end $$;

revoke all on function refresh_cluster_location(uuid) from public, anon, authenticated;
grant execute on function refresh_cluster_location(uuid) to service_role;

-- 4. Fill existing issues: a radius of "about 60 m" is the honest guess for pins that never recorded accuracy.
update clusters set loc_radius_m = 60 where loc_radius_m is null;

-- 5. The public view keeps every internal field blank. New columns go on the end.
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
  first_reported_at, updated_at,
  null::jsonb        as routing_facts,
  false              as manually_routed,
  null::numeric      as loc_radius_m
from clusters;
