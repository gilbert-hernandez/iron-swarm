# audio Specification

## Purpose
Which sound effects play for which game events, how the three music tracks change between screens, and how mute and volume work.

## Requirements

### Requirement: Sound effects for game events

The game SHALL play a sound effect for each of these events:

| Event                                                   | Sound           |
| ------------------------------------------------------- | --------------- |
| The player fires                                        | shoot           |
| A diver fires, or the Queen fires an aimed burst        | enemy shot      |
| The Queen fires a fan                                   | boss fan        |
| An enemy is destroyed                                   | small explosion |
| The player loses a ship, or the Queen's hull breaks     | medium explosion |
| The Queen is defeated                                   | large explosion |
| A beetle is cracked                                     | crack           |
| A shot hits the Queen's armour                          | armour clank    |
| A shot hits the Queen's core                            | core hit        |
| An enemy or the Queen starts a dive                     | dive            |
| A wave starts                                           | wave jingle     |
| A bonus is scored or a spread capsule is collected      | bonus           |
| An extra ship is gained                                 | extra-life jingle |
| The Queen is about to arrive (three times)              | warning alarm   |
| The Game Over screen opens                              | game-over jingle |
| The player starts a game, continues from Game Over, or picks a pause menu choice | confirm |

While the Queen is dying, medium and large explosion sounds SHALL alternate five times, 0.32 s apart.

#### Scenario: Kill sound

- **WHEN** the player destroys a drone
- **THEN** the small explosion sound plays

#### Scenario: Start sound

- **WHEN** the player starts a game from the Title screen
- **THEN** the confirm sound plays

### Requirement: Sound variety and limits

Each sound effect SHALL have its own volume and a minimum gap between plays, measured in real time so it holds during hit-stops, and a play requested inside that gap SHALL be skipped. Frequently repeated sounds (shots, small explosions, crack, armour, core hits, dives) SHALL be played at a small random pitch offset each time. A sound whose file isn't loaded SHALL be skipped silently.

#### Scenario: Rapid fire

- **WHEN** many shots are fired within a few milliseconds of each other
- **THEN** the shoot sound doesn't stack into one loud burst, and repeats vary slightly in pitch

### Requirement: Music tracks

The game SHALL play one looping music track at a time: the title track on the Title screen, the waves track from the start of each wave, and the boss track from the moment the Queen is announced. Changing track SHALL cross-fade over 0.6 s; a track that is already playing SHALL carry on rather than restart, and music SHALL carry on across screen changes. Opening the Game Over screen SHALL fade the music out over 1.2 s. If the browser hasn't allowed audio yet, music SHALL start on the player's first input.

#### Scenario: Wave music

- **WHEN** the player starts a game from the Title screen
- **THEN** the title music fades out and the waves music fades in when wave 1 starts

#### Scenario: Waves after the boss

- **WHEN** the Queen is defeated and wave 1 of the next loop starts
- **THEN** the boss music changes back to the waves music

#### Scenario: Game Over

- **WHEN** the Game Over screen opens
- **THEN** the game-over jingle plays and the music fades to silence

### Requirement: Mute

Mute SHALL silence all sound and music at once, on every screen, and the speaker button SHALL show whether sound is muted (crossed out and dimmed when muted). The mute setting SHALL be saved and restored as the `saved-data` capability describes.

#### Scenario: Speaker shows state

- **WHEN** the player mutes with M
- **THEN** the speaker button changes to its muted look on the current screen and every later one
