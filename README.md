# Connected University campaign planner

## Setup
    npm install
    npm test
    npm start      # http://localhost:3000

Logins: marketing@example.edu or advisor@example.edu, password `demo`.

## Architecture
    public/index.html -> server.js (login, role check) -> core.js (gates, audit)
                                                          |-> generator.js (template or LLM)
                                        server.js -> store.js (Postgres or data.json)

## Data model
One JSON document: brief, options[], planApproved, assets[{id, kind, channel, fields, status, variant}], live[], audit[{user, time, action}].
In Postgres it is one row: store(id, data jsonb).

## Deploy (Vercel)
Set DATABASE_URL (e.g. Neon), SESSION_SECRET and optionally DEMO_PASSWORD.
Optional LLM: LLM_API_KEY, LLM_URL (OpenAI-compatible chat completions), LLM_MODEL.

## Key decisions
- All gates run on the server; launch re-runs every check.
- Editing or regenerating resets approval. Saving a new brief resets the campaign.
- Cost per registration values are assumptions. Organic and email cost $0 with fixed estimates.
- The promise check is a phrase list, so a person should still review copy.

## Limits and next steps
One shared campaign at a time. Not yet: registration submissions from the form preview. Next: multiple campaigns, separate tables, stronger login, better claim detection.

## AI use
Claude generated the first version. (Add what you reviewed and changed.)
