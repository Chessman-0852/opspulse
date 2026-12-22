# OpsPulse: Technical Documentation

**Service Incident, Blast-Radius and Runbook Triage Hub**

Stack: MongoDB, Express.js, React 18 (Vite), Node.js (MERN) · Author: Samiksha Chaudhari · Repo: `https://github.com/Chessman-0852/opspulse`

> **Document status:** Synchronized with the implemented codebase. All backend hardening items, index checks, search escaping, pagination caps, and demo seeder gating are live and covered by automated tests.

## 1. Summary and Problem Statement

When a microservice degrades in a small engineering team, incident context scatters across chat threads, notes, and spreadsheets. Responders lose minutes answering three questions:

1. **Blast radius:** which downstream services break because of this failure?
2. **Guided triage:** which runbook commands should be run right now?
3. **Post-incident learning:** how long did resolution take, what was the root cause, and what follow-ups remain?

OpsPulse answers all three in one workspace built on two Mongoose collections, `Service` and `Incident`.

| Capability | Value | Implementation |
| --- | --- | --- |
| Dependency graph and blast-radius map | Prevents circular links and shows downstream impact by hop distance | Target-only 3-color DFS cycle detection, reverse BFS, layered SVG map |
| Immutable runbook checklists | Past incidents keep the steps responders actually saw | Runbook steps copied into the incident on creation |
| One-click Markdown postmortem | No manual report formatting | `GET /api/incidents/:id/postmortem` |
| MTTR analytics | Reliability metric on the dashboard | MongoDB aggregation pipeline |
| Gated demo seeder | Reviewers can explore instantly in non-production environments | Idempotent `POST /api/demo/seed` controlled by `ENABLE_DEMO_SEED` |

## 2. Users and Workflows

Intended users are small engineering and DevOps teams without a dedicated incident platform.

1. **Map services.** Create services per environment (`prod`, `staging`, `dev`) and declare upstream `dependsOn` links. The API rejects any link that creates a cycle and displays the cycle path.
2. **Raise an incident.** Choose the failing service and a severity (`P1` to `P4`). The service runbook is copied immutably into the incident checklist.
3. **Triage.** View the SVG blast-radius map, tick checklist steps (with copyable command hints), and post timeline updates, optionally changing status (`open`, `investigating`, `mitigated`, `resolved`).
4. **Resolve and learn.** Record root cause and follow-up actions, resolve the incident (`resolvedAt` is stamped automatically; reopening clears it), and export the Markdown postmortem.
5. **Monitor.** The dashboard shows open counts, active P1s, severity/status breakdowns, and MTTR.

## 3. Architecture

### 3.1 Layers

| Layer | Responsibility |
| --- | --- |
| React client (Vite, port 5173) | Pages, accessible modals, SVG blast-radius & topology maps, theme/toast state, error display |
| `apiRequest()` wrapper | JSON parsing, `AbortError` pass-through, normalized errors `{ message, code, status, details }` |
| Vite proxy (dev) or Express static (production) | Routes `/api/*` to the server |
| Express app | `helmet`, `cors`, `morgan` (off in tests), `express.json` with a 100kb limit |
| Zod `validate()` middleware | Validates `params`, `query`, and `body`; strips unknown fields |
| Controllers (`asyncHandler`) | Domain logic and uniform JSON responses |
| `topology.service.js` | Target-only DFS cycle detection and reverse-BFS blast-radius computation |
| Mongoose models | Schema constraints and indexes |
| MongoDB | Atlas in dev/prod, `mongodb-memory-server` in tests and `explain.js` |
| `errorHandler` | Converts every error to one predictable JSON envelope |

### 3.2 Request Lifecycle: Updating a Service’s Dependencies

1. The user edits `dependsOn` in `ServiceModal.jsx`. The client checks required fields (`name`, `environment`, optional http/https `repoUrl`).
2. `apiRequest("/api/services/:id", { method: "PATCH", body })` sends the request.
3. Express runs `helmet`, `cors`, logging, and the JSON parser.
4. `validate({ params, body })` parses input with Zod. Unknown keys are stripped (no mass assignment). Failures return `400 VALIDATION_ERROR`.
5. The controller loads existing services, runs target-only `detectCycle` (so self-loops always return `400 CIRCULAR_DEPENDENCY` with `cyclePath`), and confirms every referenced dependency exists (`404` otherwise).
6. Mongoose runs `findByIdAndUpdate(id, body, { new: true, runValidators: true })`.
7. The controller reloads the stored graph, re-runs `detectCycle` for that service, and restores `previousDependsOn` before throwing `400 CIRCULAR_DEPENDENCY` if a concurrent edit introduced a cycle.
8. The server responds `200 { success: true, data }`.
9. Only after success does React update state, close the modal, and show a toast. On error the modal stays open, preserves all input, and renders inline field details and cycle path alerts.

