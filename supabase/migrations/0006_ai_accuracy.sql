-- 0006: AI accuracy for admins. Run after 0005. Safe to run more than once.
--
-- To judge the AI we need to know, for each issue, whether it was CONFIDENT when it routed
-- (it assigned a department itself) or UNSURE (it only suggested one for a human to confirm).
-- The AI's first pick (ai_agency_code) is already stored; this adds the confidence flag.

alter table clusters add column if not exists ai_was_confident boolean;

-- Existing issues nobody has touched: confident if a department was assigned. Human-decided ones stay unknown.
update clusters set ai_was_confident = (agency_code is not null)
 where ai_was_confident is null and manually_routed = false;

-- One call returns every number the accuracy page needs. Admin only.
create or replace function ai_accuracy(p_days int default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not is_triage_admin() then raise exception 'not authorised'; end if;

  with c as (
    select * from clusters
     where p_days is null or first_reported_at >= now() - make_interval(days => p_days)
  )
  select jsonb_build_object(
    'total',               count(*),
    'ai_alone',            count(*) filter (where not manually_routed and agency_code is not null),
    'awaiting',            count(*) filter (where agency_code is null),
    'human_decided',       count(*) filter (where manually_routed),
    'confident_total',     count(*) filter (where ai_was_confident),
    'confident_corrected', count(*) filter (where ai_was_confident and manually_routed and ai_agency_code is distinct from agency_code),
    'unsure_total',        count(*) filter (where ai_was_confident is false),
    'unsure_decided',      count(*) filter (where ai_was_confident is false and manually_routed),
    'suggestion_accepted', count(*) filter (where ai_was_confident is false and manually_routed and ai_agency_code = agency_code),
    'history_unknown',     count(*) filter (where manually_routed and ai_was_confident is null),
    'by_category', coalesce((
      select jsonb_agg(jsonb_build_object('category', category, 'total', n, 'corrected', k) order by n desc)
        from (select category, count(*) n,
                     count(*) filter (where manually_routed and ai_agency_code is distinct from agency_code) k
                from c where ai_agency_code is not null group by category) q
    ), '[]'::jsonb),
    'top_corrections', coalesce((
      select jsonb_agg(jsonb_build_object('from', ai_agency_code, 'to', agency_code, 'n', n) order by n desc)
        from (select ai_agency_code, agency_code, count(*) n
                from c
               where manually_routed and ai_agency_code is not null and ai_agency_code is distinct from agency_code
               group by 1, 2 order by n desc limit 8) q
    ), '[]'::jsonb)
  ) into r from c;

  return r;
end $$;

revoke all on function ai_accuracy(int) from public, anon;
grant execute on function ai_accuracy(int) to authenticated;
