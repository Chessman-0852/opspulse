# OpsPulse

**OpsPulse** is a full-stack MERN **Service Incident, Blast-Radius & Runbook Triage Hub** built for small engineering teams. Instead of scattering outage context across chat threads and spreadsheets, OpsPulse lets teams model service dependencies, track `P1`–`P4` incidents, visualize cascading downstream impact, execute reusable runbook checklists, and export Markdown postmortems from one workspace.

> **Full Technical Documentation:** See [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) for algorithm deep-dives (DFS/BFS/MTTR), ER & indexing rationale, full API payload examples, and security/operations details.

## Features

- **Service Dependency Graph (DAG) & Cycle Detection:** Link services via `dependsOn` with target-only 3-color DFS cycle detection rejecting circular dependencies (`400 CIRCULAR_DEPENDENCY` with `cyclePath` displayed in the UI), plus post-write cycle re-check with rollback.
- **Live Blast-Radius & Topology Maps:** Reverse-BFS graph traversal computes transitively impacted downstream services with shortest hop depth, rendered as an interactive pure React + SVG layered graph (zero heavy graph library).
- **Auto-Cloned Runbook Checklists:** Reusable `runbookSteps` on each service are snapshotted immutably onto every new incident; toggling steps tracks progress, copies command hints, and logs timeline audit entries.
- **One-Click Markdown Postmortem Export:** Generates a copyable/downloadable `.md` report with TTR duration, blast radius, chronological timeline, checklist completion summary, root cause, and follow-up actions.
- **Operational Analytics & Gated Demo Seeder:** MongoDB aggregation computes open counts, active P1s, severity/status breakdowns, and Mean Time To Resolve (MTTR), plus an idempotent `POST /api/demo/seed` loader (enabled in dev, disabled by default in production returning `403 DEMO_DISABLED`).
- **Resilient UX & Search Safety:** Persisted dark/light theme toggle, debounced escaped regex search, Zod pagination cap (`1..100`), `AbortController` cancellation on rapid filters, loading skeletons, retryable error banners, preserve-input-on-error modals, and `ConfirmDialog` before destructive actions.

## Tech Stack

- **Database:** MongoDB Atlas (Mongoose ODM) + `mongodb-memory-server` for zero-config automated tests and index explain checks
- **Backend:** Node.js, Express.js (ESM), Zod validation, `helmet`, `cors`, `morgan`
- **Frontend:** React 18, Vite 6, React Router v6, Tailwind CSS v3, `lucide-react`
- **Testing & Tooling:** Vitest, Supertest, `concurrently`, `cross-env`

## Architecture

```mermaid
flowchart LR
    UI["React 18 + Vite Client (:5173)"] -->|"Fetch JSON /api/*"| Proxy["Vite Dev Proxy / Express Static"]
    Proxy --> API["Express App (helmet, cors, json)"]
    API --> Zod["Zod validate() Middleware"]
    Zod --> Ctrl["Controllers (services, incidents, demo)"]
    Ctrl --> Topo["topology.service.js (DFS & Reverse-BFS)"]
    Ctrl --> Models["Mongoose Models (Service, Incident)"]
    Models --> DB["MongoDB Atlas / Memory Server"]
    Ctrl -->|"next(err)"| Err["Central errorHandler (JSON Envelope)"]
    Err --> UI
```

```text
opspulse/
├── client/                  # React + Vite frontend (proxies /api -> :5000)
│   └── src/
│       ├── api/             # Fetch wrapper + health, services, incidents, demo modules
│       ├── components/      # Modals, badges, skeletons, BlastRadiusMap, RunbookChecklist, TimelineFeed, PostmortemModal
│       ├── context/         # Theme & Toast providers
│       ├── hooks/           # useDebounce
│       ├── pages/           # DashboardPage, IncidentDetailPage, ServicesPage, NotFoundPage
│       └── utils/           # formatters & semantic badge maps
├── server/                  # Express + Mongoose REST API
│   ├── scripts/explain.js   # Verifies IXSCAN query plans for key indexes
│   ├── src/
│   │   ├── config/          # Env loader (ENABLE_DEMO_SEED) & MongoDB connection
│   │   ├── controllers/     # service, incident, demo controllers
│   │   ├── middleware/      # Zod validate, notFound, central error handler
│   │   ├── models/          # Service & Incident Mongoose schemas + indexes
│   │   ├── routes/          # Modular Express routers (/stats registered before /:id)
│   │   ├── services/        # Target-only DFS cycle check & reverse-BFS blast radius
│   │   ├── utils/           # ApiError, asyncHandler
│   │   └── validators/      # Zod schemas (params, query, body)
│   └── tests/               # Vitest + Supertest integration test suite (23 tests)
├── docs/
│   ├── DOCUMENTATION.md     # Complete technical & API documentation
│   └── screenshots/         # Application screenshots
├── .env.example             # Environment variable template
└── package.json             # Cross-platform root scripts
```

### Core API Endpoints

