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

Every room has three locks (`room.steps`), drawn from six kinds in `src/puzzles/kinds/`. The locks were simplified in `simple-and-fun-rooms` so every one reads at a glance:
- Code lock (`deduce`): a one-digit code. One clue is a tiny sum on one of the three clue props ("The digit is double 3.", "The digit is 4 plus 3.", "The digit is half of 12."); the other two clue props are blank that day. The forms are double, half of, plus, minus and times, every answer is 1 to 9, and the pad takes one digit.
- Key hunt (`key`): the key is in one of three hiding places. The note always gives the plain hint; the old tag-deduction tiers were deleted (`hideTags` and `keyVoice` in the theme data are now unused).
- Trivia (`trivia`): the question is written on the note and stays hidden until the player reads it; at the lock they pick one of four answers. The pool in `src/puzzles/trivia-bank.js` mixes general knowledge and riddles by tier (0 easy, 1 medium, 2 hard). Only tiers 0 and 1 are drawn while the game has no hard day, and tier 2 stays in the banks for later. A wrong pick greys that answer out and adds 5 seconds.
- Odd one out (`oddone`): four emoji items, one from a different set (`src/puzzles/oddone-bank.js`). On a tier 2 day (none right now) the intruder comes from a close set, such as a vegetable among fruit. Same overlay and penalty as trivia.
- Word scramble (`scramble`): tap scrambled letter tiles into order; the hint names a category (`src/puzzles/scramble-bank.js`). Word length grows with the tier (4 to 5 letters, then 6, then 7 for the unused tier 2), and the checks keep anagram twins out of the bank.
- Pipe rotation (`pipes`): tap tiles to turn them until water flows from the source to the door. The grid is 3x3 on easy days, 3x4 on medium days and 4x4 for tier 2, which is not drawn right now. The generator carves a path first, so it is always solvable; any connected route wins (`src/puzzles/pipes-logic.js`).

Dial rings, wire pairing, light switches, the order lock, the lantern memory lock and the number lock (`math`) were removed. The lantern board stays in every room as a prop with no puzzle. Key and trivia both use the note, so they never share a room. The code lock is the only lock that uses the clue props, so rooms without it have blank clue props, and rooms with it have two blank props and one with the hint.

How it fits together:
- The code lock's one hint is a sum with exactly one answer, so the answer is unique and the hint is necessary. The checks also read every hint back, redo the sum and confirm every form shows up in a year. `tests/run-checks.mjs` checks this over hundreds of dates and checks that a year of dates generates a solvable room on every ready theme.
- `src/core/generation.js` picks the kinds, builds `room.steps` and `room.clueMap` (which clue prop shows which statement of which step), and retries until the room is valid.
- Weekday tiers: Monday to Wednesday easy, Thursday to Sunday medium. There is no hard tier in play any more (it was Monday and Tuesday easy, Wednesday and Thursday medium, Friday to Sunday hard); the tier 2 generators are still in the code, unused, for a possible weekly special. Every room has at most 1 clue-fed lock. Medium days are harder only through bigger word, pipe and trivia tiers, never through logic.
- Per-theme weights: `THEME.puzzle.weights` biases which kinds a theme draws. There is no novelty rule. Rooms need at least one lock that is not self-contained (deduce, key or trivia), so there is always something to explore. Pipes, scramble and odd one out are solved at the door.
- Lock strip (`src/ui/hud.js`, `src/puzzles/notebook.js`): three lock chips (done, current, locked) and one "Next:" line built from `nextTarget`. For the code lock it reads "Next: find the hint (0/1)". Tapping the line shows the clues found for the current lock. The code pad shows the hint once found as one plain line above a single digit slot.
- Scoring: the first hint is free (it still records `hintUsed` and caps the result at 2 stars), a wrong answer costs 5 seconds, and the result screen shows 1 to 3 stars (3 for no hint under 1:30, 2 under 3:00). The share text is a short emoji card.
- Hints: the hint arrow points at the next thing to tap for whichever lock you are on, whatever its kind (`nextTarget` in `src/puzzles/notebook.js`); self-contained locks point at the door.
- Rat walk and emotes: the rat walks to what you tap (`src/rat/walk.js`, using `layout.walk` and `blocked` rectangles per theme) and shows a sparkle on success or a question mark on failure (`src/rat/emote.js`).
- Wording read-back test: the checks render every statement in every theme and fail on empty text or text longer than 90 characters. The trivia bank is checked for four distinct answers per question, lengths and brand names.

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
- `src/themes/data.js` still has unused `bg`, `hemi` and `key` fields.
- The picker spread over a year can differ by 2 between the most and least used theme.

- Final sweep findings (all low): a few small hit areas give no feedback when missed (Treehouse lantern board while the camera sways, Office plant and cork board, Library jellyfish); the hard-day key tag note can read oddly ("it does not sit low and/or is not dull") and is easy to overlook; the audit page takes about a minute to finish with nine themes and shows "Running..." until then.

## 7. SQL files to run

Run `supabase/001_init.sql` to `supabase/006_shop.sql` in order in the Supabase SQL Editor (`006_shop.sql` is needed for the closet and shop), then `supabase/009_open_signup.sql` to let anyone with a valid email address sign up. The allowlist tables stay in place, so re-running `supabase/004_email_only.sql` turns invite-only back on. Full steps are in [SETUP.md](SETUP.md), whose invite-list steps no longer apply once 009 is run.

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
2. Set the registry flags: `enabled` (in the draw pool) and `fed` (`'clue'` when its statements go on the clue props, `'note'` when it reads from the note, `'self'` when it carries its own logic). Only one `'note'` lock fits in a room. Add `name` for the lock label.
3. Register it in `src/puzzles/kinds/index.js` and give it a weight in each theme's `THEME.puzzle.weights`.
4. Add checks to `tests/run-checks.mjs` for uniqueness over many dates, then regenerate goldens with `node tests/golden/record.mjs` and review the diff.
