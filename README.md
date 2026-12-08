# Daily Rat Room

A cute 3D escape room with one new room every day. You are a small rat locked in a cozy room.
Find clues, crack three locks and escape as fast as you can.

- Everyone gets the same room on the same day, generated from the date.
- Nine themes: Cozy Kitchen, Mad Scientist Lab, Haunted Pantry, Pirate Cabin, Pipeline Office, Ring Station (space), Sunken Library, Candy Factory and Treehouse. One shows up each day, and never the same theme two days in a row.
- Six puzzle kinds: deduce a code, hunt for a key, answer a trivia question or riddle whose text is hidden on a note, turn pipes so the water reaches the door, unscramble a word and spot the odd one out. Each room mixes three of them, easier on Monday and Tuesday and harder from Friday to Sunday, and every deduction has exactly one answer.
- The rat walks to whatever you tap and reacts with a sparkle or a question mark.
- Sign in to save your times, build a streak and earn coins.
- Spend coins in the closet on hats, glasses, scarves, capes and fur colours for your rat.
- Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org/). No build step.
- Accounts and scores live in [Supabase](https://supabase.com/).

## Run it locally

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/. Without a Supabase project configured, the game runs in offline
mode and saves scores only in your browser. Add `?date=2026-06-01` to the address to try any day.

The code lives in `src/main.js` (the entry point) and the folders under `src/`: `core`, `themes`, `scene`,
`rat`, `audio`, `net`, `ui`, `puzzles` and `game`.

```bash
node tests/run-checks.mjs
```

This checks the syntax of every file and compares the generated rooms and melodies with the saved golden files. It also proves that every puzzle has exactly one answer over hundreds of dates.

### Regenerating the golden files

If a change to rooms or melodies is intended, run `node tests/golden/record.mjs` to rewrite `tests/golden/rooms.json` and `tests/golden/melodies.json`, then review `git diff tests/golden`. It stubs `three` the same way the checks do (shared in `tests/golden/stub-three.mjs`), so it runs in plain Node. A Node deprecation warning about `module.register()` is harmless.

With the server running, these test pages work:

- Mock dev page, no login: http://localhost:8765/tests/dev/?date=2026-06-02 (muted by default so tests stay silent; add `&sound=1` to hear it)
- Audit page (tap size, visibility and cost per theme and viewport): http://localhost:8765/tests/audit/
- Gallery page (every theme side by side): http://localhost:8765/tests/gallery/

Add `?theme=<id>&date=<date>` to preview one theme, for example `?theme=candy&date=2026-06-02`. The theme id is ignored without `?date=`.

See [ROADMAP.md](ROADMAP.md) for what is done, what is next, known issues and how to run everything.

## Set up login and saved scores

See [SETUP.md](SETUP.md).
