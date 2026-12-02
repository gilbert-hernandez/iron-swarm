# Design

## Context

See proposal.md for why. Today:

- `Game.addScore()` calls `updateHighScore` and, on a new high, sets `highScore` and `newHigh` in the registry and calls `saveHighScore` (writes `ironswarm.highScore` through `src/util/storage.js`) **mid-run**.
- Title's high-score panel calls `loadHighScore()`; Game seeds the registry's `highScore` from it; the HUD reads the registry; GameOver reads `highScore` and `newHigh` from the registry.
- `Pause.quit()` stops HUD and Game and starts Title. `Game.hitPlayer()` launches GameOver 1 s after the last ship is lost.
- Debug (dev only): `startWaveFrom(location.search, DEBUG.enabled)` and `controls.onDebugKill(...)`.
- Nothing counts kills or play time yet.

What the contract fixes (`~/Arcade/docs/high-scores.md`): the key `arcade.scores.v1.<slug>` holds `{ best: { <mode>: { score, at, gameVersion } }, pending: [entry…] }` and is written through the client; `score` and `timeMs` are safe integers ≥ 0; the client posts to `window.parent` on its own origin only when framed; copy the client unchanged; don't record debug runs. Arcade's server rejects an entry whose `gameVersion` isn't the catalog version, and checks `score ≤ max_per_second × (seconds + slack)` and `score ≤ max_score`.

## Goals / Non-Goals

**Goals:** one recorded entry per real run, the HUD still feeling live, old bests kept, the game unaffected by storage trouble, and the rules in `src/rules/` with Vitest coverage, like every other rule since IS-45.

