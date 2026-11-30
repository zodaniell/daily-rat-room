# Daily Rat Room

A cute 3D escape room with one new room every day. You are a small rat locked in a cozy room.
Find clues, crack three locks (a code, a lantern pattern and a hidden key) and escape as fast as you can.

- Everyone gets the same room on the same day, generated from the date.
- Four themes: Cozy Kitchen, Mad Scientist Lab, Haunted Pantry and Pirate Cabin.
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

This checks the syntax of every file and compares the generated rooms and melodies with the saved golden files.
With the server running, open http://localhost:8765/tests/dev/?date=2026-06-02 for the mock sign-in page.

See [ROADMAP.md](ROADMAP.md) for what is done, what is next, known issues and how to run everything.

## Set up login and saved scores

See [SETUP.md](SETUP.md).
