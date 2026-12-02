# Spec Delta

## ADDED Requirements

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
