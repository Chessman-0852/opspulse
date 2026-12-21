# OpsPulse — Frontend Design & Architecture Specification (`design.md`)

**Prepared for:** `opspulse/client/`  
**Reference Audited:** [Shopping_cart/frontend](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend)  
**Companion Docs:** [requirements.md](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/opspulse/requirements.md) · [docs/DOCUMENTATION.md](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/opspulse/docs/DOCUMENTATION.md)

---

## 1. Analysis of `Shopping_cart/frontend`

### 1.1 File & Stack Inventory

| Item | Details |
| :--- | :--- |
| **Stack** | React `18.3.1`, Vite `5.3.4`, Chakra UI `2.8.2` (`@emotion/react`, `framer-motion`), Zustand `4.5.4`, React Router `6.25.1`, `react-icons` |
| **Entry & Config** | [index.html](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/index.html), [vite.config.js](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/vite.config.js) (`/api` proxy → `:5000`), [package.json](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/package.json), [.eslintrc.cjs](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/.eslintrc.cjs) |
| **Routing & Providers** | [main.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/main.jsx) (`BrowserRouter` + `ChakraProvider`), [App.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/App.jsx) (`/` → `HomePage`, `/create` → `CreatePage`) |
| **Components** | [Navbar.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/Navbar.jsx), [ProductCard.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/ProductCard.jsx) |
| **Pages** | [HomePage.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/pages/HomePage.jsx), [CreatePage.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/pages/CreatePage.jsx) |
| **State / API** | [store/product.js](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/store/product.js) (Zustand store calling `fetch("/api/products")`) |

### 1.2 Visual Audit (from `screenshot-for-readme.png` & Source)

Inspecting [screenshot-for-readme.png](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/public/screenshot-for-readme.png) and the Chakra UI components shows a clean, approachable starter look:

- **Dark-first slate/navy palette:** Deep charcoal-navy background (`gray.900`) paired with slightly elevated card surfaces (`gray.800`), plus a Light/Dark toggle (`gray.100` / `white`) via Chakra's `useColorMode`.
- **Signature brand accent:** Cyan-to-blue horizontal gradient (`linear(to-r, cyan.400, blue.500)`) applied to the navbar brand wordmark and the `"Current Products 🚀"` section heading.
- **Minimal top navigation:** Centered `1140px` flex bar stacking on mobile (`column` → `sm:row`) with two compact square icon buttons (Create `+` and Theme Toggle).
- **Responsive card grid:** `SimpleGrid` switching `1` (`base`) → `2` (`md`) → `3` (`lg`) columns with generous `spacing={10}` and a crisp hover elevation (`translateY(-5px)`, `shadow: "xl"`).
- **Card hierarchy:** Full-bleed `objectFit="cover"` header image (`h={48}`), medium heading, bold price figure, and pastel blue/red square `IconButton` actions (Edit opens a modal; Delete triggers an immediate API call).
- **Toast feedback:** Non-blocking success/error toasts on create, update, and delete.

### 1.3 Engineering, UX & Accessibility Deficiencies Found

