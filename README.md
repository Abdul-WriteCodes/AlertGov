# Idea and Hackathon Project Statement- AlertGov
In Kwara state, residents often don't know which government agency is responsible for coordinating response to public issues (e.g. broken public infrastructures, abandoned projects, 
a blocked drainange, damaged roads) or find it hard to see their demand for response get to the right department to take up action.

AlertGov (built for the govern track) is built as an integrated platform that brings people and Kwara state government agency together in taking a collaborative effort in identifying public issues 
(e.g. damaged roads, abandoned public infrastructure projects, illegal waste dumpings, damaged waterborne pipelines etc), report them in realtime through an AI agent that route all identified issues to the right agency/departmen (e.g. Ministry of Works, KWARMA, Kwara State Water Corporation etc) 
through an AI agent so that appropiate intervention can be coordinated


<p align="center">
  <img src="assets/landingpage.jpg" alt="Logo" width="1000"/>
</p>


AlertGov as an AI-powered platform promotes:
- Citizen participation by enabling residents to use their mobile phone to reach government agency directly
- Integrated reporting of issues, replacing fragmented systems (e.g. public call-outs, word of the mouth, social media escalations) that are traditionally used
- Accountability: Every report issue is routed and tied to a specific agency responsible for fixing it
- Faster and better service delivery: AI agent (GPT-6-Sol and text-embedding-3-small) analyse and sort reports by issues and urgency, so that officers sees problem in real-time and coordinate them to fix them
- Transparency and Inclusion: Every issues fixed/unfixed is pinned on a public map for citizens and kwara state agency to see at the same time, making AlertGov a systen that brings Kwara residents more close to the government, 


## How it works
<p align="center">
  <img src="assets/demo.jpg" alt="Logo" width="1000"/>
</p>

AlertGOV has two major interface: The Public Interface and the Government Agency Interface
- At the public interface, Kwara Citizens can 
	- Report public issues in their location (using English, Yoruba, Hausa and Pidgin)
	- Pin the issue on a location on the map 
	- An AI agent automatically accept the reported and pinned issue, prioritise them for urgency and send it to the responsible Government agency/department

- At the Government Agency interface, a Kwara state agency official/admin can:
	- View reported and pinned issues logged by Kwara citizens as they appeared on map
	- Check for the AI agent accuracy in routing it to the right department
	- Delegate the tasks to the appropiate agency if AI was wrong
	- Update the issue for being resolved so that Citizens can see that government have fixed the problem


DEMO 👇  
🔗 [Try AlertGov here](https://alertgov.8p8.dev)

---

## Key Roles and who sees what
- **AI agent:** routes each issue to a department only when it is confident.
- **Central admin: sees every issue and the AI's routing on the map, confirms or corrects the assignment, and handles everything marked "Awaiting review".
- **Department officer: sees only issues assigned to their agency, on the map and in the list.
- **Citizens and the public:** read public issues, .

## Stacks
AlertGov is built with Claude Code coding agent (Sonnet 5.5), while I act as human in the loop. The core stacks I used are:
- Frontend: Next.js, React component, Typsecript, CSS, Progressive Web App
- Backend: Next.js API Routes
- Database: Supabase (Auth, Storage), PLpgSQL, PostGIS (location), pgvector
- Map: Leaflet/OpenStreetMap
- AI model: OpenAI Models (gpt-6-sol and text-embedding-3-small)
- Security: Cloudflare Turnstile
- IDE, Testing and Version Control: Notepadd++, Spyder. GitHub and GitHub Actions 
- Deployment and Edge Runtime: Cloudflare Workers and Wranglers


## How AI is used in Developing AlertGov
From idea to live product, AlertGOV is built with AI (ChatGPT and Claude Code in the following ways: 

<p align="center">
  <img src="assets/UseAI.PNG" alt="Logo" width="1000"/>
</p>

1. Idea Generation and AI-Assisted Research with ChatGPT
I leveraged ChatGPT for preliminary analysis of the hackathon build tracks, research into governance-related public problems, and curation of ideas that could be feasibly developed into working prototypes. Key activities included:
	- Problem discovery and prioritisation: Role-based prompting of ChatGPT to identify 20 public problems requiring effective governance and oversight in Nigeria, narrowing the scope to Kwara State
	- Product specification: Using AI to assist in drafting the Product Requirements Document (PRD), aligning it with the system architecture and agent orchestration workflow that I conceptualised and developed.

2. AI-Assisted Development and Orchestration with Claude Code
I leveraged Claude Code and role-based and context-aware iterative prompting to develop AlertGov's system architecture, implementation logic, and agent orchestration layer while making deliberate decisions regarding model selection, feature implementation, and refinement. Key activities included:
	- Context and skill engineering: Providing Claude Code with task-specific instructions, reusable skills (SKILL.md), and implementation context to guide development.
	- Iterative code generation: Generating, reviewing, refining, and integrating code through structured prompting and continuous feedback.
	- Testing and debugging: Using AI-assisted testing, vulnerability analysis, debugging, and code refinement to identify and address implementation issues.

3. Evaluation GitHub Actions and YAML-based Workflow Automation
I integrated Claude Code with GitHub Actions and YAML-based workflow automation (.github/workflows/*.yml) to facilitate repeatable experiments, automated evaluation, and the recording of results. Key activities included:
- Agent behaviour evaluation: Assessing orchestration reliability, task execution consistency, and failure handling across agent workflows.
- Model output evaluation: Examining model-generated outputs for factual accuracy, hallucination risks, and reliability.
- Experiment automation: Leveraging GitHub Actions to execute evaluation workflows, automate experiment runs, and populate repository directories with generated results for subsequent analysis.


## Safety and Reliability of AlertGov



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
