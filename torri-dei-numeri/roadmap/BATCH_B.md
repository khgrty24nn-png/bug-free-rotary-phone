# Batch B — Caserma: cavalieri e astronauti

You are continuing **Le Torri dei Numeri** in `torri-dei-numeri/`. Batch A (Tesla, Lanciafiamme, Zeppelin,
team picker) should already be done. Check `CHANGELOG.md` for v1.1. If it's missing, stop and tell the user.

## Before you start
1. Read `CLAUDE.md`, `CHANGELOG.md` and the "Notes from batch A" section at the end of this file (added by the previous session).
2. `cd torri-dei-numeri && npm install && npm test` green; baseline `SIM_QUICK=1 node tests/sim.mjs 200`.
3. Plan first, small commits.

## Feature: Caserma (a tower that sends out little soldiers)
- New tower type **Caserma** (barracks). It doesn't shoot: it sends **units** that walk onto the path and attack.
- **Two looks, chosen by Filippo in the Garage** (decided with him):
  - **Cavalieri**: knights with helmet, shield and sword; melee (short reach), slightly more damage.
  - **Astronauti**: astronauts with round helmet and backpack; ray gun, longer reach, slightly less damage.
  Buying the Caserma unlocks both looks. In the Garage show a clear toggle (two big buttons with the two
  sprites) to pick which one he uses. The look is gameplay-relevant (melee vs ranged), so mention that in its
  description ("I cavalieri colpiscono forte da vicino, gli astronauti sparano da lontano"). Save the choice.
