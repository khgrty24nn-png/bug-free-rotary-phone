# Changelog

All notable changes to the P2030 Tracker PWA. Format follows [Keep a Changelog](https://keepachangelog.com/). Versions are tagged by deploy date.

---

## 3.1.0 — 2026-10-04

### Added
- **Log tab (new default).** Mobile-first logging:
  - *Rapido*: one tap on a tile writes the log for Oggi / Ieri / Altro giorno; the toast offers −30 / +30 / Annulla on the doc just written. Filippo's tiles sit in a 2-column grid with this week's hours vs the weekly target on top.
  - *Ricorrenti*: pick a schema (Axyon working days, pickup Mon+Fri, alternate weekends, CEP Monday), edit any field before writing (text, goal, minutes, weekdays, every 1/2 weeks, holidays), preview every date, untick the ones to skip, then write them in one batch. Dates that already hold the same log are skipped. "Annulla tutto" deletes the whole batch.
  - Tiles and schemas are editable in the app and stored in `users/{uid}/settings/quicklog`.
- `manifest.webmanifest`, home-screen icons and iOS `apple-mobile-web-app-*` meta: the home-screen icon now opens as a standalone app.
- `_headers` (Netlify): `Cache-Control: no-cache` on `/`, `index.html`, `sw.js`, the manifest.
- `sync-deploy.sh`: copies every file Netlify needs into `deploy/`.
- `tools/merge-uids.mjs`: temporary one-off to consolidate all UIDs into the Google account's UID (dry run by default, backup first, sequential, never deletes).

### Changed
- **Service worker:** the page and manifest are network-first (cached copy only offline). Before, `index.html` was cache-first, so every open showed the previous deploy. CDN libraries and fonts stay cache-first.
- The page checks for a new service worker every time the app returns to the foreground, and applies a waiting update automatically at launch (the banner still appears for an update found mid-session).
- **Sign-in restricted to `paolo.demeo@gmail.com`.** Anonymous sessions and other Google accounts are signed out with a message; the Google picker is pre-filled with that account. This stops new UIDs from appearing.
- App version `3.0.0` → `3.1.0` (`<meta name="app-version">` and `APP_VERSION` in `sw.js`).

### Removed
- Gemini AI weekly retro (D1), monthly coaching (D2), stuck-goal nudge (D3) and their settings panel (D4). Existing `weekly_snapshots.aiRetro` and `monthly_coaching` docs are kept and still exported. The v1 "AI Review" button still uses Gemini.

---

## 3.0.0 — 2026-05-27

### Added
- **Insights sub-tab navigation.** Insights view split into sub-tabs to host the v3 analytics cards alongside the v2 four.
- **Five new analytics cards:**
  - Monthly Retro (current + 6 prior months, deterministic narratives)
  - Goal-Correlation Heatmap (5×5 SVG, 90-day window)
  - Sprint Progress tracker (per-goal qSprint card)
  - Trajectory-to-2030 projection (multi-line SVG with target lines)
  - Day-of-Week Pattern (90-day bar chart)
- **Offline-first PWA.** `sw.js` service worker + register, IndexedDB cache mirror of Firestore reads for warm boot, offline write queue with sync-status indicator, and an update banner on new shell.
- **AI coaching loop (Gemini).** Weekly retro narrative cached on snapshot, monthly coaching prompt, stuck-goal nudge (>10d dark, 7d cooldown), plus an AI Coaching Settings panel with per-feature toggles.
- **6 new MCP tools** in `mcp-server/`: `get_recent_activity`, `get_goal_status`, `get_weekly_snapshot`, `list_weekly_snapshots`, `get_freedom_ratio_trend`, `chief_export`.
- **MCP test harness** (`mcp-server/tests/run.js`) and `mcp-server/README.md`.
- **Three new test pages:** `tests/svg_snapshots.html` (baseline strings for new SVG cards), `tests/verify_rules.html` (security regression check), `tests/perf.html` (TTFP 2s / insights render 1s / fetch-to-render 1.5s budgets).
- **Test hook** `window._p2030Test` exposing internals for the expanded smoke harness.
- `CHANGELOG.md` and `RUNBOOK.md`.

### Changed
- App version bumped `2.0.0` → `3.0.0` (`<meta name="app-version">`).
- Insights view restructured around sub-tab nav (vs. flat scroll in v2).
- Smoke harness expanded from **10 to 29 assertions**, grouped by workstream.

### Fixed
- `getFreedomRatioTrend` no longer requires a Firestore composite index; rewritten as a single-field `where` plus in-memory filter.

### Migration notes
Additive only — no Firestore rule changes, no data migration.
- New collection: `users/{uid}/monthly_coaching/{YYYY-MM}` (D2 cache).
- Optional new field on `weekly_snapshots`: `aiRetro` (D1 cache).
- New localStorage keys: `p2030_ai_toggles`, `p2030_ai_nudge_cache`.
- Existing `weekly_snapshots/` and `goals/` documents are read with the same shape as v2.

**Stack:** unchanged — vanilla JS + Tailwind/CDN + Firebase + Gemini + Netlify drag-deploy; service worker added at root scope.

---

## 2.0.0 — 2026-05-26

### Added
- **Insights view** with four cards:
  - Weekly Insights (7d vs prior 7d, top + neglected goal)
  - Drift From Target (per-goal YTD vs linear pace, 🟢🟡🔴)
  - Freedom-Ratio Trajectory (12-month inline-SVG sparkline, 50% target line)
  - Capital-Allocation Drift alert (conditional banner)
- **No-cron weekly snapshots.** Opening the Insights tab computes and writes `users/{uid}/weekly_snapshots/{YYYY-Www}` if missing; idempotent thereafter.
- **JSON export** of insights data with a Markdown summary auto-copied to clipboard ("Copy to Chief").
- **Smoke test harness** (`tests/smoke.html`) — 10 assertions against the unauthenticated render and Insights DOM structure.
- **Docs:** `ARCHITECTURE.md`, `DEPLOY.md` (6-step pre-deploy checklist), `TASKS.md`, `RUN_SUMMARY.md`, plus a clean-Markdown rewrite of `P2030_Project_State.md` (was RTF).
- Minimal 2-button tab nav (Tracker | Insights) wrapping the existing v1 sections in `#trackerView`.

### Changed
- App version bumped `1.0.0` → `2.0.0`.
- Deploy artifact convention formalized: only `deploy/` ships; root `index.html` is copied into `deploy/index.html` per `DEPLOY.md` step 6.

### Migration notes
- Reads `goal.annualHoursTarget ?? goal.yearlyTargetHours ?? 200`; Goals Setup UI still writes `yearlyTargetHours`. No backfill needed.
- `weekly_snapshots/` subcollection covered by the existing `{document=**}` wildcard rule — no Firestore rule change.
- No new CDN deps; no new API keys.

**Files touched:** `index.html` (+509 lines), `deploy/index.html` synced, `tests/smoke.html`, `tests/screenshot-helper.html`, `deploy/screenshots/v2/insights-mobile.png`.

---

## 1.0.0 — 2026-03-29

Initial single-file mobile PWA. Tracks deep-work hours and capital allocation against five 2030 life goals: goals/quarterly-sprints setup, activity logging with duration, calendar view, balance-of-life pie chart, AI managerial review via Gemini, CSV/JSON export, Firebase Auth (Google Sign-In) + Firestore persistence under `users/{uid}/...`. Hosted via Netlify drag-and-drop; no build step.

**Stack:** vanilla JS, Tailwind CDN, Chart.js, hand-rolled SVG, Firebase 11.6.1, Gemini API (key in `localStorage`).
