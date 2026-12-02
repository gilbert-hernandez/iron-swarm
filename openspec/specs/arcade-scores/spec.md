# arcade-scores Specification

## Purpose
Defines how Iron Swarm records each finished run under Arcade Scores v1, the browser-side contract shared by every Arcade game, so the Arcade game page can put it on the leaderboard while the game stays playable on its own.

## Requirements

### Requirement: Runs are recorded under Arcade Scores v1
Every run SHALL be recorded exactly once, when it ends at Game Over or by QUIT TO TITLE from the pause menu, through the Arcade Scores v1 client under the game slug `iron-swarm` and mode `default`. The entry SHALL carry the final score, the run's play time in whole milliseconds (time spent paused excluded), the game's version from `package.json`, and stats with the stage reached, the loop and the number of enemies destroyed. A run with a score of 0 SHALL still be recorded.

#### Scenario: Game over records the run
- **WHEN** a player scores 12,340 points, reaches stage 4 in loop 1 after destroying 61 enemies, and loses the last ship
- **THEN** the `pending` list in `arcade.scores.v1.iron-swarm` gains one entry with game `iron-swarm`, mode `default`, score 12340, the current game version, a positive time, and stats stage 4, loop 1, kills 61

#### Scenario: Quitting records the run
- **WHEN** a player scores 3,000 points and chooses QUIT TO TITLE from the pause menu
- **THEN** one entry with score 3000 is added to `pending`

#### Scenario: One entry per run
- **WHEN** a run reaches Game Over and the player confirms back to Title
- **THEN** exactly one entry was added for that run

#### Scenario: Paused time doesn't count
- **WHEN** a player pauses for 60 s during a run
- **THEN** the recorded time doesn't include those 60 s

### Requirement: Runs are handed to the Arcade page when framed
When the game runs inside a parent page on the same origin, each recorded run SHALL be posted to that page as an `arcade:score` message with the same id as its `pending` entry. Standalone, nothing SHALL be posted and the run SHALL only be stored.

#### Scenario: Framed by Arcade
- **WHEN** the game runs in a same-origin iframe and a run ends
- **THEN** the parent page receives one `arcade:score` message whose id matches the newest `pending` entry

#### Scenario: Standalone
- **WHEN** the game runs as the top-level page and a run ends
- **THEN** no message is posted and the entry is in `pending`

### Requirement: Debug runs are not recorded
In development builds, a run started with the `?wave=N` shortcut, or in which the debug kill key was pressed, SHALL NOT be recorded: no best is saved, nothing is queued or posted, and no NEW HIGH SCORE! shows.

#### Scenario: Wave shortcut
- **WHEN** a dev build is opened with `?wave=6` and the run ends
- **THEN** `arcade.scores.v1.iron-swarm` gains no entry and its best is unchanged

#### Scenario: Kill key
- **WHEN** the player presses K during a dev-build run and the run then ends
- **THEN** that run isn't recorded

### Requirement: Old high score is migrated once
When the Arcade key holds no best for mode `default` and `ironswarm.highScore` holds a score above 0, the game SHALL copy that score in as the best when it loads, without adding a `pending` entry or posting anything. It SHALL NOT overwrite an existing best, and SHALL leave `ironswarm.highScore` in place.

#### Scenario: First load after the update
- **WHEN** a player whose `ironswarm.highScore` is 25000 and who has no Arcade key opens the new version
- **THEN** the Title shows 25000 as the high score, the Arcade key's best is 25000, and `pending` is empty

#### Scenario: Already migrated
- **WHEN** the Arcade key's best is 30000 and `ironswarm.highScore` is 25000
- **THEN** the best stays 30000

#### Scenario: Nothing to migrate
- **WHEN** `ironswarm.highScore` is missing, 0 or not a number
- **THEN** the Arcade key isn't written at load

### Requirement: Recording never breaks the game
A run that can't be recorded (blocked or full storage, or an invalid value caused by a bug) SHALL NOT throw: the game SHALL carry on to Game Over or Title as usual, without a NEW HIGH SCORE! banner.

#### Scenario: Invalid entry
- **WHEN** a bug makes a run's score invalid (for example not a whole number)
- **THEN** nothing is recorded, development builds log a warning, and the Game Over screen still opens
