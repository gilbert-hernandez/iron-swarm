# browser-testing Specification

## Purpose
Defines how Iron Swarm is tested, played and recorded in a real browser: the `npm run e2e` suite, what it must cover in dev and production builds, and the balance and recording scripts.

## Requirements

### Requirement: Browser tests with video
The project SHALL provide `npm run e2e`, which starts this project's own dev server on port 5181 and a fresh production build on port 5182, runs the browser tests in headless Chromium against them, and records a video of each test. It SHALL exit non-zero when any test fails and SHALL NOT reuse a server that is already running. It SHALL run on Linux, macOS and Windows with nothing installed beyond `npm ci` and the Playwright Chromium download.

#### Scenario: Run the browser tests
- **WHEN** a developer runs `npm run e2e` on a clean checkout after `npm ci` and `npx playwright install chromium`
- **THEN** every test runs against servers started from this project, each test leaves a video under `test-results/`, and an HTML report is written to `playwright-report/`

#### Scenario: A test fails
- **WHEN** any browser test fails
- **THEN** `npm run e2e` exits with a non-zero code and the report shows which test failed and why

#### Scenario: Another game's server is running
- **WHEN** a Gun Hands, Splat Attack, Saddle Shot or Iron Swarm `npm run dev` server is running during `npm run e2e`
- **THEN** the tests still run against their own Iron Swarm servers on 5181 and 5182

#### Scenario: A test port is taken
- **WHEN** port 5181 or 5182 is already in use when `npm run e2e` starts
- **THEN** the run fails with a server start error instead of testing whatever is on that port

### Requirement: Waits on game state
Browser tests SHALL wait on game state, game events or rendered frames, and SHALL NOT pass or fail because of fixed wall-clock sleeps.

#### Scenario: Slow machine
- **WHEN** the tests run on a machine that renders at a lower frame rate (for example CI with software WebGL)
- **THEN** they pass or fail exactly as they do on a fast machine

### Requirement: No unexpected errors
Every browser test SHALL fail if the page throws an uncaught error or logs a console error while the test runs.

#### Scenario: Console error during play
- **WHEN** a change makes the game log a console error during any tested flow
- **THEN** that test fails and names the error

### Requirement: Focus-safe tests
Browser tests SHALL ignore the browser's own window focus changes, so a headless page losing focus can't change the game's state. A blur that a test sends on purpose SHALL still reach the game.

#### Scenario: Headless page loses focus
- **WHEN** the test browser's window loses focus during a test
- **THEN** the game doesn't see it and the test carries on

### Requirement: Controls coverage
The dev-build browser tests SHALL cover all three input devices through real browser input:
- **Keyboard:** the arrow keys move, Space fires, and Enter starts a game. WASD, Z and the other letters do nothing.
- **Gamepad:** with a standard gamepad, the stick (with its deadzone) and the d-pad move, A, RB and RT fire, and Start returns from Game Over to Title.
- **Touch:** dragging steers toward the finger and auto-fires, tapping Title starts a game, and a touch in the top UI band doesn't steer.
- **Prompts:** they follow the last device used.

#### Scenario: Keyboard play
- **WHEN** a test presses the right arrow and then holds Space during a game
- **THEN** the ship moves right and shots are fired

#### Scenario: Unbound keys
- **WHEN** a test holds D or Z during a game
- **THEN** the ship neither moves nor fires

#### Scenario: Gamepad prompt
- **WHEN** a test uses the gamepad, reaches Game Over and presses Start
- **THEN** Title is shown and its prompt reads PRESS A TO START

#### Scenario: Drag to steer
- **WHEN** a test drags along the bottom of the canvas to a point
- **THEN** the ship ends within 30 px of that point and has fired while the finger was held

