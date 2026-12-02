# game-flow Specification

## Purpose
The screens a player moves through (loading, Title with its attract loop, play, Game Over and back) and how the score and high score are kept.

## Requirements

### Requirement: Screen flow

The game SHALL load its assets behind a progress bar, then show the Title screen. Confirming on Title SHALL start a game. Losing the last ship SHALL show the Game Over screen over the frozen game, and confirming there SHALL end the game and return to Title. Quitting from the pause menu SHALL also return to Title. The game SHALL fill the browser window in a 720 × 1280 portrait frame, scaled to fit and centred.

#### Scenario: Full round

- **WHEN** the player starts a game from Title and loses every ship
- **THEN** the Game Over screen shows, and confirming returns to Title

### Requirement: Title screen

The Title screen SHALL show the game logo bobbing gently over the scrolling background (or IRON SWARM in large text if the logo art is missing), a flashing start prompt for the last device used, the speaker button, the title music, and the build version in small text at the bottom right. Every 6 s the middle of the screen SHALL cross-fade between two panels: the high score with a short controls list for keyboard, gamepad, touch, pause and sound; and a score table showing each enemy with its docked and diving points and the Hive Queen with her defeat bonus.

#### Scenario: Attract loop

- **WHEN** the Title screen is left alone for 12 s
- **THEN** it shows the score table and then the high score panel again

#### Scenario: Score table values

- **WHEN** the score table shows
- **THEN** it lists drone 50 / 100, wasp 80 / 160, beetle 150 / 400 and HIVE QUEEN +5000

### Requirement: Version label

The Title screen SHALL show the version from `package.json` as `V<version>`; development builds SHALL add `-DEV` and the short commit. The version formatting rules are part of the `versioning` capability.

#### Scenario: Production label

- **WHEN** a production build of version 0.2.1 shows the Title screen
- **THEN** the bottom-right label reads V0.2.1

### Requirement: Game Over screen

The Game Over screen SHALL show, over a dimmed view of the frozen game, a panel with GAME OVER, the score, and the high score (in green when this run set a new saved best, amber otherwise), plus a flashing NEW HIGH SCORE! only when this run's score was saved as the new best. It SHALL show a continue prompt for the last device used and the speaker button, and SHALL ignore confirm for 0.8 s after opening so a held fire input doesn't skip it.

#### Scenario: New high score

- **WHEN** a game ends with a score above the previous high score and storage works
- **THEN** the Game Over screen shows the score, the same number as HI in green, and a flashing NEW HIGH SCORE!

#### Scenario: Not a new high score

- **WHEN** a game ends with a score equal to or below the saved high score
- **THEN** the Game Over screen shows HI as the saved high score in amber and no NEW HIGH SCORE!

#### Scenario: Held fire

- **WHEN** the player is holding Space as the Game Over screen opens
- **THEN** the screen stays until a new confirm press after 0.8 s

### Requirement: Score and high score

Each game SHALL start at 0 points, at stage 0 and loop 1. Points SHALL come from kills, core hits and bonuses. Whenever the score passes the high score, the HUD's high score SHALL follow the score from then on. The run SHALL be saved once, when it ends at Game Over or by quitting to Title, so a record set in a quit run is kept, as the `saved-data` and `arcade-scores` capabilities describe.

#### Scenario: Quit after a record

- **WHEN** the player beats the high score and quits to Title from the pause menu
- **THEN** the Title screen shows the new high score
