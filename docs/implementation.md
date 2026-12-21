# OpsPulse — 1-Day End-to-End Implementation Plan (`implementation.md`)

**Goal:** Build, harden, test, document, and verify **OpsPulse** (auth-free, 2-model MERN Service Incident, Blast-Radius & Runbook Triage Hub) in **one focused day (~8.5 hours)**, incorporating every **`[PLAN]`** requirement from [OpsPulse - Technical Documentation.md](OpsPulse%20-%20Technical%20Documentation.md) and [OpsPulse - Antigravity Implementation Plan.md](OpsPulse%20-%20Antigravity%20Implementation%20Plan.md).

**Target Build Day:** December 21, 2026 (12:15 PM – 9:15 PM IST)  
**Assessment Deadline:** December 23, 2026, 9:20 PM IST *(leaves Dec 22–23 as buffer for demo video, repo push, and interview prep)*  
**Submission Repository:** `https://github.com/Chessman-0852/mern-crash-course`

---

## Current Baseline (Already Completed in Scaffold)

- **Root:** `package.json` (`concurrently` + `cross-env`), `.env.example`, `.gitignore`, `README.md`, `requirements.md`, `design.md`
- **Server (`opspulse/server/` — ESM, no auth deps):**
  - `src/config/env.js` & `src/config/db.js` (MongoDB Atlas verified connected via `opspulse/.env`)
  - `src/utils/ApiError.js` & `src/utils/asyncHandler.js`
  - `src/middleware/validate.middleware.js`, `notFound.middleware.js`, `error.middleware.js`
  - `src/app.js` (`createApp()` exported for Supertest; mounts `helmet`, `cors`, `morgan`, `express.json`, `/api/health`, `notFound`, `errorHandler`)
  - `src/server.js` & `tests/health.test.js` (**3 / 3 passing**)
- **Client (`opspulse/client/` — React 18, Vite 6, Tailwind CSS v3, `lucide-react`):**
  - `vite.config.js` (`/api` proxy → `http://localhost:5000`), `src/api/client.js` (`apiRequest` with `AbortError` pass-through & error normalization), `src/App.jsx` (**builds cleanly**)
- **Never touch:** `../Shopping_cart` or your local `opspulse/.env` secrets.

---

## 1-Day Time-Boxed Schedule (Dec 21, 2026)

| Time (IST) | Duration | Phase | Focus & Deliverable |
| :--- | :---: | :--- | :--- |
| **12:15 – 1:15 PM** | 1.0 h | **Phase 1** | Env/health hardening (`ENABLE_DEMO_SEED`, `demoSeedEnabled`), `Service` model + `{ dependsOn: 1 }` index, `topology.service.js` (target-only 3-color DFS + post-write cycle re-check/rollback + reverse-BFS blast radius), `/api/services/*`, `services.test.js` + **Code0 Task 1** |
| **1:15 – 2:45 PM** | 1.5 h | **Phase 2** | `Incident` model + `{ service: 1, status: 1 }` index, Zod query validation (`limit` cap `1..100`), escaped regex search, runbook snapshotting, `/updates`, `/checklist/:stepId`, `/stats` MTTR (before `/:id`), `/postmortem` Markdown, gated `POST /api/demo/seed` (`403 DEMO_DISABLED`), `server/scripts/explain.js`, `incidents.test.js` + **Code0 Task 2** |
| **2:45 – 3:30 PM** | 0.75 h | *Break* | Rest & quick review of Phase 1–2 diffs |
| **3:30 – 4:30 PM** | 1.0 h | **Phase 3** | Frontend `ThemeContext` (dark/light), `ToastContext`, reusable UI primitives (`Modal`, `ConfirmDialog`, `ErrorBanner`, `LoadingSkeleton`, `EmptyState`, `StatusBadge`, `SeverityBadge`), `Layout`, `NotFoundPage`, routes |
| **4:30 – 6:15 PM** | 1.75 h | **Phase 4** | API modules, `useDebounce`, `ServiceModal` (shows `cyclePath` on `CIRCULAR_DEPENDENCY`, dynamic `runbookSteps`), `ServicesPage` (`409` delete protection), `IncidentModal`, `DashboardPage` (reads `demoSeedEnabled` from `/api/health`, handles `DEMO_DISABLED`, 4 KPIs, debounced filters + `AbortController`, pagination) + **Code0 Task 3** |
| **6:15 – 7:45 PM** | 1.5 h | **Phase 5** | `BlastRadiusMap.jsx` (pure React + SVG layered DAG in `blast-radius` & global `topology` modes), `RunbookChecklist.jsx`, `TimelineFeed.jsx`, `PostmortemModal.jsx` (preview/raw + Copy + Download `.md`), `IncidentDetailPage.jsx` + **Code0 Task 4** |
| **7:45 – 9:15 PM** | 1.5 h | **Phase 6** | **Code0 Task 5**, docs sync (`DOCUMENTATION.md` synced to `OpsPulse - Technical Documentation.md`, remove completed **`[PLAN]`** tags and old Interview Q&A placeholder), `README.md` (all 9 required sections + real Code0 logs), screenshots in `docs/screenshots/`, final verification suite & secret scan |

