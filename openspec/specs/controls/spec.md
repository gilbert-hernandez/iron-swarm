# controls Specification

## Purpose
How the player steers, fires, confirms and mutes on keyboard, gamepad and touch, and how on-screen prompts follow the device they last used.

## Requirements

### Requirement: Moving the ship

The ship SHALL move only left and right, along a fixed row near the bottom of the screen, and SHALL stay at least 48 px from either side wall. On the keyboard the ← and → arrow keys SHALL move it at full speed (520 px/s). On a gamepad the d-pad SHALL move it at full speed and the left stick SHALL move it at a speed proportional to how far it is pushed, ignoring stick movement within a 0.25 deadzone. On touch or mouse, holding and dragging SHALL steer the ship towards the finger's x position, faster the further away it is, up to full speed. No other keys SHALL move the ship (WASD was tried and dropped).

#### Scenario: Arrow keys

- **WHEN** the player holds →
- **THEN** the ship moves right at full speed until it reaches the right margin, where it stops

#### Scenario: Stick deadzone

- **WHEN** the gamepad's left stick rests at 0.2 to the right
- **THEN** the ship doesn't move; pushed to 0.5 it moves right at about half speed

#### Scenario: Drag steering

- **WHEN** a touch player holds a finger below the top band and drags it to the left
- **THEN** the ship follows the finger and slows as it catches up

#### Scenario: Other keys ignored

- **WHEN** the player presses D or Z during play
- **THEN** the ship doesn't move and doesn't fire

### Requirement: Firing

The ship SHALL fire while any fire input is held: Space on the keyboard; A, RB or RT on a gamepad (an analog trigger counts as pressed above 0.3); or holding a finger or mouse button down below the top band, which steers and fires at once. Holding fire SHALL fire repeatedly, at most once every 180 ms, and never while the ship is destroyed.

#### Scenario: Hold to fire

- **WHEN** the player holds Space for one second with no enemies in the way
- **THEN** the ship fires repeatedly, limited by the cooldown and the shot cap

#### Scenario: Touch fires while steering

- **WHEN** a touch player holds a finger on the play area
- **THEN** the ship steers towards it and fires

#### Scenario: Gamepad fire buttons

- **WHEN** the player holds A, RB or RT on a gamepad
- **THEN** the ship fires

### Requirement: Confirm

On the Title and Game Over screens, the game SHALL accept a confirm from Space or Enter on the keyboard, A or Start on a gamepad, or a tap or click below the top band. A single confirm press SHALL act once.

#### Scenario: Start from Title

- **WHEN** the Title screen shows and the player presses Enter
- **THEN** a game starts

#### Scenario: Tap to start

- **WHEN** a touch player taps the middle of the Title screen
- **THEN** a game starts

### Requirement: Top UI band

Touches and clicks that start in the top 80 px of the screen SHALL be reserved for UI buttons (the speaker button, and the pause button during play). They SHALL NOT steer the ship, fire, or confirm.

#### Scenario: Touch in the band

- **WHEN** a touch player presses and drags inside the top band during play
- **THEN** the ship neither moves nor fires

#### Scenario: Speaker tap on Title

- **WHEN** a touch player taps the speaker button on the Title screen
- **THEN** sound mutes and no game starts

### Requirement: Mute inputs

The player SHALL be able to toggle mute from every screen with M on the keyboard, Back/Select on a gamepad, or the speaker button at the top right.

#### Scenario: Mute on the keyboard

- **WHEN** the player presses M during play
- **THEN** all sound mutes, and pressing M again unmutes it

#### Scenario: Mute on a gamepad

- **WHEN** the player presses Back on a gamepad on the Title screen
- **THEN** sound mutes

### Requirement: Prompts follow the last device

The game SHALL remember the last device the player used (keyboard, gamepad or touch) across screens, starting from touch on touch devices and keyboard otherwise. Start and continue prompts SHALL name that device's input: "PRESS SPACE TO …" for keyboard, "PRESS A TO …" for gamepad and "TAP TO …" for touch. The Title prompt SHALL update as soon as the device changes.

#### Scenario: Gamepad prompt

- **WHEN** the player presses a gamepad button on the Title screen
- **THEN** the prompt changes to PRESS A TO START

#### Scenario: Game Over follows the device

- **WHEN** the player's last input before Game Over came from a gamepad
- **THEN** the Game Over prompt reads PRESS A TO CONTINUE

### Requirement: One input layer

All keyboard, gamepad and touch input SHALL be read in one place, and every player action SHALL work on all three devices. The only exception SHALL be the development-only kill key, which is keyboard only.

#### Scenario: A new action

- **WHEN** a developer adds a player action
- **THEN** it works from the keyboard, a gamepad and touch, and the lint check fails if a scene or system reads a device directly
