# OpsPulse: Technical Documentation

**Service Incident, Blast-Radius and Runbook Triage Hub**

Stack: MongoDB, Express.js, React 18 (Vite), Node.js (MERN) Author: Samiksha Chaudhari

> **Document status:** this describes OpsPulse as it should stand after the Antigravity implementation plan is finished. Items tagged **\[PLAN\]** are changes the plan introduces. Once the code matches, delete the tags. Do not submit this document while a tagged item is not yet true in the code.

## 1. Summary and Problem Statement

When a microservice degrades in a small engineering team, incident context scatters across chat threads, notes and spreadsheets. Responders lose minutes answering three questions:

1. **Blast radius:** which downstream services break because of this failure?
2. **Guided triage:** which runbook commands should be run right now?
3. **Post-incident learning:** how long did resolution take, what was the root cause, and what follow-ups remain?

OpsPulse answers all three in one workspace built on two Mongoose collections, `Service` and `Incident`.

| Capability | Value | Implementation |
| --- | --- | --- |
| Dependency graph and blast-radius map | Prevents circular links and shows downstream impact by hop distance | 3-color DFS cycle detection, reverse BFS, layered SVG map |
| Immutable runbook checklists | Past incidents keep the steps responders actually saw | Runbook steps copied into the incident on creation |
| One-click Markdown postmortem | No manual report formatting | `GET /api/incidents/:id/postmortem` |
| MTTR analytics | Reliability metric on the dashboard | MongoDB aggregation pipeline |
| Demo seeder | Reviewers can explore instantly | Idempotent `POST /api/demo/seed` |

## 2. Users and Workflows

Intended users are small engineering and DevOps teams without a dedicated incident platform.

1. **Map services.** Create services per environment (prod, staging, dev) and declare what each depends on. The API rejects any link that creates a cycle.
2. **Raise an incident.** Choose the failing service and a severity (P1 to P4). The service runbook is copied into the incident checklist.
3. **Triage.** View the blast radius, tick checklist steps and post timeline updates, optionally changing status (open, investigating, mitigated, resolved).
4. **Resolve and learn.** Record root cause and follow-up actions, resolve the incident, then export the Markdown postmortem.
5. **Monitor.** The dashboard shows open counts, active P1s, severity and status breakdowns and MTTR.

## 3. Architecture

### 3.1 Layers

| Layer | Responsibility |
| --- | --- |
| React client (Vite, port 5173) | Pages, modals, SVG blast-radius map, state and error display |
| `apiRequest()` wrapper | JSON parsing, abort support, normalised errors `{ message, code, status, details }` |
| Vite proxy (dev) or Express static (production) | Routes `/api/*` to the server |
| Express app | `helmet`, `cors`, `morgan` (off in tests), `express.json` with a 100kb limit |
| Zod `validate()` middleware | Validates params, query and body; strips unknown fields |
| Controllers (`asyncHandler`) | Domain logic and responses |
| `topology.service.js` | Cycle detection and blast-radius computation |
| Mongoose models | Schema constraints, indexes |
| MongoDB | Atlas in production, in-memory server in tests |
| `errorHandler` | Converts every error to one JSON envelope |

### 3.2 Request Lifecycle: Updating a Service’s Dependencies

1. The user edits `dependsOn` in the service modal. The client checks required fields (`name`, `environment`, optional http or https `repoUrl`).
2. `apiRequest('/api/services/:id', { method: 'PATCH', body })` sends the request.
3. Express runs `helmet`, `cors`, logging and the JSON parser.
4. `validate({ params, query, body })` parses input with Zod. Unknown keys are stripped (no mass assignment). Failures return `400 VALIDATION_ERROR`.
5. The controller loads existing services, checks that every referenced ID exists (`404` otherwise) and runs `detectCycle`. A cycle returns `400 CIRCULAR_DEPENDENCY`.
6. Mongoose runs `findByIdAndUpdate(id, body, { new: true, runValidators: true })`.
7. **\[PLAN\]** The controller re-checks the stored graph for a cycle and restores the previous value if one appeared (see 5.1).
8. The server responds `200 { success: true, data }`.
9. Only after success does React update state, close the modal and show a toast. On error the modal stays open, keeps all input and shows inline details.

## 4. Data Model

### 4.1 Service

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Required |
| `environment` | string | prod, staging or dev |
| `status` | string | operational, degraded or outage |
| `repoUrl` | string | Optional, http or https |
| `dependsOn` | ObjectId\[\] | References to upstream services |
| `runbookSteps` | embedded\[\] | `title`, `commandHint` |
| `createdAt`, `updatedAt` | date | Automatic |

### 4.2 Incident

