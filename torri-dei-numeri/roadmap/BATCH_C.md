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
_(The batch B session fills this in before finishing.)_
