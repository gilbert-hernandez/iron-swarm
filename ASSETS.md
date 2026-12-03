# Iron Swarm: Asset Spec

The technical spec for every graphic the game loads. If a ticket and this file disagree, **this file wins**; tell Gilbert. `public/assets/asset-pack.json` is the list the game loads, and `npm test` (`tests/assets.test.js`) fails if this file, the pack and the delivered files disagree.

> The game runs without any art: `src/systems/Placeholders.js` draws a stand-in of the right size for any key that isn't loaded. Final art drops in under the same key with no code change.

## Export conventions

- **Originality:** original designs only. Iron Swarm is a clockwork insect armada; don't use Galaga or any other existing game as reference art.
- **View:** top-down, portrait (720×1280 canvas). The player ship faces up; enemies and the boss face down.
- **Two kinds of art:**
  - **Smooth (Adobe):** ships, enemies and the Hive Queen. Hi-res, anti-aliased PNG at 1×: player 96 px, enemies 80 px, boss 256 px cells. Drawn with linear filtering.
  - **Pixel (Aseprite):** bullets, FX, power-ups, HUD, title logo and background. Drawn at native size, then **exported at a whole-number scale** (×2 or ×3, nearest neighbour). The sizes below are the **exported** sizes. The game draws them with NEAREST filtering (`PIXEL_KEYS` in `src/config.js`) and never scales them by fractions.
- **Sprite sheets:** one horizontal row of equal frames, no padding, spacing or margin. Pivot at the frame centre; keep the subject in the same place on every frame.
- **Aseprite sheets** (type `aseprite`) ship a PNG plus the JSON from Aseprite's sheet export, with **one tag named exactly like the key** (e.g. `explosion-s`), unless the row's notes name another tag. The game builds the animation from that tag.
- **Palettes (locked on IS-3):** gameplay art uses concept B "Ironswarm" (`COLORS` in `src/config.js`: brass, gunmetal, copper, steel, furnace, optic red, olive player). HUD and title use concept A "Biohive" (`UI`: void/chitin, biolume green, amber, pearl, plasma, flesh). Never mix them.
- **File names:** `<key>.png` (and `<key>.json` for Aseprite), lowercase, in the folder listed. A misspelled file is ignored and the placeholder stays.

## Where files go

| Folder                             | What                                           |
| ---------------------------------- | ---------------------------------------------- |
| `public/assets/spritesheets/`      | Smooth Adobe sprite strips                     |
| `public/assets/atlases/`           | Aseprite sheets and pixel bullets (PNG + JSON) |
| `public/assets/ui/`                | HUD, font and title logo                       |
| `public/assets/backgrounds/`       | Parallax layers                                |
| `public/assets/audio/sfx`, `music` | Sound (`.ogg` + `.m4a`)                        |

## Delivery steps

1. Export each file with the exact name and size below.
2. Attach the PNGs (and JSON for Aseprite sheets) plus a zip of the sources to the ticket in Vikunja, and move it to **Review**.
3. Gilbert copies them into the folder above. A new key also needs an `asset-pack.json` entry, a row here, and (for pixel art) an entry in `PIXEL_KEYS`.

The art sources and build scripts (`IronSwarm Art/HB-NN/_source/`) are kept out of the repo as zips attached to IS-33 in Vikunja (`IronSwarm Art.zip` and `IronSwarm Art - HB-12.zip`; unzip both into one `IronSwarm Art/` folder). `HB-n` there is the same ticket as `IS-n`.

## Asset list

Size is per frame (W×H) as exported. Filter is `smooth` or `pixel`.

### IS-6: Player gunship

| Ticket | Key           | File                                  | Size  | Frames | Filter | Notes                                |
| ------ | ------------- | ------------------------------------- | ----- | ------ | ------ | ------------------------------------ |
| IS-6   | `player-ship` | `assets/spritesheets/player-ship.png` | 96×96 | 2      | smooth | Olive gunship, thrust loop at 12 fps |

### IS-7: Enemies

| Ticket | Key                    | File                                           | Size  | Frames | Filter | Notes                                          |
| ------ | ---------------------- | ---------------------------------------------- | ----- | ------ | ------ | ---------------------------------------------- |
| IS-7   | `enemy-drone`          | `assets/spritesheets/enemy-drone.png`          | 80×80 | 4      | smooth | Idle loop at 10 fps                            |
| IS-7   | `enemy-wasp`           | `assets/spritesheets/enemy-wasp.png`           | 80×80 | 4      | smooth | Idle loop at 14 fps                            |
| IS-7   | `enemy-beetle`         | `assets/spritesheets/enemy-beetle.png`         | 80×80 | 2      | smooth | 2 HP; idle loop at 3 fps                       |
| IS-7   | `enemy-beetle-damaged` | `assets/spritesheets/enemy-beetle-damaged.png` | 80×80 | 2      | smooth | After the first hit; same pose, cracked, 6 fps |

### IS-4: Bullets and ship FX

| Ticket | Key               | File                                 | Size  | Frames | Filter | Notes                                                    |
| ------ | ----------------- | ------------------------------------ | ----- | ------ | ------ | -------------------------------------------------------- |
| IS-4   | `player-bullet`   | `assets/atlases/player-bullet.png`   | 6×24  | 1      | pixel  | 3×12 native, ×2. Loaded as an image (its JSON is unused) |
| IS-4   | `enemy-bullet`    | `assets/atlases/enemy-bullet.png`    | 8×20  | 1      | pixel  | 4×10 native, ×2. Loaded as an image (its JSON is unused) |
| IS-4   | `fx-muzzle`       | `assets/atlases/fx-muzzle.png`       | 24×24 | 3      | pixel  | ×2; tag `muzzle`; flash at the gun on each volley        |
| IS-4   | `fx-engine-flame` | `assets/atlases/fx-engine-flame.png` | 16×32 | 4      | pixel  | ×2; tag `flame`; two flames at the nozzles (±16, +40)    |