| Field | Type | Notes |
| --- | --- | --- |
| `service` | ObjectId | Primary affected service |
| `title`, `description` | string | Text searchable |
| `severity` | string | P1, P2, P3 or P4 |
| `status` | string | open, investigating, mitigated or resolved |
| `assignee` | string | Free text (no auth) |
| `tags` | string\[\] |  |
| `rootCause`, `followUpActions` | string, string\[\] | Filled during resolution |
| `resolvedAt` | date | Set on resolve, cleared on reopen |
| `checklist` | embedded\[\] | `title`, `commandHint`, `done`, `completedAt` |
| `timeline` | embedded\[\] | `message`, `statusChangedTo`, `authorName`, `createdAt` |

### 4.3 Reference versus Embed

`Service.dependsOn` and `Incident.service` are references because services are shared and are queried, edited and traversed independently. `runbookSteps`, `checklist` and `timeline` are embedded because each belongs to exactly one parent and is always read with it, so the incident detail screen loads in one query.

### 4.4 Indexes

| Collection | Index | Purpose |
| --- | --- | --- |
| services | `{ name: 1, environment: 1 }` unique | No duplicate service in one environment |
| incidents | `{ status: 1, severity: 1, createdAt: -1 }` | Dashboard filters and newest-first sort |
| incidents | text index on `title`, `description` | Keyword search (see 6.3) |
| incidents | **\[PLAN\]** `{ service: 1, status: 1 }` | Filter by service and the delete-blocking check |
| services | **\[PLAN\]** `{ dependsOn: 1 }` (multikey) | Reverse lookup when deleting or computing blast radius |

## 5. Core Algorithms

### 5.1 Cycle Detection: 3-color DFS (`detectCycle`)

**Goal:** keep the dependency graph (service to its upstream `dependsOn`) a directed acyclic graph. **Complexity:** O(V + E).

Colors: `0` unvisited, `1` visiting (on the current recursion stack), `2` finished.

1. Copy the adjacency map and apply the proposed `dependsOn` for the target service.
2. If the target appears in its own list, return the self-loop immediately.
3. **\[PLAN\]** Run DFS starting from the target only. The existing graph was acyclic before the change, so any new cycle must pass through the target.
4. Meeting a node in state `1` is a back-edge, so return the cycle path. Mark a node `2` once all neighbours are done.

**Worked example.** Existing: Checkout Web depends on Orders API, which depends on Auth Service. Proposed: Auth Service depends on Checkout Web. Traversal: Auth (1), Checkout (1), Orders (1), then Auth again while still `1`, a back-edge. Result: `400 CIRCULAR_DEPENDENCY`.

**Concurrency caveat.** The check reads the graph and then writes. Two simultaneous edits can each pass the check and together create a cycle. **\[PLAN\]** A post-write re-check with rollback narrows this window but is not a full guarantee; a transaction or serialised graph writes would be needed for that.

### 5.2 Blast Radius: Reverse BFS (`computeBlastRadius`)

**Goal:** for a failing service, find every transitively affected service and its minimum hop distance. **Complexity:** O(V + E).

1. Reverse every edge: if B depends on A, add impact edge A to B.
2. Start a queue at the failing service with hop 0.
3. For each dequeued node, record each outgoing edge and enqueue unvisited neighbours at hop + 1.
4. Return `{ rootId, nodes, edges, impactedCount }` sorted by hop then name. `impactedCount` excludes the root.

**Worked example (diamond).** B and C depend on A; D depends on B and C. Outage at A gives hop 0: A; hop 1: B, C; hop 2: D. D is visited once at its shortest distance. `impactedCount` is 3.

### 5.3 Immutable Runbook Snapshots

On `POST /api/incidents`, `{ title, commandHint }` of each runbook step is copied into new embedded `checklist` items with `done: false` and `completedAt: null`. Editing the service runbook later never changes existing incidents. Toggling a step flips `done`, stamps or clears `completedAt` and appends a timeline entry.

### 5.4 MTTR Aggregation (`GET /api/incidents/stats`)

MTTR is computed inside MongoDB instead of loading documents into Node:

```js
const mttrAgg = await Incident.aggregate([
  { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
  { $project: { durationMs: { $subtract: ['$resolvedAt', '$createdAt'] } } },
  { $group: { _id: null, avgDurationMs: { $avg: '$durationMs' } } },
]);
```

With no resolved incidents the API returns `mttrMinutes: null`, shown as a dash in the UI, never `NaN` or `0`. Note that duration is measured from the document’s `createdAt`, not from when the problem began.

## 6. REST API

### 6.1 Envelopes

Success: `{ "success": true, "data": {...}, "meta": { "page": 1, "limit": 10, "total": 14, "totalPages": 2 } }` (`meta` on paginated lists only).

