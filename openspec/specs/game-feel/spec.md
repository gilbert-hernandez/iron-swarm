# game-feel Specification

## Purpose
The feedback that makes hits feel solid: hit-stop freezes, screen shake and flashes, hit flashes on enemies and the boss, explosions and floating score pop-ups.

## Requirements

### Requirement: Hit-stop

On big impacts the action SHALL freeze for a moment: 30 ms when a beetle is cracked, 90 ms when the player loses a ship, 140 ms when the Queen's hull breaks and 220 ms when she dies. During a hit-stop movement, physics, tweens and game timers SHALL stop, while explosions' particles and sounds and the background SHALL keep going. A hit-stop that starts while another is running SHALL be ignored. Pausing during a hit-stop SHALL keep the game frozen until the player resumes.

#### Scenario: Death freeze

- **WHEN** the player loses a ship
- **THEN** everything on screen except particle effects and the background stops for about 90 ms, then carries on

### Requirement: Screen shake and flash

The camera SHALL shake when a beetle is cracked (light, 80 ms), when the player loses a ship (strong, 260 ms, with a warm flash), when the Queen's hull breaks (250 ms, with a pale flash) and while she dies (a long, light shake with a white flash).

#### Scenario: Player hit

- **WHEN** the player loses a ship
- **THEN** the screen shakes hard and flashes briefly

### Requirement: Hit flashes

An enemy that survives a hit (a cracked beetle) SHALL flash white for about 60 ms and show a spark. The Queen SHALL flash white for about 50 ms on each core hit, except while she is warning of a dive.

#### Scenario: Beetle crack

- **WHEN** a beetle takes its first hit
- **THEN** it flashes white and a spark shows just below it

### Requirement: Explosions

Destroyed enemies SHALL show a small explosion, the player's ship a medium one, and the Queen a chain of medium and large explosions spread over her body, using the explosion animations. Hits that don't kill (armour blocks, core hits, beetle cracks) SHALL show a spark. If an explosion animation is missing, a particle burst of the same size in the sprite palette SHALL show instead.

#### Scenario: Missing explosion art

- **WHEN** the small explosion animation isn't loaded and an enemy dies
- **THEN** a burst of brass and furnace-coloured particles shows where it died

### Requirement: Score pop-ups

Killing an enemy worth 100 points or more SHALL show its points in amber where it died, floating up and fading out over 0.75 s. Kills worth less SHALL show no pop-up.

#### Scenario: Diving drone

- **WHEN** the player shoots a diving drone
- **THEN** "100" floats up from where it died

#### Scenario: Docked drone

- **WHEN** the player shoots a docked drone
- **THEN** no pop-up shows