> **Buffer (Dec 22–23):** Record a 2–3 minute demo video of OpsPulse, run clean-clone check on `https://github.com/Chessman-0852/mern-crash-course`, rehearse explaining DFS/BFS/MTTR/runbooks, and send the submission email hours before Dec 23, 9:20 PM IST.

---

## How to Use This Plan

1. Paste the **Master Prompt** once at the start of your coding session.
2. Execute **one phase at a time** — inspect the diff, run the verify command, and commit cleanly after each phase.
3. Do the 5 **Code0 tasks** directly in VS Code using the `frigga.code0` extension and record honest logs in `README.md`.

---

## Master Prompt (Paste First)

````text
You are finishing a MERN project called OpsPulse (Service Incident, Blast-Radius and Runbook Triage Hub) inside c:\Users\samik\Desktop\Project1\mern-crash-course\opspulse for a software developer internship assessment.

Stack: MongoDB with Mongoose, Express.js (ESM), React 18 with Vite, Tailwind CSS v3, lucide-react, Node.js, Zod, Vitest, Supertest, mongodb-memory-server.

Source-of-truth docs:
- opspulse/docs/OpsPulse - Technical Documentation.md (canonical architecture, algorithms, API & [PLAN] hardening items)
- opspulse/requirements.md (data models, endpoints, validation, rubric alignment)
- opspulse/design.md (Tailwind tokens, wireframes, component tree, UX state matrix)

Already scaffolded — REUSE these, do NOT recreate or break them:
- Root: package.json (concurrently + cross-env), .env.example, .gitignore, README.md
- Server: config/env.js, config/db.js, utils/ApiError.js, utils/asyncHandler.js, middleware/validate.middleware.js, middleware/notFound.middleware.js, middleware/error.middleware.js, app.js (createApp() exported), server.js, tests/health.test.js
- Client: vite.config.js (/api proxy -> :5000), src/api/client.js (AbortError pass-through + normalized errors)

Rules:
- Work only on the phase I give you. Do not start later phases.
- Do not rewrite working code. Make the smallest clean change that meets each task.
- Keep uniform response envelopes: { success: true, data, meta? } and { success: false, error: { code, message, details } }.
- Do NOT add authentication, JWT, User models, TypeScript, new frameworks, or heavy dependencies.
- Never modify ../Shopping_cart or commit secrets (.env).
- Validate params, query, and body with Zod on every route (strip unknown fields). Use { new: true, runValidators: true } on Mongoose updates.
- Add or update tests for every behavior change, and run them.
- Zero dead commented-out code, zero debug console.log statements.
- At the end of each phase, report: files changed, why, commands run with exact output, and anything uncertain.
- If the repository contradicts this plan, stop and tell me instead of guessing.
````

---

## Phase-by-Phase Prompts & Acceptance Criteria

### Phase 1 — Env Hardening, Service Catalog, Target-Only DFS Cycle Detection & Reverse-BFS Blast Radius

*Schedule: 12:15 – 1:15 PM IST | Pairs with **Code0 Task 1***

