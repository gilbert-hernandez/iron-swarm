# Spec Delta: pause

## Purpose

Let the player stop a game in progress at any moment, by choice or when the tab or window loses focus, and either resume exactly where they left off or quit to Title.

## ADDED Requirements

### Requirement: Pause inputs

During play the game SHALL open the pause menu when the player presses Esc or P on the keyboard, presses Start on a gamepad, or taps or clicks the pause button in the HUD's top band. The pause button SHALL sit in the top band next to the speaker button, and tapping it SHALL NOT steer the ship, fire, or toggle mute.

#### Scenario: Keyboard pause

- **WHEN** a wave is in progress and the player presses P
- **THEN** the pause menu opens and the game stops moving

#### Scenario: Gamepad pause

- **WHEN** a wave is in progress and the player presses Start on a gamepad
- **THEN** the pause menu opens

#### Scenario: Touch pause button

- **WHEN** a touch player taps the pause button in the top band
- **THEN** the pause menu opens, and the ship doesn't move towards the tap

### Requirement: Auto-pause

The game SHALL open the pause menu when the browser tab becomes hidden or the game window loses focus during play. When the player comes back, the pause menu SHALL still be open and the game SHALL stay frozen until the player resumes. Any movement or fire input held when the game paused SHALL be released, so the ship isn't steering or firing on resume until the player presses again.

#### Scenario: Tab switch

- **WHEN** the player switches to another tab during a wave and later switches back
- **THEN** the pause menu is open and nothing moved while they were away

#### Scenario: Drag lost on blur

- **WHEN** a touch player is dragging the ship, the window loses focus and the finger lifts while it's unfocused
- **THEN** after resuming, the ship neither steers towards the old finger position nor keeps firing

### Requirement: Everything freezes

While the pause menu is open, the game SHALL freeze: the player ship, shots, enemies, the formation, dives, enemy and boss shots, the boss, power-up capsules, scene timers, tweens and HUD banners SHALL NOT advance, and nothing SHALL be able to hit the ship. Music SHALL drop to a low volume while paused and return to its normal volume on resume. Sound effects already playing MAY finish. On resume, play SHALL continue from exactly the frozen state.

#### Scenario: Frozen state

- **WHEN** the game is paused for several seconds and then resumed
- **THEN** the game clock, enemy positions and score are the same just after resume as they were at the moment of pausing

#### Scenario: Music ducks

- **WHEN** the game is paused while wave music plays
- **THEN** the music keeps playing at a low volume, and returns to normal volume on resume

#### Scenario: Pause during a hit-stop

- **WHEN** the player pauses during a hit-stop and stays paused longer than the hit-stop lasts
- **THEN** the game stays frozen until the player resumes

### Requirement: Pause menu

The pause menu SHALL show PAUSED, a RESUME choice, a QUIT TO TITLE choice and the speaker button, over a dimmed view of the frozen game, using the UI palette and the bitmap font. RESUME SHALL be selected when the menu opens. The player SHALL be able to tap or click either choice, move the selection with ↑/↓ on the keyboard or up/down on a gamepad's d-pad or stick, and confirm it with Space, Enter or gamepad A. Esc, P, gamepad Start and gamepad B SHALL resume. The menu SHALL ignore pause, resume and confirm inputs for a short delay after it opens, so a single press can't open and close it. The menu SHALL show the resume input for the last device used. Mute SHALL keep working in the pause menu through M, gamepad Back and the speaker button.

#### Scenario: Resume

- **WHEN** the pause menu is open and the player chooses RESUME
- **THEN** the menu closes and play continues

#### Scenario: Quit to Title

- **WHEN** the pause menu is open and the player chooses QUIT TO TITLE
- **THEN** the game and HUD end and the Title screen opens, with the high score from that run kept if it was beaten

#### Scenario: One press doesn't bounce

- **WHEN** the player presses Esc once to pause
- **THEN** the pause menu stays open; a second press after the delay resumes

#### Scenario: Device prompt

- **WHEN** the last device used is a gamepad
- **THEN** the pause menu's prompt names the gamepad's resume button

### Requirement: No pause near Game Over

The game SHALL NOT open the pause menu, by any input or by auto-pause, once the last ship has been lost and Game Over is on its way, or while the Game Over screen is showing.

#### Scenario: Last ship lost

- **WHEN** the player loses their last ship and presses Esc before the Game Over screen appears
- **THEN** no pause menu opens and the Game Over screen appears as usual

#### Scenario: Tab hidden on Game Over

- **WHEN** the Game Over screen is showing and the tab is hidden
- **THEN** no pause menu opens
