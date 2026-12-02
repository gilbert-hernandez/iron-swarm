# lives Specification

## Purpose
The player's ship and ships in reserve: the shot cap and hitbox, losing a ship, respawning, earning extra ships and running out.

## Requirements

### Requirement: Starting ships

A game SHALL start with 4 ships, the one in play included.

#### Scenario: New game

- **WHEN** a game starts
- **THEN** the player has 4 ships and the HUD shows 3 reserve ship icons

### Requirement: Player shots

Player shots SHALL fly straight up (or at their spread angle) at 1,100 px/s from just above the ship and disappear off screen. At most two volleys SHALL be on screen at once; fire pressed while two volleys are on screen SHALL do nothing. Each volley SHALL show a muzzle flash.

#### Scenario: Shot cap

- **WHEN** two single shots are on screen and the player keeps fire held
- **THEN** no third shot appears until one of them hits something or leaves the screen

### Requirement: Hitbox

The ship SHALL be hit only inside a 44 × 48 px box centred on its 96 px art, so near misses on the wings don't count.

#### Scenario: Wing graze

- **WHEN** an enemy shot passes through the tip of the ship's wing outside the hitbox
- **THEN** the ship isn't hit

### Requirement: Losing a ship

When the ship is hit it SHALL explode, disappear and lose its spread level, the screen SHALL shake and flash, the action SHALL freeze briefly, and the player SHALL have one ship fewer. Being hit SHALL also cancel the wave's no-miss bonus. While the ship is destroyed it SHALL not fire, collect capsules or be hit again.

#### Scenario: Hit

- **WHEN** an enemy shot hits a player with 3 ships
- **THEN** the ship explodes and the player has 2 ships

### Requirement: Respawn

If the player has ships left, a new ship SHALL appear at the bottom centre 1.2 s after the loss and blink for 2 s, during which nothing can hit it. It SHALL be able to move and fire while blinking.

#### Scenario: Blinking

- **WHEN** a new ship has just appeared and an enemy dives into it
- **THEN** the ship isn't hit and the enemy carries on

### Requirement: Extra ships

The player SHALL earn an extra ship at 10,000 points and every 10,000 points after that, with an EXTRA SHIP banner and jingle. A score jump that crosses several thresholds SHALL earn one ship per threshold. The player SHALL never have more than 6 ships: a threshold crossed at 6 ships SHALL give nothing (the next threshold still moves up), and a 1UP capsule at 6 ships SHALL give 2,000 points instead.

#### Scenario: First extra ship

- **WHEN** the score goes from 9,950 to 10,050
- **THEN** the player gains a ship and EXTRA SHIP shows

#### Scenario: Cap

- **WHEN** a player with 6 ships passes 40,000 points
- **THEN** they still have 6 ships, and the next extra ship is at 50,000

### Requirement: Game Over

When the last ship is lost, the game SHALL keep running for 1 s (so the explosion plays) and then freeze and show the Game Over screen over it. From the moment the last ship is lost, the game SHALL not pause.

#### Scenario: Last ship

- **WHEN** a player with 1 ship is hit
- **THEN** about 1 s later the Game Over screen shows over the frozen game

#### Scenario: Enemies alone

- **WHEN** the player doesn't move or fire
- **THEN** enemy shots and rams eventually take every ship and the game ends
