# powerups Specification

## Purpose
How power-up capsules appear (carrier enemies, the pre-boss 1UP and the Queen's hull break), how the player collects them, and what the spread shot and 1UP do.

## Requirements

### Requirement: Carriers

At the start of each wave the game SHALL roll whether the wave has a carrier: 40 % in loop 1, 50 % in loop 2 and 60 % from loop 3. A wave SHALL have at most one carrier, chosen at random from its enemies. A carrier SHALL be marked by a pulsing halo that follows it, which disappears when the carrier dies. The boss fight SHALL have no carriers.

#### Scenario: One at most

- **WHEN** any wave is played
- **THEN** it has zero or one haloed enemy

#### Scenario: Halo goes with it

- **WHEN** a carrier is destroyed
- **THEN** its halo disappears

### Requirement: Carrier drops

Destroying a carrier, by shooting it or ramming it, SHALL drop a capsule where it died: spread or 1UP, each with a 50 % chance.

#### Scenario: Shot carrier

- **WHEN** the player shoots a carrier
- **THEN** a spread or 1UP capsule appears where it died

### Requirement: Capsules

A capsule SHALL fall straight down at 150 px/s from where it dropped (kept 40 px from the walls), shown at 40 px with a generous 64 px pickup area, and SHALL disappear below the bottom of the screen if not collected. The player SHALL collect it by flying into it while the ship is alive; a blinking ship SHALL also collect it.

#### Scenario: Missed capsule

- **WHEN** a capsule falls past the bottom of the screen
- **THEN** it is gone

### Requirement: Spread shot

Each spread capsule SHALL add one spread level, from 0 up to 4, and show a banner naming the new volley in the UI palette: TWIN SHOT, SPREAD SHOT, SPREAD 3, MAX SPREAD. Each volley SHALL fire:

| Level | Volley                                   |
| ----- | ---------------------------------------- |
| 0     | 1 shot straight up                       |
| 1     | 2 parallel shots                         |
| 2     | 3 shots: straight up and ±10°            |
| 3     | 4 shots: 2 parallel and ±10°             |
| 4     | 5 shots: centre, 2 parallel and ±14°     |

The shot cap SHALL stay at two volleys on screen and the cooldown at 180 ms at every level. Losing a ship SHALL reset the spread to level 0.

#### Scenario: First spread capsule

- **WHEN** a player with the single shot collects a spread capsule
- **THEN** the ship fires twin shots and TWIN SHOT shows

#### Scenario: Reset on death

- **WHEN** a player at spread level 3 loses a ship
- **THEN** the new ship fires a single shot

### Requirement: MAX POWER

A spread capsule collected at level 4 SHALL score 1,000 points with a MAX POWER bonus banner instead of a level.

#### Scenario: Already maxed

- **WHEN** a player at spread level 4 collects a spread capsule
- **THEN** the score goes up by 1,000 and MAX POWER +1000 shows

### Requirement: 1UP capsule

A 1UP capsule SHALL give one extra ship, as described in the `lives` capability, or 2,000 points with a SHIPS FULL banner when the player already has the maximum of 6 ships.

#### Scenario: 1UP at the cap

- **WHEN** a player with 6 ships collects a 1UP
- **THEN** the ships stay at 6 and the score goes up by 2,000

### Requirement: Guaranteed 1UP before the boss

When the last wave of a loop is cleared, a 1UP capsule SHALL fade in at the centre of the screen near the top (y 380) and fall, before the Hive Queen arrives.

#### Scenario: Pre-boss 1UP

- **WHEN** wave 5 is cleared
- **THEN** a 1UP capsule fades in at the centre and falls

### Requirement: Hull-break drop

When the Hive Queen enters phase 2, she SHALL drop one capsule (spread or 1UP, 50 % each) from just below her mouth, into her line of fire.

#### Scenario: Hull break

- **WHEN** the Queen's hull breaks at half HP
- **THEN** a capsule drops below her and falls towards the player's row
