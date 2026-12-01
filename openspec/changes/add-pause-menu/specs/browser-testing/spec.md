# Spec Delta: browser-testing

## ADDED Requirements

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
