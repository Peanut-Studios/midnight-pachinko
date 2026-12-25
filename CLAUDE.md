# Game repo rules

This repo is one small game made from the studio web template (`MiBingy/web-game-template`). Read `GAME.md` first: it is the design and the scope.

## Scope
- One core verb (shoot balls) inside a true incremental: upgrades, idle regulars, prizes, closing time. z asked for that. `GAME.md` is the scope.
- Cut features before cutting polish. If it is not in `GAME.md`, it is out of scope.
- `docs/ARCHITECTURE.md` is the contract between modules. Change it together with the code.

## Stack and layout
- Plain JavaScript ES modules, HTML and CSS. No bundler, no framework, no build step: `game/` is the web build. three.js is vendored in `game/vendor/three`.
- Keep the rules pure and runnable in Node (`data.js`, `layouts.js`, `board.js`, `logic.js`, `bot.js`: no DOM).
- `window.__pw` exposes the game for the browser smoke test. Keep it working.
- Never break old saves: `Game.fromJSON` repairs missing fields, so add new state with a default there.

## Look (this game: a late 1980s pachinko parlor in first-person 3D, NOT pixel art; z asked for a distinct style per game)
- Walnut, brass, warm light, 70s carpet circles, pink neon, rain behind the doors. Everything is modeled and painted in code; no image files and no audio files.
- Fonts: Shrikhand for names and headings, Barlow for text, Barlow Condensed for numbers, DSEG7 for machine counters, Reggae One for Japanese. After adding Japanese text run `python3 tools/fonts.py` (verify fails if a letter is missing).
- The side panel stays calm: rows appear when they become affordable, one hint at a time, at most two toasts.
- The game must run cool: frame rate and pixels are capped (see "Load" in `docs/ARCHITECTURE.md`). z stopped the first release because it made the PC fans go crazy.
- Sounds start at the moment of the action and must stay audible (`tools/audio_check.mjs`).
- Colors: the `:root` variables in `style.css`, `ink` per machine in `data.js`.
- Every asset not made in this repo gets a line in `CREDITS.md` with its source and license. No asset without a known license.

## Balance
- After changing nails or prices run `node tools/balance.mjs aim 1` and `node tools/board_lab.mjs`. The playtest pins the pace (aiming bot 30 to 75 minutes).

## Done means
- `tools/verify.sh` passes: syntax and font checks, the playtest (rules and bot runs), the sound check, the web build (under 10 MB) and the browser smoke test, where the bot plays a whole run by clicking the real interface with no script errors.
- Look at the screenshots in `build/screens/` before calling a visual change done.
- The playtest bot (`game/js/bot.js`) still plays the real mechanic. When the mechanic changes, update the bot and keep (or add) checks. Never delete a check to get green.
- `itch/cover.png` (630x500) is up to date: run `node tools/cover.mjs` after art changes. The studio PC uploads it to itch.io by itself within 15 minutes of the change reaching `main`, so never ask the person to upload it.
- `itch/screenshots/` (five, 1280x720) are the store page pictures: run `node tools/screenshots.mjs` after a visual change. Nothing uploads them by itself.
- `itch/embed.json` holds the itch.io embed size (default 1280x720). Keep it matching the game's layout; the studio PC applies it to the itch.io page automatically.
- `itch/page.json` is the itch.io store page: `tagline`, `genre` (action, adventure, puzzle, platformer, shooter, simulation, strategy, survival, rpg, other, ...), up to 10 `tags` (itch.io tag slugs people search, such as `roguelite` or `pixel-art`; not the genre or platform) and `description` (blank lines split paragraphs, `## ` starts a heading, `- ` lines make a list). Write it from `GAME.md`. The studio PC applies it automatically.
- `itch/devlog/YYYY-MM-DD-short-name.md` tells players about an update. Add one in the same change whenever the game is public on itch.io and a player would notice what is new or fixed. Leave it out for internal, docs or store page work and before the game is public. The studio PC publishes it as an itch.io devlog by itself once that build is live, so never post by hand. The file starts with a `---` line, `title: ...`, `type: general` (`major` only for real new content, never for fixes) and another `---` line, then the text (same markup as the `page.json` description, plus `**bold**`). Keep it short and in plain words for players: what changed and what they had complained about. Only claim what this update contains and you have checked, and name known problems that are still open. One file per update; a posted file is never posted again.
- Work on a `claude/*` branch and push it. A green build of the branch ships it: `automerge.yml` merges its PR, or opens one itself (or merges the branch straight into main) when none is open, and `main` auto-ships to itch.io. Open a PR when your session can; it is fine if it cannot. Never ask the person to click or merge. To keep a branch from shipping, open it as a draft PR or label its PR `hold`.

## Git
- Small commits with plain messages. PR description: what changed, how it was verified (paste the playtest output).
