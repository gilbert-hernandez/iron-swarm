# Design

## Context

- Splat Attack's SA-31 is the newest version of the house release flow (first written for Gun Hands in GH-30). Its scripts are split into pure rules (`scripts/release.js`), the workflow's command line (`release-ci.js`), git reading (`releaseState.js`), `release-check.js`, `release-archive.js` and `package.js`. Its workflow (`.github/workflows/release.yml`) has made SA and GH releases that Arcade installed in production. This change ports SA-31.
- Iron Swarm already has `scripts/changelog.js` (`newestChangelogVersion`, used by `tests/changelog.test.js`), `base: './'` in `vite.config.js`, relative asset-pack URLs, and the version and commit injected at build time from `package.json` and git. It has no other release scripts.
- `jsconfig.json` typechecks `src/`, `tests/` and only `scripts/changelog.js`.
- Arcade (`~/Arcade`): `GameInstaller` downloads `download_url`, checks it against `sha256`, refuses absolute or `..` paths and needs `index.html` at the archive root. It installs to `public/builds/<slug>/<version>/`, and the game page frames `index.html` in an iframe with `allow="fullscreen"`, sized from `aspect_ratio` (any `W:H`; the width is limited by the window height, so `9:16` fits a portrait game). New games were added with a direct Arcade commit ("Splat Attack 0.1.10": catalog entry, catalog test, CHANGELOG line), then `deploy/deploy.sh` on the server installs missing builds.
- `gilbert-hernandez/iron-swarm` is private, so the server can't download a release asset from it. Gilbert chose to make it public before the first tag (2026-12-01), as GH and SA are.

## Goals / Non-Goals

**Goals:**
- The same workflow and commands as Splat Attack, so all three games are released the same way.
- One packaging function used by the workflow, `npm run package` and `npm run release:archive`.

**Non-Goals:**
- Sharing code between the game repos (a package or a reusable workflow). Separate small copies are simpler until the game template repo exists.

## Decisions

1. **Same file split as Splat Attack.** `scripts/release.js` holds pure exports with JSDoc types: `compareVersions`, `releaseProblems`, `versionFromTag`, `checkTag`, `arcadeBlock`, `withArcadeBlock`, `uploadDecision`, plus `BLOCK_START`/`BLOCK_END`. `scripts/release-ci.js` holds the `check | notes | decide | arcade-notes` commands, which read files and print `::error::` lines. `releaseState.js` reads git (branch, clean tree, local and origin tags, where the tag points) for `release-check.js` and `release-archive.js`. *Alternative:* Gun Hands' single `release.js` with a CLI block at the bottom; rejected so the tests import nothing that touches the filesystem or git.

2. **CHANGELOG parsing stays in `scripts/changelog.js`.** Add `changelogSection(markdown, version)` next to `newestChangelogVersion`; `release.js` and `releaseState.js` import from it. SA keeps a second copy of `newestChangelogVersion` in `release.js`; Iron Swarm already has one shared module, so it isn't duplicated. The section reader stops at the next `## ` heading or at the link reference definitions at the end of the file, and escapes the dots so `0.1.1` doesn't match `0.1.10`.

