# Tasks

## 1. Release rules

- [x] 1.1 Add `changelogSection(markdown, version)` to `scripts/changelog.js` (design decision 2) and extend `tests/changelog.test.js`: a section in the middle, the last section before link references, `[Unreleased]` not matched, `0.1.1` not matching `0.1.10`, CRLF input, a missing version returns null. Verify `npm test` passes
- [x] 1.2 New `scripts/release.js` with the pure exports from design decision 1 (`compareVersions`, `releaseProblems`, `versionFromTag`, `checkTag`, `arcadeBlock`, `withArcadeBlock`, `uploadDecision`, block markers), ported from `~/SplatAttack/scripts/release.js` and importing `changelogSection` from `changelog.js`. The Arcade block's comment says it is for Arcade's `config/games.php`
- [x] 1.3 New `tests/release.test.js`, ported from Splat Attack's: tag parsing (`v0.2.0`, `v1.2`, `demo-test`, empty), a version mismatch message naming both versions, a missing CHANGELOG section, readiness problems (dirty, not `master`, CHANGELOG mismatch, tagged locally or on origin, below the newest tag, origin unreadable, `tagIsHere` accepted, every problem listed at once), the Arcade block appended once and replaced without duplicates (CRLF notes too), and the three upload decisions (hash compared case-insensitively). Verify `npm test` passes

## 2. Commands

- [x] 2.1 New `scripts/release-ci.js` (`check <tag>`, `notes <version> <out>`, `decide <existing|-> <new>`, `arcade-notes <in> <version> <url> <sha256> <out>`; errors print `::error::` and exit 1), `scripts/releaseState.js`, `scripts/release-check.js`. Add `"release:check"` to `package.json`. Verify by hand: `node scripts/release-ci.js check v0.1.5` prints `0.1.5`; `check v9.9.9` fails naming both versions; `decide - abc` prints `upload`; `decide abc def` exits 1; `npm run release:check` on this branch lists "not master" and the existing `v0.1.5` tag
- [x] 2.2 New `scripts/package.js` exporting `packageBuild()` (design decision 3) and `scripts/release-archive.js` (readiness gate, then `packageBuild()`). Add `"package"` and `"release:archive"` to `package.json`. Verify: `npm run package` twice prints the same hash; `tar -tzf release/iron-swarm-<version>.tar.gz` shows `./index.html`, `./assets/…` and no wrapping folder; `(cd release && sha256sum -c *.sha256)` passes; `git status` doesn't list `release/`; `npm run release:archive` on this branch refuses and writes nothing
- [x] 2.3 Add the new scripts to `jsconfig.json`'s `include` (design decision 9). Verify `npm run typecheck` and `npm run lint` pass

## 3. Workflow

- [x] 3.1 New `.github/workflows/release.yml` (design decision 5), ported from `~/SplatAttack/.github/workflows/release.yml` with `iron-swarm` names and a header comment explaining the tag run and the dry run. Verify `npx prettier --check .github/workflows/release.yml` passes. The workflow itself is exercised in 4.3 and 4.4

## 4. Docs, checks and verification

- [x] 4.1 Rewrite the README "Releasing" section: bump and add the CHANGELOG section on the ticket branch; merge `--ff-only`, push and wait for green CI on `master`; `npm run release:check`; for a milestone, create the `vX.Y.Z: <milestone>` pre-release by hand first; push the annotated tag; what the workflow does; copy the Install on Arcade values into Arcade's `config/games.php` (Iron Swarm's entry: `aspect_ratio` `9:16`), commit, push and run `deploy/deploy.sh` on the server; the dry run; `npm run package` and `release:archive`; the never-replace rule and how to remove an asset by hand only when Arcade doesn't use it yet. Update the Scripts table and the `scripts/` line in Project layout, and drop the "IS-43 adds…" sentence. Check that every command it names exists in `package.json`
- [x] 4.2 Run `openspec validate add-release-workflow --strict`, `npm run check` and `npm run e2e`. All pass
- [x] 4.3 Manual check from a sub-path, as Arcade serves it: extract `release/iron-swarm-<version>.tar.gz` into `<tmp>/builds/iron-swarm/<version>/`, run `python3 -m http.server 8099` in `<tmp>`, and open `http://localhost:8099/builds/iron-swarm/<version>/index.html` in the browser. Check:
  - The title shows the `package.json` version with no `-dev`
  - Art, music, SFX and waves load (no 404s in the Network tab, no console errors)
  - A run plays through wave 1, and pause and mute work, on keyboard, gamepad and touch (device mode)
  - `?wave=3` and the K key do nothing, and `window.__GAME__` is undefined
  - Also try it in a 9:16 iframe: a scratch `frame.html` in `<tmp>` with `<iframe src="builds/iron-swarm/<version>/index.html" style="height:90vh;aspect-ratio:9/16" allow="fullscreen">`, and check keyboard and gamepad input reach the game after clicking into it
  - Headless 2026-12-01: the 0.2.0 archive (sha256 `be21528e…07ea`) served from `/builds/iron-swarm/0.2.0/` and inside a 9:16 iframe showed `V0.2.0`, with no failed requests or console errors; `?wave=3` and `window.__GAME__` did nothing. Gilbert played it (keyboard, gamepad, touch) and it works as expected
- [x] 4.4 After merging to `master` and green CI: start a dry run (`gh workflow run release.yml --ref master`), confirm it passes, download its artifact (`gh run download`), run `sha256sum -c` on it, confirm the hash equals a local `npm run package` of the same commit, and confirm `gh release list` is unchanged
  - Done 2026-12-01 (run 46816502445 on 3892fb1, after green CI run 46815082211): passed, `sha256sum -c` OK, hash `07910820…6f83` equal to a local `npm run package` of the same commit, still no releases
- [x] 4.5 Publish (after archiving, and only once IS-42 is done and david has agreed): make `gilbert-hernandez/iron-swarm` public; create the `v0.2.0: M1 MVP` pre-release by hand; tag `v0.2.0` on the archive commit and push it. Confirm the release has the CHANGELOG notes, the archive, the `.sha256` and one Install on Arcade block whose `download_url` downloads without logging in and whose `sha256` matches. Then, in `~/Arcade`, add the `iron-swarm` entry (design decision 7) with a catalog test line and a CHANGELOG entry, run its tests, commit "Iron Swarm 0.2.0" and push, and run `deploy/deploy.sh` on the server (ask Gilbert for SSH access). Open `https://arcade.hernandez.solutions/games/iron-swarm`, check that it loads and plays, and post the link on IS-43 and IS-20
  - Done 2026-12-01: IS-42 closed (audio licensed to david); repo made public; `v0.2.0: M1 MVP` pre-release created by hand and tag `v0.2.0` on 7bca064 pushed; release run 46818640541 attached the archive (sha256 `39adb5ea…22be`, downloads without login, equal to a local build) and one Install on Arcade block; Arcade commit 855eb59 "Iron Swarm 0.2.0" deployed; live at https://arcade.hernandez.solutions/games/iron-swarm (9:16 frame, `V0.2.0`, no failed requests)

## 5. Finish

- [x] 5.1 Bump `package.json` to 0.2.0 and add the dated `CHANGELOG.md` section for IS-43 (release workflow and dry run, repeatable archives, `npm run package`/`release:check`/`release:archive`, the Arcade listing, the end of the M1 MVP milestone; no gameplay changes). Verify `npm test` passes