### Requirement: Waves and dives coverage
The dev-build browser tests SHALL cover:
- **Each of the 5 waves:** it docks with the enemy mix from `waves.json`, stays on screen and starts breathing once full.
- **Scoring:** entering and diving kills score the diving value. A beetle survives its first hit, cracks, and dies on the second for its docked value. The no-miss wave bonus is +500, and there's no bonus after a ship is lost.
- **Dives:** none start before the wave has arrived, and wave 1 never has more than 1 diver. Divers fire aimed shots, with at most 6 on screen. A diver that survives leaves through the bottom, re-enters and docks again.
- **Death and Game Over:** an enemy shot and a ram each cost a ship, and enemies alone can end the game.
- **Boss and loop:** the Hive Queen follows wave 5, and loop 2 starts at wave 1 after her.

#### Scenario: Wave mix
- **WHEN** a test plays through each of the 5 waves with the player invulnerable
- **THEN** every enemy docks and the docked count of each type matches that wave in `waves.json`

#### Scenario: Ramming
- **WHEN** a diving enemy collides with the vulnerable ship
- **THEN** the diver is destroyed and a ship is lost

### Requirement: Boss coverage
The dev-build browser tests SHALL cover the Hive Queen:
- **Arrival:** she arrives at stage 6 and settles, with 60 HP and the HUD bar.
- **Hit zones:** shots on the armour are blocked with no damage or score. A shot up the centre hits the core (−1 HP, +10), and tracking her while firing lands core hits.
- **Phase 1:** sweeping fans and summoned drones (at most 8), and no bursts.
- **Phase 2 at 50 % HP:** the damaged texture, aimed bursts, and a telegraphed dive to the player's row and back.
- **Damage to the player:** a boss shot costs a ship.
- **Defeat:** +5000 QUEEN DESTROYED, the bar hidden and the summons cleared.
- **Loop 2:** it starts at wave 1 (stage 7), and the loop-2 Queen has 75 HP.

#### Scenario: Armour blocks
- **WHEN** a test fires a shot into an armour zone
- **THEN** the Queen's HP and the score are unchanged

#### Scenario: Defeat
- **WHEN** a test brings the Queen to 0 HP
- **THEN** a +5000 QUEEN DESTROYED bonus is added, the boss bar hides and loop 2 begins at stage 7

### Requirement: Power-ups and lives coverage
The dev-build browser tests SHALL cover power-ups and extra ships:
- **Ships:** you start with 4 (3 reserve icons). An extra ship comes at 10,000 points and every 10,000 after, up to 6, and a 1UP at 6 ships gives +2000 instead.
- **Carriers:** at most one per wave, with a halo. About 40 % of loop-1 waves have one, measured over many simulated wave starts. Drops are only spread and 1UP. Killing a carrier drops a capsule and removes its halo.
- **Spread:** levels 1–4 fire their volley patterns and announce themselves, and the HUD shows the level. At max, a spread capsule gives +1000 MAX POWER. The 2-volley shot cap still holds at max, and losing a ship resets the spread.
- **Boss-fight drops:** a guaranteed 1UP appears before the Queen, and a capsule drops below her at phase 2.

#### Scenario: Spread reset
- **WHEN** a ship with spread level 3 is destroyed
- **THEN** the spread level and the HUD power icon return to 0

#### Scenario: Lives cap
- **WHEN** the player collects a 1UP while holding 6 ships
- **THEN** the ship count stays at 6 and 2000 points are added

### Requirement: Audio coverage
The dev-build browser tests SHALL cover sound:
- **Loading:** all SFX and the 3 music tracks load.
- **Music:** Title music plays, and wave and boss music replace it at the right moments. The game-over jingle plays and the music stops.
- **SFX:** the gameplay sounds play on their events: confirm, wave start, shoot, explosions, extra life, boss warning, core hit, fan and bonus.
- **Mute:** M, pad Back and the speaker button all toggle it, and a tap on the speaker doesn't start the game.
- **Hit-stop:** it freezes play briefly on a death and then resumes.

#### Scenario: Speaker tap on Title
- **WHEN** a test taps the speaker button on Title
- **THEN** sound is muted, the mute is saved, and Title is still the active scene

