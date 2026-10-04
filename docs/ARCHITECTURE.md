# P2030 Tracker — Architecture (v3)

Current as of v3.0.0 — 2026-05-27.

## What it is

A single-file mobile PWA (`index.html`) for personal use, tracking deep-work hours and capital allocation against five 2030 life goals. Backed by Firebase Firestore + Auth. v3 layers offline-first (service worker + IndexedDB + write queue) and an AI coaching loop (Gemini, cached) on top of the v2 insights view.

## Stack at a glance

| Layer | Choice | Notes |
|---|---|---|
| UI | `index.html` (~2900 lines) | Vanilla JS module, Tailwind via CDN, hand-rolled SVG for all v2/v3 charts, Chart.js for the v1 yearly trajectory only |
| Auth | Firebase Auth (Google Sign-In) | Project `p-2030-tracker` |
| DB | Cloud Firestore | Path: `users/{uid}/...` — locked to `request.auth.uid == userId` |
| Cache | `sw.js` (app shell) + IndexedDB `p2030-cache` (data) | Both client-side, no extra infra |
| AI | Gemini API (`gemini-2.5-flash-preview`) | Key kept client-side in `localStorage['gemini_api_key']`; every call cached |
| Hosting | Netlify drag-and-drop of `deploy/` folder | No CI; manual deploy |
| Optional MCP server | `mcp-server/` (Node + firebase-admin) | 12 tools for Claude CLI / Desktop / Cowork |

No build step. No `package.json` at repo root. No bundler. CDNs are the dependency surface.

### CDN deps (as of v3 — unchanged from v2)
- `cdn.tailwindcss.com`
- `fonts.googleapis.com` (Lato)
- `cdn.jsdelivr.net/npm/marked`
- `cdn.jsdelivr.net/npm/chart.js` + `chartjs-adapter-date-fns`
- `www.gstatic.com/firebasejs/11.6.1/*`

**v3 added no new CDN deps.**

## Firestore data model

```
users/{uid}/
├── goals/
│   └── goal1..goal5            { title, sprintFocus, order, targetYear,
│                                 weeklyTargetHours, yearlyTargetHours,
│                                 annualHoursTarget? }
│
├── daily_logs/{autoId}
│   ├── type:'activity'         { activity, goalId, duration, timestamp }
│   └── type:'finance'          { activeIncome, portfolioIncome, timestamp, displayDate }
│
├── weekly_snapshots/{YYYY-Www} { isoWeek, generatedAt, weekly, drift,
│                                 freedom, alert, aiRetro? }     ← v2 + v3 aiRetro
│
└── monthly_coaching/{YYYY-MM}  { yearMonth, text, generatedAt, model }   ← NEW in v3
```

Security rules (unchanged across v1→v2→v3):
```javascript
match /users/{userId}/{document=**} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}
```
The wildcard covers every subcollection — no rule changes needed for `weekly_snapshots/` or `monthly_coaching/`.

### `annualHoursTarget` vs `yearlyTargetHours`

v2 introduced `annualHoursTarget` for the Drift From Target card. The existing Goals Setup UI writes `yearlyTargetHours`. To avoid a competing-field problem, both PWA and MCP read with the fallback chain:

```
goal.annualHoursTarget ?? goal.yearlyTargetHours ?? 200
```

v3 carries this over. Consolidation is still a v4 candidate.

## UI layout (v3)

```
header
└── [Tracker] [Insights]                  ← top-level tab nav (v2)

#trackerView   — v1 sections, untouched
   ├── Log Activity / AI Review
   ├── Monthly CFO Check-in
   ├── 2030 Pace · Weekly Scorecard
   ├── Balance of Life · Calendar · Trajectory
   ├── Helicopter View · Recent History
   ├── Data Management
   └── Vision & Quarterly Sprints

#insightsView
   ├── Alert banner (capital-allocation drift)
   ├── Nudge banner (D3 — stuck-goal AI nudge)        ← NEW v3
   ├── Sub-tab nav [ Now | Retro | Patterns | 2030 ]  ← NEW v3
   │
   ├── #insightsSubNow
   │     ├── Weekly Insights        (v2)
   │     ├── Drift From Target      (v2)
   │     ├── Sprint Progress        (A3 — NEW v3)
   │     └── Freedom Ratio          (v2)
   │
   ├── #insightsSubRetro
   │     ├── AI Weekly Retro        (D1 — NEW v3)
   │     ├── AI Monthly Coaching    (D2 — NEW v3)
   │     └── Monthly Retro          (A1 — NEW v3, deterministic)
   │
   ├── #insightsSubPatterns
   │     ├── Goal Correlation       (A2 — NEW v3)
   │     └── Day-of-Week Pattern    (A5 — NEW v3)
   │
   ├── #insightsSub2030
   │     └── Trajectory to 2030     (A4 — NEW v3)
   │
   ├── AI Coaching Settings (collapsible)  (D4 — NEW v3)
   ├── Export & Chief Hand-off            (v2)
   └── Snapshot status + sync indicator
```

