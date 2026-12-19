# AlertGov: An AI-powered Civic Intelligence Platform for Reporting and Resolving Public Issues in Kwara State

**Report a public problem. See it get fixed.**
An AI-powered platform that connects Kwara State residents with the government agency responsible for fixing public issues.

**Built for the Govern track during Kwara AI Summit 2.0.**

<p align="center">
  <img src="assets/landingpage.jpg" alt="AlertGov Landing Page" width="1000"/>
</p>

## Problem

In Kwara State, residents often do not know which government agency is responsible for public issues such as damaged roads, blocked drainage, illegal waste dumps, damaged water pipelines and abandoned public projects. Even when residents spot a problem, getting it to the right department is hard.

## Solution

AlertGov lets residents report issues from their phones, then uses an AI agent to analyse, categorise, prioritise and route each report to the right agency or department (for example the Ministry of Works, KWARMA or the Kwara State Water Corporation). Every issue is pinned on a public map so residents and government can see its status.

- **Citizen participation:** residents report issues directly from their phones, in four languages.
- **Integrated reporting:** one platform replaces fragmented channels such as call-outs, word of mouth and social media escalations.
- **Accountability:** every report is tied to a specific agency responsible for it.
- **Faster service delivery:** the AI agent (GPT-6-Sol, with text-embedding-3-small for matching similar reports) reads each report for issue type and urgency, so officers can act sooner.
- **Transparency and inclusion:** resolved and unresolved issues are visible on a public map.

---

## How it Works: Demo Video and Live Website
<p align="center">
  <img src="assets/demo.jpg" alt="AlertGov Platform Demonstration" width="1000"/>
</p>

AlertGov has two interfaces: The Public Interface & the Government Interface

