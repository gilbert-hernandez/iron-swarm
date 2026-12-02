# Proposal: add-release-workflow

## Why

Vikunja: IS-43. Target version: **0.2.0** (the last ticket of the M1 MVP milestone, so it bumps the minor).

Iron Swarm is going to be hosted on Arcade (arcade.hernandez.solutions), like Gun Hands and Splat Attack. Arcade installs a game from a `.tar.gz` download URL and its SHA-256 listed in `config/games.php`, and shows it at `/games/<slug>` in an iframe. Iron Swarm has no way to make that archive yet. Releases today are a tag and nothing else. This change adds the house release flow (GH-30, refined in SA-31): a version tag produces a GitHub release carrying the archive, its checksum and the values to copy into Arcade. The v0.2.0 release is then listed on Arcade.

The ticket mentions an `ironswarm.hernandez.solutions` subdomain. Gun Hands and Splat Attack don't have their own subdomains: Arcade serves their builds from `public/builds/<slug>/<version>/`. Iron Swarm follows them, so no subdomain is created.

## What Changes

- New GitHub Actions workflow `.github/workflows/release.yml`, started by pushing a `v<major>.<minor>.<patch>` tag:
  - fails before building, changing nothing, if the tag doesn't match `package.json` or `CHANGELOG.md` has no section for that version;
  - runs `npm run check` and a production build;
  - packages the build as `iron-swarm-<version>.tar.gz` (the contents of `dist/` at the archive root, the layout Arcade's `game:install` expects) plus `iron-swarm-<version>.tar.gz.sha256`;
  - creates the GitHub release if it doesn't exist (a pre-release while the version is 0.x, titled `v<version>`, notes from the CHANGELOG section), or keeps the title and notes of a release that already exists;
  - attaches the archive and checksum, and ends the notes with an "Install on Arcade" block giving the exact `version`, `download_url` and `sha256` for `config/games.php`;
  - never replaces an attached archive with different contents, so a hash Arcade already pins can't break.
- Started by hand on any branch, the same workflow is a dry run: same checks, build and packaging, the archive kept as a workflow artifact, no release touched.
- Repeatable archives: the same commit built with the same tools gives the same bytes.
- New scripts: `npm run package` (build and package, no readiness checks; what the workflow runs), `npm run release:check` (is this commit ready to tag?), and `npm run release:archive` (the readiness checks, then the same packaging).
- README "Releasing" section rewritten as the release steps, including the Arcade listing.
- Publishing (after IS-42 clears the audio licence): make the GitHub repository public so Arcade's server can download the archive, tag `v0.2.0` (titled `v0.2.0: M1 MVP`), and add the `iron-swarm` entry to Arcade's `config/games.php` (portrait `aspect_ratio` `9:16`, keyboard, gamepad and touch controls). Then deploy Arcade.

## Non-goals

- An `ironswarm.hernandez.solutions` subdomain (see Why).
- Updating Arcade or the server automatically from the workflow (that would need cross-repo tokens and a server-side trigger).
- Re-running the browser tests in the release workflow. CI already runs them on every push, including the tagged commit, and the release steps say to wait for green CI before tagging.
- Backfilling releases for v0.1.0 to v0.1.5. Their commits have no workflow; v0.2.0 is the first workflow release.
- Arcade high scores (`scores` block, score client): IS-46.
- itch.io (optional, can follow under IS-20).
- Changes to gameplay, the versioning scheme or the CHANGELOG format.

## Capabilities

### New Capabilities

- `release`: how a version tag becomes a GitHub release with an installable, checksummed archive for Arcade; the readiness check before tagging; the dry run; local packaging.

### Modified Capabilities

(none: the `versioning` requirements are unchanged; the release check reuses its CHANGELOG rule.)

## Impact

- New: `.github/workflows/release.yml`; `scripts/release.js` (pure rules: tag parsing and checks, readiness problems, Arcade notes block, upload decision); `scripts/release-ci.js` (the workflow's command line); `scripts/releaseState.js` (reads git for the readiness check); `scripts/release-check.js`; `scripts/release-archive.js`; `scripts/package.js` (build, repeatable archive and checksum); `tests/release.test.js`.
- Changed: `scripts/changelog.js` (adds the CHANGELOG section reader); `jsconfig.json` (typechecks the new scripts); `package.json` (three scripts, version 0.2.0); `README.md`; `CHANGELOG.md`.
- GitHub: the workflow needs `contents: write` with the built-in `GITHUB_TOKEN`. No new secrets. The repository becomes public before the first tag.
- Arcade repo (`~/Arcade`, separate commit as for Splat Attack 0.1.10): `config/games.php`, `tests/Feature/GameCatalogTest.php`, `CHANGELOG.md`; then `deploy/deploy.sh` on the server.
- `release/` is already git-ignored.
