# boss Specification

## Purpose
The Hive Queen fight that ends each loop: her entry, the furnace-mouth weak point, her two attack phases, her defeat and the start of the next, harder loop.

## Requirements

### Requirement: Boss entry

After wave 5 is cleared, the game SHALL clear any enemy shots, switch to the boss music, sound three warning alarms 0.9 s apart, show a WARNING HIVE QUEEN banner, and 1.2 s later bring the Hive Queen down from above the screen to her place in the top third (y 300) over 2.2 s. She SHALL NOT take damage or attack until she has arrived.

#### Scenario: Arrival

- **WHEN** wave 5 is cleared and the guaranteed 1UP has dropped
- **THEN** the warning plays, the Queen flies in to the top third and only then starts attacking

### Requirement: Weak point and armour

Only the Queen's furnace mouth SHALL take damage: a 48 × 48 px area centred 70 px below the centre of her sprite, reached by shooting up the open channel between her mandibles. Player shots that hit her armour on either side of that channel SHALL be stopped with a spark and an armour clank and do no damage. Each core hit SHALL score 10 points, flash her white briefly, show a spark at the mouth and play a hit sound.

#### Scenario: Armour blocks

- **WHEN** a player shot hits the Queen's carapace away from the centre channel
- **THEN** the shot disappears with a spark and her HP is unchanged

#### Scenario: Core hit

- **WHEN** a player shot reaches the furnace mouth while she is fighting
- **THEN** her HP drops by 1 and the score goes up by 10

### Requirement: Boss HP

The Queen SHALL have 60 HP in loop 1, plus 25 % of that for each later loop (75 in loop 2, 90 in loop 3), rounded to the nearest whole number. Her HP SHALL be shown in the HUD boss bar for the whole fight.

#### Scenario: Loop 2 Queen

- **WHEN** the Queen appears in loop 2
- **THEN** she has 75 HP

### Requirement: Drift

While fighting, the Queen SHALL drift side to side up to 200 px either side of the centre on a 9 s cycle, with a slight bob up and down. In phase 2 she SHALL drift 1.4× faster.

#### Scenario: Slow enough to lead

- **WHEN** the Queen is in phase 1
- **THEN** she takes 9 s to drift from one side to the other and back

### Requirement: Phase 1 attacks

While she has more than half her HP, the Queen SHALL fire a 5-shot fan every 1.8 s from her mouth, 12° between shots, whose centre sweeps up to 25° either side of straight down over time, at 380 px/s. Every 8 s (the first after 4 s) she SHALL summon up to 4 drones from her wings, keeping at most 8 summoned drones alive. Summoned drones SHALL dive straight away, be worth their diving value (100), and leave for good when they go off the bottom of the screen.

#### Scenario: Summon cap

- **WHEN** 6 summoned drones are still alive at the next summon
- **THEN** only 2 more are summoned

#### Scenario: No bursts in phase 1

- **WHEN** the Queen has more than half her HP
- **THEN** she fires fans, never aimed bursts

### Requirement: Phase 2

When a core hit brings her HP to half or less, the Queen SHALL enter phase 2 once: she switches to her damaged art, two medium explosions go off on her plates, the screen flashes and shakes, the action freezes briefly, and a CORE BREACHED banner shows. In phase 2 she SHALL stop the fans and summons, fire an aimed 3-shot burst every 1.2 s (shots 120 ms apart, each aimed at the player's current position within 40° of straight down, at 460 px/s), and every 10 s (the first 5 s after phase 2 starts) dive at the player.

#### Scenario: Phase 2 at half HP

- **WHEN** the Queen has 60 HP and takes her 30th core hit
- **THEN** she enters phase 2 and starts firing aimed bursts

### Requirement: Telegraphed dive

A phase-2 dive SHALL start with a 0.8 s warning, in which the Queen blinks with a warm tint and holds still, then she SHALL swoop down to just above the player's row at the player's x position (kept 130 px from the walls), pause, and climb back to her place, before fighting on. She SHALL not fire bursts while warning or diving, and SHALL not start a dive while the player's ship is destroyed. Touching her at any time while she can take damage SHALL cost the player a ship, unless the ship is invulnerable. Her core SHALL take damage during the warning and the dive.

#### Scenario: Dodge the dive

- **WHEN** the Queen's warning blink ends
- **THEN** she dives to the player's row at the x where the player was, then climbs back

#### Scenario: Collision

- **WHEN** the Queen's dive reaches a player who hasn't moved and isn't blinking
- **THEN** the player loses a ship

### Requirement: Boss shots cost a ship

A Queen shot that touches the ship SHALL cost a ship, unless the ship is invulnerable after a respawn. Her shots SHALL leave from her mouth and disappear off screen, with at most 40 of them on screen.

#### Scenario: Fan hit

- **WHEN** a fan shot touches the ship
- **THEN** the shot disappears and the player loses a ship

### Requirement: Defeat

When the Queen's HP reaches 0 she SHALL stop taking hits and attacking, her shots SHALL disappear, and summoned drones still alive SHALL explode without scoring. A chain of explosions SHALL cover her for about 1.7 s with a long screen shake, ending in two large explosions as she disappears. The player SHALL then score 5,000 × the loop number with a QUEEN DESTROYED banner, the boss bar SHALL hide, and 2.6 s later wave 1 of the next loop SHALL start.

#### Scenario: Loop 1 defeat

- **WHEN** the player destroys the Queen in loop 1
- **THEN** the score goes up by 5,000, QUEEN DESTROYED +5000 shows and wave 1 starts at stage 7

#### Scenario: Summons cleared

- **WHEN** the Queen dies with summoned drones still diving
- **THEN** they explode and the score doesn't change for them
