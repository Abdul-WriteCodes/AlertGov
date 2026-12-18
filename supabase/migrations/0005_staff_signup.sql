-- 0005: staff sign-up with admin approval. Run after 0004. Safe to run more than once.
--
-- Anyone can create an account, but an account alone grants NOTHING: officer access exists only
-- once a profiles row exists, and only a central admin can create that row (approve_staff).
-- Admin accounts are never created from the app; make the first one with SQL (see README).

create table if not exists staff_requests (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  email            text,
  full_name        text,
  requested_agency text references agencies(code),
  status           text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at       timestamptz not null default now(),
  decided_at       timestamptz,
  decided_by       uuid
);
alter table staff_requests enable row level security;

revoke all on staff_requests from anon, authenticated;
grant select on staff_requests to authenticated;

drop policy if exists "own or admin read requests" on staff_requests;
create policy "own or admin read requests" on staff_requests for select to authenticated
  using (user_id = auth.uid() or is_triage_admin());

-- Every new account files a pending request. It works even when email confirmation is switched on,
-- because it runs at account creation, before the person has a session.
create or replace function handle_new_staff_signup() returns trigger
language plpgsql security definer set search_path = public as $$
declare ag text;
begin
  select code into ag from agencies
   where code = new.raw_user_meta_data ->> 'agency' and level <> 'triage';
  insert into staff_requests (user_id, email, full_name, requested_agency)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), ag)
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created_staff on auth.users;
create trigger on_auth_user_created_staff
  after insert on auth.users
  for each row execute function handle_new_staff_signup();

-- Admin decisions. Approval always creates an OFFICER; admins are only ever made by SQL.
create or replace function approve_staff(p_user uuid, p_agency text) returns void
language plpgsql security definer set search_path = public as $$
declare target agencies;
begin
  if not is_triage_admin() then raise exception 'not authorised'; end if;
  select * into target from agencies where code = p_agency;
  if target.code is null or target.level = 'triage' then raise exception 'unknown agency'; end if;
  if not exists (select 1 from staff_requests where user_id = p_user and status = 'pending') then
    raise exception 'no pending request';
  end if;
  insert into profiles (user_id, role, agency_code) values (p_user, 'officer', p_agency)
  on conflict (user_id) do nothing;   -- never downgrade an existing profile
  update staff_requests set status = 'approved', decided_at = now(), decided_by = auth.uid()
   where user_id = p_user;
end $$;

create or replace function reject_staff(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_triage_admin() then raise exception 'not authorised'; end if;
  update staff_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid()
   where user_id = p_user and status = 'pending';
end $$;

revoke all on function approve_staff(uuid, text) from public, anon;
revoke all on function reject_staff(uuid) from public, anon;
grant execute on function approve_staff(uuid, text) to authenticated;
grant execute on function reject_staff(uuid) to authenticated;
