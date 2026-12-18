-- 0007: store WHY the system routed an issue the way it did, as data (not just a sentence).
-- Run after 0006. Safe to run more than once.
-- The admin and officer screens use this to explain routing in plain words.

alter table clusters add column if not exists routing_facts jsonb;

-- One-time fill for existing issues, read from the sentence the system already wrote.
update clusters set routing_facts = jsonb_build_object(
  'reason', case
    when routing_rationale like '%No jurisdiction rule matched%'            then 'no_rule'
    when routing_rationale like '%could not be classified%'                 then 'unclassified'
    when routing_rationale like '%was not stated, so jurisdiction is uncertain%' then 'ownership_unknown'
    when needs_review or jurisdiction_uncertain                             then 'low_confidence'
    else 'clear' end,
  'ownership', coalesce((regexp_match(routing_rationale, 'ownership=([a-z]+)'))[1], 'unknown'),
  'rule_note', (regexp_match(routing_rationale, 'rule #[0-9]+: (.*?)\. Inputs:'))[1]
)
where routing_facts is null and routing_rationale is not null;

-- The public view keeps every internal field blank. New columns go on the end.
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
  false              as manually_routed
from clusters;
