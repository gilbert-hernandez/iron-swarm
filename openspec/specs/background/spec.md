# background Specification

## Purpose
The scrolling space background behind the Title screen and gameplay: three parallax art layers, and a code-drawn starfield when the art is missing.

## Requirements

### Requirement: Parallax layers

The Title and Game screens SHALL show three tiling background layers behind everything else (a nebula, far stars and near stars), each scrolling down at its own speed (14, 45 and 130 px/s) and starting at a random offset. Layer positions SHALL snap to whole pixels so the pixel art stays crisp. The background SHALL keep scrolling during hit-stops and SHALL stop while the game is paused.

#### Scenario: Depth

- **WHEN** a wave is in progress
- **THEN** the three layers scroll down behind the enemies and the ship, the near stars fastest

#### Scenario: Whole pixels

- **WHEN** the background has scrolled for a while
- **THEN** every layer's offset is a whole number of pixels

### Requirement: Fallback starfield

If any of the three layers' art is missing, the background SHALL instead be 120 code-drawn stars in three layers of size, brightness and speed, scrolling down and wrapping to the top with a new random x.

#### Scenario: Missing art

- **WHEN** the near-stars layer fails to load
- **THEN** a dotted starfield scrolls instead of the art layers