## v3 data-flow diagrams

### Read path (with v3 warm-boot)

```
[DOMContentLoaded]
     │
     ▼
applyAiTogglesToUI()              ← from localStorage
     │
     ▼
warmBootFromIDB()                 ← rehydrate goals + daily_logs from IDB
     │ (paint immediately if cache hit)
     ▼
updateQueueBadge()                ← read queue, show "N queued · offline"
     │
     ▼
initFirebase()
     │
     ▼
onAuthStateChanged
     │  user → attachListeners()
     ▼
onSnapshot(goals)                 → render*  + cacheGoalsToIDB()
onSnapshot(daily_logs)            → render*  + cacheLogsToIDB() + drainQueue()
     │
     ▼
registerServiceWorker()           → if waiting SW → showUpdateBanner()
```

### Write path (offline-tolerant)

```
[user submits logActivity / logFinance]
     │
     ▼
addDocWithOfflineQueue(coll, path, data)
     │
     ├── navigator.onLine === false ──► queueWrite(path, data)  ────► IDB.queue
     │                                                                    │
     ├── addDoc(coll, data) throws "unavailable" / network ─────────────┤
     │                                                                    │
     └── addDoc succeeds ────────────────────────────────────────► Firestore
                                                                          │
                                                                          ▼
                                                                onSnapshot fires
                                                                          │
[online event] ────────► drainQueue() ────────────────────────────────────┘
                              │  rehydrateForFirestore({_ts,iso} → Timestamp)
                              ▼
                          addDoc(...) for each queued item
                              │
                              ▼
                          setSyncStatus("synced N ✓")
```

### Weekly snapshot lifecycle (no cron — unchanged from v2)

```
user opens Insights tab
     ▼
ensureWeeklySnapshot()
     ▼
read users/{uid}/weekly_snapshots/{ISO-week}
     │
     ├── exists → no-op
     │
     └── missing → compute (weekly + drift + freedom + alert)
                     ▼
                   setDoc(..., payload)
```

## Service worker lifecycle

```
First install (no prior SW):
   install ─► cache add APP_SHELL (best-effort, skips failing entries)
   activate ─► claim() ─► postMessage SW_ACTIVATED
   page: ignores SW_ACTIVATED on first install (no banner)

Deploy bumps APP_VERSION (sw.js) + <meta app-version> (index.html):
   page loads ─► reg.update() fires ─► new SW installs in background
   page: reg.updatefound + statechange='installed' + controller exists
         ─► showUpdateBanner()
   user clicks Refresh ─► postMessage SKIP_WAITING ─► SW activates
                       ─► controllerchange ─► location.reload()

Fetch strategy:
   firebase / firestore / auth / gemini   → passthrough (never cached)
   everything else (app shell, CDN, fonts) → cache-first with background refresh
   offline navigate fallback              → cached index.html
```

## MCP server topology

```
[ Claude CLI / Desktop / Cowork session ]
              │ stdio JSON-RPC
              ▼
  mcp-server/src/index.js  (12 tools)
              │
              ▼
  mcp-server/src/firestore.js  (firebase-admin)
              │
              ▼
       Firestore p-2030-tracker
              │
              ▼
       users/{uid}/...

Tools:
  v1:  list_goals, log_activity, log_finance, query_logs, get_summary, export_data
  v3:  get_recent_activity, get_goal_status, get_weekly_snapshot,
       list_weekly_snapshots, get_freedom_ratio_trend, chief_export

PWA <─X─ mcp-server   ← PWA never talks to MCP server. They share Firestore.

Tests: mcp-server/tests/run.js
  L1: spawn → JSON-RPC → assert tool surface
  L2: read-only against real Firestore (skips if no service-account key)
  L3: pure-logic regressions (isoWeekKey, annualTarget fallback)
```

