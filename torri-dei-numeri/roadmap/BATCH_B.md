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
_(The batch A session fills this in before finishing.)_
