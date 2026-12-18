# Problem and Hackathon Project Idea
In Kwara state, residents often don't know which government agency is responsible for coordinating response to public issues (e.g. broken public infrastructures, abandoned projects, 
a blocked drainange, damaged roads) or find it hard to see their demand for response get to the right department to take up action.
AlertGov (built for the govern track) is built as an integrated platform that brings people and Kwara state government agency together in taking a collaborative effort in identifying public issues 
(e.g. damaged roads, abandoned public infrastructure projects, illegal waste dumpings, damaged waterborne pipelines etc), report them in realtime through an AI agent that route all identified issues to the right agency/departmen (e.g. Ministry of Works, KWARMA, Kwara State Water Corporation etc) 
through an AI agent so that appropiate intervention can be coordinated

AlertGov as an AI-powered platform promotes:
- Citizen participation by enabling residents to use their mobile phone to reach government agency directly
- Integrated reporting of issues, replacing fragmented systems (e.g. public call-outs, word of the mouth, social media escalations) that are traditionally used
- Accountability: Every report issue is routed and tied to a specific agency responsible for fixing it
- Faster and better service delivery: AI agent (GPT-6-Sol and text-embedding-3-small) analyse and sort reports by issues and urgency, so that officers sees problem in real-time and coordinate them to fix them
- Transparency and Inclusion: Every issues fixed/unfixed is pinned on a public map for citizens and kwara state agency to see at the same time, making AlertGov a systen that brings Kwara residents more close to the government, 




# AlertGov
<p align="center">
  <img src="assets/landingpage.jpg" alt="Logo" width="1000"/>
</p>

AlertGov is an AI-powered platform that lets Kwara state residents report public issues (e.g. damaged roads, abandoned public infrastructure projects, environmental issues, damaged waterborne pipelines etc) in English, Hausa and Pidgin and use AI agent to
route it to the right government agency (e.g. Ministry of Works, KWARMA, Kwara State Water Corporation etc) to see the problem in realtime and coordinate appropiate intervention



## How it works
Report → AI extracts category, urgency signals and language → similar nearby reports are merged into one issue → deterministic, explainable priority score → rules table recommends an agency (or flags *jurisdiction uncertain*) → staff track status.

- **LLM:** extraction and embeddings only (`src/lib/ai.ts`, swappable via the `AIProvider` interface).
- **Rules, not prompts:** priority (`src/lib/priority.ts`) and jurisdiction (`jurisdiction_rules` table + `src/lib/routing.ts`).
- **Dedup:** category + radius filter in PostGIS, then pgvector similarity (`find_similar_report`).

## Roles and who sees what
- **AI agent:** routes each issue to a department only when it is confident. Otherwise `agency_code` stays empty and the guess is kept in `suggested_agency_code` for a human.
- **Central admin** (`triage_admin`, at `/admin` and `/triage`): sees every issue and the AI's routing on the map, confirms or corrects the assignment, and handles everything marked "Awaiting review".
- **Department officer** (`officer`, at `/dept`): sees only issues assigned to their agency, on the map and in the list. This is enforced by row-level security in Postgres (migration 0004), not by the UI.
- **Citizens and the public:** read `public_issues`, a view with all routing internals blanked, so status updates show as before.


## Roles and who sees what
- **AI agent:** routes each issue to a department only when it is confident. Otherwise `agency_code` stays empty and the guess is kept in `suggested_agency_code` for a human.
- **Central admin** (`triage_admin`, at `/admin` and `/triage`): sees every issue and the AI's routing on the map, confirms or corrects the assignment, and handles everything marked "Awaiting review".
- **Department officer** (`officer`, at `/dept`): sees only issues assigned to their agency, on the map and in the list. This is enforced by row-level security in Postgres (migration 0004), not by the UI.
- **Citizens and the public:** read `public_issues`, a view with all routing internals blanked, so status updates show as before.

## Stack
Next.js (TypeScript) on Cloudflare Workers via OpenNext · Supabase (Postgres, PostGIS, pgvector, Auth, Storage) · OpenAI · Leaflet/OpenStreetMap.

## Setup
1. Create a Supabase project. In the SQL editor run `supabase/migrations/0001_schema.sql`, `0002_seed_rules.sql`, `0003_grants.sql`, `0004_roles_and_isolation.sql`, `0005_staff_signup.sql`, then `0006_ai_accuracy.sql` (or use the Supabase CLI).
2. `cp .env.example .env.local` and fill in the values. The service-role key and OpenAI key are server-only.
3. `npm install && npm run dev`
4. Seed synthetic data: `npm run seed`
5. Create staff users in Supabase Auth, then link them:
   ```sql
   insert into profiles (user_id, role, agency_code)
   select id, 'triage_admin', null from auth.users where email = 'you@example.com';
   insert into profiles (user_id, role, agency_code)
   select id, 'officer', 'KWARMA' from auth.users where email = 'officer@example.com';
   ```

## Deploy (Cloudflare Workers, alertgov.8p8.dev)
```bash
npx wrangler login
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put IP_SALT
npx wrangler secret put CRON_SECRET
npx wrangler secret put TURNSTILE_SECRET   # optional but recommended
npm run deploy
```
`NEXT_PUBLIC_*` values are inlined at build time, so have them in `.env.local` (or your CI env) when you run `npm run deploy`. The domain is set in `wrangler.jsonc`. Set a monthly spend cap in the OpenAI dashboard.

To retry reports stuck in `pending`/`failed`, call `POST /api/process-pending` with the `x-cron-secret` header from a scheduler.

## Privacy and safety
- Never commit real data or keys. Reports are private (RLS with no policies); the public sees issues, not reporters.
- Phone numbers and emails are masked before text is sent to OpenAI. Check OpenAI's current data-retention terms and publish a privacy notice (NDPA) before collecting real reports.
- Staff permissions are enforced in Postgres functions (`set_issue_status`, `reassign_issue`, `cluster_reports`), not only in the UI.

## Not built yet
EXIF GPS reading, WhatsApp/SMS intake, a labelled evaluation set with precision/recall reporting, vision-based duplicate checks, per-agency analytics, and a licence file (choose one before accepting contributions).
