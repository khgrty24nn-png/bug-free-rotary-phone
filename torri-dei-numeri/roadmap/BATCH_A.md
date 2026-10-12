# Batch A — Tesla, Lanciafiamme, Zeppelin, "La tua squadra"

You are continuing **Le Torri dei Numeri**, a math tower-defense game for Filippo (8, 3ª elementare),
in `torri-dei-numeri/`. v1.0 is done and Filippo liked it. This batch adds the first wave of features
he asked for with his dad Paolo. Batches B and C follow in `roadmap/BATCH_B.md` and `roadmap/BATCH_C.md`.

## Before you start

1. Read `torri-dei-numeri/CLAUDE.md` (structure, design rules from Filippo's feedback, balance method, save rules)
   and `CHANGELOG.md`. Every rule there still holds: no question timers, mistakes cost nothing, towers never stop
   firing, answer buttons never covered or shifted, 48 px tap targets, works at 400 px, reduced motion, single IIFE,
   pure rules file with no DOM, save key `torri-dei-numeri-v1`.
2. `cd torri-dei-numeri && npm install && npm test` must be green before you change anything.
3. Run a baseline sim and keep the numbers: `SIM_QUICK=1 node tests/sim.mjs 200` (runs in background; the full
   `npm run sim` takes 10–15 min, run per-mondo in parallel with `SIM_ONLY=n`).
4. Plan first, then implement in small steps with a commit after each working step.

## Features

### 1. Torre Tesla (the "hits 5 at once" tower — Filippo picked Tesla)
- Fires a lightning bolt at the first enemy in range (same "furthest along the path" rule), which then **chains to
  up to 4 more enemies** (5 total), each within ~60 units of the previous one, never the same enemy twice.
- Instant hit (no travel time), drawn as a jagged bright-blue/white polyline through all the links that fades in ~0.15 s.
- 3 levels: chains to 5 at every level; levels raise damage and fire rate (and slightly the chain distance).
  Visual: a coil tower with a glowing orb on top; pips under it like the other towers.
- **Expensive**: around 220 bulloni in the Garage. It is the endgame tower; make sure it doesn't trivialize mondi.

### 2. Lanciafiamme (flamethrower)
- Short range (~60–72 units), aims at the first enemy like the others, and burns **every enemy inside a cone**
  (~60°) in front of it with damage ticks (e.g. every 0.2 s) while it has a target.
- Distinct role from Tesla: short range, strongest on bends; Tesla is long range and spreads out.
- Visuals: flame particles (reuse the shard/particle pool in `60-map.js`) shooting out of the nozzle, orange→yellow,
  plus a warm glow; reduced motion → a static translucent cone instead of particles.
- Price around 160 bulloni.

### 3. Zeppelin balloons (not bosses)
- Long blimp shape (ellipse body with fins, stripes, cute eyes) that **rotates to follow the path direction**.
- Slower than normal balloons (~0.75×), lots of HP, and when popped it **releases 4–6 normal balloons** at the
  same spot (spread slightly backwards along the path). Children count and HP scale with mondo and wave.
- Leaking costs **2 hearts** (boss stays 3).
- Appears from mid waves: one or two in Mondo 1 waves 8–9, more from Mondo 2 onward; never in waves 1–3.
- Pop effect: a big burst plus a "POP!" and the children tumbling out. Children must not count against the live
  cap in a way that makes them vanish; raise `MAX_LIVE` or let children bypass it.
- Rules stay pure: spawning children happens in `damage()`/`step()` in `40-rules.js` and emits events.

### 4. "La tua squadra" (team picker) — required before adding towers
- The in-game "Prossima torre" chip row can't fit 5+ tower types at 400 px. On the setup screen ("Via!"),
  Filippo picks a **team of up to 4 owned towers** for that mondo (tap to toggle; Cannone always allowed).
  Default: the last team he used, else all owned towers up to 4. Save it in the save file.
- In game only the team's towers appear in the chip row and in the build rotation.
- `Rules.newRun(mondo, { owned })` already takes the list: pass the team.

## Save, shop, economy
- Add `team` (array) to `DEFAULT_SAVE`; `migrate()` must accept old saves without it. Add a migration scenario
  in `tests/play.mjs` ("save v1.0 senza squadra").
- Shop: add Tesla and Lanciafiamme to `UI.SHOP` in the "Torri nuove" group, with previews.
- The new towers cost more than one mondo's earnings (~80–100 bulloni per first win). If saving feels too slow,
  consider a small replay bonus; document whatever you choose in CHANGELOG.

## Balance (use the sim — see CLAUDE.md "Bilanciamento")
- Update `tests/sim.mjs` ownership assumptions only modestly (the new towers are expensive, so the *typical*
  player in Mondi 1–4 doesn't have them). Add an extra sim row "con tutte le torri" for Mondo 4–6 to measure power creep.
- Zeppelins make later waves harder; re-tune so the existing targets still hold:
  Mondo 1 at 80%/6 s wins ≥95% with ≤3 hearts lost (median); Mondo 6 at 90%/6 s wins ~60–70% first try.
  With all towers owned, Mondo 6 at 90% should not go above ~90%.

## Tests and verification
- Unit tests (`tests/unit.mjs`): Tesla chains to max 5 distinct enemies and respects chain distance; flame cone hits
  only enemies inside the cone; zeppelin pop spawns the right number of children at the right position and leaking
  costs 2 hearts; team list is respected by the build rotation.
- Play test (`tests/play.mjs`): pick a team on the setup screen, buy both new towers, play until a Tesla chain,
  a flame and a zeppelin pop are visible, screenshot each (`phone-tesla`, `phone-flame`, `phone-zeppelin`).
  Keep all existing checks green.
- Look at every new screenshot at 400 px and desktop. Layout bugs don't throw errors.

## Finish
1. `npm test` green, sim targets met (paste the key numbers in your final message).
2. `CHANGELOG.md`: new section "v1.1" in Italian, written for Paolo. Update `CLAUDE.md` (towers list, zeppelin,
   team picker, new balance numbers).
3. Republish the game to the **same** artifact: `https://claude.ai/artifact/9h4aVGBHYbYwzLDcffv535`
   (read it first with the Artifact tool, then publish `dist/torri-dei-numeri.html` with that `url`).
4. **Update `roadmap/BATCH_B.md`** with anything the next session needs to know from this batch
   (new rule functions, names, things you postponed, gotchas). Then commit and push.
