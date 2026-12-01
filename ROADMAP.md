# Roadmap

Read this first if you are a fresh session. The game is a plain JS and Three.js daily escape room. There is no build step.
Work happens on branch `go-big-rooms`. There are nine ready themes: kitchen, lab, pantry, pirate, office, space, library, candy and treehouse. Do not push or merge until the owner says so.

## 1. Done: batch A (code split and theme framework)

- Code split: the old 2,900-line `game.js` is now small ES modules under `src/` (`core`, `themes`, `scene`, `rat`, `audio`, `net`, `ui`, `puzzles`, `game`) with a thin `src/main.js`. Behaviour is unchanged and checked against golden rooms and melodies.
- Theme contract: each theme module exports `layout`, `music`, `build` and camera, lighting and `ready` settings (`src/themes/contract.js`). Slots for clue1-3, hideA-C, note, board, exit and rat start are per theme: `{ position: [x, y, z], rotation? }`.
- Shuffled-bag theme picker: `themeForDate` in `src/themes/pick.js` spreads themes evenly and never repeats a theme on consecutive days. Only themes marked ready are picked.
- Theme preview: `?theme=<id>` works only together with `?date=`.
- Audit page: `tests/audit/` reports, per theme and per viewport (390x844, 844x390, 1280x800), whether each interactable is on screen, unoccluded and how big its tap target is, plus draw calls and triangles.
- Tap forgiveness: small items get invisible pick padding so they are at least 40 px to tap on phones.

## 2. Done: batch B (four new themes)

- Pipeline Office (`office`): two-floor dollhouse cutaway, kanban wall of deal cards, glass "Closed Won" exit door, bouncy hold-music feel. Third lock wording: "workflow". Tribute only, no real branding.
- Ring Station (`space`): curved ring corridor with a big round window onto a planet, props bobbing in zero-g, airlock hatch exit, slow bell-lead music. Third lock wording: "beacon".
- Sunken Library (`library`): tall tiered underwater room with balcony and ladder, pulsing jellyfish lamp, bubbles, vault door exit, muffled dreamy music. Third lock wording: "pearl".
- Candy Factory (`candy`): bright wide room with an animated conveyor belt, gumball machine, lollipop columns, chocolate-bar door, music-box feel. Third lock wording: "sprinkle".
- Daily rotation: eight themes in shuffled bags, never the same theme on consecutive days. The four originals keep their golden rooms.
- Gallery page: `tests/gallery/` shows every theme with its framing, tagline and cost for the distinctness review.
- Tap forgiveness: already listed in batch A, small items get invisible pick padding to reach 40 px.

## 3. Done: batch C (Treehouse only)

- Treehouse (`treehouse`): golden-hour tree diorama on a round wooden deck, with a hut and lantern board, a trunk hobbit door, a rope bridge, a tire swing, a telescope and a mailbox. Fireflies, lantern flicker and swaying leaves; gentle acoustic music. Third lock wording comes from its `THEME.words`.
- Greenhouse was built and then dropped at the owner's request. Its commit `daa6584` is reverted by `3724c39` and can be restored from git history. A partial polish patch is in the marathon run folder under `artifacts/greenhouse/`.
- Subway Tunnel was skipped. Both stay below as later themes.

## 4. Done: batch E (puzzle upgrade)

Every room has three locks (`room.steps`), drawn from seven kinds in `src/puzzles/kinds/`:
- Deduce code (`deduce`): a digit code cracked from deduction statements found on the three clue props.
- Dial rings (`dial`): three rings with six positions each, set by clues so one setting fits.
- Wire pairing (`wire`): connect pairs, with clues that leave exactly one matching.
- Order or sort (`sort`): put items in the right order from relative clues.
- Light switches (`switch`): find the switch combination from the rules shown; it carries its own logic.
- Lantern memory (`lantern`): watch a lantern sequence on the board and repeat it; on hard days some rooms ask for it in reverse.
- Key hunt (`key`): the key is in one of three hiding places, found by deducing from the tags on a note (the tag-deduction note).

