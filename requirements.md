# OpsPulse — Requirements Specification

**Project:** OpsPulse — Service Incident, Blast-Radius & Runbook Triage Hub  
**Author:** Samiksha Chaudhari  
**Target Stack:** MongoDB, Express.js, React.js, Node.js (MERN)  
**Assessment:** Frigga Cloud Labs — Software Developer Intern (MERN Assessment)  
**Deadline:** December 23, 2026, 9:20 PM IST  
**Submission Repository:** `https://github.com/Chessman-0852/opspulse`

---

## 1. Project Overview & Problem Statement

Small engineering teams and student builders often track production incidents, deployment regressions, and service outages across scattered chat threads and spreadsheets. During an outage, three critical questions take too long to answer:

1. **What else breaks if this service goes down?** (downstream impact / blast radius)
2. **What exact steps should the responder run right now?** (reusable service runbooks)
3. **What happened, how long did it take to resolve, and what are the follow-ups?** (postmortem & MTTR)

**OpsPulse** solves this in a clean, zero-friction full-stack MERN workspace using **two core Mongoose models** (`Service`, `Incident`) with graph-aware dependency tracking, interactive runbook cloning, and automated postmortem generation. Multi-user authentication is intentionally scoped out for the 72-hour MVP so reviewers land straight on the interactive workspace and engineering time goes into graph algorithms, test coverage, and UX quality (see [Section 8.2](#82-documented-known-limitations-for-readme) and [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md)).

### Why OpsPulse Stands Out (4 Key Differentiators)

Most intern submissions implement generic CRUD apps (todos, notes, e-commerce carts, or plain ticket lists). OpsPulse stays compact and easy to explain while adding four practical cloud-engineering capabilities:

1. **Service Dependency Graph (DAG) + DFS Cycle Detection + Live Reverse-BFS Blast-Radius Map**
   - Each `Service` can declare upstream dependencies (`dependsOn: [ObjectId]`), e.g., `Checkout Web → Orders API → Auth Service`.
   - On service creation/update, `server/src/services/topology.service.js` runs **3-color DFS cycle detection** and rejects circular dependencies with `400 CIRCULAR_DEPENDENCY`.
   - `GET /api/services/:id/blast-radius` runs **reverse-BFS** over the graph to compute every downstream service transitively affected by an outage along with its hop depth (`hop: 1`, `hop: 2`, …).
   - The React frontend renders an interactive layered **SVG Dependency & Impact Map** highlighting impacted services during active incidents.
2. **Auto-Cloned Interactive Runbook Checklists**
   - Each `Service` stores reusable `runbookSteps: [{ title, commandHint }]`.
   - When an `Incident` is created for that service, the backend automatically snapshots those steps into `incident.checklist[]` (`title`, `commandHint`, `done`, `completedAt`).
   - Toggling a checklist item (`PATCH /api/incidents/:id/checklist/:stepId`) updates a triage progress bar and appends an audit entry to `incident.timeline[]`.
3. **One-Click Auto-Generated Markdown Postmortem**
   - `GET /api/incidents/:id/postmortem` compiles incident metadata, total duration (TTR), downstream blast-radius impact, chronological triage timeline, checklist completion summary, `rootCause`, and `followUpActions[]` into clean Markdown ready to copy or download as `.md`.
4. **One-Click Demo Cloud Topology Seeder + Operational MTTR Analytics**
   - `POST /api/demo/seed` (idempotent) populates a realistic 5-service dependency graph, runbooks, and 4 sample incidents so reviewers can immediately explore blast radius, checklists, postmortems, and MTTR metrics (`GET /api/incidents/stats`).

---

## 2. Target Users & Core Workflows

- **Primary User:** Solo developer, SRE/DevOps intern, or small product team managing 3–20 interconnected services.
- **Core Workflows:**
  1. **Model Services & Dependencies** → Land directly on the workspace Dashboard or Services page. Create/edit services with environment (`prod`, `staging`, `dev`), health status, upstream `dependsOn` links (cycle-checked), and reusable `runbookSteps`. Or click **Load Demo Topology**.
  2. **Log & Filter Incidents** → Create `P1`–`P4` incidents linked to a service (auto-clones runbook steps). Filter dashboard by `status`, `severity`, `serviceId`, free-text `q`, sort order, and pagination.
  3. **Triage & Visualize Blast Radius** → Open Incident Detail to inspect the live reverse-BFS SVG impact map, check off runbook steps, append timestamped triage notes, and move status (`open` → `investigating` → `mitigated` → `resolved`).
  4. **Resolve & Export Postmortem** → Setting status to `resolved` stamps `resolvedAt` (reopening clears it). Capture `rootCause` and `followUpActions[]`, then copy/download the generated Markdown postmortem.
  5. **Review Operational Stats** → View open counts by severity/status, affected services, and Mean Time To Resolve (MTTR) in minutes.

---

## 3. Functional Requirements

- **FR-1 (Service Catalog & DAG Integrity):** Full CRUD for services in the shared workspace. Validate that every `dependsOn` ID exists, is not self-referencing, and introduces no cycle in the dependency graph (`DFS`). Block deleting a service that has linked incidents or is depended upon by another service with `409 CONFLICT`.
- **FR-2 (Blast-Radius Calculation):** Compute reverse adjacency list from all services and traverse via BFS starting at the target service to return ordered downstream nodes with shortest `hop` distance and directed `edges`.
- **FR-3 (Incident Lifecycle & Status Rules):** Full CRUD for incidents with server-side filtering, search, sorting, and pagination. Transitioning to `resolved` sets `resolvedAt = new Date()`; transitioning away from `resolved` clears `resolvedAt = null`. Every status change records a `timeline` audit entry.
- **FR-4 (Runbook Cloning & Checklist Updates):** Creating an incident snapshots `service.runbookSteps` into `incident.checklist`. Toggling a checklist step sets/clears `completedAt` and logs a timeline entry.
- **FR-5 (Postmortem Generation):** Return structured Markdown (and metadata JSON) summarizing incident impact, blast radius, TTR, timeline, checklist completion, root cause, and follow-up items.
- **FR-6 (Operational Analytics):** MongoDB aggregation returning counts of open incidents by severity (`P1`–`P4`), counts by status, total resolved count, and average MTTR in minutes (`null` safely when no resolved incidents exist — never `NaN`).
- **FR-7 (Idempotent Demo Seeder):** `POST /api/demo/seed` creates a realistic 5-service topology (`Users DB`, `Auth Service`, `Payments API`, `Orders API`, `Checkout Web`), runbook steps, and 4 sample incidents if the database has no services yet (otherwise returns safely without duplicating records).

---

## 4. Non-Functional Requirements

- **NFR-1 (Validation):** Dual-layer validation — Zod schemas at Express route boundaries (`body`, `query`, `params`) replacing `req.body` with parsed allow-listed fields (preventing mass assignment), plus Mongoose schema constraints and `{ new: true, runValidators: true }` on updates.
- **NFR-2 (Consistent JSON Envelope):**
  - Success: `{ "success": true, "data": ..., "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }` (`meta` on paginated routes)
  - Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`
- **NFR-3 (Central Error Handling):** One Express error middleware mapping `ApiError`, `ZodError`, malformed JSON `SyntaxError`, Mongoose `CastError` (`400`), `ValidationError` (`400`), Mongo duplicate key `11000` (`409`), and unexpected errors (`500`, hiding stack traces in production).
- **NFR-4 (Security Hygiene):** `helmet()`, restricted `cors({ origin: CLIENT_URL })`, `express.json({ limit: "100kb" })`, secrets solely in `.env` (gitignored), `.env.example` committed.
- **NFR-5 (UX Reliability):** Every React view implements explicit **loading states** (skeletons/spinners), **inline form validation**, **empty states**, **retryable error banners** (without clearing user form input on failed submits), and `AbortController` request cancellation on rapid filter changes.
- **NFR-6 (Cross-Platform Scripts):** Use `cross-env` and `concurrently` so all npm scripts run identically on Windows PowerShell/cmd, macOS, and Linux.
- **NFR-7 (Code Quality):** Clean separation of `client/` and `server/` (`config`, `models`, `validators`, `middleware`, `services`, `controllers`, `routes`, `utils`, `tests`), zero dead commented-out code, zero debug `console.log` statements, and meaningful incremental git commits.

---

## 5. MongoDB / Mongoose Data Models

### 5.1 `Service` (`server/src/models/service.model.js`)
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `name` | `String`, required, trim, min 2, max 80 | Unique per `(name, environment)` |
| `environment` | `String`, enum `["prod", "staging", "dev"]`, required | Deployment tier |
| `status` | `String`, enum `["operational", "degraded", "outage"]`, default `"operational"` | Manual or incident-linked status |
| `repoUrl` | `String`, default `""`, valid `http`/`https` URL if non-empty | Optional repository/runbook link |
| `dependsOn` | `[ObjectId]` ref `Service`, default `[]` | Upstream service dependencies (DAG, cycle-checked) |
| `runbookSteps` | `[{ title: String (required, max 120), commandHint: String (max 240) }]` | Template cloned into new incidents |
| `createdAt`, `updatedAt` | `Date` | Mongoose `timestamps: true` |

**Indexes:** Unique compound `{ name: 1, environment: 1 }`, multikey `{ dependsOn: 1 }`.

### 5.2 `Incident` (`server/src/models/incident.model.js`)
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `service` | `ObjectId` ref `Service`, required | Primary impacted service |
| `title` | `String`, required, trim, min 5, max 120 | Concise summary |
| `description` | `String`, required, trim, max 2000 | Impact description |
| `severity` | `String`, enum `["P1", "P2", "P3", "P4"]`, required | Priority level |
| `status` | `String`, enum `["open", "investigating", "mitigated", "resolved"]`, default `"open"` | Controlled lifecycle |
| `assignee` | `String`, trim, max 60, default `""` | On-call responder |
| `tags` | `[String]`, max 5 items | Searchable labels |
| `rootCause` | `String`, trim, max 1500, default `""` | Postmortem root cause |
| `followUpActions` | `[String]`, max 10 items | Postmortem action items |
| `checklist` | `[{ title: String, commandHint: String, done: Boolean, completedAt: Date }]` | Auto-cloned from `service.runbookSteps` |
| `timeline` | `[{ message: String, statusChangedTo: String, authorName: String (default "Responder"), createdAt: Date }]` | Chronological audit trail |
| `resolvedAt` | `Date`, default `null` | Auto-stamped on resolve; cleared on reopen |
| `createdAt`, `updatedAt` | `Date` | Mongoose `timestamps: true` |

**Indexes:** `{ status: 1, severity: 1, createdAt: -1 }`, `{ service: 1, status: 1 }`, text index `{ title: "text", description: "text" }`.

---

## 6. REST API Contract

| Method | Endpoint | Purpose / Key Rules | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness + Mongoose `readyState` check | `200` |
| `GET` | `/api/services` | List all services with open incident counts | `200` |
| `POST` | `/api/services` | Create service; DFS cycle check on `dependsOn` | `201`, `400`, `404`, `409` |
| `PATCH` | `/api/services/:id` | Update service, runbooks, `dependsOn` (DFS cycle check) | `200`, `400`, `404`, `409` |
| `DELETE` | `/api/services/:id` | Delete service; `409` if referenced by incidents/deps | `200`, `400`, `404`, `409` |
| `GET` | `/api/services/:id/blast-radius` | Reverse-BFS downstream impact nodes (with `hop`) & graph edges | `200`, `400`, `404` |
| `GET` | `/api/incidents` | Filter (`status`, `severity`, `serviceId`, `q`, `sort`, `page`, `limit`) | `200`, `400` |
| `GET` | `/api/incidents/stats` | Aggregation: open counts by severity/status & MTTR (minutes) | `200` |
| `POST` | `/api/incidents` | Create incident & auto-clone `service.runbookSteps` into `checklist` | `201`, `400`, `404` |
| `GET` | `/api/incidents/:id` | Detail with populated service, timeline, checklist & blast radius | `200`, `400`, `404` |
| `PATCH` | `/api/incidents/:id` | Update fields, `rootCause`, `followUpActions`; manages `resolvedAt` | `200`, `400`, `404` |
| `POST` | `/api/incidents/:id/updates` | Append timeline note + optional atomic status change | `201`, `400`, `404` |
| `PATCH` | `/api/incidents/:id/checklist/:stepId` | Toggle runbook step `done` + append audit timeline entry | `200`, `400`, `404` |
| `GET` | `/api/incidents/:id/postmortem` | Generate downloadable Markdown postmortem + metadata | `200`, `400`, `404` |
| `DELETE` | `/api/incidents/:id` | Delete incident | `200`, `400`, `404` |
| `POST` | `/api/demo/seed` | Idempotently seed 5-service DAG, runbooks & 4 incidents (gated by `ENABLE_DEMO_SEED`) | `200` / `201` / `403` |

*(Route ordering rule: register `GET /api/incidents/stats` **before** `GET /api/incidents/:id` so Express never treats `"stats"` as an ObjectId.)*

---

## 7. Frontend Routes & UX State Matrix

| Route | View | Key Features | Loading / Empty / Error States |
| :--- | :--- | :--- | :--- |
| `/` | `DashboardPage` | KPI cards (Open, P1, Resolved, MTTR), **Load Demo Topology** button, filter/search bar, paginated incident table, Create Incident modal | Card & table skeletons; empty state with Clear Filters / Load Demo CTA; retryable error banner |
| `/incidents/:id` | `IncidentDetailPage` | Status controls, **SVG Blast-Radius Map**, **Runbook Checklist** with progress bar, chronological **Timeline**, **Root Cause & Follow-Ups**, **Export Postmortem (.md)** modal | Detail skeleton; empty timeline/checklist messages; 404/error view with Retry & Back link |
| `/services` | `ServicesPage` | Service cards, health badges, dependency editor (`dependsOn`), runbook step builder, global **Topology Graph** preview | Grid skeleton; empty CTA; `400 CIRCULAR_DEPENDENCY` & `409` delete-protection inline alerts |
| `*` | `NotFoundPage` | Clean 404 screen with link back to Dashboard | Static fallback |

---

## 8. Automated Testing Plan & Known Limitations

### 8.1 Automated Tests (`Vitest` + `Supertest` + `mongodb-memory-server`)
Run via `npm test` — zero external Atlas credentials required:
- **Health & Error Envelope (`tests/health.test.js`):** `/api/health` 200, unknown route 404 JSON envelope, malformed JSON 400 JSON envelope.
- **Topology & Services (`tests/services.test.js`):** create/list/update/delete, duplicate `(name, environment)` 409, invalid URL 400, self-dependency rejected 400, 2-node and 3-node cycles rejected (`CIRCULAR_DEPENDENCY`), diamond DAG reverse-BFS returns exact shortest hop depths without duplicates, delete blocked with 409 when depended upon, non-existent ObjectId returns 404.
- **Incidents, Runbooks, Postmortem, Stats & Demo Seeder (`tests/incidents.test.js`):** incident creation clones runbook steps (editing service runbook later does not mutate existing incidents), checklist toggle updates `completedAt` and appends timeline, status → `resolved` stamps `resolvedAt`, reopen clears `resolvedAt`, `/stats` returns accurate MTTR (and handles 0 resolved incidents safely as `null`), `/stats` is not shadowed by `/:id`, `/postmortem` outputs expected Markdown headings & blast-radius list, filtering/search/pagination meta, delete service blocked with 409 when incident exists, `POST /api/demo/seed` creates 5 services & 4 incidents and is idempotent on second call.

### 8.2 Documented Known Limitations (for README)
1. **No multi-user authentication or RBAC:** Intentionally scoped out for the 72-hour MVP to prioritize DAG cycle detection, reverse-BFS blast-radius visualization, immutable runbook cloning, postmortem export, and automated test coverage (letting reviewers explore the app immediately with zero signup friction). The architecture isolates clean extension points for adding JWT auth + `owner` workspace scoping later.
2. **No real-time push (WebSockets/SSE):** Updates reflect on user actions or manual refresh rather than live socket broadcasts.
3. **No external alerting integrations:** Automated email/Slack/PagerDuty notifications for `P1` incidents are deferred.
4. **No file attachment storage:** Log bundles and screenshots are not uploaded to S3/object storage.

---

## 9. Planned Code0 VS Code Extension Activities (Log 3–5 Real Tasks)

Install `frigga.code0` in VS Code and **genuinely run and verify** these 5 tasks, recording your actual prompts, verifications, and outcomes in `README.md`:

| # | Target File(s) | What to Ask Code0 | What You Independently Verify |
| :--- | :--- | :--- | :--- |
| **1** | `server/src/services/topology.service.js` | Implement 3-color DFS cycle detection for `dependsOn` edits and reverse-BFS blast-radius traversal returning hop depth. | Test self-loops, 3-node cycles (`A → B → C → A`), diamond DAGs (no infinite loop / shortest hop), and disconnected nodes in Vitest. |
| **2** | `server/src/models/service.model.js`, `server/src/models/incident.model.js` | Design Mongoose schemas, compound indexes, embedded `runbookSteps`/`checklist` subdocuments, and cloning helper on incident creation. | Confirm editing a service's runbook later does **not** mutate already-created incidents; verify invalid enums and lengths fail validation. |
| **3** | `server/src/controllers/incident.controller.js` | Implement MongoDB aggregation for MTTR/severity stats and the Markdown postmortem generator. | Seed incidents with known timestamps, check MTTR math manually, confirm 0 resolved incidents yields `null` (not `NaN`), inspect generated Markdown formatting. |
| **4** | `client/src/components/BlastRadiusMap.jsx`, `client/src/pages/DashboardPage.jsx` | Build layered SVG blast-radius visualization and Dashboard loading/error/filter state handling with `AbortController`. | Verify SVG layout with 1–6 nodes and multi-hop edges; throttle/stop backend in DevTools to verify retryable error banners and stale-request safety. |
| **5** | `server/tests/services.test.js`, `server/tests/incidents.test.js` | Generate Supertest integration & edge-case tests covering cycles, diamond DAG BFS, runbook isolation, checklist audit entries, and `409` delete protection. | Run `npm test`, inspect real failures caught (e.g., `/stats` route shadowing or `resolvedAt` clearing), fix root causes, and re-run green. |

---

## 10. Assessment Rubric & Checklist Alignment

- **Technical Skills (25%):** 2 richly structured Mongoose models, DAG algorithms (3-color DFS + reverse-BFS), MongoDB aggregation pipeline, immutable runbook cloning, Markdown generation, Zod + Mongoose validation, central error middleware.
- **Code Quality (20%):** Clean `server/` + `client/` separation, modular layers (`config`, `models`, `validators`, `middleware`, `services`, `controllers`, `routes`, `utils`), `cross-env` scripts, zero dead code or unused auth packages.
- **Problem Solving (15%):** Uniquely addresses cascading failure visibility (blast radius), responder repeatability (runbooks), and post-incident learning (automated postmortem).
- **AI Tool Usage — Code0 (15%):** 5 clearly scoped, algorithmically meaningful Code0 tasks with independent verification recorded honestly.
- **Functionality & Testing (10%):** Working automated `Vitest` + `Supertest` + `mongodb-memory-server` suite plus idempotent demo seeder and documented limitations.
- **GitHub & Docs (10%):** Clean new commit history on `https://github.com/Chessman-0852/opspulse`, complete 9-section README + detailed [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md), `.env.example`, fresh demo video & screenshots.
- **Independent Understanding (5%):** Compact 2-model architecture where every algorithm (DFS, reverse-BFS, runbook snapshot, MTTR aggregation) can be explained clearly in an interview without notes.
