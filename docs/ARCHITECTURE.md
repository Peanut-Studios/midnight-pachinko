# Architecture

Change this file together with the code.

## Rules (pure, run in Node, no DOM)
- `data.js` every number and name. `layouts.js` nails, pockets and rails of the six boards (board units: x 0 to 100, y 0 to 100 downwards). `rng.js` seeded random. `format.js` short numbers.
- `board.js` `Board(kind, seed, mods)`: fixed-step ball physics (1/120 s), pockets, tulips, wings, reels, thunder, jackpots. `launch(dial, {gold})`, `step(dt)`, `drain()` for events, `wantRight` when the jackpot gate on the right is open. Pays in units; it knows no money.
- `logic.js` `Game(seed)`: money, upgrades, regulars, prizes, closing time, offline earnings, `toJSON` / `fromJSON`. `step(dt)` runs the board you sit at. `drain()` returns board events plus its own: `shot, pay{amount}, service, serviceEnd, attendant, attendantEnd{taken,amount}, beaten{machine}, won, sit, buy, prize, perk, closed{bars,night}`.
- `bot.js` the playtest bot. `decide(game)` returns one action; the smoke test clicks it, the playtest applies it.

Board events: `pay{units,x,y,src,gold,hot}, pocket, foul, out, nail{v}, rail, rubber, unit, mill, tulip{open}, warp, split, caught, vee, wings, door, gate, round, jackpot{kind,chain}, feverEnd, duel, duelEnd{win}, spin{reach}, reach, stop{win,reach,digits}, thunder{at}`.

## Picture
- `scene.js` `Scene(canvas, {quality})`: camera views (`title, seat, left, right, behind, counter`), `handle(events, game)`, `update(dt, game, info)`, `draw()`, `project(x, y)` from board units to page pixels, `pick(px, py)` machine under the mouse, `pictures` prize images for the page.
- `room3d.js` the room, `machine3d.js` a machine, `people3d.js` regulars and the attendant, `prizes3d.js` prizes, `boardart.js` painted boards, `lcd.js` the reel screen and signs, `kit3d.js` materials and helpers. Fonts must be loaded before the Scene is made: signs are painted once.
- `fx.js` the flat layer: payout numbers and the silver rain.

## Page
- `index.html`, `css/style.css`. `body` carries `data-phase` (title, play), `data-view`, and the classes `fever` and `closing`.
- `ui.js` the panel, handle, hints, toasts. `html()` changes only what differs, so a button is never replaced between press and release. `modals.js` the cards. `main.js` wiring, input, the loop, closing time. `audio.js` all sound. `save.js` localStorage plus an IndexedDB copy, newest wins, and save codes.
- URL options: `?manual` (time only moves with `__pw.advance`), `?seed=N`, `?fresh`, `?quality=low|high`.
- `window.__pw`: `state, game, scene, ui, fx, audio, advance(sec), save(), sit(i), setView(v), still, settle(), frames, rate`.
- Load on the player's computer: `main.js` draws at 60 frames a second while someone plays, 30 while they only watch or a card is open, 15 while another window has the focus, none in a hidden tab, always on an even count of screen refreshes. `scene.js` caps the pixels per frame (`PIXELS`), skips machines out of sight and works the glow out at half size. z's fans ran wild on v1, so keep it that way: check a change with `renderer.info` and never add an animation that runs at the full refresh rate (CSS ones use `steps()`).

## Checks
- `tests/playtest.mjs` rules, saves, boards, bot games (worker threads). `tests/smoke.mjs` three browser parts side by side. `tools/audio_check.mjs` loudness and latency. `tools/fonts.py --check` Japanese letters.
- Labs: `tools/balance.mjs [aim|lazy] [seed] [hours]` bot timeline, `tools/board_lab.mjs [kind|all]` payout by dial, `tools/board_plot.mjs` nail plots.