## 4. Data Model

### 4.1 Service (`server/src/models/service.model.js`)

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Required, trimmed, 2–80 chars |
| `environment` | string | `prod`, `staging`, or `dev` |
| `status` | string | `operational`, `degraded`, or `outage` |
| `repoUrl` | string | Optional, valid `http` or `https` URL |
| `dependsOn` | ObjectId[] | References to upstream services |
| `runbookSteps` | embedded[] | `title` (1–120), `commandHint` (0–240) |
| `createdAt`, `updatedAt` | date | Automatic timestamps |

### 4.2 Incident (`server/src/models/incident.model.js`)

| Field | Type | Notes |
| --- | --- | --- |
| `service` | ObjectId | Primary affected service |
| `title`, `description` | string | Title 5–120, Description 1–2000 |
| `severity` | string | `P1`, `P2`, `P3`, or `P4` |
| `status` | string | `open`, `investigating`, `mitigated`, or `resolved` |
| `assignee` | string | Free text (no auth) |
| `tags` | string[] | Up to 5 tags |
| `rootCause`, `followUpActions` | string, string[] | Postmortem fields (up to 10 follow-ups) |
| `resolvedAt` | date | Stamped on resolve, cleared on reopen |
| `checklist` | embedded[] | `title`, `commandHint`, `done`, `completedAt` |
| `timeline` | embedded[] | `message`, `statusChangedTo`, `authorName`, `createdAt` |

### 4.3 Reference versus Embed

`Service.dependsOn` and `Incident.service` are references because services are shared and are queried, edited, and traversed independently. `runbookSteps`, `checklist`, and `timeline` are embedded because each belongs to exactly one parent and is always read with it, allowing the incident detail screen to load in one query.

### 4.4 Indexes

| Collection | Index | Purpose |
| --- | --- | --- |
| `services` | `{ name: 1, environment: 1 }` unique | Prevents duplicate service names in one environment |
| `services` | `{ dependsOn: 1 }` (multikey) | Reverse lookup for delete-blocking checks (`IXSCAN` verified) |
| `incidents` | `{ status: 1, severity: 1, createdAt: -1 }` | Dashboard filters and newest-first sort |
| `incidents` | `{ service: 1, status: 1 }` | Filter by service and delete-blocking check (`IXSCAN` verified) |
| `incidents` | text index on `title`, `description` | Defined for future `$text` search (current search uses escaped regex; see 6.3) |

Run `node server/scripts/explain.js` to verify `IXSCAN` plans on both `{ service, status }` and `{ dependsOn }`.

## 5. Core Algorithms

### 5.1 Cycle Detection: Target-Only 3-Color DFS (`detectCycle`)

**Goal:** keep the dependency graph (`service` → upstream `dependsOn`) a directed acyclic graph. **Complexity:** `O(V + E)`.

Colors: `0` unvisited, `1` visiting (active recursion stack), `2` finished.

1. Copy the adjacency map and apply the proposed `dependsOn` for the target service.
2. Self-loop shortcut: if the target appears in its own list, return `{ hasCycle: true, cyclePath: [target, target] }`.
3. Run DFS starting from the target only. Because the stored graph was acyclic prior to the edit, any newly introduced cycle must pass through the target.
4. Meeting a node in state `1` indicates a back-edge; slice the stack to return `cyclePath`. Mark a node `2` once all neighbors finish.

**Worked example:** Existing: `Checkout Web → Orders API → Auth Service`. Proposed: `Auth Service → Checkout Web`. Traversal: `Auth (1) → Checkout (1) → Orders (1) → Auth (1 — back-edge)`. Result: `400 CIRCULAR_DEPENDENCY` with `path: ["Auth", "Checkout", "Orders", "Auth"]`.

**Concurrency caveat:** Pre-write check reads then writes; two simultaneous edits can each pass and together form a cycle. A post-write re-check with rollback narrows this window but does not eliminate it (a MongoDB transaction or serialized write lock would be required for strict isolation).

