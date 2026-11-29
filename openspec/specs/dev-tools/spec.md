# dev-tools Specification

## Purpose
Gives developers and browser tests shortcuts into the game (start at a chosen wave, kill the player, reach the game object) while guaranteeing that none of them exist in a production build players receive.

## Requirements

### Requirement: Start wave from the URL in development
In a development build, a `wave=N` URL query parameter SHALL start a new game at wave N. In a production build the parameter SHALL be ignored.

#### Scenario: Jump to the Hive Queen in development
- **WHEN** the dev server is opened with `?wave=6` and a game is started
- **THEN** the first thing the player meets is the Hive Queen fight, and the stage banner reads STAGE 6

#### Scenario: Jump to a middle wave in development
- **WHEN** the dev server is opened with `?wave=3` and a game is started
- **THEN** wave 3's enemies fly in and the stage banner reads STAGE 3

#### Scenario: Value past the boss
- **WHEN** the dev server is opened with `?wave=99` and a game is started
- **THEN** the game starts at the Hive Queen fight

#### Scenario: Invalid value
- **WHEN** the dev server is opened with `?wave=abc`, `?wave=0`, `?wave=1`, `?wave=2.5` or `?wave=` and a game is started
- **THEN** the game starts at wave 1 with no console error

#### Scenario: Production ignores the parameter
- **WHEN** the production build is opened with `?wave=6` and a game is started
- **THEN** the game starts at wave 1, exactly as with no parameter

### Requirement: Kill key in development
In a development build, pressing K during play SHALL destroy the player's ship as if it had been hit. In a production build K SHALL do nothing.

#### Scenario: K kills the ship in development
- **WHEN** a player in a dev-server game presses K while their ship is alive and not invulnerable
- **THEN** the ship explodes, a life is lost and the normal respawn or Game Over flow follows

#### Scenario: K respects invulnerability
- **WHEN** K is pressed in a dev-server game while the ship is respawning or already dead
- **THEN** nothing happens

#### Scenario: K does nothing in production
- **WHEN** a player in a production-build game presses K
- **THEN** the ship is unaffected and the game carries on

### Requirement: Game hook for browser tests
A development build SHALL expose the running game object as `window.__GAME__`. A production build SHALL NOT define `window.__GAME__`.

#### Scenario: Hook present in development
- **WHEN** the dev server has loaded the title screen
- **THEN** `window.__GAME__` is the running game, and its scene manager lists the Title scene as active

#### Scenario: Hook absent in production
- **WHEN** the production build has loaded the title screen
- **THEN** `"__GAME__" in window` is false
