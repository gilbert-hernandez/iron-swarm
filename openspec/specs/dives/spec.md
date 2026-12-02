# dives Specification

## Purpose
How enemies peel off the formation and dive at the player, how they shoot, ram and return to their slots, and how dives get more frequent each loop.

## Requirements

### Requirement: When dives start

Dives SHALL start only after every enemy of the current wave has docked, and not until 1.2 s after that. Once started, dives SHALL continue for the rest of the wave, and SHALL stop when the next wave or the boss fight starts. No new dive SHALL start while the player's ship is destroyed.

#### Scenario: No dives during entry

- **WHEN** wave 1's enemies are still flying in
- **THEN** no enemy dives

#### Scenario: First dive

- **WHEN** wave 1 has fully docked
- **THEN** the first dive starts no sooner than 1.2 s later

### Requirement: Dive rate and diver limit

Each wave SHALL have a dive rate (dives per second) and a maximum number of enemies diving at once, from the wave data: 0.15 / 1, 0.25 / 2, 0.35 / 2, 0.45 / 3 and 0.55 / 3 for waves 1 to 5 in loop 1. The gap between dive attempts SHALL vary randomly between 0.6× and 1.4× of 1 / rate. An attempt SHALL launch a dive only if fewer than the maximum are diving.

#### Scenario: Wave 1 limit

- **WHEN** wave 1 is in progress
- **THEN** at most one enemy is diving at any time

### Requirement: Who dives

A diver SHALL be picked at random from the docked enemies, weighted by type: wasps 2.5, drones 1, beetles 0.7.

#### Scenario: Wasps dive most

- **WHEN** many dives are observed in a wave with drones and wasps docked in equal numbers
- **THEN** wasps dive about 2.5 times as often as drones

### Requirement: Dive paths

A diver SHALL first peel off with a short hop up and outward (away from the screen's centre), then follow a curved path towards the player's position at the moment it started, and leave through the bottom of the screen:

- Drones: a shallow drifting dive that ends near the player's column, at 330 px/s.
- Wasps: a fast, deep S-curve at 450 px/s whose last pass crosses the player's row 60–100 px to one side of the player, so holding still isn't a guaranteed hit.
- Beetles: a slow, nearly straight press towards the player at 280 px/s.

Dive paths SHALL stay within the screen's width. Divers SHALL face their direction of travel.

#### Scenario: Wasp near miss

- **WHEN** a wasp dives at a player who doesn't move
- **THEN** its last pass crosses the player's row 60–100 px to one side

### Requirement: Enemy shots

Only diving enemies SHALL shoot. Drones and beetles SHALL fire one shot per dive and wasps two, at fixed points along the dive path (28 % and 42 % of the way). Each shot SHALL be aimed at the player at 380 px/s, with its sideways angle limited so shots stay readable. A diver SHALL NOT fire while it is less than 260 px above the player or while the player's ship is destroyed. At most 6 dive shots SHALL be on screen; a shot that would exceed that SHALL not be fired.

#### Scenario: Shot cap

- **WHEN** 6 enemy shots are already on screen and another diver reaches a firing point
- **THEN** no new shot appears

#### Scenario: Too close to fire

- **WHEN** a diver reaches its firing point less than 260 px above the player
- **THEN** it doesn't fire

### Requirement: Wrap and re-dock

A diver that survives its dive SHALL leave through the bottom of the screen, re-enter from above the top of the screen over its slot, fly back to its slot and dock again, after which it can dive again.

#### Scenario: Diver returns

- **WHEN** a diving drone leaves the bottom of the screen
- **THEN** it reappears above the top, flies back to its slot and docks

### Requirement: Shots and ramming cost a ship

An enemy shot that touches the ship, or an enemy that flies into it, SHALL cost the player a ship, unless the ship is invulnerable after a respawn. An enemy that rams the ship SHALL be destroyed too, and its kill SHALL score its current value. A shot that hits the ship SHALL disappear.

#### Scenario: Ram

- **WHEN** a diving wasp flies into the ship
- **THEN** the wasp explodes, the score goes up by 160 and the player loses a ship

#### Scenario: Invulnerable ship

- **WHEN** an enemy shot touches the ship while it is blinking after a respawn
- **THEN** nothing happens to the ship

### Requirement: Dive scaling per loop

For each loop after the first, the dive rate SHALL be multiplied by 1.25, the maximum number of divers SHALL go up by one (to at most 5), and dive and enemy shot speeds SHALL be multiplied by 1.15.

#### Scenario: Loop 2 wave 1

- **WHEN** wave 1 of loop 2 is in progress
- **THEN** up to 2 enemies dive at once, at a base rate of about 0.19 dives per second
