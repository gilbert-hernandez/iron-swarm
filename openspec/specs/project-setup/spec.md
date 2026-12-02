# project-setup Specification

## Purpose
Defines how Iron Swarm is installed, run and built, which engine version it runs on, and which local ports it uses.

## Requirements

### Requirement: Local development and production build
The project SHALL provide npm scripts for a hot-reload dev server, a static production build, and a preview of that build. Installing SHALL need nothing beyond `npm install`.

#### Scenario: Dev server
- **WHEN** a developer runs `npm install` and then `npm run dev`
- **THEN** the game opens at http://localhost:5180 and reaches the title screen with no console errors

#### Scenario: Static build
- **WHEN** a developer runs `npm run build`
- **THEN** `dist/` contains the game, its asset pack, wave data, art and audio, and runs from any static web server and any sub-path with no backend

#### Scenario: Preview the build
- **WHEN** a developer runs `npm run preview` after a build
- **THEN** the production build plays the same as the dev server

### Requirement: Pinned engine version
The game SHALL run on Phaser 4.2.1, installed from npm at that exact version, and SHALL NOT load the engine from a CDN at runtime.

#### Scenario: Offline play
- **WHEN** the production build is served with no internet connection
- **THEN** the game still loads and plays

#### Scenario: Dependency pin
- **WHEN** a developer reads `package.json`
- **THEN** `phaser` is listed as exactly `4.2.1`, with no range prefix

### Requirement: Clean run on the pinned engine
A full play-through on Phaser 4.2.1 SHALL produce no console errors, and every effect that worked on the previous engine build SHALL still work.

#### Scenario: Play a full loop
- **WHEN** a player plays waves 1 to 5, the Hive Queen and the start of loop 2
- **THEN** no console errors appear, and the bitmap UI text, animations, parallax background, hit-stop and boss health bar all show as before

#### Scenario: Hit flash on a surviving enemy
- **WHEN** a shot hits a Beetle that survives the hit
- **THEN** the Beetle flashes solid white for a moment and then returns to its normal colours

#### Scenario: Hit flash on the boss
- **WHEN** a shot hits the Hive Queen's furnace mouth
- **THEN** the Queen flashes solid white for a moment and then returns to its normal colours

### Requirement: Dedicated local ports
The dev server SHALL use port 5180 and SHALL fail rather than move to another port when 5180 is taken. Ports 5181 and 5182 SHALL be reserved for the browser-test servers, so Iron Swarm never collides with Gun Hands (5173), Splat Attack (5174–5176) or Saddle Shot (5177–5179).

#### Scenario: Port already in use
- **WHEN** port 5180 is already taken and a developer runs `npm run dev`
- **THEN** the dev server exits with an error instead of starting on a different port

### Requirement: Code quality checks
The project SHALL provide npm scripts that check formatting (`format:check`), lint the code (`lint`) and type-check the JavaScript against its JSDoc and the engine's published types (`typecheck`). Each SHALL exit non-zero when it finds a problem and zero when it finds none. The project SHALL also provide a `format` script that rewrites files into the project's style. Generated and third-party files (the build output, exported art and data under `public/`, OpenSpec files, lockfiles) SHALL be excluded from the checks.

#### Scenario: Clean code passes every check
- **WHEN** a developer runs `npm run format:check`, `npm run lint` and `npm run typecheck` on the main branch
- **THEN** each command exits with status 0 and reports no errors

#### Scenario: A type mistake is caught
- **WHEN** code calls an engine or project function with an argument of the wrong type, or reads a property that its type doesn't declare
- **THEN** `npm run typecheck` reports the file and line and exits non-zero

#### Scenario: A lint problem is caught
- **WHEN** a source file references an undefined variable or declares an unused one that isn't prefixed with `_`
- **THEN** `npm run lint` reports the file and line and exits non-zero

#### Scenario: Formatting is fixed automatically
- **WHEN** a file is not in the project's style and the developer runs `npm run format`
- **THEN** the file is rewritten in that style, and `npm run format:check` passes afterwards

#### Scenario: The style reformat stays out of blame
- **WHEN** a developer runs `git blame --ignore-revs-file .git-blame-ignore-revs` on a source file
- **THEN** lines that only changed in the one-time style reformat are attributed to the commit that last changed their content

### Requirement: Input read only through Controls
The lint step SHALL fail when any source file other than the Controls system reads the keyboard, pointers or gamepads directly from a scene's input plugin. Input events on a game object the file itself made interactive (such as a button's own click) SHALL remain allowed.

#### Scenario: Direct key read outside Controls
- **WHEN** a scene or system other than Controls adds a keyboard key, reads the active pointer, reads a gamepad or listens to the scene's input plugin directly
- **THEN** `npm run lint` reports the file and line with a message pointing to Controls, and exits non-zero

#### Scenario: Controls itself
- **WHEN** the Controls system reads keys, pointers and gamepads
- **THEN** `npm run lint` reports no input-rule errors for it

#### Scenario: Interactive button
- **WHEN** a UI helper listens for `pointerdown` on a game object it made interactive
- **THEN** `npm run lint` reports no input-rule error for it