````text
Implement Phase 1 of OpsPulse: Env/Health demo-seed gating, mongodb-memory-server test harness, Service model + multikey index, topology.service.js (target-only 3-color DFS with cyclePath + reverse-BFS blast radius), /api/services/* CRUD with post-write cycle re-check/rollback, and services.test.js.

Create / update:
1. opspulse/.env.example:
   - Ensure PORT=5000, NODE_ENV=development, MONGO_URI=..., CLIENT_URL=http://localhost:5173, ENABLE_DEMO_SEED=true.
2. server/src/config/env.js:
   - Parse ENABLE_DEMO_SEED into boolean env.enableDemoSeed:
     - If ENABLE_DEMO_SEED is explicitly "true" -> true; if "false" -> false.
     - Otherwise default to true when nodeEnv !== "production", and false when nodeEnv === "production".
3. server/src/app.js:
   - In GET /api/health, include demoSeedEnabled: env.enableDemoSeed inside data.
   - Verify server/src/config/db.js exits with a clear message if MONGO_URI is missing outside test env.
4. server/tests/setup.js:
   - Shared helper using mongodb-memory-server to connect, clear collections, and disconnect Mongoose cleanly in Vitest.
5. server/src/models/service.model.js:
   - Fields: name (String, required, trim, 2–80), environment (enum ["prod","staging","dev"], required), status (enum ["operational","degraded","outage"], default "operational"), repoUrl (String, default "", validated http/https URL if non-empty), dependsOn ([ObjectId] ref Service, default []), runbookSteps ([{ title (required, trim, 1–120), commandHint (trim, max 240, default "") }]), timestamps: true.
   - Indexes:
     - Unique compound: { name: 1, environment: 1 }
     - Multikey: { dependsOn: 1 } (for reverse lookup on delete-blocking and blast radius)
6. server/src/services/topology.service.js (pure, testable graph helpers):
   - detectCycle(services, targetServiceId, nextDependsOnIds):
     - Build directed adjacency map (service -> upstream dependsOn) with proposed update applied to targetServiceId.
     - Self-loop shortcut: if targetServiceId appears in nextDependsOnIds, return { hasCycle: true, cyclePath: [targetId, targetId] }.
     - Run 3-color DFS (0=unvisited, 1=visiting, 2=visited) starting ONLY from targetServiceId. Add a concise comment explaining why starting from the target is sufficient (the existing graph is already acyclic, so any new cycle must pass through the target).
     - Return { hasCycle: boolean, cyclePath: string[] } containing service IDs (or names when mapped in controller error details).
   - computeBlastRadius(services, rootServiceId):
     - Build reverse adjacency map (upstream dependency -> downstream dependents).
     - Run BFS starting at rootServiceId (hop 0).
     - Return { rootId, nodes: [{ id, name, environment, status, hop }], edges: [{ from, to }], impactedCount } sorted by hop then name; deduplicate edges; handle diamond DAGs cleanly with minimum hop distance.
7. server/src/validators/service.validator.js:
   - ObjectId regex helper; Zod schemas for createService, updateService, serviceIdParam (deduplicate dependsOn IDs).
8. server/src/controllers/service.controller.js:
   - listServices: return all services with populated dependsOn ({ _id, name, environment, status }) + openIncidentCount (0 until Phase 2 Incident model is wired).
   - createService: verify all dependsOn IDs exist (else 404), run detectCycle (throw ApiError(400, "CIRCULAR_DEPENDENCY", message, [{ field: "dependsOn", message, path: cycleNames }])), create and return 201.
   - updateService: find existing service (else 404), save previousDependsOn, verify updated dependsOn IDs exist, run detectCycle pre-write, run findByIdAndUpdate with allow-listed fields and { new: true, runValidators: true }. Post-write cycle re-check: reload services graph, re-run detectCycle for this service; if a cycle appeared, restore previousDependsOn and throw ApiError(400, "CIRCULAR_DEPENDENCY", ...). Add a comment stating this narrows but does not eliminate the concurrency race window.
   - deleteService: find service (else 404), query Service.find({ dependsOn: id }) and block with 409 CONFLICT listing dependent service names.
   - getBlastRadius: verify target service exists (else 404), compute and return blast radius (200).
9. server/src/routes/service.routes.js (GET /, POST /, PATCH /:id, DELETE /:id, GET /:id/blast-radius) and mount app.use("/api/services", serviceRoutes) in server/src/app.js.
10. server/tests/services.test.js:
    - CRUD happy paths, duplicate (name + environment) -> 409, invalid repoUrl -> 400, self-loop / 2-node / 3-node cycles -> 400 CIRCULAR_DEPENDENCY with cyclePath, diamond that is NOT a cycle (accepted!), valid deep chain, blast radius (single node no dependents, diamond hop 0/1/2 no dupes, disconnected node), delete blocked 409 when depended upon, unknown ObjectId -> 404, invalid ObjectId -> 400, post-write cycle re-check rollback test (simulate race via spy/mock or concurrent fixture).
    - Also verify GET /api/health returns boolean demoSeedEnabled.
````

**Acceptance Criteria:**
- [ ] `detectCycle` starts DFS only from `targetServiceId` with clear comment and returns `cyclePath`.
- [ ] Post-write cycle re-check restores `previousDependsOn` and throws `400 CIRCULAR_DEPENDENCY` on simulated concurrent cycle.
- [ ] `{ name: 1, environment: 1 }` (unique) and `{ dependsOn: 1 }` indexes defined on `Service`.
- [ ] `GET /api/health` includes boolean `demoSeedEnabled`.
- [ ] All tests in `health.test.js` and `services.test.js` pass.

**Verify (PowerShell):**
```powershell
npm test --prefix opspulse/server
```
**Commit:** `feat(services): add service DAG CRUD, target-only DFS cycle check with rollback, blast radius, and health flag`

---

### Phase 2 — Incident Lifecycle, Escaped Search, Limit Cap, Runbooks, Postmortem, MTTR, Gated Demo Seeder & Explain Script

*Schedule: 1:15 – 2:45 PM IST | Pairs with **Code0 Task 2***

````text
Implement Phase 2 of OpsPulse: Incident model + indexes, Zod query validation (limit cap 100), escaped regex search, runbook cloning, timeline updates, checklist toggles, MTTR aggregation (/stats BEFORE /:id), Markdown postmortem export, ENABLE_DEMO_SEED gating (403 DEMO_DISABLED), server/scripts/explain.js, and incidents.test.js.

Create / update:
1. server/src/models/incident.model.js:
   - Fields: service (ObjectId ref Service, required), title (trim, 5–120), description (trim, max 2000), severity (enum ["P1","P2","P3","P4"], required), status (enum ["open","investigating","mitigated","resolved"], default "open"), assignee (trim, max 60, default ""), tags ([String], max 5), rootCause (trim, max 1500, default ""), followUpActions ([String], max 10), checklist ([{ title, commandHint, done (default false), completedAt (default null) }]), timeline ([{ message, statusChangedTo (default null), authorName (String, default "Responder"), createdAt (default Date.now) }]), resolvedAt (Date, default null), timestamps: true.
   - Indexes:
     - { status: 1, severity: 1, createdAt: -1 }
     - { service: 1, status: 1 } (for service filter & delete-blocking check)
     - Text index: { title: "text", description: "text" }
2. Update server/src/controllers/service.controller.js:
   - listServices: compute real openIncidentCount per service via Incident.aggregate ($match status !== "resolved").
   - deleteService: also block with 409 CONFLICT if Incident.exists({ service: id }).
3. server/src/validators/incident.validator.js:
   - Validate req.query on GET /api/incidents with Zod:
     - status (optional enum), severity (optional enum), serviceId (optional ObjectId), q (optional string, trim, max 120), sort (enum ["newest","oldest","severity"], default "newest"), page (coerced int, min 1, default 1), limit (coerced int, min 1, max 100, default 10 -> values 0 or >100 return 400 VALIDATION_ERROR).
   - Schemas for createIncident, updateIncident, addTimelineUpdate, toggleChecklist, incidentIdParam, checklistStepParams.
4. server/src/controllers/incident.controller.js:
   - Escape regex special characters (e.g., escapeRegex(str) replacing [.*+?^${}()|[\]\\] with \\$&) when building case-insensitive search query q across title and description so searching "(", "[", ".*", and "\\" never throws a 500.
   - listIncidents: filter, sort (severity P1->P4, newest, oldest), paginate returning meta: { page, limit, total, totalPages }.
   - getStats: MongoDB aggregation returning openCount, activeP1Count, resolvedCount, bySeverity ({ P1, P2, P3, P4 }), byStatus ({ open, investigating, mitigated, resolved }), and mttrMinutes (average rounded minutes from createdAt to resolvedAt for resolved incidents; null when 0 resolved — never NaN).
   - createIncident: verify service exists (else 404), clone service.runbookSteps into incident.checklist[] (immutable snapshot), add initial timeline entry ("Incident opened"), return 201.
   - getIncidentById: return incident populated with service + computed blastRadius (else 404).
   - updateIncident: allow-listed fields; status transition logs timeline entry, sets resolvedAt = new Date() on resolve, clears resolvedAt = null on reopen. Use { new: true, runValidators: true }.
   - addTimelineUpdate: append note (optional authorName defaulting to "Responder", optional status change applying resolvedAt rule), return 201.
   - toggleChecklistStep: flip done, set/clear completedAt, append audit entry to timeline, return 200.
   - getPostmortem: generate clean Markdown report (title, severity, status, service/env, opened/resolved timestamps, TTR, downstream blast radius with hop depth, checklist completion x/y, chronological timeline, rootCause, followUpActions). Return 200 { filename, markdown, generatedAt }.
   - deleteIncident: delete incident (else 404).
5. server/src/routes/incident.routes.js:
   - Register GET /stats BEFORE GET /:id so "stats" is never parsed as an ObjectId!
   - Mount app.use("/api/incidents", incidentRoutes) in server/src/app.js.
6. server/src/controllers/demo.controller.js & server/src/routes/demo.routes.js:
   - Check env.enableDemoSeed: if false, throw ApiError(403, "DEMO_DISABLED", "Demo data seeding is disabled in this environment").
   - Idempotent seed: if Service.countDocuments() > 0, return 200 { seeded: false, message: "Workspace already has services", summary }. Otherwise seed 5-service DAG (Users DB -> Auth Service -> Payments API -> Orders API -> Checkout Web) with runbooks and 4 incidents (P1 investigating, P2 open, 2 resolved with realistic timestamps for MTTR).
   - Mount app.use("/api/demo", demoRoutes) in server/src/app.js.
7. server/scripts/explain.js:
   - Uses mongodb-memory-server (or MONGO_URI if passed --live), seeds sample services/incidents, syncs indexes, runs .explain("executionStats") on:
     1) Incident.find({ service: sampleServiceId, status: "open" })
     2) Service.find({ dependsOn: sampleServiceId })
   - Prints winning plan stage (confirming IXSCAN) and exits 0 only if both queries use an index scan.
8. server/tests/incidents.test.js:
   - Runbook snapshot isolation (editing service runbook doesn't mutate existing incident), checklist toggle + timeline audit, resolvedAt set on resolve & cleared on reopen, /stats MTTR accuracy & null empty state, /stats route order, /postmortem Markdown headings & blast radius, pagination (limit 1, 100 -> 200; limit 101, 0, page -1 -> 400 VALIDATION_ERROR), query enum validation (invalid status -> 400), search special characters ("(", "[", ".*", "\\", empty, no matches -> 200), deleteService blocked 409 when incident exists, demo seeder (enabled & idempotent, disabled returns 403 DEMO_DISABLED).
````

**Acceptance Criteria:**
- [ ] `limit=100` → `200`; `limit=101`, `limit=0`, `page=-1`, invalid query enum → `400 VALIDATION_ERROR`.
- [ ] Searching `(`, `[`, `.*`, `\` returns `200` without errors.
- [ ] Disabled seeder returns `403 DEMO_DISABLED`; enabled seeder is idempotent.
- [ ] `node server/scripts/explain.js` reports `IXSCAN` for both queries.
- [ ] All tests pass twice in a row with no test-order dependency.

**Verify (PowerShell):**
```powershell
npm test --prefix opspulse/server; npm test --prefix opspulse/server; node opspulse/server/scripts/explain.js
```
**Commit:** `feat(incidents): add triage lifecycle, runbook snapshots, MTTR stats, postmortem, gated seeder, and explain script`

---

### Phase 3 — Frontend Theme, Toast & Reusable UI Shell

*Schedule: 3:30 – 4:30 PM IST*

````text
Implement Phase 3 of OpsPulse: ThemeContext (dark/light), ToastContext, reusable UI primitives, sticky Layout, NotFoundPage, and routing (zero auth screens — land directly on Dashboard).

Follow opspulse/design.md (Sections 2, 3.1, 3.2, 4, 5). Reuse client/src/api/client.js.

Create / update:
1. client/src/utils/formatters.js (formatRelativeTime, formatDurationMinutes, formatDateTime, isValidHttpUrl)
2. client/src/utils/badges.js (Tailwind class maps for severity P1–P4, incident status, service health, environment)
3. client/src/context/ThemeContext.jsx (dark default + persisted light toggle via localStorage & "dark" class on document.documentElement)
4. client/src/context/ToastContext.jsx (bottom-right queue with success/error/info/warning variants, auto-dismiss, accessible close button)
5. client/src/components/:
   - Modal.jsx (role="dialog", aria-modal="true", Escape & backdrop close)
   - ConfirmDialog.jsx (destructive action dialog with loading/disabled confirm button)
   - ErrorBanner.jsx (role="alert" with optional Retry button)
   - LoadingSkeleton.jsx (KpiSkeleton, TableSkeleton, CardGridSkeleton, DetailSkeleton)
   - EmptyState.jsx (icon, title, description, CTA slot)
   - StatusBadge.jsx & SeverityBadge.jsx
   - Layout.jsx (sticky max-w-7xl navbar: OpsPulse cyan->blue gradient wordmark, Dashboard & Services links, theme toggle, mobile nav, aria-labels on icon-only buttons)
6. client/src/pages/NotFoundPage.jsx (404 screen with link back to /)
7. Update client/tailwind.config.js (darkMode: "class"), client/src/main.jsx, and client/src/App.jsx with routes (/, /incidents/:id, /services, *). Keep clean placeholder pages until Phases 4–5.
````

**Verify (PowerShell):**
```powershell
npm run build --prefix opspulse/client
```
**Commit:** `feat(client): add dark/light theme, toast queue, reusable UI primitives, and app layout`

---

### Phase 4 — Frontend Services Page & Incidents Dashboard

*Schedule: 4:30 – 6:15 PM IST | Pairs with **Code0 Task 3***

````text
Implement Phase 4 of OpsPulse: Services CRUD + DAG/Runbook Builder and Incidents Dashboard (KPIs, gated Demo Seeder, debounced filters + AbortController, pagination, Create Incident Modal).

Follow opspulse/design.md (Sections 3.3A, 3.3C, 4.2, 5).

Create / update:
1. client/src/api/:
   - health.api.js (getHealth)
   - services.api.js (list, create, update, remove, getBlastRadius)
   - incidents.api.js (list with AbortSignal, stats, get, create, update, addUpdate, toggleStep, getPostmortem, remove)
   - demo.api.js (seedDemoTopology)
2. client/src/hooks/useDebounce.js (300ms debounce)
3. client/src/components/ServiceModal.jsx:
   - Create & Edit modes; sync state via useEffect([isOpen, initialData]).
   - Fields: name, environment, status, repoUrl (optional).
   - Multi-select dependsOn checkboxes (exclude self when editing).
   - Dynamic runbookSteps builder (add, remove, move up/down { title, commandHint }).
   - Preserve all input on failure; when backend returns 400 CIRCULAR_DEPENDENCY with a cycle path, display the formatted cycle path inline (e.g., "Auth Service -> Checkout Web -> Orders API -> Auth Service").
4. client/src/pages/ServicesPage.jsx:
   - Responsive 1/2/3-column card grid (name, env tag, health dot/pill, openIncidentCount, upstream dependency chips, runbook count, safe repo link, Edit & Delete with aria-labels).
   - Top slot reserved for global topology SVG preview (wired in Phase 5).
   - ConfirmDialog before delete; show clear 409 CONFLICT error if blocked by incidents or dependents.
   - Loading skeletons, EmptyState (with Load Demo button only if demoSeedEnabled is true), ErrorBanner with Retry.
5. client/src/components/IncidentModal.jsx:
   - Service picker (links to /services if none exist), title, description, severity P1–P4 segmented buttons, assignee, tags (comma-separated, max 5).
   - Inline validation; preserve form state on API error.
6. client/src/pages/DashboardPage.jsx:
   - Read demoSeedEnabled from GET /api/health: hide "Load Demo Topology" button when false; if a DEMO_DISABLED (403) error is returned, show a graceful inline message instead of crashing.
   - 4 KPI stat cards (Open Incidents, Active P1s, Resolved, Avg MTTR showing "—" when null) with tabular-nums.
   - Filter bar: debounced search (q), Status, Severity, Service, Sort, Clear Filters.
   - AbortController cancels stale /api/incidents requests on rapid filter/search changes (ignore AbortError).
   - Desktop table / mobile stacked cards (severity, title link to /incidents/:id, service + env badge, status badge, mini runbook progress bar, relative age).
   - Pagination (Prev / Next / total count), loading skeletons, empty states, and retryable ErrorBanner.
````

**Acceptance Criteria:**
- [ ] `demoSeedEnabled: false` hides Load Demo button; `DEMO_DISABLED` shows graceful inline message.
- [ ] `CIRCULAR_DEPENDENCY` displays the exact cycle path inside `ServiceModal` without clearing inputs.
- [ ] Every list view has working loading, empty, and retryable error states.

**Verify (PowerShell):**
```powershell
npm run build --prefix opspulse/client
```
**Commit:** `feat(client): add Services DAG editor and Incidents Dashboard with KPIs, filters, and gated demo loader`

---

### Phase 5 — Incident Detail Workspace, SVG Blast-Radius Map & Postmortem Modal

*Schedule: 6:15 – 7:45 PM IST | Pairs with **Code0 Task 4***

````text
Implement Phase 5 of OpsPulse: Incident Detail Triage Workspace, Interactive Layered SVG BlastRadiusMap (blast-radius & global topology modes), RunbookChecklist, TimelineFeed, PostmortemModal, and global topology integration on ServicesPage.

Follow opspulse/design.md (Sections 2.2, 3.3B, 3.3C, 4.2, 5).

Create / update:
1. client/src/components/BlastRadiusMap.jsx:
   - Pure React + SVG layered directed graph (no heavy graph library).
   - Mode "blast-radius": takes { nodes: [{ id, name, environment, status, hop }], edges: [{ from, to }] }, lays out columns left-to-right by hop (0 = rose primary fault, 1 = amber direct dependent, 2+ = yellow transitive), cubic Bezier arrows with <marker> arrowheads, responsive viewBox, clean empty state when no downstream dependents exist.
   - Mode "topology": takes full services list, computes topological layers for arbitrary DAGs, highlights upstream/downstream edges on hover/click.
   - Accessible SVG title/desc and keyboard-focusable node clicks.
2. client/src/components/RunbookChecklist.jsx:
   - Progress bar (done/total + %), checkbox items with monospace commandHint pill + one-click Copy button (toast), per-step loading/disabled state during PATCH; update parent state only after success.
3. client/src/components/TimelineFeed.jsx:
   - Chronological vertical timeline (timestamp, authorName, optional status badge, message) + inline "Add Triage Update" form (optional status dropdown, optional responder name, preserves input on error).
4. client/src/components/PostmortemModal.jsx:
   - Fetches GET /api/incidents/:id/postmortem (loading + retryable error), toggles Formatted Preview vs Raw Markdown, "Copy Markdown" button + "Download .md" button (Blob download using API filename).
5. client/src/pages/IncidentDetailPage.jsx:
   - Responsive lg:grid-cols-12 (8 main triage + 4 sidebar).
   - Header: Back link, severity/status badges, controlled status dropdown, Export Postmortem (.md), Delete (ConfirmDialog -> navigate /).
   - Main: Description & tags, RunbookChecklist, TimelineFeed.
   - Sidebar: BlastRadiusMap (blast-radius), Metadata card (service, assignee, opened/resolved, TTR), Root Cause textarea + dynamic Follow-Up Actions editor with Save Notes button.
   - 404/error state with Retry & Back to Dashboard.
6. Mount BlastRadiusMap (mode="topology") at the top of client/src/pages/ServicesPage.jsx.
7. Polish check: zero unused imports, zero console.log statements, proper document.title per view.
````

**Verify (PowerShell):**
```powershell
npm test --prefix opspulse/server; npm run build --prefix opspulse/client
```
**Commit:** `feat(client): add Incident Detail triage workspace, SVG blast-radius map, and postmortem export`

---

### Phase 6 — Documentation Sync, Screenshots & Final Verification

*Schedule: 7:45 – 9:15 PM IST | Pairs with **Code0 Task 5***

1. **Sync `docs/DOCUMENTATION.md`:** Replace its content with the verified final state of [OpsPulse - Technical Documentation.md](OpsPulse%20-%20Technical%20Documentation.md), removing every **`[PLAN]`** tag for items now implemented in code. Ensure zero claims exceed what the code does (and verify no stale reference to an Interview Q&A PDF placeholder remains).
2. **Capture Screenshots (`opspulse/docs/screenshots/`):**
   - `dashboard.png` (KPIs + demo incidents + filters)
   - `services-topology.png` (global SVG topology + service card grid)
   - `incident-detail.png` (blast-radius SVG + runbook checklist + timeline)
   - `postmortem-modal.png` (Markdown postmortem preview)
3. **Finalize `opspulse/README.md`:** Confirm all 9 required Frigga submission sections exist (Name & Description, Features, Tech Stack, Architecture with Mermaid diagram, Setup & Installation, Running the App, Screenshots / Demo link, Testing, Known Limitations, and **AI Development Experience (Code0)** with your 3–5 real logs).
4. **Run Final Verification Suite (PowerShell):**
   ```powershell
   # 1. Run tests twice in a row (no order dependency)
   npm test --prefix opspulse/server
   npm test --prefix opspulse/server

   # 2. Confirm indexes use IXSCAN
   node opspulse/server/scripts/explain.js

   # 3. Production frontend build
   npm run build --prefix opspulse/client

   # 4. Production seeder gate check (in one terminal, start prod server; in second terminal, verify):
   # Terminal A:
   #   cd opspulse; $env:NODE_ENV="production"; node server/src/server.js
   # Terminal B:
   #   Invoke-RestMethod http://localhost:5000/api/health
   #   (expect data.demoSeedEnabled = False)
   #   try { Invoke-RestMethod -Method Post http://localhost:5000/api/demo/seed } catch { $_.Exception.Response.StatusCode.value__ }
   #   (expect 403)

   # 5. Secret & tracked-file scan (once git is initialized inside opspulse/)
   git -C opspulse ls-files | Select-String -Pattern '(^|/)\.env$|node_modules'
   git -C opspulse grep -n -E 'mongodb\+srv|JWT_SECRET|password=' -- ':!.env.example' ':!docs/*'
   ```

---

## Code0 Tasks (Do These in VS Code — Not Antigravity)

The assessment scores **AI tool usage at 15%** and requires **3–5 genuine Code0 activities**. Pick 3–5 below and run them directly with `frigga.code0`:

| # | Task for Code0 | What You Verify Yourself |
| :-: | :--- | :--- |
| **1** | Review `detectCycle` in `topology.service.js` and propose edge-case tests | Run tests; trace self-loop, 3-node loop, and diamond DAG on paper |
| **2** | Suggest the Phase 2 compound/multikey indexes (`{ service: 1, status: 1 }`, `{ dependsOn: 1 }`) | Run `node server/scripts/explain.js` and inspect the `IXSCAN` query plan |
| **3** | Help debug a real failing test or UI error you encounter during Phases 4–5 | Reproduce first, confirm root-cause fix, re-run full test suite |
| **4** | Refactor repeated controller response/error logic into a clean helper (or review `BlastRadiusMap.jsx` SVG edge math) | Diff behavior; verify tests remain green and UI renders cleanly |
| **5** | Draft `.env.example` or refine the Markdown postmortem template in `incident.controller.js` | Read every line; export and inspect a real `.md` postmortem file |

**Log Template for `README.md`:**
```markdown
### Task N: <Short Title>
- **What I asked Code0:** ...
- **What it produced:** ...
- **What I changed or rejected and why:** ...
- **How I verified it:** ...
- **Outcome:** ...
```

---

## Definition of Done

- [ ] Public repo `https://github.com/Chessman-0852/mern-crash-course` points cleanly to OpsPulse (no tutorial commits from `Burak Orkmez` on `main`)
- [ ] `.env.example` committed with `ENABLE_DEMO_SEED`; `.env` and `node_modules` NOT tracked; zero secrets in code or git history
- [ ] `npm test` passes twice in a row with zero Atlas dependency
- [ ] `node server/scripts/explain.js` shows `IXSCAN` for both queries
- [ ] `npm run build` succeeds cleanly with zero warnings/errors
- [ ] In production mode, `GET /api/health` returns `demoSeedEnabled: false` and `POST /api/demo/seed` returns `403 DEMO_DISABLED`
- [ ] `docs/DOCUMENTATION.md` matches actual code with zero stale `[PLAN]` tags
- [ ] `README.md` has all 9 required sections, screenshots in `docs/screenshots/`, and 3–5 real Code0 task logs
- [ ] Fresh 2–3 minute demo video uploaded (public link verified)
- [ ] Reply email sent to Arushi Sharma (`career@frigga.cloud`) before Dec 23, 2026, 9:20 PM IST
