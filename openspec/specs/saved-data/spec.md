# saved-data Specification

## Purpose
Defines what Iron Swarm saves in the browser (the high score and the mute setting) and guarantees the game still runs, with defaults, when the browser refuses to store anything.

## Requirements

### Requirement: High score persists
The high score SHALL be saved in the browser's local storage whenever the player beats it, and SHALL be shown on the title screen and in the HUD on later visits.

#### Scenario: New high score is remembered
- **WHEN** a player beats the saved high score, then reloads the page
- **THEN** the title screen's high-score panel and the HUD's HI show the new score

#### Scenario: Existing saves carry over
- **WHEN** a player who saved a high score on version 0.1.0 opens version 0.1.1
- **THEN** the same high score is shown

### Requirement: Mute setting persists
The mute setting SHALL be saved in local storage whenever it is toggled, and SHALL be applied on later visits before any sound plays.

#### Scenario: Mute is remembered
- **WHEN** a player mutes the game, then reloads the page
- **THEN** the game starts muted and the speaker button shows muted

### Requirement: Game runs when storage is blocked
If the browser blocks or throws on local storage reads or writes, the game SHALL keep running with defaults: a high score of 0 and sound unmuted. Within that session the high score and mute setting SHALL still work in memory; they are simply not kept after a reload.

#### Scenario: Storage blocked on load
- **WHEN** the game is opened in a browser where every local storage access throws (for example a sandboxed iframe without same-origin access)
- **THEN** the title screen appears with HIGH SCORE 0, sound is on, and no uncaught error is thrown

#### Scenario: Playing with storage blocked
- **WHEN** a player in that browser plays, beats the high score of 0, toggles mute and reaches Game Over
- **THEN** the HUD's HI follows the score, NEW HIGH SCORE flashes on Game Over, mute toggles normally, and no uncaught error is thrown

#### Scenario: Corrupt saved value
- **WHEN** the saved high score is not a number (for example it was edited by hand to `abc`)
- **THEN** the game treats the high score as 0