All responses follow a uniform JSON envelope: `{ "success": true, "data": ..., "meta": ... }` or `{ "success": false, "error": { "code", "message", "details" } }`.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness, MongoDB state, and `demoSeedEnabled` |
| `GET` / `POST` | `/api/services` | List services (with `openIncidentCount`) / create with DFS cycle check |
| `PATCH` / `DELETE` | `/api/services/:id` | Update (with post-write cycle re-check/rollback) / delete (`409` if referenced) |
| `GET` | `/api/services/:id/blast-radius` | Reverse-BFS downstream impact nodes (shortest hop) and edges |
| `GET` / `POST` | `/api/incidents` | Filter (`status`, `severity`, `serviceId`, escaped `q`), paginate (`limit` `1..100`) / create with runbook snapshot |
| `GET` | `/api/incidents/stats` | Aggregation: open counts, active P1s, severity/status breakdowns, and `mttrMinutes` |
| `GET` / `PATCH` / `DELETE` | `/api/incidents/:id` | Detail (with live `blastRadius`) / update (`resolvedAt` lifecycle) / delete |
| `POST` | `/api/incidents/:id/updates` | Append timeline note with optional atomic status transition |
| `PATCH` | `/api/incidents/:id/checklist/:stepId` | Toggle runbook step and record timeline audit entry |
| `GET` | `/api/incidents/:id/postmortem` | Generate `{ filename, markdown, generatedAt }` |
| `POST` | `/api/demo/seed` | Idempotent 5-service DAG & 4-incident loader (`403 DEMO_DISABLED` when disabled) |

## Setup and Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Chessman-0852/opspulse.git
   cd opspulse
   ```
2. Install dependencies for root, server, and client:
   ```bash
   npm run install:all
   ```
3. Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
   *(Windows PowerShell: `Copy-Item .env.example .env`)*

   | Variable | Example | Purpose |
   | :--- | :--- | :--- |
   | `PORT` | `5000` | Express API port |
   | `NODE_ENV` | `development` | Runtime mode (`development` / `production`) |
   | `MONGO_URI` | `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/opspulse?retryWrites=true&w=majority` | MongoDB connection string |
   | `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |
   | `ENABLE_DEMO_SEED` | `true` | Enables/disables `POST /api/demo/seed` (defaults `false` in production) |

## Running the App

- **Development (API + Web concurrently):**
  ```bash
  npm run dev
  ```
  - Frontend: `http://localhost:5173`
  - Backend API: `http://localhost:5000` (health check: `http://localhost:5000/api/health`)
- **Run individually:** `npm run dev:server` · `npm run dev:client`
- **Production build & start:**
  ```bash
  npm run build
  npm start
  ```

## Screenshots / Demo

