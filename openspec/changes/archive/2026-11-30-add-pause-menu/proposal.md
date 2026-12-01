# Proposal: add-pause-menu

## Why

Vikunja: IS-39. Target version: **0.1.4**.

Iron Swarm can't be paused. There's no key, pad button or touch button for it, and switching tabs or apps leaves the waves running, so a mobile player who answers a message comes back to a lost ship or a Game Over. Gun Hands and Splat Attack both have a pause menu, and Iron Swarm needs one before it's published (IS-20). The game now runs on Vite and Phaser 4.2.1 with a Playwright suite (IS-35 to IS-38), so pause can get a real browser test.

## What Changes

- **A pause action on all three devices,** added to `Controls`: Esc or P on the keyboard, Start on a gamepad, and an on-screen pause button in the HUD top band, to the left of the speaker. That band already ignores touches for steering, so tapping the button doesn't move the ship.
- **Auto-pause.** Pause opens when the browser tab is hidden or the window loses focus, and stays open when the player comes back. Input held at that moment is released, including a drag whose `pointerup` never arrived, so the ship doesn't keep steering and firing on resume.
- **A new Pause scene** over Game and HUD, with PAUSED, RESUME, QUIT TO TITLE and the speaker button, in the Biohive UI palette with the bitmap font. RESUME and QUIT can be tapped or clicked, or picked with ↑/↓ (d-pad or stick on a pad) and confirmed with Space, Enter or A. Esc, P, Start or pad B resumes. A short input delay (150 ms, as in Gun Hands) keeps one press from opening and closing it. A line under the buttons shows the resume input for the last device used.
- **What stops:** all of Game (physics, scene timers, tweens, waves, dives, the boss, power-ups) and the HUD, including its banner tweens. **Music ducks** to a low volume instead of stopping, and comes back up on resume. Sound effects already playing finish.
- **Edge cases:** pause is refused once Game Over is on its way (the 1 s delay after the last ship is lost) and while the Game Over screen is up. Pausing during a hit-stop is safe: the hit-stop's real-time timer runs out under the overlay, but nothing moves until the player resumes.
- **QUIT TO TITLE** stops Game and HUD and opens Title, like the Game Over screen does. The score isn't recorded beyond what the high score already saved during play.
- **Docs.** The Title controls panel gets a PAUSE line. The controls table in `docs/design.md` replaces "Start (pause, later)" with the real pause inputs and puts ↑/↓ and B to use in the pause menu. `CLAUDE.md` gets the Pause scene and the new `Controls` actions.

## Non-goals

- An options or settings menu (volume sliders, key rebinding, difficulty). Those are Greenlight tickets.
- Restart from the pause menu. It's QUIT TO TITLE only, as the ticket asks.
- Pausing on Title or Game Over. There's nothing running to pause there.
- Saving a run to resume later after the page closes.
- Changes to the hit-stop, Game Over flow, gameplay, balance or art beyond what pause needs. The pause icon is drawn in code like the speaker icon; final pixel art for it can come later under the same look.

## Capabilities

### New Capabilities

- `pause`: pausing and resuming a game by keyboard, gamepad, touch and auto-pause, what freezes while paused, the pause menu and its choices, and when pause is refused.

### Modified Capabilities

- `browser-testing`: adds a requirement that the dev-build browser tests cover pause (freeze and resume, auto-pause on a hidden tab and on a test-sent blur, the touch button, Quit to Title, and no pause once Game Over is on its way).

## Impact

- **New files:** `src/scenes/Pause.js`, `e2e/pause.spec.js`.
- **Edited:** `src/systems/Controls.js` (pause, menu and release actions, pause prompt label), `src/scenes/Game.js` (open/close pause, auto-pause, Game Over guard), `src/scenes/HUD.js` (pause button), `src/systems/Audio.js` (music duck), `src/scenes/Title.js` (controls panel), `src/main.js` (register Pause), `src/config.js` (`PAUSE` tunables), `docs/design.md`, `CLAUDE.md`, `CHANGELOG.md`, `package.json` (0.1.4).
- **Dependencies:** none.
- **Tests:** existing e2e specs already use `ignoreWindowBlur`, so the browser's own focus changes won't open Pause under them. Any existing spec that taps near the top-right of the HUD may need checking against the new button's hit area.
