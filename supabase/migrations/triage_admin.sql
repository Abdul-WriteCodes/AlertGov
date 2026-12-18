-- you, the admin (sees everything, can reassign, uses /triage)
insert into profiles (user_id, role, agency_code)
select id, 'triage_admin', null from auth.users where email = 'you@example.com';

-- an officer, limited to one agency's issues
insert into profiles (user_id, role, agency_code)
select id, 'officer', 'KWARMA' from auth.users where email = 'officer@example.com';