How it fits together:
- Deduction statements are generated so that each has exactly one valid answer set and every statement is necessary. Brute-force uniqueness checks run in `tests/run-checks.mjs` over hundreds of dates.
- `src/core/generation.js` picks the kinds, builds `room.steps` and `room.clueMap` (which clue prop shows which statement of which step), and retries until the room is valid.
- Weekday tiers: Monday and Tuesday easy, Wednesday and Thursday medium, Friday to Sunday hard. Easy days have at most 1 clue-fed lock, harder days at most 2.
- Per-theme weights: `THEME.puzzle.weights` biases which kinds a theme draws. A novelty rule requires at least one non-classic kind (dial, wire, sort or switch) in each room.
- Notebook strip (`src/puzzles/notebook.js`): a strip that lists the locks, their colours and which clues you found, and points to the next target.
- Hints: the hint arrow points at the next thing to tap for whichever lock you are on, whatever its kind (`nextTarget` in `src/puzzles/notebook.js`).
- Rat walk and emotes: the rat walks to what you tap (`src/rat/walk.js`, using `layout.walk` and `blocked` rectangles per theme) and shows a sparkle on success or a question mark on failure (`src/rat/emote.js`).
- Wording read-back test: the checks render every statement in every theme and fail on empty text or text longer than 90 characters.

## 5. Next

Each later batch ends in a pull request the owner reviews:
- Greenhouse: glass walls, hanging plants, rain on the roof, vines that creep as the timer runs. Restore from commit `daa6584` (`git show daa6584`, or revert `3724c39`) and apply the polish patch from the run folder.
- Subway Tunnel: long narrow side-on view, a train rolls past on a timer, flickering station signs.
- Batch D: redesign the four original themes. Kitchen (the rat among giant utensils on a counter), Lab (round room with one big machine in the centre), Pantry (tall vertical room built around a climbable shelf), Pirate Cabin (swaying ship, porthole with waves, tilted floor).
- Batch F: shop and progression. Rarity tiers, animated items, escape and door effects, a companion, titles and badges, streak and milestone rewards, daily bonus, stats page, weekly special room. Rebalance coin earning and prices so the shop lasts months, with a late-game coin sink. All coins, purchases and unlocks go through SQL functions, tested on PGlite including permission tests. New SQL is additive and the client must work if a migration has not been run.
- Ideas from this run: a bird on the Treehouse feeder; check the win line of the third lock in every theme; a weekly special room hook (`room.special` is already reserved in the room shape, `null` today).

Standing rules: cozy cartoon look, no HubSpot logo, sprocket, artwork or fonts, offline mode keeps working, no secrets in the repo, no code comments, no new dependencies.

## 6. Known issues

- Phone framing and audio were never verified on a real phone or by ear; only unit tests, the audit and gallery simulated viewports, and reading the music configs.
- The real Supabase project was never tested; only the mock.
- Reduced motion was verified by reading the code and node tests, not in a browser.
- Space Station and Candy Factory are small in portrait.
- Sunken Library: the bottle clue is pale and half behind the globe, and props are small in landscape.
- Candy Factory is the heaviest theme (about 257 draw calls, about 174k triangles; budget 400 and 250k).
- The rat start overlaps props in some themes.
- The four original themes have no tagline in `THEME` data, so the gallery shows a placeholder.
- `node tests/sql/run.mjs` fails in a working tree that contains `supabase/007_hubspot_sync.sql` from another chat (it needs the `pg_net` extension, which PGlite lacks). A clean checkout passes 85/85.
- The working tree holds uncommitted files from another chat that are NOT part of this branch's commits: SETUP.md edits, `scripts/`, `supabase/007_hubspot_sync.sql`, `supabase/008_starts.sql`, `supabase/functions/`, `src/net/server.js`, `.gitignore`, `tests/hubspot-mapping.mjs` and the recordStart lines in `src/main.js`.
- `src/themes/data.js` still has unused `bg`, `hemi` and `key` fields.
- The picker spread over a year can differ by 2 between the most and least used theme.

- Final sweep findings (all low): in the Library at a short landscape window (about 782x483) the pattern overlay covers the lantern board during playback; a few small hit areas give no feedback when missed (Treehouse lantern board while the camera sways, Office plant and cork board, Library jellyfish); the hard-day key tag note can read oddly ("it does not sit low and/or is not dull") and is easy to overlook; the 4-row wire overlay needs scrolling on a short window (Plug in button below the fold); the audit page takes about a minute to finish with nine themes and shows "Running..." until then.

## 7. SQL files to run

None new from this work (001 to 006 as before). Run `supabase/001_init.sql` to `supabase/006_shop.sql` in order in the Supabase SQL Editor. `006_shop.sql` is needed for the closet and shop. The other chat's 007 and 008 files are theirs, not part of this branch. Full steps are in [SETUP.md](SETUP.md).

## 8. How to run

```bash
python3 -m http.server 8765
node tests/run-checks.mjs
node tests/sql/run.mjs
node tests/golden/record.mjs
```

