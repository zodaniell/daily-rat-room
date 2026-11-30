# Roadmap

Read this first if you are a fresh session. The game is a plain JS and Three.js daily escape room. There is no build step.
Work happens on branch `go-big-rooms`. Do not push or merge until the owner says so.

## 1. Done: batch A (code split and theme framework)

- Code split: the old 2,900-line `game.js` is now small ES modules under `src/` (`core`, `themes`, `scene`, `rat`, `audio`, `net`, `ui`, `puzzles`, `game`) with a thin `src/main.js`. Behaviour is unchanged and checked against golden rooms and melodies.
- Theme contract: each theme module exports `layout`, `music`, `build` and camera, lighting and `ready` settings (`src/themes/contract.js`). Slots for clue1-3, hideA-C, note, board, exit and rat start are per theme: `{ position: [x, y, z], rotation? }`.
- Shuffled-bag theme picker: `themeForDate` in `src/themes/pick.js` spreads themes evenly and never repeats a theme on consecutive days. Only themes marked ready are picked.
- Theme preview: `?theme=<id>` works only together with `?date=`.
- Audit page: `tests/audit/` reports, per theme and per viewport (390x844, 844x390, 1280x800), whether each interactable is on screen, unoccluded and how big its tap target is, plus draw calls and triangles.
- Tap forgiveness: small items get invisible pick padding so they are at least 40 px to tap on phones.

## 2. Next

Batch B (in progress): four new themes.
- Pipeline Office (`office`): two-floor dollhouse cutaway, sales floor below and break room above. Three-quarter high camera. Kanban wall of deal cards holds the clues. Glass exit door with a "Closed Won" sign. Coral and navy accents, CRM in-jokes, bouncy hold-music feel. Tribute only, no real branding.
- Space Station (`space`): curved ring-corridor room with a big round window onto a planet. Low camera looking up and in; narrower arc and farther camera on portrait. Props bob in zero-g. Airlock hatch exit. Slow airy music with a bell lead.
- Sunken Library (`library`): tall tiered room with balcony and ladder. Blue-green light, camera tilted up, pulsing jellyfish lamp, bubbles, light rays. Vault door exit. Dreamy muffled music.
- Candy Factory (`candy`): wide bright room seen from a higher angle. Animated conveyor belt with candies, gumball machine, lollipop columns, chocolate-bar door. Music-box feel.

Each new theme must have its own layout, silhouette, camera, lighting, ambient animation and music, provide every slot, pass the audit page on all three viewports (tap size at least 40 px), stay under 400 draw calls and 250k triangles, respect `prefers-reduced-motion` and show no console errors.

Later batches, each ending in a pull request the owner reviews:
- Batch C: Treehouse (warm sunset, rope bridges, lanterns, fireflies, tilted diorama seen from outside), Greenhouse (glass walls, hanging plants, rain on the roof, vines that creep as the timer runs), Subway Tunnel (long narrow side-on view, a train rolls past on a timer, flickering station signs).
- Batch D: redesign Kitchen (play with scale, the rat among giant utensils on a counter), Lab (round room with one big machine in the centre), Pantry (tall vertical room built around a climbable shelf), Pirate Cabin (swaying ship, porthole with waves, tilted floor).
- Batch E: new puzzle types (at least 3: rotating dials or rings, wire or workflow matching, sort or order, light-switch logic, riddles) and deduction clues such as "the first two digits add up to 9", with difficulty by weekday. Every room must stay solvable over hundreds of dates, and deduction clues must have exactly one valid answer. The rat walks to what you tap and emotes on success or failure.
- Batch F: shop and progression. Rarity tiers, animated items, escape and door effects, a companion, titles and badges, streak and milestone rewards, daily bonus, stats page, weekly special room. Rebalance coin earning and prices so the shop lasts months, with a late-game coin sink. All coins, purchases and unlocks go through SQL functions, tested on PGlite including permission tests. New SQL is additive (007 and up) and the client must work if a migration has not been run.

Standing rules: cozy cartoon look, no HubSpot logo, sprocket, artwork or fonts, offline mode keeps working, no secrets in the repo, no code comments, no new dependencies.

## 3. Known issues

- `tests/golden/record.mjs` is broken since the theme contract: it imports `MUSIC` from `src/audio/music.js`, which no longer exports it, and it needs the `three` stub that `tests/run-checks.mjs` registers. Fix it before regenerating `rooms.json` or `melodies.json`.
- `src/themes/data.js` still has unused `bg`, `hemi` and `key` fields.
- The picker spread over a year can differ by 2 between the most and least used theme.
- Phone framing was checked only through unit tests and the audit page's simulated viewports, not on a real phone.
- Audio cannot be heard by the agent, so music and sound effects are untested by ear.
- The real Supabase project was never tested; only the mock.

## 4. SQL files to run

None new in this batch. Run `supabase/001_init.sql` to `supabase/006_shop.sql` in order in the Supabase SQL Editor, as before. `006_shop.sql` is needed for the closet and shop, and only if it has not been run yet. Full steps are in [SETUP.md](SETUP.md).

## 5. How to run

```bash
python3 -m http.server 8765
node tests/run-checks.mjs
node tests/sql/run.mjs
```

Run the server from the repo root. `npm install` once for the dev-only SQL test dependency.

- Tests: `node tests/run-checks.mjs` checks syntax, golden rooms and melodies, the theme contract and the picker over a year. `node tests/sql/run.mjs` runs the SQL scenarios in PGlite.
- Mock dev page, no login: http://localhost:8765/tests/dev/?date=2026-06-02
- Offline mode: add `&offline=1`, for example http://localhost:8765/tests/dev/?date=2026-06-02&offline=1
- Theme preview: `?theme=<id>&date=<date>`, for example http://localhost:8765/tests/dev/?theme=kitchen&date=2026-06-02 (ids: kitchen, lab, pantry, pirate; new ones appear as they are added)
- Audit page: http://localhost:8765/tests/audit/ or one theme with `?theme=<id>`
- Real page, needs a login: http://localhost:8765/?date=2026-06-02

Always test with a `?date=` override. Test dates never save runs. With `?date=` no coins show on the result screen; load `/tests/dev/` without it to see coin earning.

Tip: the browser caches ES modules, so after editing several modules a stale-export SyntaxError can appear. Re-fetch each changed module with `fetch(path, { cache: 'reload' })` and reload, or open the page in a fresh tab.
