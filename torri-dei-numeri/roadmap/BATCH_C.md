# Batch C — Mondo 7 e il Mega-Boss

You are continuing **Le Torri dei Numeri** in `torri-dei-numeri/`. Batches A (v1.1: Tesla, Lanciafiamme, Zeppelin,
team picker) and B (v1.2: Caserma with cavalieri/astronauti) should already be done. Check `CHANGELOG.md`.
If they're missing, stop and tell the user.

## Before you start
1. Read `CLAUDE.md`, `CHANGELOG.md` and the "Notes from batch B" section at the end of this file.
2. `cd torri-dei-numeri && npm install && npm test` green; baseline sim.
3. Plan first, small commits.

## Feature: Mondo 7, "Castello tra le Nuvole" (the finale)
- **Questions: a mix of all six previous topics** (tabelline using his chosen tables, moltiplicazioni, numeri grandi,
  frazioni, frazioni visive, problemi). Rotate the topics so he doesn't get three of the same in a row, and keep the
  "↻ ripasso" and weak-tabelline logic working. Stats go to each question's own topic for the "Per papà" page.
- New theme `t-nuvole`: sky-blue ground with soft cloud patches, a rainbow or cloud-brick path, floating islands and
  hot-air balloons as decorations. The castle at the end is a golden castle. New path shape, 8 spots, validated by
  `tests/maps.mjs`.
- Unlocked by winning Mondo 6. Card in the Mondi grid: the 7th card should look like a special finale
  (e.g. full width with a gold border).
- Waves use everything: normal balloons, zeppelins, a regular boss at wave 5.
- **Wave 10: the Mega-Boss** ("Il Re dei Mostriciattoli"): huge (bigger than bosses), crown and cape, slow.
  - Health bar at the top of the map with its name.
  - **Phases**: at 66% and 33% health it releases zeppelins, and when popped it bursts into a shower of balloons
    and confetti.
  - Big intro banner with fanfare before wave 10 ("Arriva il Re dei Mostriciattoli!").
  - If it reaches the castle it costs 5 hearts (gentle: never instant game over).
  - Riprova works as usual (wave-start snapshot, +2 preparation answers per retry), so he can always get through.
- Winning Mondo 7: a special celebration screen ("Campione delle Torri!") with his name, the medals of all 7 mondi
  and lots of confetti. Shown on screen only (no downloads or printing in the artifact).

## Save, trophies, economy
- The save currently clamps `unlocked` to 6 and trophies check mondi 1–6. Extend to 7 everywhere (`migrate()`,
  `BADGES`, medal grid in Trofei, "Giramondo"/"Tutto oro" texts). Add a trophy "Re dei Mostriciattoli" (beat the mega-boss).
  Add a migration scenario in `tests/play.mjs` (old save with `unlocked: 6`).
- Bolts: bigger first-win bonus for Mondo 7.

## Balance and tests
- Sim: add Mondo 7 with typical ownership "all towers". Target: at 90%/6 s wins ~55–65% first try; the mega-boss
  wave shouldn't be the only place he ever loses (check "dove si perde"). Keep all earlier targets.
- Unit tests: mixed generator covers all 6 topics over 600 questions with no topic three times in a row;
  mega-boss phase spawns happen once each; leak cost 5.
- Play test: unlock Mondo 7, play into a wave, screenshot `phone-mondo7`; force wave 10 and screenshot the mega-boss
  with its health bar (`phone-megaboss`); force a win and screenshot the "Campione delle Torri" screen.

## Finish
1. `npm test` green, sim numbers in the final message.
2. CHANGELOG "v1.3" in Italian for Paolo; update CLAUDE.md and README.md (7 mondi table).
3. Republish to the same artifact `https://claude.ai/artifact/9h4aVGBHYbYwzLDcffv535` (read it first, then publish with `url`).
4. Commit and push.

## Notes from batch B
Batch B shipped as v1.2 (see `CHANGELOG.md` and `CLAUDE.md` → "Caserma"). Things that matter for Mondo 7 and the Mega-Boss:

**Branches**: batch A lives on `claude/sharp-edison-3xj9x3` (on top of `claude/hopeful-hamilton-lxrr8r`); batch B was built on
top of batch A on `claude/funny-cannon-wst27f`. If `torri-dei-numeri/` or v1.2 is missing on your branch, merge from there.