3. **`scripts/package.js` exports `packageBuild()` and runs it when called directly.** It runs `vite build`, checks that `dist/index.html` exists, writes `release/iron-swarm-<version>.tar.gz` with `tar --sort=name --owner=0 --group=0 --numeric-owner --mtime=@<commit time> -cf - -C dist . | gzip -n -9`, then the `.sha256` file in `sha256sum` format. The time comes from `SOURCE_DATE_EPOCH`, else `git log -1 --format=%ct`, else 0. `release-archive.js` runs `currentProblems(true)` (which accepts the version's tag when it points at this commit) and then calls `packageBuild()`.

4. **Tag check uses the CHANGELOG section.** `checkTag(tag, pkgVersion, changelog)` fails when the tag isn't `vX.Y.Z`, when it differs from `package.json` (the message names both), or when there is no `## [X.Y.Z]` heading. `npm test` already requires the newest dated section to equal `package.json`, so the two agree on any green commit.

5. **Workflow = Splat Attack's, with the names changed.** Triggers: `push: tags: ['v[0-9]+.[0-9]+.[0-9]+']` and `workflow_dispatch` (every publish step is `if: github.event_name == 'push'`). `permissions: contents: write`, per-ref `concurrency` that doesn't cancel, `timeout-minutes: 15`. Steps: checkout with `fetch-depth: 0` (so the build's commit and the archive time match the tag), Node 24 with the npm cache, tag check (push only), `npm ci`, `npm run check`, `npm run package` with `version`/`archive`/`sha256` outputs, `release/` uploaded as artifact `iron-swarm-<version>` for 30 days, then publish: read the release and the attached archive's `digest` (download and hash it when the API gives none) → `decide` (`upload | skip | conflict`; conflict exits 1 before anything changes) → create the release if missing (`--verify-tag`, `--prerelease` while major is 0, notes from the CHANGELOG) → upload the archive unless `skip`, upload the `.sha256` with `--clobber` → rewrite the notes with the marker-delimited Install on Arcade block, replaced rather than repeated → job summary. Action versions match `ci.yml` (`@v7`).

6. **No browser tests in the release job.** CI runs them on the same commit, and the README steps say to wait for green CI and `release:check` before tagging. A test in the release job would add about 15 minutes of software-WebGL runtime for no new coverage.

7. **Arcade entry, by hand in the Arcade repo.** After the v0.2.0 release exists, one Arcade commit adds the `iron-swarm` entry after `splat-attack` with the title and a one-line description, the controls for keyboard, gamepad and touch, `thumbnail` null, `aspect_ratio` `9:16`, and `version`, `download_url` and `sha256` copied from the Install on Arcade block, `published` true. No `scores` block (IS-46). It adds a catalog test line and an Arcade CHANGELOG entry, as "Splat Attack 0.1.10" did. Then `deploy/deploy.sh` on the server installs the build. *Alternative:* an `ironswarm.hernandez.solutions` vhost serving the archive directly; rejected because GH and SA live only in Arcade, and Gilbert named the Arcade host.

8. **Milestone title.** v0.2.0 closes M1 MVP, so its release is created by hand as `v0.2.0: M1 MVP` (pre-release) before the tag is pushed, and the workflow keeps that title. Later patch tags get the default `v<version>` title.

9. **Typecheck the new scripts.** Add the six new `scripts/release*.js`/`package.js` files to `jsconfig.json`'s `include`, but not all of `scripts/` (the bot, balance and recorder scripts aren't typed today).

## Risks / Trade-offs

- [Gamepad in Arcade's iframe: browsers may limit the Gamepad API in cross-origin frames, and Arcade's iframe only allows `fullscreen`] → The frame is same-origin (Arcade serves the build itself), which the default policy allows. The live gamepad test in IS-20 confirms it; if it fails, Arcade's iframe needs `allow="fullscreen; gamepad"` (an Arcade ticket, not this change).
- [Iron Swarm pauses on `BLUR`, so clicking the Arcade page outside the frame pauses the game] → Intended: same as switching tabs. Noted for the live test.
- [Making the repo public exposes the art (all rights reserved) and audio in git] → Both already ship in the public build. Gated on IS-42 for the audio. `ART-LICENSE.md` states the art terms. Gilbert confirms with david before flipping it.
- [Repeatability depends on tool versions: a different `tar`, `gzip` or Vite can change the bytes] → Only the workflow's archive is published and pinned; local archives are for checking. The never-replace rule protects the published one.
- [A bad archive is published and pinned] → Fix forward with a patch version. The README explains removing an asset by hand only for a release Arcade doesn't use yet.
- [A tag is pushed before CI finishes on master] → `release:check` and the README steps say to wait; the release job still runs unit tests and fails on a broken commit before touching the release.
- [The job fails after creating the release but before uploading] → Re-running is safe: it finds the release, sees no archive, and uploads.

## Migration Plan

1. Implement on `is-43-add-release-workflow`, merge to `master` with `--ff-only`, wait for green CI, then run a dry run (`gh workflow run release.yml --ref master`) and check its artifact against a local `npm run package`.
2. Archive the change (specs merged into `openspec/specs/`).
3. Once IS-42 is done and david is OK with it: make the repository public, create the `v0.2.0: M1 MVP` pre-release by hand, tag `v0.2.0` on the archive commit and push it. The workflow attaches the archive, the checksum and the Install on Arcade block.
4. Arcade commit with the `iron-swarm` entry, push, `deploy/deploy.sh` on the server. Check `/games/iron-swarm` and record the link on IS-43; IS-20 does the full device testing.
5. Rollback: remove the Arcade entry (or set `published` false) and deploy; delete `.github/workflows/release.yml` to stop releases.
