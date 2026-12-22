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

- **Demo Video:** _TODO — Add your new 2–3 minute OpsPulse demo video link here._
- **Screenshots:** _TODO — Save `dashboard.png`, `services-topology.png`, `incident-detail.png`, and `postmortem-modal.png` to `docs/screenshots/` and embed them here._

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

*Fill in 3–5 genuine activities you performed directly in VS Code using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0).*

### Task 1: <Title>
- **What I asked Code0:** ...
- **What it produced:** ...
- **What I changed or rejected and why:** ...
- **How I verified it:** ...
- **Outcome:** ...

### Task 2: <Title>
- **What I asked Code0:** ...
- **What it produced:** ...
- **What I changed or rejected and why:** ...
- **How I verified it:** ...
- **Outcome:** ...

### Task 3: <Title>
- **What I asked Code0:** ...
- **What it produced:** ...
- **What I changed or rejected and why:** ...
- **How I verified it:** ...
- **Outcome:** ...
