# Tasks

## 1. Check the specs

- [x] 1.1 Re-read each new spec (`controls`, `waves`, `dives`, `boss`, `powerups`, `lives`) next to its sources in design.md decision 1 and its e2e file, and fix any requirement or scenario that doesn't match the code. Record any mismatch found in design.md
- [x] 1.2 Do the same for `audio`, `hud`, `game-feel`, `game-flow`, `background` and the two `assets` additions
- [x] 1.3 Run `openspec validate document-baseline --strict`. It passes

## 2. Docs

- [x] 2.1 Correct `docs/design.md` per design.md decision 3 (sway ±30 px, breathe ±5 %, the Queen's core as a 48 × 48 px area 70 px below her centre, wave 1's paths, entry groups of 2–10), and add a line under the header saying the behaviour contract is `openspec/specs/` and changes go through OpenSpec
- [x] 2.2 Fix the `JUICE.popupMinPoints` comment in `src/config.js` (pop-ups are for kills worth ≥ 100; bonuses use banners). Comment only
- [x] 2.3 Trim CLAUDE.md per design.md decision 5: keep the code map (scenes, registry keys, events, method names, storage, debug, input rule, art pipeline, art direction), drop the player-facing rules and numbers now in specs, and replace the "IS-44 will…" note with "the source for behaviour"
- [x] 2.4 Add `openspec/specs/` to the README's opening line next to `docs/design.md` and `ASSETS.md`

## 3. Verification

- [x] 3.1 Run `npm run check` and `npm run e2e`. All pass with no test changes
  - Done 2026-12-01: `npm run check` (148 unit tests) and `npm run e2e` (47 passed, 6.4 min) on the branch, no test files touched
- [x] 3.2 Manual check: run `npm run dev`, open http://localhost:5180 and play wave 1 to wave 2, then `?wave=6` for the Queen. Check a sample of scenarios by eye: dives only after the wave docks; the no-miss +500; STAGE banners; armour sparks vs core hits; phase 2 at half the bar with CORE BREACHED, a dropped capsule and a telegraphed dive; QUEEN DESTROYED +5000 then STAGE 7. Note anything that contradicts a spec and fix the spec (task 1.1)
  - Done 2026-12-01: Gilbert played it in the browser and everything matched the specs

## 4. Finish

- [x] 4.1 Bump `package.json` to 0.2.1 and add the dated `CHANGELOG.md` section for IS-44 (baseline specs for 11 capabilities plus the `assets` additions, `docs/design.md` corrections, CLAUDE.md trimmed; no gameplay changes). Verify `npm test` passes
