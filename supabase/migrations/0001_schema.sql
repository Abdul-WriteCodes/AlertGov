-- AlertGov schema. Run in order: 0001 then 0002.
create extension if not exists postgis;
create extension if not exists vector;

create type issue_status as enum ('open','triaged','in_progress','resolved','referred');

-- Reference data (public read: routing rules are meant to be auditable)
create table agencies (
  code text primary key,
  name text not null,
  level text not null check (level in ('federal','state','local','private','triage')),
  is_demo boolean not null default true
);
create table categories (code text primary key, label text not null);
create table jurisdiction_rules (
  id serial primary key,
  category text not null references categories(code),
  road_type text check (road_type in ('federal','state','local')),
  lgas text[],                       -- null = applies to all LGAs
  agency_code text not null references agencies(code),
  priority int not null default 0,
  rationale text not null
);

-- Staff accounts: link a Supabase Auth user to a role and agency
create table profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('officer','triage_admin')),
  agency_code text references agencies(code)
);

-- One cluster = one real-world problem, built from many reports
create table clusters (
  id uuid primary key default gen_random_uuid(),
  category text not null references categories(code),
  title text not null,
  summary text not null default '',
  lat double precision not null,
  lng double precision not null,
  geog geography(point,4326) generated always as (st_setsrid(st_makepoint(lng,lat),4326)::geography) stored,
  lga text,
  status issue_status not null default 'open',
  report_count int not null default 1,
  affected_count int not null default 0,
  priority_score int not null default 0,
  priority_level text not null default 'low',
  priority_factors jsonb not null default '[]',
  agency_code text references agencies(code),
  routing_rationale text,
  routing_confidence numeric,
  jurisdiction_uncertain boolean not null default false,
  needs_review boolean not null default false,
  manually_routed boolean not null default false,
  first_reported_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index clusters_geog_idx on clusters using gist (geog);
create index clusters_queue_idx on clusters (status, priority_score desc);

-- Raw citizen reports (private: service role only)
create table reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,    -- idempotency key generated on the device
  cluster_id uuid references clusters(id) on delete set null,
  description text not null,
  landmark text,
  lga text,
  lat double precision not null,
  lng double precision not null,
  geog geography(point,4326) generated always as (st_setsrid(st_makepoint(lng,lat),4326)::geography) stored,
  contact text,
  image_path text,
  ip_hash text,
  category text references categories(code),
  language text,
  extracted jsonb,
  embedding vector(1536),
  processing_status text not null default 'pending' check (processing_status in ('pending','done','failed')),
  attempts int not null default 0,
  created_at timestamptz not null default now()
);
create index reports_geog_idx on reports using gist (geog);
create index reports_status_idx on reports (processing_status);
create index reports_ip_idx on reports (ip_hash, created_at);
create index reports_cluster_idx on reports (cluster_id);

create table affected_confirmations (
  cluster_id uuid references clusters(id) on delete cascade,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  primary key (cluster_id, fingerprint)
);

create table status_history (
  id bigserial primary key,
  cluster_id uuid not null references clusters(id) on delete cascade,
  from_status issue_status,
  to_status issue_status not null,
  note text,
  actor uuid,
  created_at timestamptz not null default now()
);

-- ===== Similarity search: same category, within radius, most similar text =====
create function find_similar_report(
  p_lat double precision, p_lng double precision, p_category text,
  p_embedding vector(1536), p_radius int default 250
) returns table (cluster_id uuid, similarity double precision, distance_m double precision)
language sql stable as $$
  select r.cluster_id,
         1 - (r.embedding <=> p_embedding),
         st_distance(r.geog, st_setsrid(st_makepoint(p_lng,p_lat),4326)::geography)
  from reports r
  join clusters c on c.id = r.cluster_id and c.status <> 'resolved'
  where r.embedding is not null
    and r.category = p_category
    and st_dwithin(r.geog, st_setsrid(st_makepoint(p_lng,p_lat),4326)::geography, p_radius)
  order by r.embedding <=> p_embedding
  limit 1;
$$;

create function recurrence_count(
  p_lat double precision, p_lng double precision, p_category text, p_exclude uuid
) returns int language sql stable as $$
  select count(*)::int from clusters c
  where c.category = p_category and c.id <> p_exclude
    and c.first_reported_at > now() - interval '180 days'
    and st_dwithin(c.geog, st_setsrid(st_makepoint(p_lng,p_lat),4326)::geography, 300);
