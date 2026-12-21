# OpsPulse: Antigravity Implementation Plan

**Goal:** bring the OpsPulse repository in line with the Frigga Cloud Labs assessment and with the OpsPulse Technical Documentation, using Google Antigravity for the implementation work.

**Deadline:** 72 hours from Dec 20, 2026, 9:20 PM IST, so about Dec 23, 9:20 PM IST. Target finishing a few hours earlier.

## How to Use This Plan

1. Open the repository in Antigravity.
2. Paste the **Master Prompt** below once at the start of the agent session.
3. Give the agent **one phase at a time**. Do not hand it the whole plan.
4. After each phase, read the diff, run the verify commands yourself, then commit. You must be able to explain every change.
5. Do the tasks marked **Code0** in VS Code with the Code0 extension, not in Antigravity. The assessment requires Code0 and a log of 3 to 5 real tasks.

## Master Prompt (paste first)

```
You are helping me finish a MERN project called OpsPulse (Service Incident,
Blast-Radius and Runbook Triage Hub) for a software developer internship
assessment. Stack: MongoDB with Mongoose, Express.js, React 18 with Vite,
Node.js, Zod, Vitest, Supertest, mongodb-memory-server.

Rules:
- Work only on the phase I give you. Do not start later phases.
- Do not rewrite working code. Make the smallest change that meets each task.
- Do not change the response envelope: { success, data, meta } and
  { success: false, error: { code, message, details } }.
- Do not add authentication, TypeScript, new frameworks or heavy dependencies.
- Never commit secrets. Keep .env out of git.
- Add or update tests for every behaviour change, and run them.
- At the end of each phase, give me: files changed, why, the commands you ran,
  their output, and anything you were unsure about.
- If the repository contradicts this plan, stop and tell me instead of guessing.
```

## Phase 0: Audit (read-only, no code changes)

**Prompt:** Read the whole repository and the file `DOCUMENTATION.md`. Produce `AUDIT.md` at the repo root (not committed) listing, in tables: (a) every claim in the documentation that the code does not support, (b) every endpoint that exists in code but not in the docs, and vice versa, (c) leftover tutorial or unused files, (d) the actual folder layout, scripts in each `package.json`, and environment variables the code reads, (e) which indexes the models really define, and whether search uses a text index or a regex.

**Acceptance criteria**

- `AUDIT.md` exists and every row cites a file and line.
- No source file was modified.

**Your job:** read `AUDIT.md` fully. It decides how much of the later phases applies.

## Phase 1: Repository Hygiene and Layout

**Tasks**

1. Make the project understandable from the repo root: the root `README.md` must lead straight to the app. If the app lives in a subfolder, the README says so in its first lines.
2. Remove leftover tutorial files, dead code and commented-out blocks found in the audit.
3. Add `.env.example` with `PORT`, `NODE_ENV`, `MONGO_URI`, `CLIENT_URL` and `ENABLE_DEMO_SEED`, all with safe placeholder values. Confirm `.env` and `node_modules` are in `.gitignore` and are not tracked.
4. Make sure `npm run install:all`, `npm run dev`, `npm test`, `npm run build` and `npm start` all exist and work.
5. Fix or remove every broken relative link in the documentation files.

**Acceptance criteria**

- A fresh clone, `npm run install:all`, then `npm test` passes.
- `git ls-files` shows no `.env` and no `node_modules`.

**Verify:** `git ls-files | grep -E '(^|/)\.env$|node_modules'` returns nothing; `npm test` passes.

## Phase 2: Backend Changes

Do each task as its own commit.

### 2.1 Cycle detection starts from the target only

In `topology.service.js`, change `detectCycle` so DFS starts at the target service. Keep the self-loop shortcut and the returned `cyclePath`. Add a comment explaining why starting from the target is enough (the existing graph is already acyclic).

**Acceptance:** all existing cycle tests still pass; no behaviour change for valid graphs.

### 2.2 Post-write cycle re-check (optional, do last in this phase)

After `findByIdAndUpdate` on a service’s `dependsOn`, reload the graph, run `detectCycle` for that service and, if a cycle appears, restore the previous `dependsOn` and throw `ApiError(400, 'CIRCULAR_DEPENDENCY', ...)`. Add a code comment stating this narrows but does not eliminate the race.

**Acceptance:** a unit or integration test that simulates a cycle appearing after the write and confirms rollback.

### 2.3 Indexes

Add `{ service: 1, status: 1 }` on `Incident` and `{ dependsOn: 1 }` on `Service`. Add a small script `server/scripts/explain.js` that runs `explain('executionStats')` for the incident-by-service query and the services-by-dependency query and prints whether an index scan was used.

**Acceptance:** the explain script shows an index scan for both queries.

### 2.4 Pagination cap

In the Zod schema for `GET /api/incidents`, cap `limit` at 100 (default 10, minimum 1). Larger values return `400 VALIDATION_ERROR`.

**Acceptance:** `limit=100` returns 200; `limit=101` and `limit=0` return 400.

### 2.5 Demo seeder gating

Read `ENABLE_DEMO_SEED`. Default to enabled when `NODE_ENV` is not `production`, disabled in production. When disabled, `POST /api/demo/seed` returns `403` with code `DEMO_DISABLED`. Add `demoSeedEnabled` (boolean) to the `GET /api/health` response.

**Acceptance:** tests cover enabled, disabled, and the health field.

### 2.6 Search correctness

