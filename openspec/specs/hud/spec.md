# hud Specification

## Purpose
What the in-game heads-up display shows (score, high score, reserve ships, stage, spread level, banners and the boss bar) and the bitmap font all UI text uses.

## Requirements

### Requirement: Top band

During play a translucent band across the top of the screen SHALL show the score in amber at the left, HI and the high score at the centre, and the pause and speaker buttons at the right. The score and high score SHALL update as soon as they change, and the high score SHALL follow the score once it is beaten.

#### Scenario: Score updates

- **WHEN** the player destroys a docked drone from 0 points
- **THEN** the score in the top band reads 50

#### Scenario: High score follows

- **WHEN** the score passes the saved high score
- **THEN** HI shows the same number as the score from then on

### Requirement: Bottom row

The bottom of the screen SHALL show one ship icon for each reserve ship (the ship in play isn't counted) at the left, STAGE and the stage number at the right, and, while the spread level is above 0, a spread capsule icon with x1 to x4 at the centre.

#### Scenario: Reserve icons

- **WHEN** the player has 5 ships
- **THEN** 4 ship icons show at the bottom left

#### Scenario: Spread icon

- **WHEN** the player reaches spread level 2
- **THEN** the spread icon shows with x2, and it hides when the level returns to 0

### Requirement: Centre banners

The HUD SHALL pop a short banner in the middle of the screen (fade in, hold about 0.9 s, fade out) for:

- each new stage: STAGE and the number, on the wave badge, in the UI accent green;
- bonuses: the bonus name and +points on two lines, in amber (NO MISS, MAX POWER, SHIPS FULL, QUEEN DESTROYED);
- a spread level: its name, in the prompt blue;
- an extra ship: EXTRA SHIP, in green;
- the Queen's arrival: WARNING / HIVE QUEEN, 0.7 s after she is announced, in the danger colour;
- her hull breaking: CORE / BREACHED, in the danger colour.

Banners other than STAGE SHALL use the bitmap font at twice its size. A new banner SHALL replace one still showing.

#### Scenario: Stage banner

- **WHEN** wave 1 starts
- **THEN** STAGE 1 shows on the wave badge in the middle of the screen

#### Scenario: Bonus banner

- **WHEN** a bonus of 500 named WAVE CLEAR is scored
- **THEN** the banner reads WAVE CLEAR and +500 on two lines at twice the font size, without the badge

### Requirement: Boss bar

During a boss fight a bar labelled HIVE QUEEN SHALL show just under the top band, filled in proportion to the Queen's remaining HP. It SHALL hide when no boss fight is in progress.

#### Scenario: Half HP

- **WHEN** the Queen has half her HP left
- **THEN** the bar is half full

#### Scenario: After defeat

- **WHEN** the Queen is destroyed
- **THEN** the bar hides

### Requirement: Bitmap UI font

HUD, Title, pause and Game Over text SHALL use the game's pixel bitmap font, tinted from the UI palette and scaled by whole numbers only. The font SHALL show upper case letters, digits and `! + - . : ? / x`; lower case SHALL be shown in upper case and any other character as a space. If the font art is missing, the same text SHALL show in a plain system font so screens never break. Floating score pop-ups and the Title's small-print controls list SHALL use a system font.

#### Scenario: Unsupported characters

- **WHEN** a UI text contains "(dev)"
- **THEN** it shows as " DEV " in the bitmap font

### Requirement: Fallback HUD art

Every HUD element SHALL still show if its art is missing: plain triangles for ship icons, and a plain framed bar for the boss bar.

#### Scenario: Missing art

- **WHEN** the HUD art files fail to load
- **THEN** the HUD still shows reserve ships, the stage banner and the boss bar using plain shapes
