# OpsPulse — Complete Technical Documentation

**Project:** OpsPulse — Service Incident, Blast-Radius & Runbook Triage Hub  
**Stack:** MongoDB · Express.js · React 18 · Node.js (MERN)  
**Author:** Samiksha Chaudhari  
**Related Docs:** [README.md](../README.md) · [requirements.md](../requirements.md) · [design.md](../design.md)

---

## Table of Contents

1. [Executive Summary & Problem Statement](#1-executive-summary--problem-statement)
2. [System Architecture & Request Lifecycle](#2-system-architecture--request-lifecycle)
3. [Core Algorithms & Engineering Deep-Dive](#3-core-algorithms--engineering-deep-dive)
4. [Database Schema & Indexing Reference](#4-database-schema--indexing-reference)
5. [Complete REST API Reference](#5-complete-rest-api-reference)
6. [Validation & Central Error-Handling Architecture](#6-validation--central-error-handling-architecture)
7. [Frontend Architecture & UX Reliability Patterns](#7-frontend-architecture--ux-reliability-patterns)
8. [Testing & Quality Assurance Guide](#8-testing--quality-assurance-guide)
9. [Local Setup, Environment & Production Build Guide](#9-local-setup-environment--production-build-guide)
10. [Scope Decisions, Known Limitations & Future Roadmap](#10-scope-decisions-known-limitations--future-roadmap)
11. [Interview Readiness Q&A](#11-interview-readiness-qa)

---

## 1. Executive Summary & Problem Statement

When a microservice degrades or goes offline in a small engineering team, incident context quickly scatters across chat threads, sticky notes, and spreadsheets. Responders lose crucial minutes trying to answer three operational questions:

1. **Blast Radius:** *Which downstream services break transitively because of this failure?*
2. **Guided Triage:** *What exact runbook commands should be executed right now?*
3. **Post-Incident Learning:** *How long did resolution take (MTTR), what was the root cause, and what follow-up tasks remain?*

**OpsPulse** brings all three workflows into a single, zero-friction MERN workspace modeled with just **two core Mongoose collections** (`Service` and `Incident`):

| Differentiator | Practical Value | Core Implementation |
| :--- | :--- | :--- |
| **Dependency DAG + Blast-Radius Map** | Prevents circular service links and visualizes downstream outage impact by hop depth | 3-color DFS cycle detection + reverse-BFS (`topology.service.js`) + layered SVG (`BlastRadiusMap.jsx`) |
| **Immutable Runbook Checklists** | Standardizes incident response without historical drift when templates evolve | Snapshots `service.runbookSteps` into `incident.checklist[]` on incident creation |
| **One-Click Markdown Postmortem** | Eliminates manual post-incident report formatting | `GET /api/incidents/:id/postmortem` compiles TTR, blast radius, timeline, checklist, root cause & follow-ups |
| **MTTR Analytics & Demo Seeder** | Surfaces reliability metrics and enables instant reviewer exploration | MongoDB aggregation pipeline (`GET /api/incidents/stats`) + idempotent `POST /api/demo/seed` |

---

## 2. System Architecture & Request Lifecycle

### 2.1 High-Level Architecture

```mermaid
flowchart LR
    Browser["React 18 + Vite Client (Port 5173)"] -->|"Fetch JSON /api/*"| Proxy["Vite Dev Proxy / Express Static"]
    Proxy --> Express["Express App (helmet, cors, json)"]
    Express --> ZodMW["Zod validate() Middleware"]
    ZodMW --> Controllers["Controllers (services, incidents, demo)"]
    Controllers --> Topo["topology.service.js (DFS & Reverse-BFS)"]
    Controllers --> Models["Mongoose Models (Service, Incident)"]
    Models --> Mongo["MongoDB Atlas / Memory Server"]
    Controllers -->|"next(err)"| ErrMW["Central errorHandler (JSON Envelope)"]
    ErrMW --> Browser
```

### 2.2 End-to-End Request Lifecycle (Example: Updating Service Dependencies)

1. **UI Interaction:** User edits upstream `dependsOn` links in `ServiceModal.jsx` and submits. Client validates required fields (`name`, `environment`, optional `http/https` `repoUrl`).
2. **API Client:** `services.api.js` calls `apiRequest("/api/services/:id", { method: "PATCH", body })` in [client.js](../client/src/api/client.js).
3. **Proxy / Express Pipeline:** Vite proxies `/api` to `http://localhost:5000`. Express runs `helmet()`, `cors()`, `morgan()` (disabled in tests), and `express.json({ limit: "100kb" })`.
4. **Boundary Validation:** `validate({ params, body })` parses `req.params` and `req.body` via Zod. Unknown keys are stripped (preventing mass assignment), and invalid fields trigger a `ZodError` forwarded to `errorHandler` (`400 VALIDATION_ERROR`).
5. **Domain Logic:** `service.controller.js` loads existing services, verifies every referenced `dependsOn` ID exists (`404` otherwise), and invokes `detectCycle(...)` in `topology.service.js`. If a cycle is detected, it throws `new ApiError(400, "CIRCULAR_DEPENDENCY", ...)`.
6. **Persistence:** Mongoose executes `findByIdAndUpdate(id, parsedBody, { new: true, runValidators: true })` against MongoDB.
7. **Uniform Response:** Controller responds with `200 { success: true, data: updatedService }`.
8. **UI State Update:** Only after `apiRequest()` resolves successfully does React update state, close the modal, and show a success toast. On any error, the modal stays open with all user input preserved and inline error details displayed.

---

## 3. Core Algorithms & Engineering Deep-Dive

### 3.1 3-Color DFS Cycle Detection (`detectCycle`)

- **Purpose:** Guarantees the service dependency graph (`service → upstream dependsOn`) remains a **Directed Acyclic Graph (DAG)**.
- **Complexity:** `O(V + E)` time, `O(V + E)` space (`V` = services, `E` = dependency edges).
- **Color States:**
  - `0` (*Unvisited / White*): Node not yet explored.
  - `1` (*Visiting / Gray*): Node currently on the active recursion stack.
  - `2` (*Visited / Black*): Node and all reachable ancestors verified acyclic.
- **How It Works:**
  1. Clone the current adjacency map `serviceId → Set(dependsOnIds)` and apply the proposed `nextDependsOnIds` for `targetServiceId`.
  2. Reject immediate self-dependency (`targetServiceId ∈ nextDependsOnIds`) with `{ hasCycle: true, cyclePath: [target, target] }`.
  3. Run DFS from every unvisited node (or from `targetServiceId`). If DFS encounters a neighbor in state `1` (*Visiting*), a back-edge exists — reconstruct and return `cyclePath`.
  4. Mark nodes state `2` (*Visited*) after exploring all neighbors.
- **Worked Example:**
  - Existing: `Checkout Web → Orders API → Auth Service`
  - Proposed update: `Auth Service → Checkout Web`
  - Traversal stack: `Auth (1) → Checkout (1) → Orders (1) → Auth (1 — back-edge!)`
  - Result: Rejected with HTTP `400`, code `CIRCULAR_DEPENDENCY`.

### 3.2 Reverse-BFS Blast-Radius Propagation (`computeBlastRadius`)

- **Purpose:** Given a failing service `S`, discover every service transitively impacted downstream and its **minimum hop distance**.
- **Complexity:** `O(V + E)` time, `O(V + E)` space.
- **How It Works:**
  1. Reverse every edge: if `B.dependsOn` includes `A`, add directed impact edge `A → B` to `reverseAdj`.
  2. Initialize queue `[{ id: rootServiceId, hop: 0 }]` and `visited` map `{ rootServiceId: 0 }`.
  3. Dequeue node `u` at `hop`. For each downstream dependent `v ∈ reverseAdj[u]`:
     - Record unique subgraph edge `{ from: u, to: v }`.
     - If `v` is unvisited, set `visited[v] = hop + 1` and enqueue `(v, hop + 1)`.
  4. Return `{ rootId, nodes, edges, impactedCount }` sorted by `hop`, then `name`.
- **Worked Example (Diamond DAG):**
  - Dependencies: `B → A`, `C → A`, `D → B`, `D → C`
  - Outage at `A` (reverse edges: `A → B`, `A → C`, `B → D`, `C → D`):
    - Hop `0`: `A` (primary fault)
    - Hop `1`: `B`, `C` (directly impacted)
    - Hop `2`: `D` (transitively impacted — visited once via shortest path, zero duplicates!)
  - `impactedCount = 3`.

### 3.3 Immutable Runbook Snapshotting

When a service template changes (e.g., an engineer edits or removes a step in `service.runbookSteps`), past incidents **must** retain the exact checklist responders saw during that outage.

- On `POST /api/incidents`, the backend copies `{ title, commandHint }` into brand-new embedded subdocuments inside `incident.checklist[]` with `done: false, completedAt: null`.
- Editing `service.runbookSteps` later has **zero side effects** on existing `Incident` documents.
- Toggling a checklist step (`PATCH /api/incidents/:id/checklist/:stepId`) flips `done`, stamps or clears `completedAt`, and appends an audit entry to `incident.timeline[]`.

### 3.4 MTTR MongoDB Aggregation Pipeline (`GET /api/incidents/stats`)

Mean Time To Resolve (MTTR) is computed directly in MongoDB rather than loading all documents into Node.js memory:

```js
const mttrAgg = await Incident.aggregate([
  { $match: { status: "resolved", resolvedAt: { $ne: null } } },
  {
    $project: {
      durationMs: { $subtract: ["$resolvedAt", "$createdAt"] },
    },
  },
  {
    $group: {
      _id: null,
      avgDurationMs: { $avg: "$durationMs" },
    },
  },
]);

const mttrMinutes =
  mttrAgg.length > 0 && mttrAgg[0].avgDurationMs !== null
    ? Math.round(mttrAgg[0].avgDurationMs / 60000)
    : null;
```

- When zero resolved incidents exist, `mttrMinutes` cleanly returns `null` (rendered as `"—"` in the UI), never `NaN` or `0m`.

---

## 4. Database Schema & Indexing Reference

```mermaid
erDiagram
    SERVICE ||--o{ SERVICE : "dependsOn"
    SERVICE ||--o{ INCIDENT : "primary service"
    SERVICE ||--o{ RUNBOOK_STEP : "embeds"
    INCIDENT ||--o{ CHECKLIST_ITEM : "snapshots"
    INCIDENT ||--o{ TIMELINE_ENTRY : "embeds"

    SERVICE {
        ObjectId _id PK
        string name
        string environment
        string status
        string repoUrl
        ObjectId[] dependsOn FK
        date createdAt
        date updatedAt
    }
    RUNBOOK_STEP {
        ObjectId _id
        string title
        string commandHint
    }
    INCIDENT {
        ObjectId _id PK
        ObjectId service FK
        string title
        string description
        string severity
        string status
        string assignee
        string[] tags
        string rootCause
        string[] followUpActions
        date resolvedAt
        date createdAt
        date updatedAt
    }
    CHECKLIST_ITEM {
        ObjectId _id
        string title
        string commandHint
        boolean done
        date completedAt
    }
    TIMELINE_ENTRY {
        ObjectId _id
        string message
        string statusChangedTo
        string authorName
        date createdAt
    }
```

### Why Embedded Subdocuments vs. `ObjectId` References?
- **Referenced (`ObjectId`):** `Service.dependsOn → Service` and `Incident.service → Service` are referenced because services are shared entities queried, edited, and graph-traversed independently.
- **Embedded:** `runbookSteps`, `checklist`, and `timeline` are embedded because they belong strictly to a single parent document and are always read/rendered together — returning the complete Incident Detail workspace in **one query**.

### Index Summary
| Collection | Index | Purpose |
| :--- | :--- | :--- |
| `services` | `{ name: 1, environment: 1 }` (**unique**) | Prevents duplicate service names in the same environment (`prod`/`staging`/`dev`) |
| `incidents` | `{ status: 1, severity: 1, createdAt: -1 }` | Accelerates dashboard filters and default newest-first sorting |
| `incidents` | `{ title: "text", description: "text" }` | Enables keyword search across incident summaries |

---

## 5. Complete REST API Reference

### 5.1 Uniform Response Envelopes

**Success:**
```json
{
  "success": true,
  "data": { "...": "..." },
  "meta": { "page": 1, "limit": 10, "total": 14, "totalPages": 2 }
}
```
*(Note: `meta` is returned on paginated list endpoints.)*

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "CIRCULAR_DEPENDENCY",
    "message": "Adding this dependency would create a cycle in the service graph",
    "details": []
  }
}
```

### 5.2 Endpoints

| Method | Endpoint | Status Codes | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | `200` | Server liveness and Mongoose `readyState` (`connected`/`disconnected`) |
| `GET` | `/api/services` | `200` | List all services with populated `dependsOn` and `openIncidentCount` |
| `POST` | `/api/services` | `201`, `400`, `404`, `409` | Create service (DFS cycle check on `dependsOn`) |
| `PATCH` | `/api/services/:id` | `200`, `400`, `404`, `409` | Update service, `dependsOn` (DFS cycle check), or `runbookSteps` |
| `DELETE` | `/api/services/:id` | `200`, `400`, `404`, `409` | Delete service (`409` if referenced by incidents or other services) |
| `GET` | `/api/services/:id/blast-radius` | `200`, `400`, `404` | Reverse-BFS downstream impact nodes (`hop`) and subgraph `edges` |
| `GET` | `/api/incidents` | `200`, `400` | Filter (`status`, `severity`, `serviceId`, `q`), sort (`newest`, `oldest`, `severity`), paginate (`page`, `limit`) |
| `GET` | `/api/incidents/stats` | `200` | Aggregated counts by severity/status, active P1s, and `mttrMinutes` |
| `POST` | `/api/incidents` | `201`, `400`, `404` | Create incident & auto-clone `service.runbookSteps` into `checklist` |
| `GET` | `/api/incidents/:id` | `200`, `400`, `404` | Incident detail with populated service, checklist, timeline & `blastRadius` |
| `PATCH` | `/api/incidents/:id` | `200`, `400`, `404` | Update fields / `rootCause` / `followUpActions`; manages `resolvedAt` |
| `POST` | `/api/incidents/:id/updates` | `201`, `400`, `404` | Append timeline note + optional atomic status transition |
| `PATCH` | `/api/incidents/:id/checklist/:stepId` | `200`, `400`, `404` | Toggle runbook step `done`, stamp/clear `completedAt`, log timeline entry |
| `GET` | `/api/incidents/:id/postmortem` | `200`, `400`, `404` | Return generated `{ filename, markdown, generatedAt }` |
| `DELETE` | `/api/incidents/:id` | `200`, `400`, `404` | Delete incident |
| `POST` | `/api/demo/seed` | `200` / `201` | Idempotently seed 5-service DAG, runbooks, and 4 sample incidents |

### 5.3 Example Payloads

**`POST /api/services` — Request:**
```json
{
  "name": "Orders API",
  "environment": "prod",
  "status": "operational",
  "repoUrl": "https://github.com/example/orders-api",
  "dependsOn": ["6766a1f9c2e4a12345678901"],
  "runbookSteps": [
    { "title": "Check pod health", "commandHint": "kubectl get pods -l app=orders -n prod" },
    { "title": "Inspect recent errors", "commandHint": "kubectl logs -l app=orders --tail=100" }
  ]
}
```

**`GET /api/services/:id/blast-radius` — Response:**
```json
{
  "success": true,
  "data": {
    "rootId": "6766a1f9c2e4a12345678901",
    "impactedCount": 2,
    "nodes": [
      { "id": "6766a1f9c2e4a12345678901", "name": "Auth Service", "environment": "prod", "status": "outage", "hop": 0 },
      { "id": "6766a1f9c2e4a12345678902", "name": "Orders API", "environment": "prod", "status": "degraded", "hop": 1 },
      { "id": "6766a1f9c2e4a12345678903", "name": "Checkout Web", "environment": "prod", "status": "operational", "hop": 2 }
    ],
    "edges": [
      { "from": "6766a1f9c2e4a12345678901", "to": "6766a1f9c2e4a12345678902" },
      { "from": "6766a1f9c2e4a12345678902", "to": "6766a1f9c2e4a12345678903" }
    ]
  }
}
```

**`GET /api/incidents/stats` — Response:**
```json
{
  "success": true,
  "data": {
    "openCount": 2,
    "activeP1Count": 1,
    "resolvedCount": 2,
    "bySeverity": { "P1": 1, "P2": 2, "P3": 1, "P4": 0 },
    "byStatus": { "open": 1, "investigating": 1, "mitigated": 0, "resolved": 2 },
    "mttrMinutes": 54
  }
}
```

**Error Code Catalog:**
| HTTP | `error.code` | Cause |
| :--- | :--- | :--- |
| `400` | `INVALID_JSON` | Malformed JSON request body |
| `400` | `VALIDATION_ERROR` | Zod schema or Mongoose validation failure (`details` lists per-field issues) |
| `400` | `INVALID_ID` | Malformed MongoDB ObjectId (`CastError` or ObjectId regex failure) |
| `400` | `CIRCULAR_DEPENDENCY` | Self-link or cycle detected by 3-color DFS |
| `404` | `ROUTE_NOT_FOUND` | Unknown `/api/*` endpoint |
| `404` | `NOT_FOUND` | Valid ObjectId does not match any document |
| `409` | `CONFLICT` | Duplicate `(name, environment)` or deleting a referenced service |
| `500` | `INTERNAL_ERROR` | Unexpected server error (stack trace hidden when `NODE_ENV=production`) |

---

## 6. Validation & Central Error-Handling Architecture

OpsPulse applies **four defense layers** so bad input never corrupts state or crashes the UI:

1. **Client Form Validation:** Instant inline messages before submitting (prevents unnecessary round trips).
2. **Zod Boundary Middleware (`validate.middleware.js`):** Parses `params`, `query`, and `body`, strips unexpected properties (zero mass assignment), and forwards `ZodError` to the central handler.
3. **Mongoose Schema Constraints:** Enforces enums, string lengths, URL validation, unique indexes, and `{ new: true, runValidators: true }` on all updates.
4. **Central Error Middleware (`error.middleware.js`):** Converts every error type (`ApiError`, `SyntaxError`, `ZodError`, `CastError`, `ValidationError`, duplicate key `11000`, unexpected `Error`) into one predictable JSON envelope. Controllers stay concise using `asyncHandler()`.

---

## 7. Frontend Architecture & UX Reliability Patterns

See [design.md](../design.md) for the complete Tailwind design system, wireframes, and component tree. Key engineering patterns:

- **Zero-Friction Entry:** Landing directly on `/` (`DashboardPage`) displays KPIs, filters, and a one-click **Load Demo Topology** action.
- **Normalized API Wrapper (`client/src/api/client.js`):** Passes `AbortError` through cleanly, parses JSON safely, and throws normalized `{ message, code, status, details }` errors.
- **Race-Condition Prevention:** `DashboardPage` passes an `AbortController.signal` on every list fetch so rapid typing or filter switching cancels stale responses.
- **Preserve-Input-on-Error Modals:** Forms never clear fields or close when a request fails. Per-field `error.details` map directly beside inputs; `400 CIRCULAR_DEPENDENCY` and `409 CONFLICT` show clear inline alerts.
- **State Sync & Safe Deletes:** Modals resync state via `useEffect([isOpen, initialData])`. All delete actions require an Escape-closable `ConfirmDialog`.
- **Layered SVG Topology Graph (`BlastRadiusMap.jsx`):** Renders pure React + SVG nodes grouped left-to-right by hop/layer depth with smooth cubic Bézier arrows and `<marker>` arrowheads — zero heavy third-party graph library required.
- **Accessibility & Theme:** Dark-first slate palette (`slate-950` / `slate-900`) with persisted Dark/Light toggle, `aria-label` on all icon-only buttons, `role="alert"` on error banners, `role="dialog"` on modals, and keyboard focus rings.

---

## 8. Testing & Quality Assurance Guide

### 8.1 Automated Backend Integration Suite
Run `npm test` (uses **Vitest + Supertest + `mongodb-memory-server`** — zero Atlas credentials required):

| Test File | What It Validates |
| :--- | :--- |
| `server/tests/health.test.js` | `/api/health` 200 envelope, unknown route 404 JSON, malformed JSON 400 JSON |
| `server/tests/services.test.js` | Service CRUD, duplicate `(name, environment)` 409, invalid `repoUrl` 400, self-loop & 2/3-node DFS cycles (`CIRCULAR_DEPENDENCY`), diamond DAG reverse-BFS hop depths, 409 delete block, non-existent ObjectId 404 |
| `server/tests/incidents.test.js` | Runbook snapshot isolation (editing service doesn't mutate existing incident), checklist toggle + timeline audit, `resolvedAt` set/clear lifecycle, `/stats` MTTR accuracy & `null` empty-state handling, `/stats` route order not shadowed by `/:id`, `/postmortem` Markdown headings & blast radius, filters/search/pagination `meta`, 409 service delete block with linked incident, idempotent `POST /api/demo/seed` |

### 8.2 Manual End-to-End QA Checklist
- [ ] Click **Load Demo Topology** on an empty database → 5 services, 4 incidents, and MTTR populate immediately; clicking again does not duplicate records.
- [ ] Attempt to link `Users DB → Checkout Web` (creating a cycle) → backend rejects with `400 CIRCULAR_DEPENDENCY`, modal stays open with clear inline alert.
- [ ] Edit a service's runbook steps → confirm existing incidents keep their original cloned checklist, while a *new* incident receives the updated steps.
- [ ] Open a `P1` incident → toggle checklist steps (progress bar & timeline update), change status to `resolved` (sets `resolvedAt`, updates Dashboard MTTR), reopen (clears `resolvedAt`).
- [ ] Click **Export Postmortem (.md)** → preview renders, Copy works, Download saves `.md` file.
- [ ] Stop the backend server in DevTools/terminal → verify Dashboard displays a retryable error banner without crashing; restart backend → clicking Retry recovers cleanly.
- [ ] Check responsive layouts at `375px` (mobile), `768px` (tablet), and `1440px` (desktop) in both Dark and Light modes.

---

## 9. Local Setup, Environment & Production Build Guide

### 9.1 Environment Variables (`opspulse/.env`)
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/opspulse?retryWrites=true&w=majority
CLIENT_URL=http://localhost:5173
```

### 9.2 Commands (Cross-Platform via `cross-env` & `concurrently`)
```powershell
# Install root, server, and client dependencies
npm run install:all

# Start Express API (:5000) + Vite React UI (:5173) concurrently
npm run dev

# Run automated integration tests (in-memory MongoDB)
npm test

# Build React frontend to client/dist/
npm run build

# Serve built frontend + API from one Node process (production mode)
npm start
```

---

## 10. Scope Decisions, Known Limitations & Future Roadmap

### Scope Decision: Why Authentication Was Skipped
Multi-user authentication/JWT was **intentionally omitted** for the 72-hour assessment window for two reasons:
1. **Focus on engineering depth:** Time went into DAG cycle detection (DFS), reverse-BFS blast-radius propagation, immutable runbook cloning, Markdown postmortem export, MTTR aggregation, automated integration testing, and resilient React UX.
2. **Zero-friction reviewer demo:** Reviewers can launch the app, click **Load Demo Topology**, and immediately explore every feature with zero signup steps.

**Clean Extension Path for Auth & RBAC:**
Adding multi-user auth later requires only 3 localized changes:
1. Add `User` model + `/api/auth/*` + `protect` JWT middleware.
2. Add an `owner: ObjectId` field to `Service` and `Incident` and scope queries by `owner: req.user.id`.
3. Add `AuthContext` + `LoginPage`/`RegisterPage` + `Authorization: Bearer <token>` header back into `client/src/api/client.js`.

### Known Limitations
1. No multi-user authentication, team invitations, or RBAC roles.
2. No real-time WebSocket / SSE push updates (refreshes on user actions or manual refresh).
3. No automated email, Slack, or PagerDuty alerting webhooks for `P1` incidents.
4. No object-storage file attachments (screenshots/log bundles) on timeline entries.

### Future Roadmap
- JWT + workspace RBAC (Admin / Responder / Viewer roles)
- Real-time incident updates via Socket.IO or Server-Sent Events
- Alerting webhooks (Slack/Discord/Email) on `P1` creation
- GitHub Actions CI running lint, Vitest integration tests, and Vite build on every PR

---

## 11. Interview Readiness Q&A

*(Aligned with Section 9 of the Frigga Cloud Labs assessment PDF.)*

1. **Why did you choose OpsPulse, and how does the data model reflect it?**  
   Small teams lose time tracking cascading outages and runbooks across chat threads. `Service` references upstream `Service` docs (`dependsOn`) to form a DAG for blast-radius analysis; `Incident` references its primary `Service` and *embeds* both a snapshotted `checklist[]` (for historical immutability) and `timeline[]` (for single-query detail reads).
2. **How does a request flow from React through Express to MongoDB and back?**  
   React action → `apiRequest()` (with optional `AbortSignal`) → Vite proxy → Express (`helmet`, `cors`, `json`) → Zod `validate()` middleware → Controller (+ `topology.service.js` if graph-related) → Mongoose (`runValidators: true`) → MongoDB → uniform `{ success, data, meta }` JSON → React updates state and clears loading state.
3. **Where do validation and error handling live?**  
   Four layers: client inline checks for UX → Zod route-boundary validation (strips unknown fields, returns `400 VALIDATION_ERROR`) → Mongoose schema constraints + unique indexes → single central `error.middleware.js` normalizing `ApiError`, `CastError`, `ValidationError`, duplicate key `11000`, malformed JSON, and `500` errors.
4. **Why is there no authentication in this version?**  
   Intentionally scoped out for the 72-hour MVP to prioritize graph algorithms, runbook snapshotting, postmortems, tests, and a frictionless demo — documented cleanly under Known Limitations with a 3-step extension path for JWT + workspace `owner` scoping.
5. **What did Code0 produce, what did you change, and how did you verify it?**  
   *(Fill in your 1–2 concrete stories from your logged Code0 tasks in `README.md` — e.g., verifying DFS cycle detection on 3-node loops, checking diamond DAG hop depth in reverse-BFS, confirming `/stats` route order before `/:id`, or verifying `resolvedAt` clears on reopen via Vitest.)*
6. **What would you improve with more time?**  
   Multi-user JWT auth + team workspaces/RBAC, WebSocket live updates, `P1` webhook paging, attachment uploads, and a GitHub Actions CI pipeline.