Use the Phase 0 finding. If search uses a regex, escape user input before building the pattern. If it uses a text index, confirm queries use `$text`. Either way, searching for `(`, `[`, `.*` and `\` must not throw or return a 500.

**Acceptance:** a test searches those characters and gets a 200 with a sensible result.

### 2.7 Query validation and startup check

Validate `req.query` with Zod on every list endpoint, the same way params and body are validated. On startup, outside the test environment, exit with a clear message if `MONGO_URI` is missing.

**Acceptance:** invalid enum values in the query return `400 VALIDATION_ERROR`; starting without `MONGO_URI` prints a clear error.

**Verify (whole phase):** `npm test` passes and `node server/scripts/explain.js` shows index scans.

## Phase 3: Tests

Add tests for everything changed in Phase 2 and for the gaps found in the audit.

| Area | Cases |
| --- | --- |
| Cycle detection | Self-loop, 2-node loop, 3-node loop, diamond that is not a cycle, valid deep chain |
| Blast radius | Single node with no dependents, diamond, disconnected node |
| Pagination | Limit 1, 100, 101, 0, negative page |
| Seeder | Enabled and idempotent, disabled returns 403, health reports the flag |
| Search | Special characters, empty query, no matches |
| Incidents | Reopen clears `resolvedAt`; MTTR returns `null` with no resolved incidents |

**Acceptance:** all tests pass; no test depends on test order; no test needs a real Atlas database.

**Verify:** `npm test` passes twice in a row.

## Phase 4: Frontend Changes

1. Read `demoSeedEnabled` from `/api/health` and hide the Load Demo Topology button when it is false. Handle a `DEMO_DISABLED` response gracefully with an inline message instead of a crash.
2. When a `CIRCULAR_DEPENDENCY` error includes a path, show it in the modal alert (for example Auth to Checkout to Orders to Auth).
3. Confirm every list screen has loading, empty and error states, and that the error state has a working Retry.
4. If the agent has a browser tool, run the app, load the demo and save screenshots to `docs/screenshots/`: dashboard, blast-radius map, incident detail with checklist, postmortem preview. Otherwise take them yourself.

**Acceptance:** no console errors on the main flows; the manual checklist in the documentation passes.

**Verify:** `npm run build` succeeds; `npm run dev` and click through the five workflows.

## Phase 5: Documentation and README

1. Replace `DOCUMENTATION.md` with the content of the OpsPulse Technical Documentation, and remove every **\[PLAN\]** tag only for items that are now true in the code. Leave nothing claimed that the code does not do.
2. Delete the old Interview Q&A section. It refers to an assessment PDF that does not exist and contains a fill-in placeholder.
3. Write `README.md` with these sections: name and description, features, technologies, architecture (include the Mermaid diagram), setup and installation, running the app, screenshots or demo link, testing, known limitations, and AI development experience (Code0).
4. Leave the Code0 section with a clear heading and the five-field template below. You will fill it in yourself from your real log.

**Acceptance:** every command in the README works exactly as written when typed into a clean clone; every link resolves.

## Phase 6: Final Verification

Run and paste the output of each:

1. `npm run install:all` on a clean clone
2. `npm test`
3. `npm run build`
4. `NODE_ENV=production npm start`, then `curl localhost:5000/api/health` (expect `demoSeedEnabled: false`) and a `POST /api/demo/seed` (expect 403)
5. A secret scan: search the repo and git history for `mongodb+srv`, `password` and `.env`

**Acceptance:** all pass; no secret in the repo or history. If a secret was ever committed, rotate the credential and clean the history before submitting.

## Code0 Tasks (do these in VS Code, not Antigravity)

The assessment scores AI tool usage at 15% and requires 3 to 5 documented Code0 activities. Pick three to five and do them for real. Do not describe work Code0 did not do.

| # | Task for Code0 | What you verify yourself |
| --- | --- | --- |
| 1 | Review `detectCycle` and propose edge-case tests | Run the tests; confirm each case by hand on paper |
| 2 | Suggest the Phase 2.3 indexes | Run `explain()` and read the query plan |
| 3 | Help debug a real failing test or bug you hit | Reproduce the bug first, confirm the fix, rerun the suite |
| 4 | Refactor repeated controller response or error code into a helper | Diff the behaviour; tests unchanged and green |
| 5 | Draft `.env.example` or the postmortem template | Read every line; test the output |

Log each one in the README with these fields: task, what I asked Code0, what it produced, what I changed or rejected and why, how I verified it, and the outcome.

## Suggested Schedule

| When | Work |
| --- | --- |
| Dec 21 (today) | Phase 0 and 1; read the audit; start Code0 tasks 1 and 2 |
| Dec 22 morning | Phase 2 and 3 |
| Dec 22 afternoon | Phase 4 and Code0 tasks 3 to 5 |
| Dec 22 evening | Phase 5, screenshots, README |
| Dec 23 morning | Phase 6, rehearse explaining the code, send the submission email by early afternoon |

## Definition of Done

- [ ] Public repo, app reachable from the root README
- [ ] `.env.example` committed; no secrets anywhere
- [ ] `npm test` and `npm run build` pass on a clean clone
- [ ] README has all nine required items, including screenshots
- [ ] 3 to 5 genuine Code0 tasks logged with verification and outcome
- [ ] Documentation matches the code; no stale **\[PLAN\]** tags
- [ ] You can explain every file, every algorithm and every change the agent made
- [ ] Submission email sent with the repo link before the deadline