Error: `{ "success": false, "error": { "code": "CIRCULAR_DEPENDENCY", "message": "...", "details": [] } }`

### 6.2 Endpoints

| Method | Endpoint | Status codes | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | 200 | Liveness, database state, **\[PLAN\]** `demoSeedEnabled` |
| GET | `/api/services` | 200 | All services with populated `dependsOn` and `openIncidentCount` |
| POST | `/api/services` | 201, 400, 404, 409 | Create service with cycle check |
| PATCH | `/api/services/:id` | 200, 400, 404, 409 | Update fields, dependencies or runbook |
| DELETE | `/api/services/:id` | 200, 400, 404, 409 | 409 if referenced by incidents or other services |
| GET | `/api/services/:id/blast-radius` | 200, 400, 404 | Impact nodes and edges |
| GET | `/api/incidents` | 200, 400 | Filter (`status`, `severity`, `serviceId`, `q`), sort, paginate |
| GET | `/api/incidents/stats` | 200 | Counts, active P1s, `mttrMinutes` |
| POST | `/api/incidents` | 201, 400, 404 | Create and snapshot runbook |
| GET | `/api/incidents/:id` | 200, 400, 404 | Detail with service, checklist, timeline, blast radius |
| PATCH | `/api/incidents/:id` | 200, 400, 404 | Update fields; manages `resolvedAt` |
| POST | `/api/incidents/:id/updates` | 201, 400, 404 | Timeline note with optional status change |
| PATCH | `/api/incidents/:id/checklist/:stepId` | 200, 400, 404 | Toggle a step |
| GET | `/api/incidents/:id/postmortem` | 200, 400, 404 | `{ filename, markdown, generatedAt }` |
| DELETE | `/api/incidents/:id` | 200, 400, 404 | Delete incident |
| POST | `/api/demo/seed` | 200, 201, **\[PLAN\]** 403 | Idempotent seed of 5 services and 4 incidents |

Route order matters: `/api/incidents/stats` is registered before `/api/incidents/:id` so `stats` is not read as an ID.

### 6.3 Search and Pagination

- `q` searches incident title and description. State here whichever mechanism the code uses (text index or escaped regex). If regex is used, user input must be escaped before it is built into the pattern.
- **\[PLAN\]** `limit` is capped at 100 (default 10). A larger value returns `400 VALIDATION_ERROR`.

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
| 400 | `INVALID_JSON` | Malformed request body |
| 400 | `VALIDATION_ERROR` | Zod or Mongoose validation failure; `details` lists fields |
| 400 | `INVALID_ID` | Malformed ObjectId |
| 400 | `CIRCULAR_DEPENDENCY` | Self-link or cycle |
| 403 | `DEMO_DISABLED` | **\[PLAN\]** Seeder called while disabled |
| 404 | `ROUTE_NOT_FOUND` | Unknown `/api/*` route |
| 404 | `NOT_FOUND` | Valid ID with no matching document |
| 409 | `CONFLICT` | Duplicate `(name, environment)` or deleting a referenced service |
| 500 | `INTERNAL_ERROR` | Unexpected error; stack hidden in production |

## 7. Validation and Error Handling

Four layers, so bad input never corrupts data or crashes the UI:

1. **Client checks** give instant inline messages.
2. **Zod middleware** validates params, query and body and strips unknown fields.
3. **Mongoose constraints** enforce enums, lengths, URL format, unique indexes and `runValidators: true` on updates.
4. **Central error middleware** turns `ApiError`, `SyntaxError`, `ZodError`, `CastError`, `ValidationError`, duplicate key `11000` and unexpected errors into the single envelope. Controllers stay short through `asyncHandler`.

## 8. Frontend

- **Zero-friction entry:** the dashboard at `/` shows KPIs, filters and a **Load Demo Topology** action. **\[PLAN\]** The button is hidden when `demoSeedEnabled` is false.
- **API client:** passes `AbortError` through, parses JSON safely, throws normalised errors.
- **Race-condition prevention:** list fetches use an `AbortController` so stale responses are cancelled.
- **Preserve input on error:** modals never clear or close on failure; field errors appear beside inputs; cycle and conflict errors show inline alerts.
- **Safe deletes:** every delete goes through a `ConfirmDialog` that closes on Escape.
- **Blast-radius map:** pure React and SVG, grouped by hop layer with cubic curve arrows. No graph library.
- **Accessibility and theme:** dark and light themes (persisted), `aria-label` on icon buttons, `role='alert'` on error banners, `role='dialog'` on modals, visible focus rings.

## 9. Security and Operations