**Rules (`40-rules.js`)**
- Tower kinds now: `bullet`, `lob`, `magic`, `chain`, `flame`, `units` (Caserma). The tower loop in `step()` sends `units` to
  `unitsTick()` *before* the `findTarget()` path; `advance()` also calls `walkUnits()` in `build`/`cleared` phases
  (soldiers walk, no attacks). Keep that early branch if you add new kinds.
- `C.TOWER_ORDER` is now `[cannone, catapulta, mago, fiamma, tesla, caserma]` (6 towers; team still `TEAM_MAX` = 4).
- `rallyPoint(mp, spot, range)` caches on `mp.rally` (the cached map object from `getMap`). It needs the path to have an
  on-screen point (margin 8) within the range; otherwise it falls back to the nearest on-screen path point.
  **For the new Mondo 7 map, check that every spot has a sensible rally** (the unit test "rally sul percorso…" loops
  `m = 1..6`: extend it to 7).
- Units hit the **nearest** enemy within `C.LOOKS[look].reach + bulk(e)` (knights 19, astronauts 45) with instant `damage()`.
  For the Mega-Boss, give it a larger `bulk()` (boss is 18) or knights will only reach it at its centre. `bulk()` is also
  used by Tesla jumps and tower ranges.
- Units never die and are not saved (`persistentPart` keeps spot/type/level only); after Riprova/Continua they walk out
  of the door again. `s.look` comes from `newRun(m, { look })` = `SAVE.caserma`, not from the snapshot.
- Events: `strike` {spot, i, look, x, y, face, tx, ty, id}, `unitOut` {spot, i}.

**Save**
- `SAVE_VERSION` is 3 (`caserma: 'cavalieri' | 'astronauti'`). For `unlocked: 7` bump to 4 and add a `(raw.v || 0) < 4`
  block plus a migration scenario (templates in `tests/play.mjs` → "migrazioni": "save v1.1 senza aspetto della Caserma").
  Remember `migrate()` still clamps `unlocked` to 1..6 and medals to mondi 1..6.

**UI / tests**
- Garage cards now have `data-id` (`#garage .item[data-id="tesla"] .btn`): no more positional `nth=` in play tests.
  The look toggle is `#caserma-looks .look-btn[data-look=…]`.
- `.team` is 3 columns under 620 px, 6 above. With 7 mondi nothing changes there.
- Test API: `live()` now also has `units` (soldier nodes) and `strikes` (sword arcs + ray beams on screen).
- Play test waits up to ~40 s for enemies to reach the rally point (it's the furthest point in range, so they get there late).

**Balance (sim, 400 games/row)**
- Typical rows unchanged from v1.1: Mondo 1 80%/6s 100% wins, median 0 hearts lost; Mondo 6 90%/6s 65%.
- "Con tutte le torri" now has three rows (`ALL_TEAMS` in `tests/sim.mjs`): cannone+catapulta+fiamma+tesla 78%,
  catapulta+fiamma+tesla+caserma 66% (cavalieri) / 63% (astronauti). The target check uses the best row.
- Caserma alone (`SIM_TEAM=caserma`, `SIM_LOOK=astronauti`) at Mondo 6 90%: ~75% both looks; at 80%: knights ~48%, astronauts ~24%.
- The look balance is sensitive: knights `reach 19 / dmg ×1.3`, astronauts `reach 45 / dmg ×0.78`. Moving reach by 1–2 swings
  the 90% row by ~20 points. Re-check both looks with the sim if you touch `bulk()`, enemy speed or the Caserma levels.
- For Mondo 7 "all towers", the typical owner probably has the Caserma: add it to the Mondo 7 ownership and run both looks.
- No skins for Lanciafiamme/Tesla/Caserma yet.

## Done (v1.3)
Batch C shipped as v1.3 (see `CHANGELOG.md` and `CLAUDE.md` → "Mondo 7" and "Re dei Mostriciattoli").
Open points for a future batch:
- Mondo 7 retuned for the Caserma team (catapulta+fiamma+tesla+caserma): 70% at 90%/6 s (knights; 63% astronauts).
  The cause was never the Caserma but the Tesla; Tesla-heavy teams (fiamma+tesla+caserma) are still >90%, the older
  cannone+catapulta+fiamma+tesla team is 36%. A Tesla rework is the open lever (see CLAUDE.md → Bilanciamento).
- The Re's Zeppelins come out of the cave, not out of the Re: released next to him they leaked straight into the castle.
- No skins yet for Lanciafiamme, Tesla, Caserma.
