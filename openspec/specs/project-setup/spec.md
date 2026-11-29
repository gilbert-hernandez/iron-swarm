# project-setup Specification

## Purpose
Defines how Iron Swarm is installed, run and built, which engine version it runs on, and which local ports it uses.

## Requirements

### Requirement: Local development and production build
The project SHALL provide npm scripts for a hot-reload dev server, a static production build, and a preview of that build. Installing SHALL need nothing beyond `npm install`.

#### Scenario: Dev server
- **WHEN** a developer runs `npm install` and then `npm run dev`
- **THEN** the game opens at http://localhost:5180 and reaches the title screen with no console errors

#### Scenario: Static build
- **WHEN** a developer runs `npm run build`
- **THEN** `dist/` contains the game, its asset pack, wave data, art and audio, and runs from any static web server and any sub-path with no backend

#### Scenario: Preview the build
- **WHEN** a developer runs `npm run preview` after a build
- **THEN** the production build plays the same as the dev server

### Requirement: Pinned engine version
The game SHALL run on Phaser 4.2.1, installed from npm at that exact version, and SHALL NOT load the engine from a CDN at runtime.

#### Scenario: Offline play
- **WHEN** the production build is served with no internet connection
- **THEN** the game still loads and plays

#### Scenario: Dependency pin
- **WHEN** a developer reads `package.json`
- **THEN** `phaser` is listed as exactly `4.2.1`, with no range prefix

### Requirement: Clean run on the pinned engine
A full play-through on Phaser 4.2.1 SHALL produce no console errors, and every effect that worked on the previous engine build SHALL still work.

#### Scenario: Play a full loop
- **WHEN** a player plays waves 1 to 5, the Hive Queen and the start of loop 2
- **THEN** no console errors appear, and the bitmap UI text, animations, parallax background, hit-stop and boss health bar all show as before

#### Scenario: Hit flash on a surviving enemy
- **WHEN** a shot hits a Beetle that survives the hit
- **THEN** the Beetle flashes solid white for a moment and then returns to its normal colours

#### Scenario: Hit flash on the boss
- **WHEN** a shot hits the Hive Queen's furnace mouth
- **THEN** the Queen flashes solid white for a moment and then returns to its normal colours

### Requirement: Dedicated local ports
The dev server SHALL use port 5180 and SHALL fail rather than move to another port when 5180 is taken. Ports 5181 and 5182 SHALL be reserved for the browser-test servers, so Iron Swarm never collides with Gun Hands (5173), Splat Attack (5174–5176) or Saddle Shot (5177–5179).

#### Scenario: Port already in use
- **WHEN** port 5180 is already taken and a developer runs `npm run dev`
- **THEN** the dev server exits with an error instead of starting on a different port
