# Iron Swarm headless tests

**These scripts don't run on the Vite build.** They are being replaced by Playwright specs in IS-38.

Dev tooling only; not loaded by the game. The scripts drive the game in headless Microsoft Edge with `playwright-core`.

## Setup (once, outside the project)
```
mkdir %TEMP%\ironswarm-tests && cd %TEMP%\ironswarm-tests
npm init -y && npm i playwright-core@1
```
Copy the scripts into that folder and run them there: Node resolves `playwright-core` from the script's own folder, not the working directory. For example:
`copy "D:\Phaser Projects\IronSwarm\tools\tests\*.mjs" .` then `node test-waves.mjs <screenshot-dir>`.

Serve the game first: `npx http-server "D:\Phaser Projects\IronSwarm" -p 8765 -c-1`.

## Suites (all passing on 2026-11-29 after IS-17, no console errors)
| Script | Checks | Args |
|---|---|---|
| test-controls.mjs | 21: arrows + Space, fake standard gamepad, drag, tap, prompts | `<url> <screenshot.png>` |
| test-waves.mjs | 27: 5 waves dock with the right mix, bonus, boss after wave 5, loop 2 | `<outDir>` |
| test-dives.mjs | 10: dives, enemy fire, ramming, game over by the swarm | `<outDir>` |
| test-boss.mjs | 16: Hive Queen zones, phases, dive, defeat, loop 2 HP | `<outDir>` |
| test-audio.mjs | 20: all sounds load, music switching, mute (M / Back / icon), extra lives (every 10k, cap 6), hit-stop | `<outDir>` |
| test-hud.mjs | 12: IS-14 art + bitmap font, Title attract loop, stage badge, life icons, bonus banner, boss bar crop, GameOver new high | `<outDir>` |
| test-powerups.mjs | 18: IS-17 carrier + halo, carrier rate ≈40 %, drop table, spread levels 1–4 + cap, max bonus, HUD icon, reset on death, 1UP + 10k lives + cap, pre-boss 1UP, hull-break drop | `<outDir>` |
| test-bg.mjs | 9: IS-11 layers load, parallax order, scroll direction + whole-pixel snap, Title/Game/boss screenshots | `<outDir>` |
| bot.mjs | autopilot for balance data: logs stage reached, deaths by cause, boss time | `<runId> <minutes> [?wave=N]` |

The tests use a `window.__god` override of `player.canBeHit` (god mode), and call `hitPlayer()` directly because the K key is off.
