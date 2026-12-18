-- DEMO routing data. These are proposed destinations, NOT confirmed partnerships
-- or live integrations. Verify every name and mandate against official sources
-- before using with real reports.
insert into agencies (code, name, level) values
  ('FERMA',  'Federal Roads Maintenance Agency (FERMA)', 'federal'),
  ('MOW',    'Kwara State Ministry of Works', 'state'),
  ('KWARMA', 'Kwara State Road Maintenance Agency (KWARMA)', 'state'),
  ('KWEPA',  'Kwara State Environmental Protection Agency (KWEPA)', 'state'),
  ('WASTE',  'Waste Management Unit / waste contractor', 'state'),
  ('KWWC',   'Kwara State Water Corporation', 'state'),
  ('RUWASSA','Rural Water Supply and Sanitation Agency (RUWASSA)', 'state'),
  ('LGC',    'Local Government Council (by LGA)', 'local'),
  ('SEMA',   'State Emergency Management Agency (SEMA)', 'state'),
  ('DISCO',  'Electricity distribution company', 'private'),
  ('ALERTGOV_TRIAGE', 'AlertGov human triage', 'triage');

insert into categories (code, label) values
  ('roads','Roads and public infrastructure'),
  ('drainage','Drainage and flooding'),
  ('waste','Waste and sanitation'),
  ('water','Water supply'),
  ('environment','Environmental hazards'),
  ('local_services','Local-government services'),
  ('other','Other / unclear');

insert into jurisdiction_rules (category, road_type, lgas, agency_code, priority, rationale) values
  ('roads','federal',null,'FERMA',0,'Federal roads are maintained by the federal agency'),
  ('roads','state',null,'KWARMA',0,'State road maintenance'),
  ('roads','local',null,'LGC',0,'Local roads fall to the local government council'),
  ('roads',null,null,'KWARMA',0,'Default for roads when ownership is not stated'),
  ('drainage','federal',null,'FERMA',0,'Drainage on federal roads'),
  ('drainage','state',null,'MOW',0,'State infrastructure and drainage works'),
  ('drainage','local',null,'LGC',0,'Local drains are a council responsibility'),
  ('drainage',null,null,'LGC',0,'Default for drainage when ownership is not stated'),
  ('waste',null,null,'WASTE',0,'Refuse collection and illegal dumping'),
  ('water',null,array['Ilorin East','Ilorin South','Ilorin West'],'KWWC',0,'Urban water supply and distribution'),
  ('water',null,null,'RUWASSA',0,'Rural water supply and sanitation'),
  ('environment',null,null,'KWEPA',0,'Pollution and environmental hazards'),
  ('local_services',null,null,'LGC',0,'Streetlights, markets, public conveniences, local services'),
  ('other',null,null,'ALERTGOV_TRIAGE',0,'Unclassified reports need a human decision');