- **Demo Video:** [Watch OpsPulse Demo Video](https://drive.google.com/file/d/1_QFwpymfAhelfCabzsCOszISFHZod5gg/view?usp=sharing)
- **Screenshots:**

### Dashboard
![OpsPulse Dashboard](docs/screenshots/dashboard.png)

### Services & Dependency Topology
![Services & Dependency Topology](docs/screenshots/services-topology.png)

### Incident Detail & Runbook Checklist
![Incident Detail](docs/screenshots/incident-detail.png)

### Postmortem Export Modal
![Postmortem Export Modal](docs/screenshots/postmortem-modal.png)

## Testing

Run the automated backend integration test suite (uses `mongodb-memory-server` — no Atlas URI required):

```bash
npm test
```

Verify MongoDB index scans (`IXSCAN`) on `{ service, status }` and `{ dependsOn }`:

```bash
node server/scripts/explain.js
```

Test coverage (**23 / 23 passing**):
- **`health.test.js` (4):** `/api/health` envelope, `demoSeedEnabled` flag (default/disabled/production), unknown route `404`, malformed JSON `400`.
- **`services.test.js` (11):** CRUD, query enum validation, duplicate `(name, environment)` `409`, invalid `repoUrl` `400`, self-loop / 2-node / 3-node DFS cycles with `cyclePath`, diamond DAG & deep chain, post-write cycle re-check rollback, blast radius (single/diamond/disconnected), `409` delete protection, `400`/`404` ID handling.
- **`incidents.test.js` (8):** immutable runbook snapshotting, checklist toggle + timeline audit, `resolvedAt` set/clear on resolve/reopen, atomic timeline updates, MTTR stats accuracy & `null` empty state, `/stats` route order, Markdown postmortem output, pagination cap (`1..100`, `101`/`0`/`page=-1` → `400`), escaped regex search (`(`, `[`, `.*`, `\`), incident delete-blocking `409`, idempotent demo seeder & `403 DEMO_DISABLED`.

## Known Limitations

- **No multi-user authentication or RBAC:** Intentionally scoped out for the 72-hour MVP so reviewers can explore the workspace immediately with zero signup friction, letting focus go into graph algorithms (DFS/BFS), immutable runbook snapshots, automated tests, and UX resilience. Timeline author and assignee are free text.
- **Concurrent graph edits:** Pre-write DFS cycle checks are not transactionally isolated under simultaneous writes; a post-write re-check with rollback narrows the race window but does not eliminate it completely.
- **MTTR start time:** Measured from document `createdAt` to `resolvedAt`, not a separate `detectedAt` field.
- **Deferred features:** Real-time WebSocket/SSE push updates, external alerting webhooks (Slack/email/PagerDuty), rate limiting, and object-storage file attachments.

## AI Development Experience (Code0)

I used the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) as a reviewer and pair-programmer on five focused areas. Every suggestion was checked by hand and by running the test suite or a command before I kept it. The "How I verified it" and "Outcome" entries below are real results from this repository.

### Task 1: Review of cycle detection and blast radius (`topology.service.js`)
- **What I asked Code0:** _Paste the exact prompt you typed (suggested: review `detectCycle` / `computeBlastRadius`, explain why DFS from the target is enough, propose missing edge-case tests)._
- **What it produced:** _Summarise Code0's reply in your own words (explanation, edge cases, suggested tests)._
- **What I changed or rejected and why:** Kept the DFS starting only at the target service, because the stored graph is already acyclic so any new cycle must pass through the target. Kept the self-loop shortcut and added a post-write re-check with rollback, since the pre-write check alone can race.
- **How I verified it:** Traced a 3-node cycle (Auth, Checkout, Orders) and a diamond graph on paper, then ran `npm test` (`services.test.js`: self-loop, 2-node and 3-node cycles, valid diamond, deep chain, rollback case).
- **Outcome:** 11/11 service tests pass. Cycles return `400 CIRCULAR_DEPENDENCY` with the cycle path, and the diamond case reports hop 0/1/1/2 with no duplicate nodes.

### Task 2: Index review and query plans (`service.model.js`, `incident.model.js`)
- **What I asked Code0:** _Paste your prompt (suggested: are `{ dependsOn: 1 }` and `{ service: 1, status: 1 }` the right indexes for the reverse lookups?)._
- **What it produced:** _Summarise Code0's reply (index suggestions, write-overhead trade-offs)._
- **What I changed or rejected and why:** Added a multikey index on `Service.dependsOn` for delete-blocking and blast-radius lookups, and a compound `{ service, status }` index on `Incident` for service filters and open-incident counts. Did not add more indexes, to keep write cost low on a small collection.
- **How I verified it:** Wrote `server/scripts/explain.js` and ran `node server/scripts/explain.js`, which reads the `executionStats` winning plan.
- **Outcome:** Both queries use `IXSCAN` (`service_1_status_1` and `dependsOn_1`, 1 key and 1 document examined).

### Task 3: Search, pagination and validation safety (`incident.validator.js`, `incident.controller.js`)
- **What I asked Code0:** _Paste your prompt (suggested: look for regex injection, bad pagination values and inputs that could cause a 500)._
- **What it produced:** _Summarise Code0's reply._
- **What I changed or rejected and why:** Escaped all regex metacharacters before building the search pattern. Capped `limit` to 1-100 and required `page >= 1` through Zod. Registered `/stats` before `/:id` so it is not parsed as an ObjectId.
- **How I verified it:** Tests search for `(`, `[`, `.*`, `\` and the literal `[prod]`, and request `limit=1, 100, 101, 0` and `page=-1`.
- **Outcome:** Special characters return 200 with correct matching. `limit=101`, `limit=0` and `page=-1` return `400 VALIDATION_ERROR`. 8/8 incident tests pass.

### Task 4: Frontend resilience (`BlastRadiusMap.jsx`, `DashboardPage.jsx`)
- **What I asked Code0:** _Paste your prompt (suggested: layout edge cases for 1 node and wide fan-out, race conditions on rapid filtering)._
- **What it produced:** _Summarise Code0's reply._
- **What I changed or rejected and why:** Kept the pure React + SVG graph instead of adding a graph library. Used `AbortController` so stale list requests are cancelled when filters change, and kept form input and modals open when a request fails.
- **How I verified it:** Ran `npm run build --prefix client`, stopped the backend to confirm the retryable error banner, restarted it and used Retry, and hovered nodes at different hop depths.
- **Outcome:** Client build succeeds with no warnings. The dashboard recovers after the API comes back, and the blast-radius map renders root-only, diamond and multi-hop cases.

### Task 5: Postmortem generator and environment config (`getPostmortem`, `PostmortemModal.jsx`, `.env.example`)
- **What I asked Code0:** _Paste your prompt (suggested: formatting edge cases for missing root cause, empty checklist, ongoing incident; confirm `.env.example` covers every variable)._
- **What it produced:** _Summarise Code0's reply._
- **What I changed or rejected and why:** Kept the Markdown preview as plain React elements rather than injecting HTML. Gated the demo seeder with `ENABLE_DEMO_SEED`, which is off by default in production.
- **How I verified it:** Exported a postmortem from the UI and compared Preview with Raw Markdown. Started the server with `NODE_ENV=production` and called `POST /api/demo/seed`.
- **Outcome:** The export includes blast radius, checklist, timeline, root cause and follow-ups. In production, health reports `demoSeedEnabled: false` and the seeder returns `403 DEMO_DISABLED`.
