# P2030 Tracker — Pre-Deploy Checklist

Eight steps. Do all of them, in order, before dragging `deploy/` onto Netlify.

---

## 1. Run all 4 test pages — must all be green

```bash
cd "Projects/2. P2030-Tracker"
python3 -m http.server 8765 &
open "http://localhost:8765/tests/smoke.html"
open "http://localhost:8765/tests/svg_snapshots.html"
open "http://localhost:8765/tests/verify_rules.html"
open "http://localhost:8765/tests/perf.html"
```

Expected:
- `smoke.html` — **29 passed · 0 failed**
- `svg_snapshots.html` — **10 passed · 0 failed**
- `verify_rules.html` — **5 passed · 0 failed**
- `perf.html` — **3 passed · 0 failed**

Any red is a regression — fix before deploying.

Headless one-liner (no browser window) — runs all four sequentially:

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
for p in smoke svg_snapshots verify_rules perf; do
  echo "=== $p ==="
  "$CHROME" --headless=new --disable-gpu --virtual-time-budget=30000 --dump-dom \
    "http://localhost:8765/tests/${p}.html" 2>/dev/null \
    | grep -oE '<div id="status" class="[^"]*">[^<]+</div>'
done
```

MCP server tests (separate, Node):

```bash
cd mcp-server && node tests/run.js
```

Expected: `11 passed · 0 failed · 0 skipped` (with service-account-key.json present).

## 2. Verify Firestore security rules unchanged

In the Firebase console (project `p-2030-tracker`) → Firestore → Rules:

```javascript
match /users/{userId}/{document=**} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}
```

The wildcard `{document=**}` covers `weekly_snapshots/` (v2) and `monthly_coaching/` (v3) automatically. **Do not edit the rules.**

Also: `tests/verify_rules.html` proves unauthenticated 401/403 against every collection — re-run it (step 1) any time you're nervous.

## 3. Confirm no unjustified CDN deps in `index.html`

Allowed CDN origins (v3 baseline, unchanged from v2):

- `cdn.tailwindcss.com`
- `fonts.googleapis.com` / `fonts.gstatic.com`
- `cdn.jsdelivr.net` (marked, chart.js, chartjs-adapter-date-fns)
- `www.gstatic.com/firebasejs/11.6.1`

Quick check:

```bash
grep -oE 'https://[a-zA-Z0-9./-]+' index.html | sort -u
```

Anything new must be justified in `ARCHITECTURE.md` § CDN deps.

## 4. Bump `<meta name="app-version">` in `index.html` AND `APP_VERSION` in `sw.js`

Both must match for the SW update flow to work. Current: `3.0.0`.

```bash
grep 'app-version' index.html
grep "APP_VERSION = '" sw.js
```

Bump before each deploy. Safari's PWA shell aggressively caches; the version bump triggers the SW install→activate cycle and shows the "Refresh to update" banner to active sessions.

## 5. Capture mobile screenshots of `/insights` sub-tabs

`deploy/screenshots/v3/` ships one PNG per sub-tab so the diff between releases is auditable. Regenerate on each release:

```bash
# server from step 1 must still be running on port 8765
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
for sub in now retro patterns h2030; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --window-size=420,2400 --virtual-time-budget=8000 \
    --screenshot="$(pwd)/deploy/screenshots/v3/insights-${sub}.png" \
    "http://localhost:8765/tests/screenshot-helper.html?sub=${sub}"
done
```

Open `deploy/screenshots/v3/insights-now.png` first — the four cards (Weekly Insights, Drift, Sprint Progress, Freedom Ratio) should be visible, the Now sub-tab should be active. Other sub-tabs render in empty-state.

## 6. Sync `deploy/` (index.html AND sw.js) and drag the folder onto Netlify

`deploy/` is the only thing that ships. **Both** files must be present at the deploy root — the SW must live at the site root to control the whole origin.

```bash
cp index.html deploy/index.html
cp sw.js deploy/sw.js
ls deploy/  # expect: index.html  screenshots/  sw.js
open https://app.netlify.com/drop
```

Drag `deploy/` (the folder, not files inside) onto the Drop page.

## 7. Post-deploy verification (on the live URL)

In Safari on iPhone:
- Open the Netlify URL
- Sign in
- Switch to **Insights** → cycle through Now / Retro / Patterns / 2030 sub-tabs
- Hit **Export JSON** → file downloads + toast says "Copied to clipboard"
- Paste into Notes to confirm the markdown summary
- Disconnect Wi-Fi, log an activity → toast says "Offline — queued for sync"
- Reconnect Wi-Fi → toast says "Synced 1 queued write"

In Chrome DevTools (any device):
- Application → Service Workers → confirm the new version is `activated`
- Application → IndexedDB → `p2030-cache` → contains `goals`, `daily_logs`, `weekly_snapshots`, `queue`

If the in-app banner says "🔄 New version available" on a tab opened pre-deploy, click Refresh to apply.

## 8. Re-add PWA home-screen icon if needed

If the icon or version still looks stale on iPhone after step 7:
- Delete the old home-screen icon
- Open the URL in Safari fresh
- Share → Add to Home Screen

Safari aggressively caches PWA shells; the SW update banner usually avoids this, but a delete-and-re-add is the surefire fix.

---

## Stop conditions

- Step 1 fails → fix before continuing.
- Step 2 shows modified rules → do **not** deploy until you understand the change.
- Step 4 forgotten → Safari serves stale shell; users see the old app even after deploy. The v3 SW update banner only fires if `APP_VERSION` actually changed.
- Step 6 forgot `sw.js` → SW from previous deploy persists; offline + update flow breaks silently.

## Rollback

See `RUNBOOK.md` § 4 — Netlify keeps prior deploys; rollback is instant from the Deploys tab.
