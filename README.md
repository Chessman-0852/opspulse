# OpsPulse

**OpsPulse** is a full-stack MERN **Service Incident, Blast-Radius & Runbook Triage Hub** built for small engineering teams to model service dependencies, track `P1`–`P4` incidents, visualize cascading downstream impact, execute reusable runbook checklists, and export Markdown postmortems — all in one zero-friction workspace.

> **Full Technical Documentation:** See [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) for architecture diagrams, DFS/BFS algorithm deep-dives, database indexing, full REST API reference with JSON examples, testing guide, and interview Q&A.

## Features

- **Service Dependency Graph (DAG) & Cycle Detection:** Link services via `dependsOn` relationships with 3-color DFS cycle detection rejecting circular dependencies (`400 CIRCULAR_DEPENDENCY`).
- **Live Blast-Radius Map:** Reverse-BFS graph traversal computes transitively impacted downstream services with shortest hop depth, rendered as an interactive layered SVG map.
- **Auto-Cloned Interactive Runbook Checklists:** Reusable `runbookSteps` on each service are automatically snapshotted onto every new incident; toggling steps tracks progress and writes audit entries to the timeline.
- **One-Click Markdown Postmortem Export:** Automatically generates a copyable/downloadable `.md` report containing TTR duration, blast radius, chronological timeline, checklist completion, root cause, and follow-up actions.
- **Operational Analytics & Demo Topology Seeder:** MongoDB aggregation calculates open counts by severity/status and Mean Time To Resolve (MTTR), plus an idempotent `POST /api/demo/seed` loader for instant exploration.

## Tech Stack

- **Database:** MongoDB (Mongoose ODM) + `mongodb-memory-server` for zero-config automated tests
- **Backend:** Node.js, Express.js, Zod validation, `helmet`, `cors`, `morgan`
- **Frontend:** React 18, Vite, React Router v6, Tailwind CSS, `lucide-react`
- **Testing & Tooling:** Vitest, Supertest, `concurrently`, `cross-env`

## Architecture

```text
opspulse/
├── client/                  # React + Vite frontend (proxies /api -> :5000)
│   └── src/
│       ├── api/             # Fetch wrapper with AbortError & error normalization
│       ├── components/      # Shared UI, badges, modals, SVG BlastRadiusMap
│       ├── context/         # Theme & Toast providers
│       ├── hooks/           # useDebounce & reusable hooks
│       └── pages/           # Dashboard, IncidentDetail, Services, NotFound
├── server/                  # Express + Mongoose REST API
│   ├── src/
│   │   ├── config/          # Env loader & MongoDB connection
│   │   ├── controllers/     # HTTP handlers & business orchestration
│   │   ├── middleware/      # Zod validate, notFound, central error handler
│   │   ├── models/          # Service & Incident Mongoose schemas
│   │   ├── routes/          # Modular Express routers
│   │   ├── services/        # Topology DFS cycle check & reverse-BFS blast radius
│   │   ├── utils/           # ApiError, asyncHandler
│   │   └── validators/      # Zod request schemas
│   └── tests/               # Vitest + Supertest integration test suite
├── docs/
│   ├── DOCUMENTATION.md     # Complete technical & API documentation
│   └── screenshots/         # Application screenshots for README
├── requirements.md          # Product & engineering requirements specification
├── design.md                # Frontend design system & UX blueprint
├── .env.example             # Environment variable template
└── package.json             # Cross-platform root scripts
```

## Setup and Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Chessman-0852/mern-crash-course.git
   cd mern-crash-course
   ```
2. Install dependencies for root, server, and client:
   ```bash
   npm run install:all
   ```
3. Copy `.env.example` to `.env` and fill in your MongoDB connection string:
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*  
   Set `MONGO_URI` (MongoDB Atlas M0 URI or local MongoDB). No auth secret is required for this single-workspace MVP.

## Running the App

- **Development (API + Web concurrently):**
  ```bash
  npm run dev
  ```
  - Frontend: `http://localhost:5173`
  - Backend API: `http://localhost:5000` (health check: `http://localhost:5000/api/health`)
- **Run individually:**
  - Server: `npm run dev:server`
  - Client: `npm run dev:client`
- **Production build & start:**
  ```bash
  npm run build
  npm start
  ```

## Screenshots / Demo

- **Demo Video:** _To be added after feature completion._
- **Screenshots:** _To be placed in `docs/screenshots/` and embedded here._

## Testing

Run the automated backend integration test suite (uses `mongodb-memory-server` — no external MongoDB URI required):

```bash
npm test
```

Currently covered in scaffold:
- `GET /api/health` returns `200` with uniform JSON envelope
- Unknown `/api/*` routes return `404` with `ROUTE_NOT_FOUND` JSON error
- Malformed JSON payloads return `400` with `INVALID_JSON` JSON error (never HTML stack traces)

*(Topology DFS/BFS, runbook cloning, postmortem, MTTR stats, and idempotent demo seeder test suites will be added as Phases 1–2 are implemented.)*

## Known Limitations

- **No multi-user authentication or RBAC:** Intentionally scoped out for the 72-hour MVP so reviewers can explore the workspace immediately with zero signup friction, allowing focus on graph algorithms (DFS/BFS), runbook snapshotting, postmortem generation, and test coverage. See [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md#10-scope-decisions-known-limitations--future-roadmap) for the clean extension path.
- **No real-time WebSocket/SSE live push:** Clients refresh on user actions or via the manual refresh button.
- **No external alerting integrations:** Automated email, Slack, or PagerDuty webhooks for `P1` incidents are out of scope.
- **No object-storage file attachments:** Screenshots and log bundles are not uploaded to external storage.

## AI Development Experience (Code0)

*Document 3–5 real development activities performed using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) as each feature is built.*

### Task 1: Dependency Graph DFS Cycle Detection & Reverse-BFS Blast Radius
- **What I asked Code0:** _To be logged during implementation._
- **How it helped:** _To be logged during implementation._
- **What I independently verified:** _To be logged during implementation._
- **Outcome:** _To be logged during implementation._

### Task 2: Mongoose Schemas, Indexes & Runbook Cloning
- **What I asked Code0:** _To be logged during implementation._
- **How it helped:** _To be logged during implementation._
- **What I independently verified:** _To be logged during implementation._
- **Outcome:** _To be logged during implementation._

### Task 3: MTTR Aggregation Pipeline & Markdown Postmortem Generator
- **What I asked Code0:** _To be logged during implementation._
- **How it helped:** _To be logged during implementation._
- **What I independently verified:** _To be logged during implementation._
- **Outcome:** _To be logged during implementation._

### Task 4: Interactive SVG Blast-Radius Map & Dashboard UX States
- **What I asked Code0:** _To be logged during implementation._
- **How it helped:** _To be logged during implementation._
- **What I independently verified:** _To be logged during implementation._
- **Outcome:** _To be logged during implementation._

### Task 5: Supertest Edge-Case Test Suite & Bug Fixes
- **What I asked Code0:** _To be logged during implementation._
- **How it helped:** _To be logged during implementation._
- **What I independently verified:** _To be logged during implementation._
- **Outcome:** _To be logged during implementation._
