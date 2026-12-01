# Design

## Context

See proposal.md for the motivation. Facts that shape the approach:

- `public/assets/asset-pack.json` is the only list of assets. It has 27 texture keys (7 spritesheets, 11 single images, 9 Aseprite sheets) plus 19 audio keys and `waves`. Phaser loads it; nothing else reads it.
- The pixel-filter list is a local `const pixelKeys` inside `Preload.create()` (`src/scenes/Preload.js:39`). Preload imports Phaser, so Vitest can't import it. `src/config.js` is Phaser-free.
- `src/util/version.js` already has a pure `versionLabel()`; `vite.config.js` defines `__APP_VERSION__` / `__APP_COMMIT__`, and Vitest uses the same config, so the constants exist under test. `src/types/globals.d.ts` declares them for `tsc`.
- `CHANGELOG.md` already has dated sections 0.1.0 to 0.1.4 (the 0.1.0 backfill of IS-1 to IS-18 asked for in the audit is done).
- There's no `scripts/release.js` yet (IS-43). Saddle Shot's changelog test imports `newestChangelogVersion` from its release script.
- `openspec/config.yaml` already carries the full project context (gameplay, stack, art pipeline, palettes, versioning).
- The art source folders (`../IronSwarm Art`, `../Basic Template`, `../Shared Assets`) are missing (IS-33, open).

## Goals / Non-Goals

**Goals:**

- The tests catch drift between `ASSETS.md`, the pack, the files on disk and the pixel-key list, without loading Phaser.
- The README is the place a person goes for how-to; CLAUDE.md shrinks to what an agent needs that isn't anywhere else.

**Non-Goals:**

- Generating `ASSETS.md` from the pack, or the pack from `ASSETS.md`. Both stay hand-edited; the test keeps them honest.
- Checking audio files (the pack already lists `.ogg` + `.m4a`, and the audio e2e spec plays them).

## Decisions

### 1. `ASSETS.md` table format, parsed by the test

One table per ticket group, every row in this exact shape:

`| IS-n | \`key\` | \`assets/…/file.png\` | W×H | frames | pixel/smooth | notes |`

- W×H is the **file's** frame size (what david exports, already ×2/×3 for pixel art), not the on-screen size; the notes give the export scale and display size, e.g. "Aseprite 40×40 drawn at 20 px, ×2".
- Single images use frames `1` and W×H = the full image.
- The test parses rows with one regex (as Gun Hands' `manifest.test.js` does) and ignores every other line, so prose and other tables are free-form.

Alternative: a JSON/YAML block in `ASSETS.md`. Rejected: david reads it as a document, and both sister games use tables.

### 2. What the test compares

For each texture key (`image`, `spritesheet`, `aseprite` in the pack):

| Check | Source of truth |
| --- | --- |
| key set equal | pack ↔ ASSETS.md rows |
| file path | pack `url` / `textureURL` ↔ row |
| frame size | spritesheet `frameConfig` ↔ row |
| PNG size = W·frames × H | PNG header (bytes 16–23, `IHDR`) ↔ row |
| Aseprite frame count, frame size, tag = key (or the tag named as `tag <name>` in the row's notes) | sheet JSON ↔ row |
| pixel/smooth | `PIXEL_KEYS` ↔ row |

PNG size is read with `readFileSync` and `DataView.getUint32`, so no image library is added. Failure messages use `expect(actual, '<key> frame size').toBe(expected)` so the key appears in the output.

### 3. `PIXEL_KEYS` in `src/config.js`

Move the array as-is to `export const PIXEL_KEYS = [...]` with a one-line comment; Preload imports and loops over it as before. This is the smallest change that makes the list testable. Alternative: parse `Preload.js` as text in the test. Rejected as brittle.

### 4. `scripts/changelog.js`

A Phaser-free module exporting `newestChangelogVersion(markdown)`: the first `## [x.y.z] - YYYY-MM-DD` heading, skipping `[Unreleased]`; `null` if none. Same name and behaviour as Saddle Shot's, so IS-43's `scripts/release.js` imports it instead of duplicating it. `tests/changelog.test.js` is SS's file with the import path changed, plus small parser cases (Unreleased skipped, none found → null). `tests/version.test.js` is SS's file verbatim.

ESLint already lints `scripts/` with Node globals. `jsconfig.json` only type-checks `src/` and `tests/`, so add `scripts/changelog.js` to its `include` (just that file: the bot scripts were never written for `tsc`).

### 5. CLAUDE.md split

| Content now in CLAUDE.md | Goes to |
| --- | --- |
| Overview, Running, ports, checks, e2e, balance/record | README (Scripts, Ports, Code checks, Browser tests, Dev shortcuts) |
| Debug flags (`?wave`, K, `__GAME__`) | README Dev shortcuts |
| Full input mapping | README Controls table (`docs/design.md` keeps the authoritative table) |
| Art keys, sizes, frame counts, sheets, export flow | `ASSETS.md` |
| Project context | already in `openspec/config.yaml` (no change) |
| Architecture (systems, events, registry, Controls rule, pause, juice, power-ups, audio) | **stays** in CLAUDE.md, condensed; IS-44 turns it into specs and trims it |
| Art direction (concept B / A), art pipeline rules (placeholder-first, `pixelKeys` → `PIXEL_KEYS`, whole-number scales, Aseprite tag = key, font chars must match `hud.mjs`) | **stays** in CLAUDE.md |

Moving the architecture notes now would leave nowhere to find them until IS-44 lands, and the ticket's goal (no duplicated how-to, short CLAUDE.md) is still met. References to `../IronSwarm Art/HB-NN/_source/`, `../Basic Template` and `../Shared Assets` are kept as paths but labelled "not in this repo (IS-33)"; the Basic Template remark that only explains the project's origin is dropped.

### 6. README Releasing section

Describes the flow every IS ticket has used: bump `package.json` + dated CHANGELOG section (the new test enforces it), push the branch, wait for green CI, fast-forward `master`, push, `git tag -a vX.Y.Z`, push the tag. Ends with "IS-43 adds a release workflow that packages and publishes the build." IS-43 rewrites the section.

## Risks / Trade-offs

- [The regex silently skips a malformed row, so a key looks "missing" from ASSETS.md] → the failure names the key, which points straight at the bad row; the test also asserts that the parser found at least as many rows as the pack has texture keys.
- [`player-bullet` / `enemy-bullet` have Aseprite JSON on disk but load as plain images] → the test follows the pack's `type`, so they're checked as single images; the row notes say so.
- [Moving `pixelKeys` could change filtering] → the list is moved, not edited; the existing `background` and `hud` e2e specs and a manual look confirm the art still renders crisp.
- [CLAUDE.md and README drift again] → CLAUDE.md links to the README/ASSETS.md sections instead of repeating them.