### Requirement: Unit tests with a coverage report
The project SHALL provide `npm test`, which runs the unit tests once and exits non-zero if any fails, and `npm run coverage`, which runs them and reports line and branch coverage for the game's source code in the terminal and as an HTML report. Coverage SHALL be reported only and SHALL NOT fail the run. The coverage report SHALL NOT be committed.

#### Scenario: Tests pass
- **WHEN** a developer runs `npm test` on the main branch
- **THEN** every unit test passes and the command exits with status 0

#### Scenario: Developer views coverage
- **WHEN** a developer runs `npm run coverage`
- **THEN** a per-file coverage table for `src/` is printed, including files with no tests at 0%, and an HTML report is written to `coverage/`, which git ignores

### Requirement: Single combined check command
The project SHALL provide one `npm run check` command that runs the format check, lint, type-check and unit tests, in that order, and stops with a non-zero exit at the first one that fails.

#### Scenario: All checks pass
- **WHEN** a developer runs `npm run check` on a clean checkout after `npm ci` and every step passes
- **THEN** the command exits with status 0

#### Scenario: One step fails
- **WHEN** any one of the format check, lint, type-check or unit tests fails
- **THEN** `npm run check` exits non-zero, its output names the failing step, and the later steps don't run

### Requirement: Continuous integration
The repository SHALL contain a CI workflow that runs on every push and pull request, installs dependencies from the lockfile, runs `npm run check`, builds the game and then runs the browser tests (`npm run e2e`). The run SHALL fail if any step fails. When a run fails, the browser-test report and videos SHALL be kept as a downloadable artifact for 14 days.

#### Scenario: Passing push
- **WHEN** a commit that passes every check, builds cleanly and passes the browser tests is pushed
- **THEN** the CI run is marked successful

#### Scenario: Failing check
- **WHEN** a pushed commit has a lint, format, type or unit-test failure, or the build fails
- **THEN** the CI run is marked failed and its log shows which step failed

#### Scenario: Failing browser test
- **WHEN** a pushed commit makes a browser test fail
- **THEN** the CI run is marked failed, and the Playwright report and the test videos can be downloaded from the run for 14 days

### Requirement: Game rules unit-tested without the engine
The game's rule decisions SHALL live in modules that load without the game engine or a browser, and `npm test` SHALL check them. The covered rules SHALL be at least: extra-ship thresholds and the ship cap with its bonus; carrier chance per loop, carrier choice and the drop table; spread levels, the MAX POWER bonus and the reset on losing a ship; dive rate, diver limit and speed per loop, and which docked enemy dives; the Hive Queen's HP per loop, her phase-2 threshold and the defeat bonus per loop; and the high-score update with its saving and loading. The game SHALL use these modules for those decisions, so the tested rules are the played rules, and the values the tests expect SHALL be the ones in the gameplay specs.

#### Scenario: Rules run in plain Node
- **WHEN** a developer runs `npm test`
- **THEN** the rule tests run without loading the game engine or a browser, and all pass on the main branch

#### Scenario: A rule regression is caught
- **WHEN** a code change makes the second extra ship arrive at 30,000 points instead of 20,000
- **THEN** `npm test` fails and names the extra-ship test

#### Scenario: Rules are covered
- **WHEN** a developer runs `npm run coverage`
- **THEN** the report lists every rule module and the random-source module with their line and branch coverage

### Requirement: Wave data checked by a test
`npm test` SHALL fail when the wave data is inconsistent: a group names an entry path that doesn't exist, a mirrored path names a path that doesn't exist or is itself a mirror, a group names an unknown enemy type or has a count below 1, or a wave asks for more enemies of one type than the formation has slots for that type.

#### Scenario: Shipped wave data passes
- **WHEN** `npm test` checks `public/assets/data/waves.json` as committed
- **THEN** it reports no problems

#### Scenario: A missing path is caught
- **WHEN** a wave group lists an entry path name that has no definition
- **THEN** the check fails and names the wave and the path

#### Scenario: Too many enemies of a type
- **WHEN** a wave's groups ask for more beetles than the formation's beetle slots
- **THEN** the check fails and names the wave, the type, the count asked for and the slots available

### Requirement: One replaceable, seedable random source
Every random choice the game makes, in gameplay and in effects, SHALL come from a random source that the game hands to its systems and that can be replaced. A seeded source SHALL produce the same sequence for the same seed, so a test that injects one gets the same choices every run. The lint step SHALL fail when any source file other than the random-source module calls the platform's or the engine's random functions directly. Without a seed, the game SHALL play exactly as before: dives, carriers and drops stay unpredictable from run to run.

#### Scenario: Same seed, same choices
- **WHEN** two seeded sources are made with the same seed and the same rule is asked for a carrier, a drop and a diver with each
- **THEN** both give identical results

#### Scenario: Direct randomness is caught
- **WHEN** a system calls `Math.random()` or an engine random helper itself
- **THEN** `npm run lint` reports the file and line with a message pointing to the random-source module, and exits non-zero

#### Scenario: Unseeded play is unchanged
- **WHEN** a player starts a game in a normal build
- **THEN** the game uses an unseeded source, and every gameplay spec's behaviour and odds are unchanged
