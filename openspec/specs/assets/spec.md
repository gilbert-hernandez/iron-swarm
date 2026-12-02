# assets Specification

## Purpose
Defines the artist-facing asset specification for Iron Swarm and how the repository keeps it in agreement with the asset pack and the delivered art files.

## Requirements

### Requirement: Artist-facing asset specification
The repository SHALL contain an `ASSETS.md` document with the export conventions (smooth Adobe spritesheets vs Aseprite pixel art, horizontal strips with no padding, whole-number export scale, animation tag named after the key), where files go, the delivery steps, and one row per texture key in the asset pack giving its ticket, file path, frame size, frame count and filter (smooth or pixel).

#### Scenario: Artist checks a deliverable
- **WHEN** david opens `ASSETS.md` for the explosions ticket (IS-10)
- **THEN** they find `explosion-s` at `assets/atlases/explosion-s.png`, 80×80 px per frame, 8 frames, pixel filter, with its tag named `explosion-s`

#### Scenario: Audio is listed
- **WHEN** a developer looks up a sound in `ASSETS.md`
- **THEN** the audio section lists each `sfx-*` and `music-*` key and points to `public/assets/audio/README.md` for sources and trims

### Requirement: Asset spec matches the asset pack
A unit test SHALL fail when `ASSETS.md` and `public/assets/asset-pack.json` disagree: a texture key in one but not the other, a different file path, or (for spritesheets) a different frame size. The failure message SHALL name the key and both values.

#### Scenario: Key added to the pack only
- **WHEN** a texture key is added to `asset-pack.json` without a row in `ASSETS.md`
- **THEN** `npm test` fails and names the missing key

#### Scenario: Frame size changed in one place
- **WHEN** `enemy-wasp` is changed to 96×96 in `ASSETS.md` but stays 80×80 in `asset-pack.json`
- **THEN** `npm test` fails and shows both sizes

### Requirement: Delivered art matches the spec
Every texture file listed in the asset pack SHALL exist, and its pixel size SHALL be frame width × frame count wide and frame height high, as given in `ASSETS.md`. For an Aseprite sheet, its JSON SHALL have that many frames of that size and a tag named after the key, or the tag its row names (the ship FX sheets `fx-muzzle` and `fx-engine-flame` use `muzzle` and `flame`).

#### Scenario: Delivered sheet has the declared size
- **WHEN** the unit tests read `boss-queen.png`
- **THEN** it is 512×256 px, matching 2 frames of 256×256

#### Scenario: Wrong size is caught
- **WHEN** a delivered PNG's width or height differs from its row in `ASSETS.md`
- **THEN** `npm test` fails and names the file, the expected size and the actual size

#### Scenario: Missing animation tag is caught
- **WHEN** an Aseprite sheet's JSON has no tag named after its key, and its row names no other tag
- **THEN** `npm test` fails and names the key

### Requirement: Pixel filtering matches the spec
The keys the game draws with nearest-neighbour filtering SHALL be exactly the keys marked pixel in `ASSETS.md`, and a unit test SHALL fail when they differ.

#### Scenario: Pixel key not marked
- **WHEN** a key is added to the game's pixel-filter list but is marked smooth in `ASSETS.md`
- **THEN** `npm test` fails and names the key

#### Scenario: Filtering unchanged in game
- **WHEN** the game loads its art after this change
- **THEN** bullets, FX, HUD, title logo and background layers still render with nearest-neighbour filtering, and ships, enemies and the boss stay smooth

### Requirement: Placeholder textures for missing art

Every texture the game uses SHALL be loaded by key from the asset pack. After loading, the game SHALL draw a placeholder of the right size, in the sprite palette, for any gameplay sprite key the pack didn't load (the player ship and shot, the enemy shot, each enemy and the damaged beetle, the Hive Queen and her damaged look, both capsules and the carrier halo), so the game is playable before or without the final art. The other keys SHALL have code fallbacks where they are used: the HUD, font, logo and background as their capabilities describe, particle bursts for explosions, and no flames or muzzle flash. Final art SHALL replace a placeholder by being added to the asset pack under the same key, with no code change.

#### Scenario: Art not delivered

- **WHEN** a texture key is missing from the asset pack
- **THEN** the game still runs and shows a drawn placeholder of the right size in its place

#### Scenario: Art delivered

- **WHEN** david's sheet for a key is added to the asset pack under that key
- **THEN** the game shows it instead of the placeholder, with no code change

### Requirement: Art animations

Each multi-frame ship, enemy and boss spritesheet SHALL play as a looping idle animation (player 12 fps, drone 10, wasp 14, beetle 3, damaged beetle 6, Queen 3, damaged Queen 6). Enemies SHALL start their idle on a random frame so a formation doesn't move in step, and an enemy or the Queen switching to its damaged art SHALL keep animating. The Aseprite effect sheets (muzzle flash, engine flames, explosions, hit spark, capsules and carrier halo) SHALL play their tagged animations. Where an effect or capsule animation is missing, the game SHALL fall back to a simple tween (capsules rock, the halo pulses) or a particle burst.

#### Scenario: Damaged beetle animates

- **WHEN** a beetle is cracked
- **THEN** it shows its damaged sheet and that sheet's idle loop plays

#### Scenario: Formation out of step

- **WHEN** a wave of drones docks
- **THEN** the drones' idle animations aren't all on the same frame