👉 **🎬 Live Demo Video:** [Click to Watch](https://drive.google.com/file/d/1b4102Fa2K8ByPHsaNNiD-DXq2T4jHsGL/view?usp=drivesdk)


> **Demo data notice.** This current version of AlertGov is a working prototype. It is not connected to any government system, the reports shown are synthetic, and routing is simulated. Figures count reports, not verified incidents.

### 1. Public interface: residents report issues

Residents can:
- Report public issues in **English, Nigerian Pidgin, Yoruba and Hausa**.
- Pin each issue to a location on the map.
- Have their report read by an AI agent that assesses urgency and routes it to the right department. Vague reports are sent to a person for review instead of being guessed at.

### 2. Government interface: agencies take action

Officials and administrators can:
- See reported issues on the map as they arrive.
- Review the AI's routing reason and check that the issue went to the right department.
- Reassign an issue when the AI got it wrong.
- Update the status once an issue is resolved, so residents can see the government's response.


---

## Try the Live App in 2 minutes

**As a resident**
1. Open [alertgov.8p8.dev](https://alertgov.8p8.dev) and choose **Report a problem**.
2. Describe the issue in English, Pidgin, Yoruba or Hausa, and pin it on the map.
3. Submit. The AI reads the report and routes it to a department.
4. Open **Public issues** to see it on the shared map.

**As government staff**
1. Open [alertgov.8p8.dev](https://alertgov.8p8.dev) and choose **Official sign-in** on the landing page and login with these credentials👇.
   >- Email: Admin01@gmail.com 
   >- Password: Admin_123
2. Open an issue, check the AI's routing reason, and reassign it if it is wrong.
3. Open **AI accuracy** and **Summary report** to see how well routing is working.

---

## Tech stack

- **Frontend:** Next.js, React, TypeScript, CSS, Progressive Web App (PWA)
- **Backend:** Next.js API routes
- **Database:** Supabase (authentication and storage), PL/pgSQL, PostGIS (location data), pgvector
- **Mapping:** Leaflet and OpenStreetMap
- **AI models:** OpenAI GPT-6-Sol and text-embedding-3-small
- **Security:** Cloudflare Turnstile
- **Testing and version control:** GitHub and GitHub Actions
- **Deployment and edge runtime:** Cloudflare Workers and Wrangler

---

## How AI was used to build AlertGov

AlertGov was built with Claude Code as the coding agent (Sonnet 5.5), with me as the human in the loop. ChatGPT was used for research and ideation.

<p align="center">
  <img src="assets/UseAI.PNG" alt="How AI Was Used in AlertGov Development" width="1000"/>
</p>

### 1. Idea generation and research with ChatGPT
- **Problem discovery:** role-based prompting to identify 20 public problems needing effective governance in Nigeria, then narrowing the focus to Kwara State.
- **Product specification:** AI-assisted drafting of the Product Requirements Document, aligned with the system architecture and agent workflow I designed.

### 2. Development and orchestration with Claude Code
Using role-based, context-aware prompting, Claude Code helped develop the system architecture, implementation logic and agent orchestration layer. I made the decisions on model selection, features and refinement.
- **Context and skill engineering:** task-specific instructions, reusable skills (`SKILL.md`) and implementation context.
- **Iterative code generation:** code generated, reviewed, refined and integrated through structured prompting.
- **Testing and debugging:** AI-assisted testing, vulnerability analysis and debugging.

### 3. Evaluation with GitHub Actions
YAML-based workflows (`.github/workflows/*.yml`) support repeatable experiments and automated evaluation.
- **Agent behaviour:** orchestration reliability, task consistency and failure handling.
- **Model output:** factual accuracy, hallucination risk and overall reliability.
- **Experiment automation:** evaluation runs that save their results into the repository for analysis.


👉 **Technical document on Use of AI:** [📄Read the PDF](assets/Use_of_AI.pdf)

---

## Not built yet

- AlertGov is not connected to any real government system. Agency routing is simulated.
- Reports and figures in the demo are synthetic.
- Real-world use would need a data-protection review under the Nigeria Data Protection Act before collecting reports from the public.
- Yoruba and Hausa test cases still need native-speaker review.

---

## Quality Check: Safety and reliability of AlertGov's AI Agent
AlertGov keeps a person in the loop: the AI suggests, and staff verify and can reassign. I also measured how often the AI's routing is right, using the same AI step and routing rules the live app uses, on **40 test reports** (14 English, 10 Pidgin, 8 Yoruba, 8 Hausa). Results of the Evaluation is shown as follows

<p align="center">
  <img src="assets/alertgov-model-evaluation.png" alt="AlertGov Model Evaluation" width="1000"/>
</p>



| Measure | gpt-4o-mini (small, low cost) | **GPT-6-Sol (used in AlertGov)** |
|---|---|---|
| Routing correct | 90% (36/40) | **100% (40/40)** |
| Category correct | 90% (36/40) | **100% (40/40)** |
| Clear reports routed correctly without a human | 87% (27/31) | **100% (31/31)** |
| Vague reports sent to a human | 100% (9/9) | 100% (9/9) |
| Urgent reports flagged as dangerous | 100% (9/9) | 100% (9/9) |
| Confidently wrong (the mistake that matters most) | 1 | **0** |
| Too cautious (clear report sent to a human) | 3 | 0 |

> The smaller model's weakest area was Yoruba (75% correct), and its one confident error was a Yoruba report about a company dumping toxic waste into a river. GPT-6-Sol got every language right.

**What these numbers do and do not show:**
- This is a small test set of 40 reports, labelled by the project author. A perfect score here is not a guarantee of perfect routing in the field.
- The Yoruba and Hausa cases should be reviewed by native speakers.
- The test covers the AI's reading of each report and the routing rules that follow it. It does not measure duplicate merging, the priority score, the map, or the citizen and staff screens.

Full results are in [`eval/results/`](eval/results). To reproduce them:

```bash
OPENAI_API_KEY=sk-... OPENAI_MODEL=gpt-6-sol EVAL_LABEL=gpt-6-sol npx tsx eval/run.ts
```

This needs only an OpenAI key. It does not touch Supabase or any live data.

---


## Setup

1. **Create a Supabase project.** In the SQL Editor, run the migration files in `supabase/migrations/` in order:

   `0001_schema.sql`, `0002_seed_rules.sql`, `0003_grants.sql`, `0004_roles_and_isolation.sql`, `0005_staff_signup.sql`, `0006_ai_accuracy.sql`, `0007_routing_facts.sql`, `0008_location_accuracy.sql`, , `0009_agency_report.sql`

   Or use the Supabase CLI. Run `0008` before deploying new code, because the dashboards read the column it adds.

2. **Configure environment variables.**

   ```bash
   cp .env.example .env.local
   ```

   Fill in the values and set `OPENAI_MODEL=gpt-6-sol`. The default in `.env.example` is the cheaper `gpt-4o-mini`. Keep the service-role key and OpenAI API key server-only.

3. **Install and run.**

   ```bash
   npm install && npm run dev
   ```

4. **Seed synthetic data.**

   ```bash
   npm run seed
   ```

5. **Create staff users.** Create the accounts in Supabase Auth, then link each to a role and agency. A template is in `supabase/migrations/triage_admin.sql`:

   ```sql
   insert into profiles (user_id, role, agency_code)
   select id, 'triage_admin', null from auth.users where email = 'you@example.com';

   insert into profiles (user_id, role, agency_code)
   select id, 'officer', 'KWARMA' from auth.users where email = 'officer@example.com';
   ```

## Deployment (Cloudflare Workers, alertgov.8p8.dev)

```bash
npx wrangler login

npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put IP_SALT
npx wrangler secret put CRON_SECRET
npx wrangler secret put TURNSTILE_SECRET   # optional but recommended

npm run deploy
```

**Notes**
- `NEXT_PUBLIC_*` variables are inlined at build time. Make them available in `.env.local` or your CI environment before `npm run deploy`.
- The deployment domain is set in `wrangler.jsonc`.
- Set a monthly spending limit in the OpenAI dashboard.
- Add `alertgov.8p8.dev` to your Turnstile widget's allowed hostnames, and set your Supabase Site URL to `https://alertgov.8p8.dev`.

## Processing pending reports

To retry reports stuck in `pending` or `failed` status, send a `POST` request to `/api/process-pending` with the `x-cron-secret` header set to your cron secret. This can be run from an external scheduler.