## AI coaching cadence

| Feature | Trigger | Cache | Max rate |
|---|---|---|---|
| D1 — Weekly retro | Open Insights → Retro subtab, if current week's snapshot has no `aiRetro` | `weekly_snapshots/{week}.aiRetro` | 1 Gemini call / week |
| D2 — Monthly coaching | First open in a new month, target = previous month | `monthly_coaching/{YYYY-MM}` | 1 call / month |
| D3 — Stuck-goal nudge | Insights open, any goal `>10d dark`, 7d cooldown per goal | `localStorage['p2030_ai_nudge_cache']` | 1 call / goal / week |
| Regenerate buttons | User-driven (Retro subtab) | Nulls cache field, re-runs | unbounded but user-gated |

Toggles backed by `localStorage['p2030_ai_toggles']` (D4). Defaults all-on. Each AI flow checks its toggle before doing anything; no key set → silent skip with placeholder message.

All Gemini calls go through `callGemini(prompt, opts)` which returns `{ ok, reason, text }`. `reason` enum: `no_key | http_NNN | no_text | network`. No call is allowed to throw past this wrapper.

## Sync conflict resolution

The PWA is single-user, so concurrent writes only happen across Paolo's own devices. Conflicts are limited and resolved with simple rules:

| Conflict | Resolution |
|---|---|
| Activity log queued offline on device A, simultaneously written online on device B | Both land in `daily_logs/{autoId}` as separate docs. Duplicates are visible in Recent History; Paolo can delete one via the trash button. No automatic dedup — risk of false-match is too high (legitimate "2 hours of work twice on the same day" is plausible). |
| `weekly_snapshots/{week}` write race (two devices open Insights at the same time) | Last write wins. Snapshot data is computed identically on both sides, so the race is harmless except for `aiRetro` — see next row. |
| `aiRetro` on snapshot — both devices generate independently | Last write wins. Cost: 2 Gemini calls instead of 1 that week. Acceptable. |
| `monthly_coaching/{YYYY-MM}` race | Same as `aiRetro` — last write wins. Both devices skip on subsequent month opens (cache hit). |
| Offline queue on device A, same activity logged online on device B | Same as row 1 — both land as separate docs. |
| IDB cache stale on warm-boot | onSnapshot fires immediately after init, replaces the cache. Visible to user as cards flicker from stale → fresh within ~1s. |

Multi-UID note: Paolo's account has 6 Firebase UIDs across devices. Snapshots and coaching docs only land under the actively-signed-in UID. Cross-UID replication is a manual operation (see RUNBOOK.md procedure 10).

## Smoke + perf budget

Four test pages, all browser-only, run via `python3 -m http.server` (see `DEPLOY.md` step 1):

| Page | Assertions | Purpose |
|---|---|---|
| `tests/smoke.html` | 29 | Markup + window-fn surface for v1/v2/v3 |
| `tests/svg_snapshots.html` | 10 | Chart shape via `window._p2030Test` fixture |
| `tests/verify_rules.html` | 5 | Firestore REST → 401/403 on unauth ops (security floor) |
| `tests/perf.html` | 3 | TTFP ≤2s, insights render ≤1s, fixture render ≤1.5s |

Total: **47 assertions**, all green at v3.0.0 commit.

## What to ignore

- `mcp-server/service-account-key.json` — gitignored; never commit.
- `.claude/settings.local.json` — gitignored; personal allow-list.
- `mcp-server/node_modules/` — gitignored.
- The PWA does not talk to `mcp-server/` at runtime; they share Firestore.

## Deploy artifact

`deploy/` is what gets dragged onto Netlify. It must contain `index.html` AND `sw.js` (SW must live at the site root to control the whole origin). After any change to either, run `cp index.html deploy/index.html && cp sw.js deploy/sw.js`. See `DEPLOY.md`.