### 5.2 Blast Radius: Reverse BFS (`computeBlastRadius`)

**Goal:** for a failing service, find every transitively affected downstream service and its minimum hop distance. **Complexity:** `O(V + E)`.

1. Reverse every edge: if `B` depends on `A`, add impact edge `A → B`.
2. Start a BFS queue at the failing service with `hop: 0`.
3. For each dequeued node, record each unique outgoing edge and enqueue unvisited neighbors at `hop + 1`.
4. Return `{ rootId, impactedCount, nodes, edges }` sorted by `hop` then `name`. `impactedCount` excludes the root.

**Worked example (diamond):** `B` and `C` depend on `A`; `D` depends on `B` and `C`. Outage at `A` gives hop `0`: `A`; hop `1`: `B`, `C`; hop `2`: `D`. `D` is visited once at its shortest distance with 4 unique edges (`impactedCount = 3`).

### 5.3 Immutable Runbook Snapshots

On `POST /api/incidents`, each `{ title, commandHint }` in `service.runbookSteps` is copied into new embedded `checklist` items with `done: false` and `completedAt: null`. Editing the service runbook later never mutates existing incidents. Toggling a step flips `done`, stamps or clears `completedAt`, and appends an audit entry to `timeline`.

### 5.4 MTTR Aggregation (`GET /api/incidents/stats`)

MTTR is computed inside MongoDB instead of loading documents into Node:

```js
const mttrAgg = await Incident.aggregate([
  { $match: { status: "resolved", resolvedAt: { $ne: null } } },
  { $project: { durationMs: { $subtract: ["$resolvedAt", "$createdAt"] } } },
  { $group: { _id: null, avgDurationMs: { $avg: "$durationMs" } } },
]);
```

With zero resolved incidents, the API returns `mttrMinutes: null` (rendered as `"—"` in the UI, never `NaN` or `0`). Duration is measured from `createdAt` to `resolvedAt`.

## 6. REST API

### 6.1 Envelopes

Success: `{ "success": true, "data": {...}, "meta": { "page": 1, "limit": 10, "total": 14, "totalPages": 2 } }` (`meta` on paginated lists only).

Error: `{ "success": false, "error": { "code": "CIRCULAR_DEPENDENCY", "message": "...", "details": [] } }`

### 6.2 Endpoints

| Method | Endpoint | Status Codes | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | `200` | Liveness, database state, and `demoSeedEnabled` |
| `GET` | `/api/services` | `200` | Services (filterable by `environment`, `status`) with populated `dependsOn` and `openIncidentCount` |
| `POST` | `/api/services` | `201`, `400`, `404`, `409` | Create service |
| `PATCH` | `/api/services/:id` | `200`, `400`, `404`, `409` | Update fields, dependencies (DFS + post-write check), or runbook |
| `DELETE` | `/api/services/:id` | `200`, `400`, `404`, `409` | `409` if referenced by incidents or other services |
| `GET` | `/api/services/:id/blast-radius` | `200`, `400`, `404` | Impact nodes and subgraph edges |
| `GET` | `/api/incidents` | `200`, `400` | Filter (`status`, `severity`, `serviceId`, `q`), sort (`newest`, `oldest`, `severity`), paginate (`page`, `limit`) |
| `GET` | `/api/incidents/stats` | `200` | Counts, active P1s, and `mttrMinutes` |
| `POST` | `/api/incidents` | `201`, `400`, `404` | Create incident and snapshot runbook |
| `GET` | `/api/incidents/:id` | `200`, `400`, `404` | Detail with service, checklist, timeline, and blast radius |
| `PATCH` | `/api/incidents/:id` | `200`, `400`, `404` | Update fields / notes; manages `resolvedAt` |
| `POST` | `/api/incidents/:id/updates` | `201`, `400`, `404` | Timeline note with optional atomic status change |
| `PATCH` | `/api/incidents/:id/checklist/:stepId` | `200`, `400`, `404` | Toggle runbook step and audit timeline |
| `GET` | `/api/incidents/:id/postmortem` | `200`, `400`, `404` | `{ filename, markdown, generatedAt }` |
| `DELETE` | `/api/incidents/:id` | `200`, `400`, `404` | Delete incident |
| `POST` | `/api/demo/seed` | `200`, `201`, `403` | Idempotent seed of 5 services and 4 incidents (`403 DEMO_DISABLED` when disabled) |

Route order: `GET /api/incidents/stats` is registered before `GET /api/incidents/:id` so `stats` is never parsed as an ObjectId.

