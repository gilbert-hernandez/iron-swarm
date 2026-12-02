# saved-data Specification

## Purpose
Defines what Iron Swarm saves in the browser (the high score and the mute setting) and guarantees the game still runs, with defaults, when the browser refuses to store anything.

## Requirements

### Requirement: High score persists
The high score SHALL be saved in the browser's local storage under the Arcade Scores v1 key `arcade.scores.v1.iron-swarm` (the best for mode `default`) when a run that beat it ends, and SHALL be shown on the title screen and in the HUD on later visits. A high score saved by an earlier version under `ironswarm.highScore` SHALL carry over, as the `arcade-scores` capability describes.

#### Scenario: New high score is remembered
- **WHEN** a player beats the saved high score, reaches Game Over, then reloads the page
- **THEN** the title screen's high-score panel and the HUD's HI show the new score

#### Scenario: Existing saves carry over
- **WHEN** a player who saved a high score on version 0.3.0 opens version 0.4.0
- **THEN** the same high score is shown

#### Scenario: Tab closed mid-run
- **WHEN** a player passes the high score and closes the tab before the run ends
- **THEN** the saved high score is unchanged on the next visit

### Requirement: Mute setting persists
The mute setting SHALL be saved in local storage whenever it is toggled, and SHALL be applied on later visits before any sound plays.

#### Scenario: Mute is remembered
- **WHEN** a player mutes the game, then reloads the page
- **THEN** the game starts muted and the speaker button shows muted

### Requirement: Game runs when storage is blocked
If the browser blocks or throws on local storage reads or writes, the game SHALL keep running with defaults: a high score of 0 and sound unmuted. Within a game the HUD's HI SHALL still follow the score and the mute setting SHALL still work in memory; neither is kept after a reload, and because no new best can be saved, Game Over SHALL NOT show NEW HIGH SCORE!.

#### Scenario: Storage blocked on load
- **WHEN** the game is opened in a browser where every local storage access throws (for example a sandboxed iframe without same-origin access)
- **THEN** the title screen appears with HIGH SCORE 0, sound is on, and no uncaught error is thrown

#### Scenario: Playing with storage blocked
- **WHEN** a player in that browser plays, beats the high score of 0, toggles mute and reaches Game Over
- **THEN** the HUD's HI follows the score, Game Over shows the score with no NEW HIGH SCORE!, mute toggles normally, and no uncaught error is thrown

#### Scenario: Corrupt saved value
- **WHEN** the saved high score is not valid (for example the Arcade key was edited by hand to `abc`, or `ironswarm.highScore` to `abc` with no Arcade key)
- **THEN** the game treats the high score as 0
