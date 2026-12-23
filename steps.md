# OpsPulse — Running & Submitting from VS Code (`steps.md`)

Step-by-step guide for opening, running, testing, verifying, and pushing **OpsPulse** in **VS Code (Windows PowerShell)**.

---

## Step 1 — Open the Project in VS Code

1. Launch **VS Code**.
2. Go to **`File → Open Folder...`** and select:
   ```text
   c:\Users\samik\Desktop\Project1\mern-crash-course\opspulse
   ```
   *(Open `opspulse/` directly — not the parent folder — so Git, terminals, and Code0 scope cleanly to the OpsPulse repo.)*
3. Open a terminal inside VS Code with **`Ctrl + ~`** (make sure it says **PowerShell**).

---

## Step 2 — Check Prerequisites & `.env`

In the VS Code terminal, run:
```powershell
node -v    # Should be v18+ (you have v22.14.0)
npm -v     # You have 10.9.2
git status # Should show branch main, clean tree
```

Check `opspulse/.env` exists (already set up and connected to MongoDB Atlas):
- Required keys: `PORT=5000`, `NODE_ENV=development`, `MONGO_URI=...`, `CLIENT_URL=http://localhost:5173`, `ENABLE_DEMO_SEED=true`.
- *Optional cleanup:* Add `/opspulse` right before `?retryWrites=true` in `MONGO_URI` so collections live in a dedicated `opspulse` database instead of `test` (MongoDB creates it automatically on first write). Remove unused `JWT_SECRET` / `JWT_EXPIRES_IN` lines if still present.
- Never commit `.env` (it is already in `.gitignore`).

---

## Step 3 — Run the App Locally

### Option A — Single Terminal (Recommended)
```powershell
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API Health:** http://localhost:5000/api/health
- Stop anytime with **`Ctrl + C`**.

### Option B — Two Split Terminals
- **Terminal 1 (API):** `npm run dev:server`
- **Terminal 2 (UI):** `npm run dev:client`

### First-Time Smoke Check in Browser
1. Open **http://localhost:5173** (press **`Ctrl + Shift + R`** if cached).
2. Click **Load Demo Topology** (if database is empty) → confirm `5` services and `4` incidents appear.
3. Click **Services** → verify the SVG topology graph and cards render.
4. Click an incident on **Dashboard** → verify Blast-Radius Map, Runbook Checklist, Timeline, and **Export .md**.

---

## Step 4 — Run Tests, Index Explain & Production Check

```powershell
# 1. Automated integration tests (in-memory MongoDB — 23 tests)
npm test

# 2. Verify MongoDB IXSCAN index usage
node server/scripts/explain.js

# 3. Build React production bundle to client/dist/
npm run build
```

*(Optional) Verify production seeder gate (`demoSeedEnabled: false` & `403 DEMO_DISABLED`):*
```powershell
# Terminal 1 (stop npm run dev first so port 5000 is free):
$env:NODE_ENV="production"
$env:ENABLE_DEMO_SEED="false"
node server/src/server.js

# Terminal 2:
Invoke-RestMethod http://localhost:5000/api/health
curl.exe -s -X POST http://localhost:5000/api/demo/seed

# Reset env variables when done:
Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue
Remove-Item Env:ENABLE_DEMO_SEED -ErrorAction SilentlyContinue
```

---

## Step 5 — Finalize Before Pushing to GitHub

1. **Complete Code0 logs:** Follow [run.md](run.md) to run 3–5 real `frigga.code0` tasks in VS Code and paste your notes into `opspulse/README.md`.
2. **Add screenshots:** Save 4 screenshots (`dashboard.png`, `services-topology.png`, `incident-detail.png`, `postmortem-modal.png`) inside `opspulse/docs/screenshots/` and embed them in `opspulse/README.md`:
   ```markdown
   ![Dashboard](docs/screenshots/dashboard.png)
   ![Services Topology](docs/screenshots/services-topology.png)
   ![Incident Detail](docs/screenshots/incident-detail.png)
   ![Postmortem Modal](docs/screenshots/postmortem-modal.png)
   ```
3. **Add your new demo video link:** Record using [video-script.md](video-script.md), upload to Google Drive (*Anyone with the link → Viewer*), and paste the link into `opspulse/README.md`.
4. **Optional draft cleanup:** Delete the 2 older draft docs inside `opspulse/docs/` (`OpsPulse - Antigravity Implementation Plan.md` and `OpsPulse - Technical Documentation.md`, which still have `[PLAN]` tags) so reviewers only see the clean synced `docs/DOCUMENTATION.md`.
5. **Safety check (no `.env` or `node_modules` tracked):**
   ```powershell
   git ls-files | Select-String -Pattern '(^|/)\.env$|node_modules'
   ```
   *(Should print nothing!)*
6. **Commit & Push to GitHub:**
   ```powershell
   git status
   git add .
   git commit -m "docs: add Code0 logs, screenshots, and demo video link"
   git push
   ```
7. **Verify publicly:** Open `https://github.com/Chessman-0852/opspulse` in an **Incognito** window and confirm README, screenshots, code, and video link all work.

---

## Troubleshooting (Windows PowerShell)

| Problem | Fix |
| :--- | :--- |
| **`Product Store` / old app opens on `:5173`** | Another Vite server (e.g., `Shopping_cart`) is holding port `5173`. Run: `Get-NetTCPConnection -LocalPort 5173,5000 -State Listen -ErrorAction SilentlyContinue \| ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }` and restart `npm run dev`. |
| **Edited `.env` but nothing changed** | `nodemon` doesn't reload `.env` edits — stop (`Ctrl+C`) and re-run `npm run dev`. |
| **Browser shows stale UI or error** | Hard refresh with **`Ctrl + Shift + R`**. |
| **`Missing MONGO_URI` on startup** | Ensure `.env` is inside `opspulse/.env` (copy from `.env.example`). |
| **`git push` asks for auth** | Sign in through the Windows Git Credential Manager / VS Code GitHub popup. |
| **Accidentally committed `.env`** | Do **not** ignore it — rotate your Atlas DB password immediately, remove `.env` from Git tracking (`git rm --cached .env`), and clean history before submitting. |