- `helmet` security headers, restricted CORS (`CLIENT_URL`), 100kb JSON limit, unknown fields stripped, stack traces hidden in production.
- No authentication. All routes, including deletes, are open. For any public demo use a throwaway database.
- **\[PLAN\]** The demo seeder is controlled by `ENABLE_DEMO_SEED` (default on in development, off in production) and returns `403 DEMO_DISABLED` when off.
- **\[PLAN\]** The server refuses to start without `MONGO_URI` outside the test environment.
- No rate limiting is included. It is listed in the roadmap.

## 10. Testing

Run `npm test`. It uses Vitest, Supertest and `mongodb-memory-server`, so no Atlas account is needed. The first run downloads a MongoDB binary, so it needs network access once.

| Test file | Covers |
| --- | --- |
| `health.test.js` | Health envelope, unknown route 404 JSON, malformed JSON 400 JSON |
| `services.test.js` | CRUD, duplicate 409, invalid `repoUrl` 400, self-loop and 2 and 3 node cycles, diamond blast radius, delete block 409, unknown ObjectId 404 |
| `incidents.test.js` | Runbook snapshot isolation, checklist toggle and timeline, `resolvedAt` set and clear, MTTR accuracy and empty state, `/stats` route order, postmortem Markdown, filters, search, pagination, delete block, seeder idempotency |
| **\[PLAN\]** additions | Limit cap, search with special characters, seeder gating (403), post-write cycle re-check, query validation |

### Manual Checklist

- [ ] Load Demo Topology on an empty database gives 5 services and 4 incidents. A second click adds nothing.
- [ ] Linking Users DB to Checkout Web (a cycle) is rejected with `CIRCULAR_DEPENDENCY` and the modal keeps its input.
- [ ] Editing a runbook leaves existing incidents unchanged; a new incident gets the new steps.
- [ ] Toggle checklist steps, resolve (MTTR updates), reopen (`resolvedAt` clears).
- [ ] Export Postmortem: preview renders, Copy works, Download saves a `.md` file.
- [ ] Stop the backend: the dashboard shows a retryable error. Restart and Retry recovers.
- [ ] Check layouts at 375px, 768px and 1440px in dark and light themes.

## 11. Setup and Run

### 11.1 Environment Variables (`.env`, copy from `.env.example`)

| Variable | Example | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | Runtime mode |
| `MONGO_URI` | `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/opspulse` | Database connection |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |
| `ENABLE_DEMO_SEED` | `true` | **\[PLAN\]** Enables the seeder |

### 11.2 Commands

| Command | Action |
| --- | --- |
| `npm run install:all` | Install root, server and client dependencies |
| `npm run dev` | API on :5000 and UI on :5173 together |
| `npm test` | Integration tests with in-memory MongoDB |
| `npm run build` | Build the React app to `client/dist/` |
| `npm start` | Serve built UI and API from one Node process |

The scripts use `cross-env` and `concurrently`, so they work on Windows, macOS and Linux.

## 12. Design Decisions and Trade-offs

| Decision | Reason | Trade-off |
| --- | --- | --- |
| Two collections only | Keeps the model small and queries simple | Postmortem and timeline data live inside incidents |
| Embed checklist and timeline | One query for incident detail; checklist stays frozen | Large timelines would grow the document |
| 3-color DFS | Gray state detects back-edges and yields the cycle path | Recursive; very deep graphs need an iterative version |
| Reverse BFS | First visit is the shortest hop; diamonds count once | Reports minimum hop only |
| Zod and Mongoose together | Zod rejects bad requests and unknown fields early; Mongoose guards every write path | Two schemas to keep aligned |
| Aggregation for MTTR | Work stays in the database | MTTR starts at `createdAt` |
| No authentication | Time spent on graph logic, snapshots, tests and UX; frictionless demo | Open routes; see Limitations |

## 13. Limitations and Roadmap

### Known Limitations

1. No authentication, teams or roles. The timeline author and assignee are free text.
2. The cycle check is not safe under concurrent writes (see 5.1).
3. MTTR is measured from document creation, not detection time.
4. No real-time updates, alert webhooks, rate limiting or file attachments.
5. Deletes and the demo seeder are open unless the seeder is disabled.

### Path to Authentication

1. Add a `User` model, `/api/auth/*` routes and a JWT `protect` middleware.
2. Add an `owner` field to `Service` and `Incident` and scope queries by it.
3. Add an auth context, login and register pages, and an `Authorization` header in `client/src/api/client.js`.

### Roadmap

- JWT with Admin, Responder and Viewer roles
- Socket.IO or Server-Sent Events for live updates
- Slack, Discord or email alerts on P1 creation
- A `detectedAt` field for more accurate MTTR
- Rate limiting and GitHub Actions CI (lint, tests, build)