- Units per level: 2 / 3 / 3 (level 3 makes them stronger and faster).
- Behaviour (keep it simple and deterministic, inside the pure rules file):
  - Each Caserma has a **rally point**: the point on the path within its range that is furthest along the path.
  - Units walk from the tower to the rally point and stand there (small spread so they don't overlap).
  - They attack the nearest enemy within their reach. Knights swing (short arc effect), astronauts fire a short
    beam (reuse the projectile/line pools).
  - Units **do not block** balloons and **never die**. That's a gentle-game rule: nothing sad happens to
    Filippo's soldiers. If you want contact feedback, a balloon passing through makes the unit bounce, nothing more.
  - When the Caserma is upgraded, a new unit runs out of the tower door.
- Sprites: small (~10–12 units tall) but readable at 400 px. Walking animation (alternating legs) and an idle bob,
  both off under reduced motion.
- Price around 180 bulloni. It goes in the team picker like any other tower.

## Balance and tests
- Units are new damage; re-run the sim including a Caserma in the "con tutte le torri" row. Keep the existing targets
  (Mondo 1 at 80%/6 s ≥95% wins, ≤3 hearts median; Mondo 6 at 90%/6 s ~60–70% first try; with all towers ≤ ~90%).
- Unit tests: units reach the rally point; rally point is within range and on the path; knights only hit within
  melee reach, astronauts within their range; units never disappear.
- Play test: buy the Caserma, switch the look in the Garage, play a wave with each look, screenshot
  `phone-cavalieri` and `phone-astronauti`; save migration scenario for a save without the new look field.

## Finish
1. `npm test` green, sim numbers in the final message.
2. CHANGELOG "v1.2" in Italian for Paolo; update CLAUDE.md.
3. Republish to the same artifact `https://claude.ai/artifact/9h4aVGBHYbYwzLDcffv535` (read it first, then publish with `url`).
4. **Update `roadmap/BATCH_C.md`** with anything the next session needs to know. Commit and push.

## Notes from batch A
Batch A shipped as v1.1 (see `CHANGELOG.md` and the updated `CLAUDE.md`). What matters for the Caserma:

**Rules (`40-rules.js`)**
- Tower kinds now: `bullet`, `lob`, `magic` (projectiles, via `fire()`), `chain` (Tesla, `zapChain()`), `flame`
  (Lanciafiamme, `flameTick()` + exported `inCone()`). The tower loop in `step()` dispatches on `def.kind`; add a
  `units` kind there. Towers are keyed by id in `C.TOWERS` and listed in `C.TOWER_ORDER` (that order = chip order,
  team order, shop migration filter). Add `caserma` to both; `migrate()` keeps any id in `TOWER_ORDER`.
- `findTarget()` skips off-screen enemies (`onScreen()`) and uses `bulk(e)` (extra radius: boss 18, zeppelin 10).
  Use `bulk` for unit reach too, or knights will never touch a boss.
- `damage(s, e, dmg, ev, { burn })` is the only way to hurt an enemy. Zeppelin kids are created inside `damage()` and
  parked in `s.born`; `cleanup()` merges them into `s.enemies` at the end of `step()`/`strikeAll()`. So a loop over
  `s.enemies` never sees kids born in the same tick (good for units too). `s.born` is reset in `beginWave`/`restore`.
- Enemy flags: `boss`, `zep` (big, rotates, leak cost `e.cost` = 2), `kid` (zeppelin child). Leak events carry `cost`.
- Rally point helper does not exist yet. `posAt(path, d)` and the path `segs` are there; sample `d` in steps of ~2 and
  keep the furthest point within range (same as `coverage()` does).
- Pure-file rule still holds: no `Math.random`. Unit spread must be deterministic (e.g. index-based offsets).

**Team / save**
- Team picker is `UI.setup` → `renderTeam()` in `85-ui.js`; 5 buttons in a `repeat(5, 1fr)` grid. **A 6th tower
  will not fit at 400 px in one row**: switch `.team` to 3 columns (2 rows) or shrink labels. `TEAM_MAX` stays 4, so
  the in-game chip row (4 chips, label hidden by `.next-tower.many` under 520 px) needs no change.
- `SAVE_VERSION` is 2. For the Cavalieri/Astronauti look, add a field (e.g. `caserma: 'cavalieri'`), bump to 3, add a
  `(raw.v || 0) < 3` block and a scenario in `tests/play.mjs` → "migrazioni" (there's already "save v1.0 senza squadra"
  and "squadra con torre non comprata" as templates).
- Buying a tower auto-adds it to the team if there's room (`UI.buy`). Shop items are positional in the play test
  (`#garage .item >> nth=N`): towers 0–3 (catapulta, mago, fiamma, tesla), perks 4–6, skins 7–11 (occhiali = 10).
  Adding the Caserma to the "Torri nuove" group shifts the perks and skins indexes.

**MapView / art**
- `Art.TESLA_ORB`, `Art.FLAME_NOZZLE(level)` are exported because MapView needs the sprite geometry; do the same for
  unit sprites. Zeppelin nodes aren't pooled (like the boss); normal enemies are.
- Flame particles share `parts` with shards but have their own circle pool (`freeFlames`, cap 120). Reduced motion:
  `live().parts` must stay 0 (tested). Unit walk/bob animations must be off under `REDUCED`.
- Test API (`window.__tdn`): `addEnemy(q)` puts an enemy at the head of the queue (e.g. `{ zep: true, hp: 24, kids: 5,
  kidHp: 3 }`), `seen()` counts events by type (+ `zepPop`), `live()` has `chains` and `flames`, `art` = `Art`.
- `answersClear()` in play.mjs now waits for the panel to unlock (locked answers have `pointer-events:none`, so
  `elementFromPoint` misses them; that caused a flaky failure).

**Balance**
- Sim targets after batch A (400 games/row): Mondo 1 80%/6s 100% wins, 0 hearts lost (median); Mondo 6 90%/6s 65%;
  "con tutte le torri" (cannone, catapulta, fiamma, tesla) Mondo 6 90%/6s 78%.
- Zeppelin knobs: `ZEP_HP_MUL` 2, `ZEP_REPLACE` 5, `ZEP_KID_HP` 0.35. The first try (zeppelins on top of the wave,
  full-HP kids) made Mondo 4–6 unwinnable: kids released late on the path leak in bulk. Keep kids weak.
- Tesla vs bosses was the trap: with low single-target damage, mixed teams leaked both Mondo 1 bosses. Fixed with
  `CHAIN_BIG_MUL` 1.4. Check boss waves (5, 10) whenever you add a crowd-damage tower like the Caserma.
- Postponed / known: "only Tesla" (chosen by hand on every spot) makes Mondo 6 at 90% ~99%. Not fixed; documented in
  `CLAUDE.md`. Add the Caserma to `SIM_ALL` for the "con tutte le torri" row (the team is 4, so it replaces one).
- Useful: `SIM_TEAM=caserma SIM_QUICK=1 SIM_ONLY=1,6 node tests/sim.mjs 150` to probe a single-type team.
- No skins for the new towers yet (shop has gold/pink/night skins for the first three only).