$$;

-- ===== Staff functions (enforce roles inside the database) =====
create function cluster_reports(p_cluster uuid)
returns table (id uuid, description text, landmark text, language text, image_path text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me profiles;
begin
  select * into me from profiles where user_id = auth.uid();
  if me.user_id is null then raise exception 'not authorised'; end if;
  if me.role = 'officer' and not exists (
    select 1 from clusters c where c.id = p_cluster and c.agency_code = me.agency_code
  ) then raise exception 'not authorised'; end if;
  return query
    select r.id, r.description, r.landmark, r.language, r.image_path, r.created_at
    from reports r where r.cluster_id = p_cluster order by r.created_at;
end $$;

create function set_issue_status(p_cluster uuid, p_status issue_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me profiles; c clusters;
begin
  select * into me from profiles where user_id = auth.uid();
  if me.user_id is null then raise exception 'not authorised'; end if;
  select * into c from clusters where id = p_cluster;
  if c.id is null then raise exception 'not found'; end if;
  if me.role = 'officer' and c.agency_code is distinct from me.agency_code then
    raise exception 'not authorised';
  end if;
  update clusters
     set status = p_status, updated_at = now(), needs_review = false,
         resolved_at = case when p_status = 'resolved' then now() else null end
   where id = p_cluster;
  insert into status_history (cluster_id, from_status, to_status, note, actor)
  values (p_cluster, c.status, p_status, p_note, auth.uid());
end $$;

create function reassign_issue(p_cluster uuid, p_agency text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me profiles; c clusters; new_status issue_status;
begin
  select * into me from profiles where user_id = auth.uid();
  if me.role is distinct from 'triage_admin' then raise exception 'not authorised'; end if;
  select * into c from clusters where id = p_cluster;
  if c.id is null then raise exception 'not found'; end if;
  new_status := case when c.status = 'open' then 'triaged'::issue_status else c.status end;
  update clusters
     set agency_code = p_agency, manually_routed = true, jurisdiction_uncertain = false,
         needs_review = false, status = new_status, updated_at = now(),
         routing_rationale = coalesce(routing_rationale, '') || ' | Human triage: ' || coalesce(p_note, 'reassigned')
   where id = p_cluster;
  insert into status_history (cluster_id, from_status, to_status, note, actor)
  values (p_cluster, c.status, new_status, 'Reassigned to ' || p_agency || coalesce(': ' || p_note, ''), auth.uid());
end $$;

-- Function privileges
revoke all on function find_similar_report(double precision,double precision,text,vector,int) from public, anon, authenticated;
revoke all on function recurrence_count(double precision,double precision,text,uuid) from public, anon, authenticated;
revoke all on function cluster_reports(uuid) from public, anon;
revoke all on function set_issue_status(uuid,issue_status,text) from public, anon;
revoke all on function reassign_issue(uuid,text,text) from public, anon;
grant execute on function cluster_reports(uuid) to authenticated;
grant execute on function set_issue_status(uuid,issue_status,text) to authenticated;
grant execute on function reassign_issue(uuid,text,text) to authenticated;

-- ===== Row-level security =====
alter table agencies enable row level security;
alter table categories enable row level security;
alter table jurisdiction_rules enable row level security;
alter table profiles enable row level security;
alter table clusters enable row level security;
alter table reports enable row level security;            -- no policies: service role only
alter table affected_confirmations enable row level security; -- no policies: service role only
alter table status_history enable row level security;

create policy "public read agencies" on agencies for select using (true);
create policy "public read categories" on categories for select using (true);
create policy "public read rules" on jurisdiction_rules for select using (true);
create policy "public read clusters" on clusters for select using (true);
create policy "read own profile" on profiles for select using (user_id = auth.uid());
create policy "staff read history" on status_history for select
  using (exists (select 1 from profiles p where p.user_id = auth.uid()));

-- Private bucket for report photos; staff can read via signed URLs
insert into storage.buckets (id, name, public) values ('report-images', 'report-images', false)
on conflict (id) do nothing;
create policy "staff read report images" on storage.objects for select
  using (bucket_id = 'report-images'
         and exists (select 1 from profiles p where p.user_id = auth.uid()));