The two ship FX sheets predate the "tag = key" rule: their tags are `muzzle` and `flame`, the names the game plays. A row whose notes name a tag (as these two do) overrides the rule; new sheets should use the key.

### IS-10: Explosions

| Ticket | Key           | File                             | Size    | Frames | Filter | Notes                      |
| ------ | ------------- | -------------------------------- | ------- | ------ | ------ | -------------------------- |
| IS-10  | `explosion-s` | `assets/atlases/explosion-s.png` | 80×80   | 8      | pixel  | ×2; drones and wasps       |
| IS-10  | `explosion-m` | `assets/atlases/explosion-m.png` | 104×104 | 10     | pixel  | ×2; beetles, player        |
| IS-10  | `explosion-l` | `assets/atlases/explosion-l.png` | 144×144 | 12     | pixel  | ×2; the Hive Queen (chain) |
| IS-10  | `hit-spark`   | `assets/atlases/hit-spark.png`   | 32×32   | 3      | pixel  | ×2; shots on boss armour   |

### IS-12: Hive Queen

| Ticket | Key                  | File                                         | Size    | Frames | Filter | Notes                                                                               |
| ------ | -------------------- | -------------------------------------------- | ------- | ------ | ------ | ----------------------------------------------------------------------------------- |
| IS-12  | `boss-queen`         | `assets/spritesheets/boss-queen.png`         | 256×256 | 2      | smooth | Furnace-mouth pulse at 3 fps. Keep the mouth at y +70 from the centre (`BOSS.core`) |
| IS-12  | `boss-queen-damaged` | `assets/spritesheets/boss-queen-damaged.png` | 256×256 | 2      | smooth | Phase 2: cracks, red-hot mouth, sparks, 6 fps. Same mouth position                  |

### IS-14: HUD and title

| Ticket | Key              | File                           | Size    | Frames | Filter | Notes                                                                                                                    |
| ------ | ---------------- | ------------------------------ | ------- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| IS-14  | `font-score`     | `assets/ui/font-score.png`     | 384×90  | 1      | pixel  | ×3; 8×10 glyphs in 24×30 cells, 16 per row, white (tinted in game). Characters in `FONT.chars` (`src/systems/UiText.js`) |
| IS-14  | `hud-life`       | `assets/ui/hud-life.png`       | 32×32   | 1      | pixel  | ×2; one reserve ship                                                                                                     |
| IS-14  | `hud-wave-badge` | `assets/ui/hud-wave-badge.png` | 240×66  | 1      | pixel  | ×3; STAGE n banner plate                                                                                                 |
| IS-14  | `hud-boss-frame` | `assets/ui/hud-boss-frame.png` | 492×30  | 1      | pixel  | ×3; boss bar frame                                                                                                       |
| IS-14  | `hud-boss-fill`  | `assets/ui/hud-boss-fill.png`  | 444×12  | 1      | pixel  | ×3; cropped to the boss's HP, placed 24 px in and 9 px down in the frame                                                 |
| IS-14  | `title-logo`     | `assets/ui/title-logo.png`     | 570×336 | 1      | pixel  | ×3; Title screen logo                                                                                                    |

### IS-11: Parallax background

| Ticket | Key             | File                                   | Size     | Frames | Filter | Notes                                              |
| ------ | --------------- | -------------------------------------- | -------- | ------ | ------ | -------------------------------------------------- |
| IS-11  | `bg-nebula`     | `assets/backgrounds/bg-nebula.png`     | 720×1280 | 1      | pixel  | ×2, opaque; tiles vertically; slowest layer        |
| IS-11  | `bg-stars-far`  | `assets/backgrounds/bg-stars-far.png`  | 720×1280 | 1      | pixel  | ×2, transparent; tiles vertically                  |
| IS-11  | `bg-stars-near` | `assets/backgrounds/bg-stars-near.png` | 720×1296 | 1      | pixel  | ×3, transparent; tiles vertically (1296 = 432 × 3) |

### IS-18: Power-ups

| Ticket | Key              | File                                | Size  | Frames | Filter | Notes                                          |
| ------ | ---------------- | ----------------------------------- | ----- | ------ | ------ | ---------------------------------------------- |
| IS-18  | `powerup-spread` | `assets/atlases/powerup-spread.png` | 40×40 | 4      | pixel  | 20 px native, ×2; spread-shot capsule          |
| IS-18  | `powerup-life`   | `assets/atlases/powerup-life.png`   | 40×40 | 4      | pixel  | 20 px native, ×2; 1UP capsule                  |
| IS-18  | `fx-carrier`     | `assets/atlases/fx-carrier.png`     | 96×96 | 4      | pixel  | 48 px native, ×2; gear-tooth halo on a carrier |

## Audio

All sound comes from a third-party 8-bit pack; sources, trims and the licence note are in [`public/assets/audio/README.md`](public/assets/audio/README.md) (licence confirmation: IS-42). Each key has an `.ogg` and an `.m4a` with the same name. Volumes and rate limits are in `AUDIO` in `src/config.js`.

- **SFX** (`assets/audio/sfx/<name>`, key `sfx-<name>`): `shoot`, `enemy-shot`, `boss-fan`, `explode-s`, `explode-m`, `explode-l`, `crack`, `armour`, `core-hit`, `dive`, `wave-start`, `bonus`, `extra-life`, `boss-warning`, `game-over`, `confirm`.
- **Music** (`assets/audio/music/<name>`, key `music-<name>`, looping): `title`, `waves`, `boss`.