### Requirement: HUD and background coverage
The dev-build browser tests SHALL cover the screens, the HUD and the background:
- **Title:** the HUD art and bitmap font load. Title shows the logo and the bitmap prompt, and its attract loop swaps to the score table and back.
- **In-game HUD:** STAGE 1 shows on the wave badge and the bottom label, and the reserve icons show lives − 1. Score and life icons follow the registry, and the bonus banner uses the font at ×2 without the badge.
- **Boss bar and Game Over:** the boss bar is cropped to HP. Game Over shows the score, the high score and NEW HIGH SCORE in the font.
- **Background:** Title and Game use the 3 parallax art layers, not the fallback. They sit behind gameplay with the nebula furthest back, all scroll downward faster as they get nearer, and snap to whole pixels.

#### Scenario: Boss bar crop
- **WHEN** the Queen is at half HP
- **THEN** the visible boss bar fill is half its full width, within 1 px

#### Scenario: Parallax
- **WHEN** the Game scene runs for a number of frames
- **THEN** the near stars have scrolled further than the far stars, the far stars further than the nebula, and every layer's position is a whole number

### Requirement: Pause coverage

The dev-build browser tests SHALL cover pause:

- **Inputs:** Esc, P, gamepad Start and the touch pause button each open the pause menu, and the pause button's tap doesn't steer the ship.
- **Freeze and resume:** while paused, the Game scene clock and enemy positions don't advance; after resume they continue from where they stopped.
- **Auto-pause:** a hidden tab opens the pause menu, and so does a blur that the test sends on purpose. The menu is still open after the tab is visible again.
- **Menu:** RESUME and QUIT TO TITLE work by tap, by keyboard and by gamepad, Esc resumes after the input delay but not before, and Quit returns to Title.
- **Edge cases:** pausing during a hit-stop stays frozen past the hit-stop's length, and no pause menu opens once the last ship is lost.

#### Scenario: Pause freezes the clock

- **WHEN** a test pauses a game, waits a number of rendered frames and reads the Game scene clock
- **THEN** the clock hasn't advanced, and it advances again after the test resumes

#### Scenario: Hidden tab

- **WHEN** a test marks the page hidden during a wave and then visible again
- **THEN** the pause menu is open

### Requirement: Production build checks
A browser test SHALL run against the production build and confirm that none of the development shortcuts exist there.

#### Scenario: No game hook
- **WHEN** the production build has loaded Title
- **THEN** `"__GAME__" in window` is false

#### Scenario: Wave parameter ignored
- **WHEN** the production build is opened with `?wave=6` and a game is started
- **THEN** the stage shown is STAGE 1 and the Hive Queen does not appear

#### Scenario: Kill key inactive
- **WHEN** K is pressed during a production-build game
- **THEN** the ship is not destroyed and the lives shown are unchanged

#### Scenario: Plain version label
- **WHEN** the production build shows Title
- **THEN** the version label is `v` plus the `package.json` version, with no `-DEV` and no commit

### Requirement: Balance runs
The project SHALL provide `npm run balance [-- <runs>]`, which plays the given number of full runs (default 3) with an autopilot against a running dev server and reports, for each run and in total, the stage and loop reached, the score, the deaths by stage and cause, and the time taken per stage and per boss fight. Each run's results SHALL be saved as JSON in a git-ignored `balance/` folder.

#### Scenario: Balance report
- **WHEN** a developer runs `npm run balance -- 2` with `npm run dev` running
- **THEN** two runs are played one after the other, a summary for each is printed, and two JSON files appear in `balance/`

#### Scenario: Dev server not running
- **WHEN** a developer runs `npm run balance` without the dev server
- **THEN** it exits non-zero with a message saying to start `npm run dev`

### Requirement: Gameplay recording
The project SHALL provide `npm run record [-- <file.webm>]`, which plays a scripted route on a running dev server and saves a video. The route SHALL start at Title, start a game, have the autopilot play through the waves to the Hive Queen fight and her defeat (or a time limit), and end on the Game Over screen.

#### Scenario: Record
- **WHEN** a developer runs `npm run record` with `npm run dev` running
- **THEN** a `.webm` of the whole route is saved in `videos/`, plus an `.mp4` when ffmpeg is installed

#### Scenario: Dev server not running
- **WHEN** a developer runs `npm run record` without the dev server
- **THEN** it exits non-zero with a message saying to start `npm run dev`