| # | Category | Exact Issue Found in `Shopping_cart/frontend` |
| :-: | :--- | :--- |
| 1 | **Missing Loading States** | Zero loading spinners or skeletons in [HomePage.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/pages/HomePage.jsx), [CreatePage.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/pages/CreatePage.jsx), or [ProductCard.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/ProductCard.jsx). Empty state (`"No products found 😢"`) flashes before fetch resolves; buttons can be double-clicked during slow requests. |
| 2 | **Missing Error States / Crashes** | `fetchProducts()` in [store/product.js](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/store/product.js#L21-L25) has no `try/catch`, no `res.ok` check, and no error state. If `/api/products` fails or returns non-array `data`, `products.map()` crashes the page with zero retry banner. |
| 3 | **Broken State Mutations** | `createProduct()` ([store/product.js](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/store/product.js#L6-L20)) never checks `res.ok` or `data.success` — it appends `undefined` into `products` and still returns `{ success: true }`. [CreatePage.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/pages/CreatePage.jsx#L32) resets all inputs even on failure. [ProductCard.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/ProductCard.jsx#L57-L59) closes the Edit modal **before** checking update success and never resets `updatedProduct` when props change or the modal is cancelled. |
| 4 | **No Validation or Delete Confirmation** | Accepts negative prices, invalid image URLs, and whitespace-only strings; no inline per-field validation messages; clicking the red trash button deletes immediately with no confirmation dialog. |
| 5 | **Flat Routing & Missing Features** | Only `/` and `/create` — no search, filtering, sorting, pagination, or detail view. No 404 fallback route. |
| 6 | **Accessibility Issues** | Icon-only buttons in [Navbar.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/Navbar.jsx#L40-L47) and [ProductCard.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/ProductCard.jsx#L106-L111) lack `aria-label` attributes; [index.html](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/index.html#L7) still has `<title>Vite + React</title>`. |
| 7 | **Code Hygiene Defects** | [Navbar.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/components/Navbar.jsx#L56-L98) keeps 43 lines of commented-out dead code; [HomePage.jsx](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/src/pages/HomePage.jsx#L13) logs `console.log("products", products)` on every render; [package.json](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/Shopping_cart/frontend/package.json#L19) contains a circular dependency `"mern-crash-course": "file:.."`. |

### 1.4 Carry Forward vs. Redesign Decision Table

| Aspect | Keep from `Shopping_cart` | Upgrade / Redesign for **OpsPulse** |
| :--- | :--- | :--- |
| **Visual Mood** | Dark-first slate/navy aesthetic with light-mode toggle | Refined `slate-950` / `slate-900` / `slate-800` hierarchy with optional persisted Light/Dark theme toggle |
| **Brand Accent** | Cyan-to-blue gradient (`cyan-400 → blue-500`) | Keep gradient for wordmark & active accents, plus semantic status/severity tokens (`rose`, `amber`, `sky`, `emerald`) |
| **Navigation** | Clean, compact top bar | Sticky `max-w-7xl` app bar with explicit text links (`Dashboard`, `Services`), primary `+ Report Incident` CTA, and theme toggle (zero login friction) |
| **Card Grid** | 1 / 2 / 3 responsive column grid with subtle hover lift | Applied to `ServicesPage` cards (upgraded with health badges, dependency pills, runbook counts, and open-incident counters) |
| **Modal Editing** | Modal workflow for quick edits | Accessible modals with `useEffect` state sync, Escape close, inline field errors, loading spinner, and preserve-input-on-error |
| **UI Library** | — | Switch from Chakra UI v2 (heavy runtime/emotion) to **Tailwind CSS v3 + `lucide-react`** (already scaffolded in `opspulse/client/`, faster builds, full control over SVG blast-radius graphics) |
| **API & State Layer** | — | Replace unguarded Zustand fetch calls with clean `apiRequest()` wrapper ([client.js](file:///c:/Users/samik/Desktop/Project1/mern-crash-course/opspulse/client/src/api/client.js)) + `ToastContext` + `AbortController` |
| **Feedback & Safety** | Toast notifications | Keep non-blocking toasts **and** add skeletons, retryable error banners, inline Zod error mapping, and `ConfirmDialog` for destructive actions |

---

## 2. OpsPulse Frontend Design System (`opspulse/client/`)

### 2.1 Color & Surface Tokens (Tailwind CSS v3)

| Token Role | Dark Mode (Default) | Light Mode (Optional Toggle) | Usage |
| :--- | :--- | :--- | :--- |
| **App Canvas** | `bg-slate-950` | `bg-slate-50` | Page background |
| **Primary Surface** | `bg-slate-900` | `bg-white` | Cards, panels, modals, navbar |
| **Elevated / Input** | `bg-slate-800` | `bg-slate-100` | Inputs, secondary buttons, hover rows |
| **Subtle Border** | `border-slate-800` | `border-slate-200` | Card/panel dividers |
| **Strong Border** | `border-slate-700` | `border-slate-300` | Inputs, interactive controls |
| **Primary Text** | `text-slate-100` | `text-slate-900` | Headings, primary data |
| **Muted Text** | `text-slate-400` | `text-slate-600` | Labels, metadata, timestamps |
| **Brand Gradient** | `from-cyan-400 to-blue-500` | `from-cyan-600 to-blue-600` | Logo wordmark, primary highlights |
| **Primary CTA** | `bg-cyan-500 hover:bg-cyan-400 text-slate-950` | `bg-blue-600 hover:bg-blue-500 text-white` | Submit, `+ Report Incident`, primary actions |

### 2.2 Semantic Status & Graph Tokens

| Category | Value | Pill / Badge Classes |
| :--- | :--- | :--- |
| **Severity** | `P1` (Critical) | `bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30` |
| | `P2` (High) | `bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30` |
| | `P3` (Medium) | `bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30` |
| | `P4` (Low) | `bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/30` |
| **Incident Status** | `open` | `bg-rose-500/15 text-rose-300 border-rose-500/30` |
| | `investigating` | `bg-amber-500/15 text-amber-300 border-amber-500/30` |
| | `mitigated` | `bg-sky-500/15 text-sky-300 border-sky-500/30` |
| | `resolved` | `bg-emerald-500/15 text-emerald-300 border-emerald-500/30` |
| **Service Health** | `operational` | `text-emerald-400` dot + `bg-emerald-500/10 text-emerald-300` |
| | `degraded` | `text-amber-400` dot + `bg-amber-500/10 text-amber-300` |
| | `outage` | `text-rose-400` dot + `bg-rose-500/10 text-rose-300` |
| **Environment** | `prod` / `staging` / `dev` | `font-mono text-[11px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300` |
| **Blast-Radius SVG** | Hop `0` (Primary Fault) | Stroke `#f43f5e` (`rose-500`), subtle pulse ring, fill `#4c0519` |
| | Hop `1` (Direct Dependent) | Stroke `#f59e0b` (`amber-500`), fill `#451a03` |
| | Hop `2+` (Transitive Impact) | Stroke `#facc15` (`yellow-400/70`), fill `#422006` |
| | Unaffected Node | Stroke `#334155` (`slate-700`), fill `#0f172a` |

### 2.3 Typography, Spacing & Elevation

- **Font Stack:** System sans-serif (`Inter`, `ui-sans-serif`, `system-ui`) for UI text; monospace (`font-mono`) for incident IDs, timestamps, MTTR metrics, environment tags, and runbook `commandHint` snippets.
- **Scale:**
  - Page title: `text-2xl font-semibold tracking-tight`
  - Section heading: `text-sm font-semibold uppercase tracking-wider text-slate-400`
  - Card title: `text-base font-semibold`
  - KPI value: `text-3xl font-bold font-mono tabular-nums`
  - Body / helper: `text-sm` / `text-xs`
- **Radii & Motion:** Cards & panels use `rounded-xl`; inputs, buttons & badges use `rounded-lg` / `rounded-full`. Interactive cards keep a restrained hover transition (`transition duration-200 hover:-translate-y-0.5 hover:border-slate-700`).
- **Focus Ring:** All interactive controls share `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950`.

---

## 3. Application Shell, Routing & Page Blueprints

### 3.1 Route Map

| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/` | `DashboardPage` | Zero-friction landing: KPI stats, demo seeder, filters, paginated incident list, Create modal |
| `/incidents/:id` | `IncidentDetailPage` | Status workflow, SVG Blast-Radius map, Runbook checklist, Timeline, Postmortem export |
| `/services` | `ServicesPage` | Global topology overview, service card grid, DAG & runbook editor |
| `*` | `NotFoundPage` | Clean 404 screen with link back to Dashboard |

### 3.2 Persistent App Shell (`Layout.jsx`)

```text
+-----------------------------------------------------------------------------+
| [⚡ OpsPulse]   Dashboard   Services              [+ Report Incident] [☀/🌙]|
+-----------------------------------------------------------------------------+
|  Main Container (max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6)               |
|  ...active page content...                                                  |
+-----------------------------------------------------------------------------+
                                                    [Toast stack: bottom-right]
```

- Sticky header (`sticky top-0 z-30 border-b backdrop-blur`).
- Mobile (`< md`): collapses nav links into a clean secondary row or toggle drawer; all icon-only buttons carry `aria-label`.

### 3.3 Page Wireframes & Specifications

#### A. Dashboard (`DashboardPage`)

```text
+-----------------------------------------------------------------------------+
| Incidents Overview                   [Load Demo Topology] [+ Report Incident]|
+-----------------------------------------------------------------------------+
| [ Open: 4 ]   [ Active P1: 1 ]   [ Resolved: 3 ]   [ Avg MTTR: 42m ]        |
+-----------------------------------------------------------------------------+
| [🔍 Search title/desc... ] [Status ▾] [Severity ▾] [Service ▾] [Sort ▾] [×] |
+-----------------------------------------------------------------------------+
| SEV | INCIDENT                     | SERVICE       | STATUS    | RUNBOOK | AGE |
| P1  | Auth token latency spike     | Auth [PROD]   | Invest.   | ████░ 4/5 | 18m |
| P2  | Checkout webhook timeouts    | Checkout[PROD]| Open      | █░░░░ 1/4 | 1h  |
| ...                                                                         |
|                              Showing 1–10 of 14         [< Prev] [1] [Next >]|
+-----------------------------------------------------------------------------+
```

- **KPI Cards:** Populated by `GET /api/incidents/stats` (uses `tabular-nums`, shows `"—"` when `mttrMinutes` is `null`).
- **Load Demo Topology Button:** Calls `POST /api/demo/seed`, reloads stats + services + incidents, and triggers a confirmation toast. Prominently shown in the empty state when the database has zero services/incidents.
- **Filter Toolbar:** Search input debounced (`300ms`), `Status`, `Severity`, `Service`, `Sort` (`newest`, `oldest`, `severity`), and **Clear Filters** button. All parameters sync cleanly into the API query (`GET /api/incidents?...`).
- **Responsive List:** Full table on `md+`; stacked compact cards on mobile (`< md`) so there is no awkward horizontal scrolling.
- **`IncidentModal` (Create):** Service dropdown (links to `/services` if empty), Title, Description, Severity (`P1`–`P4` segmented buttons), Assignee, Tags (comma-separated, max 5). Preserves all input values if the API returns an error and displays `error.details` per field.

#### B. Incident Detail & Triage Workspace (`IncidentDetailPage`)

```text
+-----------------------------------------------------------------------------+
| ← Back to Dashboard                                                         |
| [P1] Auth token latency spike       [Investigating ▾] [Export .md] [Delete] |
| Service: Auth Service [PROD] · Assigned: Samiksha · Opened 42m ago          |
+-----------------------------------------------------------------------------+
|  MAIN COLUMN (lg:col-span-8)                 | SIDEBAR (lg:col-span-4)       |
|  +----------------------------------------+  | +---------------------------+ |
|  | Runbook Checklist   [████░░ 3 / 5]     |  | | Blast-Radius Map (SVG)    | |
|  | [x] Check pod CPU & memory             |  | |                           | |
|  |     $ kubectl top pods -n prod [Copy]  |  | | [Auth]──►[Orders]──►[Web] | |
|  | [ ] Roll back auth-api deployment      |  | | (Hop 0)   (Hop 1)  (Hop 2)| |
|  +----------------------------------------+  | | 2 downstream services     | |
|  +----------------------------------------+  | +---------------------------+ |
|  | Triage Timeline                        |  | +---------------------------+ |
|  | • 10:42 Status → Investigating         |  | | Postmortem Notes          | |
|  | • 10:35 Checked Step 1 (Check pods)    |  | | Root Cause [textarea]     | |
|  | [Add update note...     ] [Status ▾]   |  | | Follow-ups [+ Add item]   | |
|  |                          [Post Update] |  | | [Save Notes]              | |
|  +----------------------------------------+  | +---------------------------+ |
+-----------------------------------------------------------------------------+
```

- **Status Workflow Controls:** Changing status calls `PATCH /api/incidents/:id` (stamps `resolvedAt` when moving to `resolved`, clears it on reopen) and immediately refreshes the timeline & blast-radius sidebar.
- **`BlastRadiusMap.jsx` (Interactive SVG):**
  - Groups nodes by `hop` distance into left-to-right columns (`x = col * colGap`, evenly spaced vertically `y`).
  - Connects directed edges (`from → to`) using smooth cubic Bézier SVG paths with arrow markers.
  - Clicking a node navigates to `/services` or shows its summary.
  - Clean empty state: `"No downstream services depend on this service."`
- **`RunbookChecklist.jsx`:** Progress bar updates smoothly; each `commandHint` renders in a monospace code pill with a one-click Copy button; checkbox disables individually with a tiny spinner while `PATCH /api/incidents/:id/checklist/:stepId` is in flight.
- **`PostmortemModal.jsx`:** Fetches `GET /api/incidents/:id/postmortem`, toggles between **Formatted Preview** and **Raw Markdown**, and offers **Copy Markdown** + **Download `.md`**.
- **Delete Action:** Opens `ConfirmDialog` (never deletes on a single click).

#### C. Services & Dependency Topology (`ServicesPage`)

- **Top Card — Global Topology Overview (`BlastRadiusMap.jsx` in `topology` mode):** Shows all services and their `dependsOn` edges (hover/click highlights upstream/downstream neighbors).
- **Responsive Card Grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5`):** Upgrades `Shopping_cart`'s 3-column grid with:
  - Service name + environment tag + health status dot/pill
  - Open incident counter badge
  - Upstream dependency chips (`depends on: ...`)
  - Runbook step count (`4 runbook steps`)
  - Optional repo link icon (opens safely in new tab with `rel="noreferrer"`)
  - Edit & Delete icon buttons (with `aria-label` and `ConfirmDialog`)
- **`ServiceModal`:**
  - Fields: `name`, `environment` (`prod`/`staging`/`dev`), `status` (`operational`/`degraded`/`outage`), `repoUrl` (optional).
  - **Upstream Dependencies (`dependsOn`):** Checkbox list of *other* services (excludes self). If the backend rejects a cycle (`400 CIRCULAR_DEPENDENCY`), displays a prominent inline error banner explaining the conflict **without closing the modal**.
  - **Runbook Steps Builder:** Dynamic list of `{ title, commandHint }` rows with Add, Remove, and Move Up/Down controls.
  - **Delete Protection:** Displays the clear `409 CONFLICT` message returned by the API if a service still has linked incidents or downstream dependents.

---

## 4. Component Architecture, State & API Data Flow

```mermaid
flowchart TD
    Main["main.jsx (BrowserRouter)"] --> Theme["ThemeProvider (dark/light)"]
    Theme --> Toast["ToastProvider (queue + dismiss)"]
    Toast --> App["App.jsx (Routes)"]

    App --> Layout["Layout (Sticky Navbar + Container)"]
    Layout --> Dash["DashboardPage (/)"]
    Layout --> Detail["IncidentDetailPage (/incidents/:id)"]
    Layout --> Services["ServicesPage (/services)"]
    Layout --> NF["NotFoundPage (*)"]

    Dash --> KPI["KpiCards + FilterBar + IncidentModal"]
    Detail --> Blast["BlastRadiusMap (SVG)"]
    Detail --> Runbook["RunbookChecklist"]
    Detail --> Timeline["TimelineFeed + PostmortemModal"]
    Services --> Topo["ServiceCard Grid + ServiceModal"]

    Dash --> API["api/client.js (apiRequest + AbortSignal)"]
    Detail --> API
    Services --> API
```

### 4.1 Planned `opspulse/client/src/` File Structure

```text
client/src/
├── api/
│   ├── client.js              # Already scaffolded: fetch wrapper + AbortError + error normalization
│   ├── services.api.js        # list, create, update, remove, getBlastRadius
│   ├── incidents.api.js       # list, stats, get, create, update, addUpdate, toggleStep, getPostmortem, remove
│   └── demo.api.js            # seedDemoTopology
├── context/
│   ├── ThemeContext.jsx       # Dark/light preference persisted to localStorage
│   └── ToastContext.jsx       # Accessible bottom-right toast notifications
├── hooks/
│   └── useDebounce.js         # 300ms debounce for dashboard search input
├── utils/
│   ├── formatters.js          # Relative time, MTTR formatting, safe URL check
│   └── badges.js              # Shared Tailwind class maps for severity/status/health
├── components/
│   ├── Layout.jsx             # Sticky navbar, nav links, mobile menu, theme toggle
│   ├── ErrorBanner.jsx        # role="alert" banner with optional Retry button
│   ├── LoadingSkeleton.jsx    # Card, KPI, table-row, and detail skeletons
│   ├── EmptyState.jsx         # Icon + headline + description + primary CTA
│   ├── ConfirmDialog.jsx      # Escape-closable destructive action confirmation modal
│   ├── Modal.jsx              # Base accessible modal (backdrop, Escape, focus handling)
│   ├── StatusBadge.jsx        # Incident & service status pills
│   ├── SeverityBadge.jsx      # P1–P4 pills
│   ├── BlastRadiusMap.jsx     # Layered SVG dependency & hop-depth impact graph
│   ├── IncidentModal.jsx      # Create incident modal with inline validation
│   ├── RunbookChecklist.jsx   # Interactive checklist + progress bar + copy hint
│   ├── TimelineFeed.jsx       # Chronological audit feed + Add Update form
│   ├── PostmortemModal.jsx    # Preview/raw Markdown toggle + Copy + Download .md
│   └── ServiceModal.jsx       # Create/edit service + dependsOn + runbookSteps builder
├── pages/
│   ├── DashboardPage.jsx
│   ├── IncidentDetailPage.jsx
│   ├── ServicesPage.jsx
│   └── NotFoundPage.jsx
├── App.jsx
├── index.css
└── main.jsx
```

### 4.2 Mandatory Reliability Rules (Preventing `Shopping_cart` Regressions)

1. **Check before mutating:** Only update React state after `apiRequest()` resolves successfully (`res.ok && payload.success === true`).
2. **Preserve input on error:** Modals and forms **never** close or clear fields when a request fails. Map `err.details` (`[{ field, message }]`) directly to inline field errors and show a top banner for general errors.
3. **Sync modal form state:** Reset/populate modal inputs inside `useEffect` whenever `[isOpen, initialData]` changes so cancelled edits never leak stale data.
4. **Abort stale requests:** Pass `AbortController.signal` into dashboard list fetches so rapid search/filter changes never overwrite newer results with older responses.
5. **Confirm destructive actions:** Every delete (`Incident` or `Service`) goes through `ConfirmDialog` with loading/disabled state during the request.
6. **Clean console & deps:** No debug `console.log` statements, no commented-out code blocks, and no circular package dependencies.

---

## 5. UX State Matrix, Accessibility & Responsive Rules

### 5.1 Complete State Matrix

| Surface | Loading | Empty State | Validation | Error + Retry | Toast |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dashboard KPIs & Table** | 4 KPI skeletons + 5 row shimmer bars | `"No incidents yet"` + **Load Demo Topology** & **+ Report Incident** (or `"No matches"` + **Clear Filters**) | N/A | `ErrorBanner` with **Retry** (filters preserved) | Demo loaded / Incident created |
| **Incident Detail** | Two-column detail skeleton | `"No runbook steps configured"` / `"No triage updates yet"` | Non-empty update note; title/desc bounds | 404 or error panel with **Retry** & **Back** | Status updated / Step toggled / Saved |
| **Postmortem Modal** | Modal body spinner | N/A | N/A | Inline error + **Retry** | `"Markdown copied"` / Downloaded |
| **Services Page** | 3-card skeleton grid | `"Add your first service"` + **Load Demo** CTA | Name 2–80 chars, valid `http/https` URL, step title required | `ErrorBanner` with **Retry**; `400`/`409` inline alerts | Created / Updated / Deleted |

### 5.2 Accessibility & Responsive Rules
- **Labels & Semantics:** Every icon-only button has an explicit `aria-label`; form inputs pair with `<label htmlFor>`; errors use `role="alert"`; modals use `role="dialog" aria-modal="true"` and close on `Escape`.
- **Contrast:** Verify body and badge text meet WCAG AA contrast on both dark (`slate-950`/`slate-900`) and light (`slate-50`/`white`) surfaces.
- **Document Title:** Update `<title>` cleanly per view (already starts with `OpsPulse — Service Incident & Blast-Radius Triage Hub`).
- **Breakpoints:**
  - Mobile (`< 640px`): Single-column stacked cards, wrapped filter controls, bottom-padded touch targets (`min-h-[40px]`).
  - Tablet (`640px–1023px`): 2-column service grid, 2×2 KPI grid.
  - Desktop (`≥ 1024px`): 3-column service grid, 4×1 KPI strip, 8/4 split Incident Detail layout.

---

## 6. Frontend Build Order & Code0 Integration

1. **Core Shell & Contexts:** `ThemeContext`, `ToastContext`, `Modal`, `ConfirmDialog`, `ErrorBanner`, `LoadingSkeleton`, `EmptyState`, `Layout`, `NotFoundPage`.
2. **Services Module:** `services.api.js`, `ServiceModal` (with `dependsOn` + `runbookSteps` builder), `ServicesPage` (card grid + `400 CIRCULAR_DEPENDENCY` & `409` feedback).
3. **Dashboard Module:** `incidents.api.js`, `demo.api.js`, `useDebounce`, `DashboardPage` (KPIs, demo seeder, debounced filters, `AbortController`, pagination, `IncidentModal`). *(Part of **Code0 Task 4** — verify filter race conditions & offline retry banner.)*
4. **Incident Triage Workspace:** `IncidentDetailPage`, `RunbookChecklist`, `TimelineFeed`, root cause & follow-ups panel, `PostmortemModal`.
5. **Interactive SVG Graph:** `BlastRadiusMap.jsx` powering both the Incident Detail blast-radius sidebar and the Services global topology overview. *(Part of **Code0 Task 4** — verify layout for 1–6 nodes, diamond DAGs, and multi-hop edges.)*
6. **Final Polish & Verification:** Verify both Dark & Light modes, test responsive layout at `375px` / `768px` / `1440px`, confirm `npm run build` succeeds cleanly with zero warnings, and capture screenshots for `docs/screenshots/`.
