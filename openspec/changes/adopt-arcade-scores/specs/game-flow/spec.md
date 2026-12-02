# Spec Delta

## MODIFIED Requirements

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