**Non-Goals:** catching state edits made from the console or by e2e helpers (the contract accepts this; the server's limits cover the rest); saving on tab close.

## Decisions

### 1. Client copied unchanged into `src/util/`; Iron Swarm's logic in `src/rules/score.js`

`src/util/arcadeScores.js` is a byte-for-byte copy (checked with `cmp` against Arcade at 39f61a8, the same copy Gun Hands carries). It goes in `.prettierignore`. ESLint's randomness rule would fail on its `Math.random()` id fallback, so `eslint.config.js` adds it to the randomness exemption next to `src/util/rng.js`, with a comment on why. If `tsc` flags it, the fix is config for that file, never an edit.

`src/rules/score.js` (Phaser-free, tested) holds everything game-specific:

| Function | Does |
|---|---|
| `updateHighScore(score, high)` | Unchanged. Drives the live HUD. |
| `loadHighScore({ storage })` | The `default` best's score, or 0 when there is none or storage is blocked. Callers keep getting a number, so Title and Game change little. |
| `migrateLegacyHighScore({ storage, now })` | Decision 4. Returns true if it wrote. |
| `recordRun(run, { storage, target, gameVersion, warn })` | `run = { score, timeMs, stage, loop, kills, debugUsed }`. Returns null without recording for a debug run. Otherwise builds the entry (`Math.round(timeMs)`, `gameVersion` defaulting to `__APP_VERSION__`, `stats: { stage, loop, kills }`), calls `recordScore`, and returns `{ best, isNew }`. A `TypeError` from the client becomes a dev-only warning and null. |

`saveHighScore` is removed. `HIGH_SCORE_KEY` stays in `src/config.js` with a comment that it's the legacy key, read only by the migration. `ARCADE_SCORES = { game: 'iron-swarm', mode: 'default' }` joins it.

Rejected: a separate `src/score/` folder as in Gun Hands. Iron Swarm's convention (CLAUDE.md, IS-45) is that rule decisions live in `src/rules/` and storage access in `src/util/`.

### 2. Live HUD, recording at the end of the run

- `Game.addScore()` keeps calling `updateHighScore` and sets the registry's `highScore` when it's passed, but no longer sets `newHigh` or saves.
- `Game.endRun()` records the run once (a `runEnded` flag guards it) and puts the result in the registry: `newHigh = isNew`, and `highScore = best.score` when there is a best, else it keeps the live value (blocked storage). Returns the result.
- Callers: `hitPlayer()`'s game-over timer calls `endRun()` just before `scene.launch('GameOver')`; `Pause.quit()` calls `this.scene.get('Game').endRun()` before stopping the scenes. GameOver keeps reading `highScore`/`newHigh` from the registry, which now come from the client's result, so "NEW HIGH SCORE!" uses `isNew` as the ticket asks.

Rejected: recording in `GameOver.create()` (as Gun Hands does). Quit-to-title doesn't pass through GameOver, so Game would need a second path anyway; one `endRun()` on Game, called from both exits, keeps the "once per run" guard in one place.

### 3. Run stats

- **Play time:** `this.playMs += delta` in `Game.update()`. Phaser doesn't call `update` on a paused scene, so the pause menu, the hidden-tab/blur pause and the frozen Game Over don't count. Hit-stop still counts (it's play).
- **Kills:** `this.kills++` in `killEnemy()`, which every enemy kill passes through (shots, rams, boss summons). The Hive Queen herself isn't counted; `loop` already says how many queens fell.
- **Stage / loop:** the registry's `stage` and `loop` at the end.
- **Debug:** `this.debugUsed = startWave !== null` in `create()`, and the `onDebugKill` callback sets it before calling `hitPlayer()`. Both only exist when `DEBUG.enabled`, so production is always false.

e2e helpers (`killPlayer`, `godMode`) go through `__GAME__` and aren't marked, so e2e runs are recorded. That's what the new e2e tests need, and harmless elsewhere since each test has a fresh profile.

### 4. Migration of `ironswarm.highScore`

Run once per page load from `Preload.create()`. It reads the old key with `loadNumber`; if it isn't a whole number above 0, it stops. It then reads the Arcade key raw:

- unparseable JSON or not an object → stop (never write a key we couldn't read, the same rule Arcade's page follows);
- already has a valid `best.default` → stop;
- otherwise set `best.default = { score, at: now().toISOString(), gameVersion: 'pre-0.4.0' }`, keep every other field (`pending`, other modes) as read, and write it back.

This is the one place the game writes the Arcade key without the client: the client has no "set best" call, and going through `recordScore` would queue a fake run (no time, no stats) for Arcade's leaderboard. The written shape is exactly what the client's `sanitize` accepts, so `loadBest` reads it. The old key is left alone (the ticket allows it), so a rollback to 0.3.x still finds its high score.

### 5. ESLint, types and the `__APP_VERSION__` default

`recordRun` defaults `gameVersion` to `__APP_VERSION__`, already defined for Vitest (`tests/version.test.js` relies on it). Tests pass `gameVersion` explicitly anyway, so they don't change with each bump.

## Testing

- **Vitest** `tests/score.test.js` (Map-backed storage, stub target), replacing the `ironswarm.highScore` save/load cases:
  - `loadHighScore`: no key → 0; a best → its score; corrupt key → 0; blocked storage → 0.
  - `recordRun`: first run → `isNew`, best saved, one `pending` entry with `game`, `mode`, `score`, `timeMs` rounded, `gameVersion`, `stats { stage, loop, kills }`; a tie or lower run → not new, still queued; `debugUsed` → null and nothing written; a stub target gets `{ type: 'arcade:score', … }` with the pending id; target `null` → nothing posted; blocked storage → `isNew: false`, no throw; score 1.5 → null, warning called, no throw.
  - `migrateLegacyHighScore`: old 25000 + no Arcade key → best 25000, `pending` empty; old 25000 + best 30000 → unchanged; old missing / 0 / `abc` → no write; Arcade key `abc` → no write; Arcade key with pending but no best → best added, pending kept; running it twice writes once.
  - `ARCADE_SCORES` slug and mode match the contract's slug pattern.
- **E2E** new `e2e/highscore.spec.js`:
  1. Fresh profile: set a known score, `loseAllShips` → GameOver shows NEW HIGH SCORE!, the key's best and newest `pending` match; back on Title the panel shows that score. A second, lower run → no banner, best unchanged, two `pending` entries.
  2. Quit: set a score, pause, QUIT TO TITLE → Title shows it and one entry is queued.
  3. Migration: an init script sets `ironswarm.highScore` to 25000 → Title shows 25000, the Arcade key's best is 25000 and `pending` is empty.
  4. Framed: a same-origin page from `page.route` (`/__frame.html` with `<iframe src="/">`) collects `message` events; a run in the frame delivers one `arcade:score` whose id matches the newest `pending` entry.
  5. Debug: a run opened with `?wave=6` → nothing recorded; a run ended with K → nothing recorded.
  6. Blocked storage: the existing blocked-storage check (if any) keeps passing; GameOver shows no banner.
- `e2e/hud.spec.js` sets `newHigh` in the registry directly, which still works; it's re-run.

## Risks / Trade-offs

- [A tab closed mid-run loses the record] → accepted (decided 2026-12-02); the HUD still shows it live, and Game Over and quit both save.
- [Kills, time and stage could be wrong and Arcade's limits reject real runs] → the limits are set from measured bot runs with headroom (Gun Hands needed ARC-17 for long runs), and the refused-score message on the Arcade page makes a bad limit visible.
- [Copy drift from Arcade's client] → `cmp` at apply time; the header says where to re-copy from.
- [Old `pending` entries from a dev build at another version] → dev (localhost) and Arcade don't share an origin, and the server rejects version mismatches anyway.

## Migration Plan

1. Merge and release v0.4.0 as usual (tag → `release.yml` → tarball + sha256).
2. Measure limits: `npm run balance` (several runs) for score and time; take the highest score per second and the highest score, add headroom (×2 per-second, a round `max_score` well above the best run).
3. In `~/Arcade/config/games.php`: `iron-swarm` → `version` 0.4.0, the new `download_url`/`sha256`, and `scores` (`modes: ['default']`, `label: 'Score'`, `max_score`, `max_per_second`). Commit, deploy with `deploy/deploy.sh`.
4. Smoke test on prod: a run on arcade.hernandez.solutions/games/iron-swarm reaches the board, and Title shows the browser's best.

Rollback: re-point the catalog to 0.2.0 and drop the `scores` block. Players' old `ironswarm.highScore` is still there for older builds.
