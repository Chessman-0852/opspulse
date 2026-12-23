# Running Code0 (`frigga.code0`) on OpsPulse (`run.md`)

Use this guide to run **3–5 genuine, verifiable activities** inside VS Code with the required **Code0 extension** (`frigga.code0`) and log them honestly in [opspulse/README.md](opspulse/README.md).

> **Important:** The Frigga Cloud Labs assessment awards **15%** for AI tool usage and requires you to independently verify and understand every output. Only log tasks you actually ran yourself!

---

## 1. Install & Open Code0 in VS Code

1. Open **VS Code**.
2. Open the **`opspulse`** folder specifically: `File → Open Folder → c:\Users\samik\Desktop\Project1\mern-crash-course\opspulse`.
3. Press `Ctrl+Shift+X` (Extensions) and search for **`Code0`** (`frigga.code0`).
   - Or open directly: `https://marketplace.visualstudio.com/items?itemName=frigga.code0`
4. Click **Install** and complete sign-in if prompted.
5. Open the Code0 sidebar panel from the Activity Bar.

---

## 2. Five Real Code0 Tasks to Run & Verify

Run these directly in Code0 one at a time. After each task, run the independent verification command in VS Code's PowerShell terminal (`Ctrl+~`) and record what you actually checked, changed, or rejected.

### Task 1 — Review `detectCycle` DFS & Edge-Case Coverage
- **Open file:** `server/src/services/topology.service.js`
- **Ask Code0:**
  > *"Review `detectCycle` and `computeBlastRadius` in `server/src/services/topology.service.js`. Explain why starting DFS only from `targetServiceId` works for an acyclic graph, identify any subtle edge cases (like duplicate `dependsOn` IDs, disconnected nodes, or diamond DAGs), and suggest 2 extra unit test cases if any are missing from `server/tests/services.test.js`."*
- **Independently verify (PowerShell):**
  ```powershell
  npm test --prefix server
  ```
  Trace one 3-node cycle (`Auth → Checkout → Orders → Auth`) and one diamond DAG (`A ← B, A ← C, B ← D, C ← D`) by hand on paper.

---

### Task 2 — Audit MongoDB Indexes & Verify `IXSCAN`
- **Open files:** `server/src/models/service.model.js`, `server/src/models/incident.model.js`, `server/scripts/explain.js`
- **Ask Code0:**
  > *"Review the indexes defined on `Service` and `Incident`. Are `{ dependsOn: 1 }` and `{ service: 1, status: 1 }` optimal for our reverse-lookup delete checks and service filtering? Suggest any improvements or trade-offs regarding write overhead."*
- **Independently verify (PowerShell):**
  ```powershell
  node server/scripts/explain.js
  ```
  Confirm both queries report **`IXSCAN`** (`service_1_status_1` and `dependsOn_1`) with `docsExamined: 1`.

---

### Task 3 — Security & Input-Validation Review on Search + Pagination
- **Open files:** `server/src/validators/incident.validator.js`, `server/src/controllers/incident.controller.js`
- **Ask Code0:**
  > *"Check `listIncidentsQuerySchema` and `listIncidents` for edge cases around regex injection/ReDoS, empty query strings, pagination limits above 100, and route ordering with `/stats`. Are there any inputs that could trigger a 500 error?"*
- **Independently verify (PowerShell):**
  ```powershell
  npm test --prefix server
  # Optional live checks while server is running:
  curl.exe -s "http://localhost:5000/api/incidents?limit=101"
  curl.exe -s "http://localhost:5000/api/incidents?q=%5Bprod%5D"
  ```
  Confirm `limit=101` returns `400 VALIDATION_ERROR` and `[prod]` returns `200`.

---

### Task 4 — Review `BlastRadiusMap.jsx` SVG Edge Math & `DashboardPage.jsx` Race-Condition Handling
- **Open files:** `client/src/components/BlastRadiusMap.jsx`, `client/src/pages/DashboardPage.jsx`
- **Ask Code0:**
  > *"Review `BlastRadiusMap.jsx` for layout bugs when rendering 1 node, a wide fan-out (4+ dependents at hop 1), or a long service name. Also verify how `DashboardPage.jsx` handles rapid filter changes via `AbortController` and `demoSeedEnabled: false`."*
- **Independently verify:**
  - Open `http://localhost:5173/services` and hover nodes at different layers.
  - Temporarily stop the backend (`Ctrl+C`), click **Retry** on the dashboard error banner, then restart and verify recovery.
  - Run:
    ```powershell
    npm run build --prefix client
    ```

---

### Task 5 — Review Markdown Postmortem Generator & `.env.example`
- **Open files:** `server/src/controllers/incident.controller.js` (`getPostmortem`), `client/src/components/PostmortemModal.jsx`, `.env.example`
- **Ask Code0:**
  > *"Review `getPostmortem` and `PostmortemModal.jsx` for formatting edge cases (missing `rootCause`, empty checklist, ongoing incident with `resolvedAt: null`, or long titles in the filename slug) and double-check that `.env.example` covers every environment variable read in `server/src/config/env.js`."*
- **Independently verify:**
  - Open a P1 incident in the browser → click **Export .md** → compare **Preview** vs. **Raw Markdown** → download the `.md` file and inspect it in VS Code.

---

## 3. Log Your Completed Tasks in `opspulse/README.md`

Replace the placeholder entries under **`## AI Development Experience (Code0)`** in `opspulse/README.md` with your real notes using this exact 5-field format:

```markdown
### Task 1: <Short Title>
- **What I asked Code0:** <summary of your prompt>
- **What it produced:** <key suggestions, review findings, or code snippets>
- **What I changed or rejected and why:** <what you kept, edited, or skipped — e.g., "kept X, rejected Y because...">
- **How I verified it:** <exact command / manual check you ran>
- **Outcome:** <passing test count / confirmed behavior / commit hash>
```

*(Once filled in, commit and push your updated `README.md` — see [steps.md](steps.md).)*
