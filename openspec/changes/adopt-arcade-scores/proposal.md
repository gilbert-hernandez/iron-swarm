# Proposal

## Why

Vikunja: IS-46. Target version: **0.4.0** (its own minor; the Greenlight tickets move to 0.4.1–0.4.3 and IS-22 to 0.5.0, decided 2026-12-02).

Iron Swarm keeps one number, `ironswarm.highScore`, and Arcade's leaderboards can't see it. Arcade now lists Iron Swarm (0.2.0), and Gun Hands has already adopted **Arcade Scores v1** (ARC-11, `~/Arcade/docs/high-scores.md`; GH-33, released in GH 0.4.0). This change moves Iron Swarm's high score onto that contract, so each finished run reaches the Arcade game page and its leaderboard. The game itself stays server-free.

## What Changes

- New `src/util/arcadeScores.js`: Arcade's reference client (`resources/js/scores/client/arcade-scores.js`, commit 39f61a8), copied **unchanged**. Its header already names the source repo and protocol v1. It's added to `.prettierignore` and gets ESLint overrides for that one file (it has a `Math.random()` fallback for ids).
- `src/rules/score.js` becomes Iron Swarm's wrapper around the client: `loadHighScore()` reads the best, `migrateLegacyHighScore()` copies `ironswarm.highScore` once into `arcade.scores.v1.iron-swarm`, and `recordRun(run)` records a finished run and never throws. `updateHighScore` stays for the live HUD; `saveHighScore` goes.
- `ARCADE_SCORES` in `src/config.js`: slug `iron-swarm` (the Arcade catalog key), mode `default`.
  - **Mode differs from the ticket.** The ticket says `standard`, but the v1 contract says single-mode games use `default`, and Gun Hands' catalog uses `['default']` (decided 2026-12-02).
- **When the high score is saved changes.** Today it's written mid-run whenever the score passes it. From now on the HUD's HI still follows the score live, but the run is recorded **once, when it ends**: at Game Over, or on QUIT TO TITLE from the pause menu (decided 2026-12-02, so "Quit after a record" keeps working). A tab closed mid-run is no longer saved.
- Each recorded entry carries `score`, `timeMs` (play time, not counting pauses), the game version and `stats: { stage, loop, kills }`. Framed by Arcade, the client posts it to the parent page; standalone, it's only stored locally (and queued in `pending` for Arcade to pick up later on the same origin).
- Game Over's NEW HIGH SCORE! and green HI come from the client's `isNew`, so they only show when the new best was actually saved. With blocked storage they no longer show.
- Dev builds: a run started with `?wave=N` or in which the K kill key was pressed isn't recorded. Production builds have neither.
- Arcade (`~/Arcade/config/games.php`): after the v0.4.0 release, set `iron-swarm` to 0.4.0 and add a `scores` block (`modes: ['default']`, label `Score`, `max_score` and `max_per_second` from measured bot runs plus headroom), then deploy.

## Capabilities

### New Capabilities

- `arcade-scores`: how a finished run is recorded under Arcade Scores v1 (entry contents, once per run, posting when framed, skipping debug runs, the one-time migration of the old key, never breaking the game).

### Modified Capabilities

- `saved-data`: the high score is stored under the Arcade key and saved when a run ends, not mid-run; old saves carry over through the migration; with blocked storage there's no NEW HIGH SCORE banner.
- `game-flow`: "Score and high score" (live HI vs. saving at the end of the run) and "Game Over screen" (the banner only for a saved new best).

## Non-goals

- No network code, server URL or player name in the game. Arcade's page owns those (ARC-14).
- No in-game leaderboard; boards live on the Arcade page (ARC-15).
- The migrated old best isn't sent to Arcade: it has no run behind it (no time, no stats), so it stays local.
- No scoring, gameplay or balance changes; no new modes or difficulty boards.
- No "reset high score" option; the old `ironswarm.highScore` key is left in place, not deleted.
- Saving a run when the tab is closed mid-game.

## Impact

- Code: new `src/util/arcadeScores.js`; changes to `src/rules/score.js`, `src/config.js`, `src/scenes/Game.js` (play time, kills, debug flag, `endRun()`), `src/scenes/Pause.js` (quit ends the run), `src/scenes/GameOver.js`, `src/scenes/Title.js`, `src/scenes/Preload.js` (migration), `.prettierignore`, `eslint.config.js`.
- Tests: `tests/score.test.js` rewritten (Map-backed storage, stub target, migration cases); new `e2e/highscore.spec.js`; `e2e/hud.spec.js` if it relies on `newHigh` from the registry.
- Docs: CLAUDE.md (storage keys, registry, rules list), README (saved data), CHANGELOG 0.4.0.
- Arcade repo: `config/games.php` entry for `iron-swarm`, then a deploy.
- Art: none.
