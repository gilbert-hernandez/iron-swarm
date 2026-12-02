# waves Specification

## Purpose
How each loop's five waves of clockwork enemies fly in, fill the formation, sway and breathe, and get cleared, and how the waves get harder each loop.

## Requirements

### Requirement: Wave sequence

A loop SHALL be five waves followed by the Hive Queen. The first wave SHALL start shortly (0.6 s) after a game begins, and each following wave SHALL start 1.5 s after the previous one is cleared. A wave SHALL count as cleared when all its enemies have flown in and none is left alive. After the fifth wave is cleared the Hive Queen SHALL appear instead of a sixth wave. The stage number SHALL go up by one for each wave and for each boss fight, and keep counting across loops (stages 1–6 in loop 1, 7–12 in loop 2, …).

#### Scenario: Stage numbers

- **WHEN** the player clears wave 5 of the first loop
- **THEN** the stage becomes 6 and the Hive Queen appears

#### Scenario: Next loop

- **WHEN** the player destroys the Hive Queen in loop 1
- **THEN** wave 1 starts again at stage 7, in loop 2

### Requirement: Wave contents

Each wave's enemies SHALL come from the wave data file, as groups of one enemy type, a count and one or more entry paths. In loop 1 the waves SHALL contain:

| Wave | Drones | Wasps | Beetles | Total |
| ---- | ------ | ----- | ------- | ----- |
| 1    | 16     | 0     | 0       | 16    |
| 2    | 16     | 8     | 0       | 24    |
| 3    | 20     | 8     | 2       | 30    |
| 4    | 20     | 12    | 4       | 36    |
| 5    | 20     | 16    | 4       | 40    |

Later loops SHALL repeat the same waves.

#### Scenario: Wave 3 mix

- **WHEN** wave 3 has fully docked with no kills
- **THEN** the formation holds 20 drones, 8 wasps and 2 beetles

### Requirement: Entry paths

Enemies SHALL fly in along curved spline paths defined in game space, where a path may be defined as the left-right mirror of another. Groups SHALL start 0.9 s apart, after the previous group has finished launching. Within a group, enemy n SHALL fly the group's path n modulo the number of paths, enemies sharing a launch position SHALL start together (so two paths give mirrored pairs), and successive launches SHALL be 120 ms apart. After its path an enemy SHALL fly straight to its formation slot, following the slot as it moves, and dock there. Entry speed SHALL be 440 px/s in loop 1.

#### Scenario: Mirrored pairs

- **WHEN** a group of 8 drones uses the paths swoopL and swoopR
- **THEN** they enter as 4 mirrored pairs, one pair every 120 ms

#### Scenario: Unknown path

- **WHEN** a group names a path the data file doesn't define
- **THEN** those enemies are skipped with a console warning and the wave still runs

### Requirement: Formation grid

The formation SHALL be a 10-column × 5-row grid centred horizontally, with row 0 at y 200: row 0 holds 4 beetle slots in the middle columns, rows 1 and 2 hold 8 wasp slots each, and rows 3 and 4 hold 10 drone slots each (40 slots). Each wave SHALL fill its type's slots from the centre column outward, lower rows first. Enemies SHALL be shown at 64 px.

#### Scenario: Centre first

- **WHEN** wave 1 assigns its 16 drones
- **THEN** they take the drone slots nearest the centre columns, leaving the outer columns empty

### Requirement: Sway and breathe

The whole formation SHALL sway ±30 px horizontally on a 4 s cycle at all times, restarting from the centre at each new wave. Once every enemy of a wave has flown in and docked (enemies away on a dive don't count), the formation SHALL also breathe: spread out and pull in by ±5 % on a 2 s cycle, easing in and out rather than starting abruptly. Docked enemies SHALL stay on their moving slots and face down.

#### Scenario: Breathing starts when full

- **WHEN** the last enemy of wave 2 docks
- **THEN** the formation starts breathing, and the game treats the wave as arrived

### Requirement: Points by state

An enemy SHALL be worth its formation value while docked and its diving value at any other time (flying in, flying back to its slot, or diving): drone 50 / 100, wasp 80 / 160, beetle 150 / 400. Enemies SHALL be shootable while they fly in.

#### Scenario: Kill during entry

- **WHEN** the player shoots a drone that is still flying its entry path
- **THEN** the score goes up by 100

#### Scenario: Kill in formation

- **WHEN** the player shoots a docked wasp
- **THEN** the score goes up by 80

### Requirement: Beetles take two hits

Beetles SHALL take two hits. The first hit SHALL switch a beetle to its damaged look and not kill it; the second SHALL kill it. Drones and wasps SHALL die from one hit.

#### Scenario: Cracked beetle

- **WHEN** the player hits a beetle once
- **THEN** it shows its damaged art, stays in play and no points are scored

### Requirement: No-miss bonus

When a wave is cleared without the player losing a ship during it, the player SHALL score 500 points and see a NO MISS bonus banner.

#### Scenario: Clean clear

- **WHEN** the player clears wave 1 without losing a ship
- **THEN** the score goes up by 500 and NO MISS +500 shows

#### Scenario: Ship lost

- **WHEN** the player loses a ship during a wave and then clears it
- **THEN** no no-miss bonus is given

### Requirement: Entry speed per loop

Entry speed, and the speed at which enemies fly back to their slots, SHALL be multiplied by 1.15 for each loop after the first.

#### Scenario: Loop 2 entry

- **WHEN** wave 1 of loop 2 starts
- **THEN** enemies fly in at 506 px/s