Run the server from the repo root. `npm install` once for the dev-only SQL test dependency.

- Tests: `node tests/run-checks.mjs` checks syntax, golden rooms and melodies, the theme contract, the picker over a year, and puzzle uniqueness and wording. `node tests/sql/run.mjs` runs the SQL scenarios in PGlite. `node tests/golden/record.mjs` regenerates `tests/golden/rooms.json` and `melodies.json` after an intended change; review `git diff tests/golden`.
- Mock dev page, no login: http://localhost:8765/tests/dev/?date=2026-06-02. It sets the stored mute flag before the game loads, so it is silent unless you add `&sound=1`.
- Offline mode: add `&offline=1`, for example http://localhost:8765/tests/dev/?date=2026-06-02&offline=1
- Theme preview: `?theme=<id>&date=<date>`, for example http://localhost:8765/tests/dev/?theme=treehouse&date=2026-06-02 (ids: kitchen, lab, pantry, pirate, office, space, library, candy, treehouse)
- Audit page: http://localhost:8765/tests/audit/ or one theme with `?theme=<id>`
- Gallery page: http://localhost:8765/tests/gallery/ or one theme with `?theme=<id>`
- Real page, needs a login: http://localhost:8765/?date=2026-06-02

Always test with a `?date=` override. Test dates never save runs. With `?date=` no coins show on the result screen; load `/tests/dev/` without it to see coin earning.

Tip: the browser caches ES modules, so after editing several modules a stale-export SyntaxError can appear. Re-fetch each changed module with `fetch(path, { cache: 'reload' })` and reload, or open the page in a fresh tab.

## 9. How a new theme is built

1. Create `src/themes/<id>.js` exporting a theme module `{ ready, layout, camera, lighting, music, build }`. `src/themes/contract.js` lists the required slots and validates the shape; `office.js` and `treehouse.js` are full examples.
2. `layout` has the slots clue1-3, hideA-C, note, board, door and ratStart (`{ position: [x, y, z], rotation? }`) plus `layout.walk`: `{ minX, maxX, minZ, maxZ }` with optional `blocked` rectangles `[minX, maxX, minZ, maxZ]` the rat walks around and optional `stand` points per slot. The rat start must be inside `walk`.
3. `build` may return an `ambient(time, dt)` function for per-frame animation. `src/game/loop.js` skips it under reduced motion. Add ambient life (fireflies, flicker, sway) and a static pose for reduced motion.
4. For a custom room shell, pass a `custom` hook to `buildBase` in `src/scene/base.js` (`shell`, optional `doorPanel` and `lockX`).
5. Theme data lives in `src/themes/data.js`: `THEME.puzzle` (per-kind `weights`, and per-theme data such as `hideTags` and `lex`), `THEME.words` (note, board, pattern and third-lock texts), `THEME.flavour[id]` (tap text for decor) and a `tagline` for the gallery.
6. Pick `music` (a config with the keys in `MUSIC_KEYS` in `contract.js`) that suits the mood.
7. Register the module in `src/themes/index.js`. Set `ready: true` to join the rotation; unready themes still open with `?theme=<id>&date=<date>`.
8. `THEME_KEYS` in `src/themes/data.js` stays pinned to the original four so golden rooms do not change.
9. Open `tests/audit/?theme=<id>`: it must show 27 PASS (nine interactables in three viewports). Then run `node tests/run-checks.mjs`.

Spacing: the owner likes lots of props, spaced out so nothing overlaps and every tap target stays clear.

Checklist: tap size at least 40 px, whole room visible in all three viewports, reduced motion gives a static pose, no branding, under 400 draw calls and 250k triangles, no console errors.

## 10. How a puzzle kind is built

1. Create `src/puzzles/kinds/<id>.js`: a pure module (no DOM or Three.js) exporting an object with `gen(rng, difficulty, theme)` that returns the step data, `solutions(step, ...)` that lists every valid answer (so tests can prove there is exactly one), `isAnswer(step, input)` and `render` for the lock UI.
2. Set the registry flags: `enabled` (in the draw pool), `novel` (counts for the novelty rule) and `fed` (`'clue'` when its statements go on the clue props, `'board'` or `'note'` when it reads from the board or the note, `'self'` when it carries its own logic). Add `name` for the lock label.
3. Register it in `src/puzzles/kinds/index.js` and give it a weight in each theme's `THEME.puzzle.weights`.
4. Add checks to `tests/run-checks.mjs` for uniqueness over many dates, then regenerate goldens with `node tests/golden/record.mjs` and review the diff.