### 6.3 Search and Pagination

- `q` searches incident `title` and `description` using a **case-insensitive escaped regex** (`escapeRegex` escapes all regex metacharacters: `[.*+?^${}()|[\]\\]`). Special inputs like `(`, `[`, `.*`, and `\` always return HTTP `200` safely with literal matching.
- `limit` is validated by Zod as an integer in `[1, 100]` (default `10`). `limit=0` or `limit=101` returns `400 VALIDATION_ERROR`. `page` must be an integer `>= 1`.

### 6.4 Example Responses

`GET /api/services/:id/blast-radius`

```json
{
  "success": true,
  "data": {
    "rootId": "6766a1f9c2e4a12345678901",
    "impactedCount": 2,
    "nodes": [
      { "id": "...901", "name": "Auth Service", "environment": "prod", "status": "outage", "hop": 0 },
      { "id": "...902", "name": "Orders API", "environment": "prod", "status": "degraded", "hop": 1 },
      { "id": "...903", "name": "Checkout Web", "environment": "prod", "status": "operational", "hop": 2 }
    ],
    "edges": [
      { "from": "...901", "to": "...902" },
      { "from": "...902", "to": "...903" }
    ]
  }
}
```

`GET /api/incidents/stats`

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

### 6.5 Error Catalogue

| HTTP | Code | Cause |
| --- | --- | --- |
| `400` | `INVALID_JSON` | Malformed JSON request body |
| `400` | `VALIDATION_ERROR` | Zod or Mongoose validation failure; `details` lists fields |
| `400` | `INVALID_ID` | Malformed ObjectId (`CastError`) |
| `400` | `CIRCULAR_DEPENDENCY` | Self-link or cycle (includes `details[0].path`) |
| `403` | `DEMO_DISABLED` | Seeder called while `ENABLE_DEMO_SEED` is disabled |
| `404` | `ROUTE_NOT_FOUND` | Unknown `/api/*` route |
| `404` | `NOT_FOUND` | Valid ID with no matching document |
| `409` | `CONFLICT` | Duplicate `(name, environment)` or deleting a referenced service |
| `500` | `INTERNAL_ERROR` | Unexpected error; stack hidden in production |

## 7. Validation and Error Handling

Four defense layers ensure bad input never corrupts data or crashes the UI:

1. **Client checks** give instant inline feedback.
2. **Zod middleware** validates `params`, `query`, and `body` and strips unknown fields.
3. **Mongoose constraints** enforce enums, lengths, URL format, unique indexes, and `runValidators: true` on updates.
4. **Central error middleware** normalizes `ApiError`, `SyntaxError`, `ZodError`, `CastError`, `ValidationError`, duplicate key `11000`, and unexpected errors into the single JSON envelope.

## 8. Frontend

- **Zero-friction entry:** `/` (`DashboardPage`) displays KPIs, filters, and a **Load Demo Topology** action. The button is automatically hidden when `demoSeedEnabled` is `false` on `/api/health`, and `403 DEMO_DISABLED` is handled gracefully inline.
- **API client:** passes `AbortError` through, parses JSON safely, and throws normalized `{ message, code, status, details }` errors.
- **Race-condition prevention:** dashboard list fetches pass an `AbortController.signal` so rapid search/filter changes cancel stale requests.
- **Preserve input on error:** modals never clear or close on failure; field errors render inline; `CIRCULAR_DEPENDENCY` displays the exact `cyclePath` (e.g., `Auth → Checkout → Orders → Auth`).
- **Safe deletes:** destructive actions use an Escape-closable `ConfirmDialog`.
- **Blast-radius & topology maps:** pure React + SVG (`BlastRadiusMap.jsx`), grouped left-to-right by hop/layer depth with smooth cubic Bézier arrows and `<marker>` arrowheads (zero third-party graph library).
- **Safe Markdown preview:** `PostmortemModal.jsx` renders headings/lists using plain React elements alongside raw Markdown toggle, Copy, and `.md` download.
- **Accessibility & theme:** persisted dark/light themes, `aria-label` on icon-only buttons, `role="alert"` on error banners, `role="dialog"` on modals, visible focus rings.

## 9. Security and Operations

- `helmet` security headers, restricted CORS (`CLIENT_URL`), 100kb JSON body limit, unknown fields stripped by Zod, stack traces hidden in production.
- No authentication. All routes, including deletes, are open in this single-workspace MVP. For any public demo, use a dedicated/throwaway database and leave `ENABLE_DEMO_SEED=false` in production.
- `ENABLE_DEMO_SEED` defaults to `true` outside production and `false` in production. When disabled, `POST /api/demo/seed` returns `403 DEMO_DISABLED`.
- Outside the test environment, the server exits cleanly with an actionable error message if `MONGO_URI` is missing.
- Rate limiting is not included and is listed on the roadmap.

## 10. Testing

Run `npm test`. It uses Vitest, Supertest, and `mongodb-memory-server` (zero Atlas dependency).

| Test File | Covers |
| --- | --- |
| `health.test.js` (4 tests) | Health envelope, `demoSeedEnabled` gating in dev/prod/disabled, unknown route 404 JSON, malformed JSON 400 JSON |
| `services.test.js` (11 tests) | CRUD, query enum validation, duplicate 409, invalid `repoUrl` 400, self-loop / 2-node / 3-node cycles with `cyclePath`, diamond DAG & deep chain, post-write cycle re-check rollback, blast radius (single/diamond/disconnected), delete block 409, unknown/invalid ObjectId |
| `incidents.test.js` (8 tests) | Runbook snapshot isolation, checklist toggle & timeline audit, `resolvedAt` set & clear, atomic timeline updates, MTTR accuracy & `null` empty state, `/stats` route order, postmortem Markdown, limit cap (`1`, `100`, `101`, `0`, `page=-1`), escaped regex search (`(`, `[`, `.*`, `\`), incident delete block 409, seeder idempotency & `403 DEMO_DISABLED` |

## 11. Setup and Run

### 11.1 Environment Variables (`.env`, copy from `.env.example`)

| Variable | Example | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | Runtime mode |
| `MONGO_URI` | `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/opspulse` | Database connection |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |
| `ENABLE_DEMO_SEED` | `true` | Enables/disables `POST /api/demo/seed` |

### 11.2 Commands

| Command | Action |
| --- | --- |
| `npm run install:all` | Install root, server, and client dependencies |
| `npm run dev` | Start API (`:5000`) and UI (`:5173`) concurrently |
| `npm test` | Run integration tests with in-memory MongoDB (23 tests) |
| `node server/scripts/explain.js` | Verify `IXSCAN` query plans for both key indexes |
| `npm run build` | Build React app to `client/dist/` |
| `npm start` | Serve built UI and API from one Node process |

## 12. Design Decisions and Trade-offs

| Decision | Reason | Trade-off |
| --- | --- | --- |
| Two collections only | Keeps the model compact and queries fast | Postmortem and timeline data live inside incidents |
| Embed checklist and timeline | Single-query incident detail; immutable snapshots | Very long timelines would grow the document |
| Target-only 3-color DFS | Gray state detects back-edges and yields `cyclePath` efficiently | Recursive; extreme depths would need iteration |
| Reverse BFS | First visit gives shortest hop; diamonds counted once | Reports minimum hop only |
| Zod and Mongoose together | Zod strips unknown fields early; Mongoose guards every write | Two schemas to keep aligned |
| Aggregation for MTTR | Work stays in MongoDB | Measures from `createdAt`, not detection time |
| No authentication | Focuses 72-hour MVP on graph logic, snapshots, tests & UX; instant demo | Open routes; see Limitations |

## 13. Limitations and Roadmap

### Known Limitations

1. No authentication, teams, or RBAC roles; timeline author and assignee are free text.
2. Pre-write cycle check is not transactionally isolated under concurrent writes (post-write rollback narrows the window).
3. MTTR is measured from `createdAt`, not a separate `detectedAt` field.
4. No real-time WebSocket/SSE push, alert webhooks, rate limiting, or file attachments.
5. Deletes are open in this single-workspace MVP (demo seeding is gated via `ENABLE_DEMO_SEED`).

### Path to Authentication

1. Add a `User` model, `/api/auth/*` routes, and a JWT `protect` middleware.
2. Add an `owner` field to `Service` and `Incident` and scope queries by it.
3. Add an auth context, login/register pages, and an `Authorization` header in `client/src/api/client.js`.

### Roadmap

- JWT authentication with Admin, Responder, and Viewer roles
- Socket.IO or Server-Sent Events for live updates
- Slack, Discord, or email webhooks on P1 creation
- `detectedAt` field for more accurate MTTR
- Rate limiting and GitHub Actions CI (lint, tests, build)
