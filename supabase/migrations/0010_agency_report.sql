-- 0010: summary reports for departments and for the government admin. Run after 0009. Safe to run more than once.
--
-- One call returns every number the report page needs. Who sees what is decided HERE, on the server:
--   * department officer  -> always their own department only (the argument p_agency is ignored)
--   * government admin    -> all departments, or one department if p_agency is given
--   * anyone else         -> refused
--
-- The result holds counts, local-government-area totals and issue titles (already public through the
-- public_issues view). It never contains exact coordinates, citizen descriptions or photos.
--
-- Definitions used in the report:
--   active     = status open, triaged or in_progress (not resolved, not passed on)
--   new        = issues whose first report arrived inside the chosen range
--   resolved   = issues marked resolved inside the chosen range
--   time to resolve = days from the first report to the moment it was marked resolved (median)

create or replace function agency_report(p_days int default 30, p_agency text default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me profiles;
  v_agency text;
  v_since  timestamptz;
  r jsonb;
begin
  select * into me from profiles where user_id = auth.uid();
  if me.user_id is null then raise exception 'not authorised'; end if;

  if me.role = 'officer' then
    if me.agency_code is null then raise exception 'not authorised'; end if;
    v_agency := me.agency_code;            -- an officer can never widen this
  elsif me.role = 'triage_admin' then
    v_agency := p_agency;                  -- null = every department
  else
    raise exception 'not authorised';
  end if;

  if p_days is not null and (p_days < 1 or p_days > 3650) then raise exception 'invalid range'; end if;
  v_since := case when p_days is null then '-infinity'::timestamptz else now() - make_interval(days => p_days) end;

  with s as (
    select c.*, a.name as agency_name
      from clusters c
      left join agencies a on a.code = c.agency_code
     where v_agency is null or c.agency_code = v_agency
  ),
  tot as (
    select
      count(*) filter (where first_reported_at >= v_since)                                         as new_issues,
      coalesce(sum(report_count) filter (where first_reported_at >= v_since), 0)                   as new_reports,
      count(*) filter (where status in ('open','triaged','in_progress'))                           as active,
      count(*) filter (where status in ('open','triaged','in_progress') and priority_level in ('critical','high')) as urgent,
      count(*) filter (where status in ('open','triaged','in_progress') and agency_code is null)   as awaiting_routing,
      count(*) filter (where status = 'resolved' and resolved_at >= v_since)                       as resolved_period,
      round((percentile_cont(0.5) within group (order by extract(epoch from resolved_at - first_reported_at) / 86400.0)
              filter (where status = 'resolved' and resolved_at >= v_since))::numeric, 1)          as median_days,
      round((max(extract(epoch from now() - first_reported_at) / 86400.0)
              filter (where status in ('open','triaged','in_progress')))::numeric, 0)              as oldest_days,
      count(*) filter (where status = 'open')        as st_open,
      count(*) filter (where status = 'triaged')     as st_triaged,
      count(*) filter (where status = 'in_progress') as st_in_progress,
      count(*) filter (where status = 'resolved')    as st_resolved,
      count(*) filter (where status = 'referred')    as st_referred
    from s
  ),
  wk as (
    select generate_series(
             date_trunc('week', now() at time zone 'Africa/Lagos') - interval '7 weeks',
             date_trunc('week', now() at time zone 'Africa/Lagos'),
             interval '1 week') as w
  )
  select jsonb_build_object(
    'generated_at', now(),
    'days',         p_days,
    'scope', jsonb_build_object(
      'all',         v_agency is null,
      'agency_code', v_agency,
      'agency_name', (select name from agencies where code = v_agency)
    ),
    'totals', (select jsonb_build_object(
        'new_issues', new_issues, 'new_reports', new_reports, 'active', active, 'urgent', urgent,
        'awaiting_routing', awaiting_routing, 'resolved_period', resolved_period,
        'median_days', median_days, 'oldest_days', oldest_days,
        'by_status', jsonb_build_object('open', st_open, 'triaged', st_triaged, 'in_progress', st_in_progress,
                                        'resolved', st_resolved, 'referred', st_referred)
      ) from tot),
    'by_category', coalesce((
      select jsonb_agg(jsonb_build_object('category', category, 'new', n, 'active', a) order by a desc, n desc)
        from (select category,
                     count(*) filter (where first_reported_at >= v_since) as n,
                     count(*) filter (where status in ('open','triaged','in_progress')) as a
                from s group by category) q
       where n > 0 or a > 0
    ), '[]'::jsonb),
    'by_lga', coalesce((
      select jsonb_agg(jsonb_build_object('lga', lga, 'new', n, 'active', a) order by a desc, n desc)
        from (select coalesce(nullif(trim(lga), ''), 'Not stated') as lga,
                     count(*) filter (where first_reported_at >= v_since) as n,
                     count(*) filter (where status in ('open','triaged','in_progress')) as a
                from s group by 1
               having count(*) filter (where first_reported_at >= v_since) > 0
                   or count(*) filter (where status in ('open','triaged','in_progress')) > 0
               order by 3 desc, 2 desc limit 8) q
    ), '[]'::jsonb),
    'trend', coalesce((
      select jsonb_agg(jsonb_build_object(
               'week', to_char(wk.w, 'YYYY-MM-DD'),
               'new', (select count(*) from s where date_trunc('week', s.first_reported_at at time zone 'Africa/Lagos') = wk.w),
               'resolved', (select count(*) from s where s.status = 'resolved' and s.resolved_at is not null
                              and date_trunc('week', s.resolved_at at time zone 'Africa/Lagos') = wk.w)
             ) order by wk.w)
        from wk
    ), '[]'::jsonb),
    'needs_attention', coalesce((
      select jsonb_agg(jsonb_build_object(
               'title', title, 'lga', lga, 'status', status, 'priority', priority_level,
               'reports', report_count, 'age_days', floor(extract(epoch from now() - first_reported_at) / 86400.0),
               'agency', agency_name) order by priority_score desc, first_reported_at asc)
        from (select * from s where status in ('open','triaged','in_progress')
               order by priority_score desc, first_reported_at asc limit 5) q
    ), '[]'::jsonb),
    -- Per-department table: admin overview only. Officers never see other departments.
    'by_agency', case when me.role = 'triage_admin' then coalesce((
      select jsonb_agg(jsonb_build_object(
               'code', code, 'name', name, 'new', n, 'active', a, 'resolved', res, 'median_days', med, 'oldest_days', old
             ) order by a desc, n desc)
        from (select agency_code as code, max(agency_name) as name,
                     count(*) filter (where first_reported_at >= v_since) as n,
                     count(*) filter (where status in ('open','triaged','in_progress')) as a,
                     count(*) filter (where status = 'resolved' and resolved_at >= v_since) as res,
                     round((percentile_cont(0.5) within group (order by extract(epoch from resolved_at - first_reported_at) / 86400.0)
                              filter (where status = 'resolved' and resolved_at >= v_since))::numeric, 1) as med,
                     round((max(extract(epoch from now() - first_reported_at) / 86400.0)
                              filter (where status in ('open','triaged','in_progress')))::numeric, 0) as old
                from s where agency_code is not null group by agency_code) q
       where n > 0 or a > 0 or res > 0
    ), '[]'::jsonb) else '[]'::jsonb end
  ) into r;

  return r;
end $$;

revoke all on function agency_report(int, text) from public, anon;
grant execute on function agency_report(int, text) to authenticated;
