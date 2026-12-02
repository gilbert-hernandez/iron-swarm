# Tasks

## 1. Client and rules

- [ ] 1.1 Copy `~/Arcade/resources/js/scores/client/arcade-scores.js` unchanged to `src/util/arcadeScores.js`; add it to `.prettierignore` (with a comment naming IS-46) and to the ESLint randomness exemption (design §1). Verify `cmp` reports the copy identical and `npm run lint` and `npm run typecheck` pass (config overrides only, never edits to the copy).
- [ ] 1.2 Add `ARCADE_SCORES` (`game: 'iron-swarm'`, `mode: 'default'`) to `src/config.js` and mark `HIGH_SCORE_KEY` as the legacy key. Rewrite `src/rules/score.js`: keep `updateHighScore`, change `loadHighScore` to read through the client, add `recordRun` and `migrateLegacyHighScore`, remove `saveHighScore` (design §1, §4). Rewrite `tests/score.test.js` with the cases in design "Testing". Verify `npm test` passes.

## 2. Game wiring

- [ ] 2.1 `Game`: `playMs` (in `update`), `kills` (in `killEnemy`), `debugUsed` (`?wave=N` and the K callback), `runEnded`; `addScore` stops saving and setting `newHigh`; new `endRun()` records once and sets `highScore`/`newHigh` (design §2, §3). Call it from the game-over timer before launching GameOver. Verify by running the existing e2e suites for waves, dives, hud and boss.
- [ ] 2.2 `Pause.quit()` calls Game's `endRun()` before stopping the scenes; `Preload.create()` calls `migrateLegacyHighScore()`. Verify with the pause e2e spec, plus a quick check in the dev server that quitting after scoring shows the score on Title.

## 3. E2E

- [ ] 3.1 New `e2e/highscore.spec.js` covering design "Testing" 1–5 (fresh → new best → Title; lower run; quit; migration; framed post through a `page.route` same-origin page; `?wave=6` and K not recorded). Set exact scores inside one `inGame` call and use `loseAllShips`. Run it, then the full `npm run e2e`, and fix anything the new end-of-run saving broke (e.g. checks that expected the save mid-run).

## 4. Docs and version

- [ ] 4.1 CLAUDE.md: storage keys (`arcade.scores.v1.iron-swarm`, legacy `ironswarm.highScore`), the `score` rules list, `newHigh` set by `endRun()`, the copied client and its "don't edit" rule. README: saved data, if it lists storage. Verify the docs name the real functions (`grep`).
- [ ] 4.2 Manual check: `npm run dev`; play a run to Game Over → NEW HIGH SCORE!, Title shows HIGH SCORE n; reload → still shown; a lower run → no banner; score, pause, QUIT TO TITLE → kept; open `?wave=6` and press K → not recorded. In DevTools, inspect `localStorage['arcade.scores.v1.iron-swarm']` (`best.default`, `pending` with stage, loop, kills and a sensible `timeMs`). Set `localStorage['ironswarm.highScore']='99999'` and remove the Arcade key, reload → Title shows 99999.
- [ ] 4.3 Bump `package.json` to 0.4.0 and add the dated CHANGELOG `0.4.0` section naming IS-46. Run `npm run check`, `npm run build`, `npm run e2e` and `openspec validate adopt-arcade-scores --strict`; all pass.

## 5. Release and Arcade (after merge)

- [ ] 5.1 Measure limits: `npm run balance` (at least 5 runs); record the best score and the highest score per second in the IS-46 ticket, and pick `max_score` / `max_per_second` with headroom (design "Migration Plan" 2).
- [ ] 5.2 Tag `v0.4.0` (message `v0.4.0: IS-46 Arcade Scores v1`), let `release.yml` publish the archive, then update `~/Arcade/config/games.php` (`iron-swarm` 0.4.0, `download_url`, `sha256`, `scores` block), commit in Arcade, and deploy with `deploy/deploy.sh` after Gilbert confirms. Smoke test on prod: a run reaches the Iron Swarm board and `/scores`, and Title shows the browser's best.
