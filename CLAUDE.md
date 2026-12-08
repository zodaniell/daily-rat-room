# Daily Rat Room

A cozy 3D escape room, one new room per day, played in the browser. Plain HTML, CSS and JavaScript with Three.js, no build step. Accounts, scores, coins and the closet shop live in Supabase. Players and purchases sync to HubSpot (portal 2824572) as a playground for HubSpot's CRM objects.

Read `ROADMAP.md` for history, how rooms are generated and how a puzzle kind is built. This file is for how to work here.

## Commands

```bash
node tests/run-checks.mjs      # syntax, golden rooms, generation, every puzzle kind, themes, hints
node tests/sql/run.mjs         # Supabase SQL scenarios on PGlite
node tests/hubspot-mapping.mjs # HubSpot payload mapping
node tests/golden/record.mjs   # rewrite golden rooms and melodies after an intended change
python3 -m http.server 8765    # serve the game from the repo root
```

Run all three test commands before saying a change is done. If a change alters rooms on purpose, re-record the golden files and look at `git diff tests/golden` before moving on.

## Testing in a browser

- Use `http://localhost:8765/tests/dev/?date=YYYY-MM-DD`. It uses a mock backend and starts muted. Never unmute.
- Always add a `?date=` override. Test dates never save runs or coins. Without it, you play today's room and it saves.
- Always include the date override when giving the user a link, so they can retest after playing today's room.
- To see one theme, add `&theme=<id>`. Theme ids: kitchen, lab, pantry, pirate, office, space, library, candy, treehouse.
- To find a date where a given lock is the first lock, do it inside the dev page, not in a Node script. A Node script with the default theme list gives different rooms, because the theme changes which draws pass validation. In the page, `const { READY_THEME_IDS } = await import('/src/themes/index.js')`, then loop dates calling `window.__drr.generateRoom(key, window.__drr.difficultyFor(date.getDay()), READY_THEME_IDS)` and read `room.order`. `window.__drr.room` is the room being played.
- The dev page can cache `style.css`. After a CSS change, check `getComputedStyle` in the page or do a hard reload.

## Standing rules

- Cozy cartoon look. No HubSpot logo, sprocket, artwork or fonts.
- Offline mode must keep working. The client must also work if a new SQL migration has not been run yet, so migrations are additive.
- No secrets in the repo. Tokens go in environment variables or Supabase secrets, never in files.
- No code comments. Do not add or remove them unless asked.
- No new dependencies.
- Do not push or merge unless asked. Work stays on `go-big-rooms`.
- Coin balances, purchases and unlocks only change through SQL functions (`buy_item` and friends), never through client-side writes.

## How puzzles work (short version)

- Each room has three locks drawn from the kinds in `src/puzzles/kinds/`. Current kinds: deduce (a one-digit code from one clue that is a tiny sum, on one clue prop), key (always the plain hint), trivia, odd one out, word scramble, pipes. The number, sort, lantern, dial, wire and switch locks were removed on purpose, so do not bring them back. There are two difficulty levels (easy Monday to Wednesday, medium Thursday to Sunday). Banks keep a tier 2 that is not drawn right now.
- A lock is "fed" by a clue prop, by the note, or by nothing (`fed: 'clue' | 'note' | 'self'`). Only one note-fed lock fits in a room, and every room needs at least one lock that is not self-contained. A room has at most one clue-fed lock, so a clue prop never mixes two kinds of statement.
- Rooms come only from the date and must be identical on every device. Use the seeded helpers in `src/core/seed.js`. Never use `Math.random`, `Date.now` or an inconsistent `sort` comparator in anything that builds a room.
- Statement-based locks must have exactly one answer and every statement must be necessary. The checks prove this by brute force, so keep them passing rather than loosening them.
- Phone first: tap targets at least 40 px, short text (statements under 90 characters), everything playable by tapping.

## Ask first, do not decide alone

These change what the game is. Describe the options and let the user choose:

- Generation rules: how many locks, which kinds can share a room, how difficulty scales, the weights in `THEME.puzzle.weights`.
- Adding or removing a puzzle kind, or changing how a kind is solved.
- Anything about coins, prices, rewards, the shop or what a purchase does.
- Anything that changes what existing players see on a past date.

Small things, such as wording, a bug fix, tests, tuning a bank of questions or UI polish, can be decided without asking. Say what you did when you report back.

## Production

Production Supabase is project `evdkgoblxsuhyqyckrts` (see `config.js`). The Supabase CLI is logged in on this machine.

Ask before changing production: running a SQL migration, deploying the `hubspot-sync` edge function, and running the HubSpot backfill or setup scripts. Read-only queries are fine without asking.

Before any change, read the target (compare the live definition with the repo's), run `--read-only` queries first, and report exactly what ran and what was verified.

## HubSpot

- Portal 2824572. `shop_items` in Supabase is the source of truth for the catalog. HubSpot only receives copies.
- 1 coin = 1 US dollar. Items are Products, each purchase is a closed deal in the "Rat Shop" pipeline with one line item, and players are contacts.
- Setup is `scripts/hubspot-setup-commerce.mjs` and `scripts/hubspot-create-properties.mjs`. Sync is the `hubspot-sync` edge function. Steps are in `SETUP.md`.
- A HubSpot or Supabase outage must never block signing in or playing.

## When you report back

- Say what you ran and what you did not or could not verify (for example, "not seen in a browser").
- Do not commit unless asked. When committing, explain why the change was made, not only what changed.
