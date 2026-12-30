# EDMO 360 Campaign Planner

> **Prototype:** This is an early version built for an SDE intern assignment. It shows the core campaign workflow, and more features are planned.

Turn an event brief into approved campaigns for **Connected University**, a fictional institution. Launch is simulated, and all data is fictional.

**Live demo:** _add your Vercel link here_

## Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Event brief
![Event brief](screenshots/event-brief.png)

### Recommendations
![Recommendations](screenshots/recommendations.png)

### Drafts and approval
![Drafts and approval](screenshots/drafts.png)

## Features

- Event brief with server-side validation
- Six channel recommendations (Meta, Google Search, LinkedIn, retargeting, organic, email) with editable budgets
- Ad copy per channel, plus landing page and registration form content
- Approve, edit and regenerate each asset
- Approval gates and a confirmed, simulated launch
- Marketing and Admissions advisor roles
- Dashboard and audit log

## Setup

```bash
git clone https://github.com/Ghulam-Kaify/campaign-planner.git
cd campaign-planner
npm install
npm start
```

Open http://localhost:3000. If the code is inside a `cp` folder, run `cd cp` before `npm install`.

| Role | Email | Password | Access |
|---|---|---|---|
| Marketing | marketing@example.edu | demo | Full |
| Admissions advisor | advisor@example.edu | demo | Refused (403) |

## Workflow

Brief → Recommendations → Plan approval → Drafts → Checks and approval → Launch

## Approval rules (enforced on the server)

- Google headline up to 30 characters, description up to 90
- Other channels have their own length limits
- No empty text fields
- No promises of admission or outcomes
- The registration form must have email consent
- Selected budgets cannot exceed the paid budget
- Launch needs every asset approved and passing checks
- Editing or regenerating an asset resets its approval and clears the live status

## Architecture

```
Browser (public/)
   |  HTTP + signed token
server.js ........ login, role check, API
   |-- core.js ........ rules, gates, audit log
   |-- generator.js ... template or LLM text (one interface)
   |-- store.js ....... PostgreSQL or data.json
```

| API | Purpose |
|---|---|
| `POST /api/login` | Sign in |
| `GET /api/state` | Read the campaign (Marketing only) |
| `POST /api/action` | Brief, plan, edit, regenerate, approve, launch (Marketing only) |

## Data model

One campaign is stored as a JSON document: in `data.json` locally, or in the PostgreSQL table `store(id, data jsonb)`.

| Field | Contents |
|---|---|
| `brief` | eventType, program, title, dateTime, audience, goal, budget |
| `options[]` | channel, audience, reason, budget, selected |
| `planApproved` | true or false |
| `assets[]` | id, kind, channel, fields, status, variant |
| `live[]` | launched channels |
| `audit[]` | user, time, action, target |

Users and roles are two demo accounts defined in `server.js`.

## Environment variables

| Name | Needed | Purpose |
|---|---|---|
| `DATABASE_URL` | For deployment | PostgreSQL connection string |
| `SESSION_SECRET` | With `DATABASE_URL` | Signs login tokens |
| `DEMO_PASSWORD` | Optional | Replaces `demo` |
| `LLM_API_KEY`, `LLM_URL`, `LLM_MODEL` | Optional | OpenAI-compatible text generation |

Without an LLM key, the offline templates are used. Never commit keys.

## Deploy on Vercel

1. Create a PostgreSQL database (for example, on Neon).
2. Import the repository into Vercel. Set the root directory to `cp` if needed.
3. Add `DATABASE_URL` and `SESSION_SECRET`, then deploy.

## Tests

```bash
npm test
```

The tests cover character limits, prohibited promises, email consent, approval and launch gates, budget limits and role access.

## Key decisions

- **Express and plain JavaScript:** no build step and little code to explain.
- **Rules in `core.js`:** separate from HTTP and storage, so they are easy to test.
- **Server-side gates:** the interface cannot bypass an approval rule.
- **One JSON document:** simple for a single-campaign prototype.
- **Assumed costs per registration:** Meta $25, Google $40, LinkedIn $60, retargeting $18. Organic (10) and email (25) use fixed estimates. None are real benchmarks.

## Limitations

- One shared campaign at a time
- Landing page and form are editable content, without a public preview or submissions
- The promise check matches phrases, so a person should still review copy
- Demo-level login

## What I would build next

These features are planned but **not built yet**.

**Next**
- Visual landing page with a working registration form
- Multiple campaigns with separate database tables
- Secure login and user management
- Field-level error messages

**Later**
- Plain-language chat panel with confirmation before every approval or launch
- Stronger detection of misleading claims
- Campaign templates and duplication
- Downloadable campaign reports

**Long term**
- Integration with real advertising platforms
- Actual registration and cost tracking to replace assumed estimates
- Scheduled launches and email follow-ups

## AI use

**Claude was the primary AI tool** for this project. It generated the initial code, interface changes, tests and this README.

I ran the app locally, walked through the campaign workflow, checked that the advisor account is refused, asked for design and content changes, and pushed the code to GitHub.