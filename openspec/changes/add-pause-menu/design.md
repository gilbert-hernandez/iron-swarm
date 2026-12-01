# Design: add-pause-menu

## Context

See proposal.md (Why) and `specs/pause/spec.md` for the behaviour.

- **Scenes now:** Title → Game (+ HUD overlay, launched by Game) → GameOver. GameOver is launched over Game after `this.scene.pause()`; its confirm stops Game and HUD and starts Title. Pause can work the same way.
- **Hit-stop** (`Game.hitStop`) freezes the scene's own systems (`physics.world.pause()`, `tweens.pauseAll()`, `time.paused`) and unfreezes them from a real-time `setTimeout`. Game's `update()` returns early while `frozen`.
- **Game Over** is scheduled by `time.delayedCall(1000, …)` in `hitPlayer()` once lives reach 0.
- **Input:** `Controls` is the only place that touches the input plugin (ESLint enforces it). It has continuous reads (`moveX`, `fire`, `pointerX`), one-shot `onConfirm`, and `onDebugKill`. Button-style UI (`addMuteButton`) uses a game-object `zone` with `pointerdown` and `stopPropagation`, which lint allows.
- **Audio:** music is one module-level `current` track faded by `setInterval` (real time, scene-independent). Phaser's sound manager already pauses the audio context on game blur and resumes it on focus.
- **Saddle Shot** has a working `PauseScene`: the ride scene pauses itself and its UI overlay, launches Pause with its key, and Pause calls `closePause()` back on it. This design follows that shape.

## Goals / Non-Goals

**Goals:**

- One mechanism that freezes everything, so new systems added later are paused for free.
- Keep every pause, menu and release input in `Controls`, wired for keyboard, gamepad and touch.
- No changes to hit-stop or Game Over beyond a guard flag.

**Non-Goals:**

- A reusable menu widget for future options screens. The Pause scene builds its two choices directly; a shared menu can be pulled out when a second menu exists.
- Pause art. The icon is drawn with Graphics like the speaker.

## Decisions

### 1. Pause with Phaser's scene pause, not a freeze flag

`Game.openPause()` calls `this.scene.pause()` and `this.scene.pause('HUD')`, then `this.scene.launch('Pause')`. A paused scene runs no `update`, and its clock, tweens, Arcade world and input plugin don't step, so waves, dives, the boss, power-ups and HUD banner tweens all stop without each system knowing about pause. `Game.closePause()` (called by Pause) releases held input, resumes both scenes and un-ducks the music.

*Alternative:* extend the hit-stop freeze (pause world, tweens and clock, early-return in `update`). Rejected: it doesn't reach the HUD, every new system would need to honour the flag, and hit-stop's own timer would unfreeze the game under the menu.

### 2. Hit-stop needs no change

If the player pauses mid hit-stop, the hit-stop's `setTimeout` still fires and clears `frozen`, resumes the world and tweens and unpauses the clock. None of those step while the scene itself is paused, so nothing moves until `closePause()` resumes the scene. The e2e spec checks this (pause during a death hit-stop, wait past `JUICE.hitStop.playerDeath`, the Game clock hasn't moved).

### 3. A `gameOverPending` guard

`hitPlayer()` sets `this.gameOverPending = true` when lives reach 0, before scheduling Game Over. `openPause()` returns early if `gameOverPending`, if pause is already open, or if the Game scene isn't running (which also covers the Game Over screen, where Game is paused). Auto-pause goes through the same `openPause()`, so it's guarded too.

### 4. `Controls` additions

- `onPause(cb)`: Esc, P and pad Start call `cb`. Removed on scene shutdown. Game uses it to open; Pause uses it to resume.
- `onMenu({ up, down, select, back })`: ↑/↓ and pad d-pad up/down (plus the left stick past the deadzone, edge-triggered so holding it moves once) call `up`/`down`; Space, Enter and pad A call `select`; pad B calls `back`. Used only by Pause.
- `release()`: clears `pointerX` and resets the scene's keyboard key states, so a key or drag whose up-event was missed while paused or unfocused reads as released. Gamepads are polled each frame, so they need nothing.
- `pauseLabel()`: the resume prompt for the last device: `PRESS ESC TO RESUME`, `PRESS START TO RESUME`, `TAP RESUME`.
- `addPauseButton(scene, x, y, onPress)`: exported from `Controls.js` next to the class. Draws a two-bar pause icon in `UI.pearl` (Graphics, like the speaker) with a 56×52 hit zone that stops propagation. HUD places it at `GAME_WIDTH - 110`, left of the speaker at `GAME_WIDTH - 44`, both inside the 80 px UI band, so Game's Controls already ignore the touch for steering.

*Alternative:* put the button in HUD.js as the speaker is in Audio.js. Rejected: the project rule is that the pause action lives in `Controls`, and keeping all three devices' pause inputs in one file makes the rule easy to check.

### 5. Auto-pause from game events

Game listens to `this.game.events` for `Phaser.Core.Events.HIDDEN` and `Phaser.Core.Events.BLUR` and calls `openPause()`, removing both listeners on shutdown. On HIDDEN Phaser also sleeps the game loop; `scene.pause()` takes effect immediately and the queued `launch('Pause')` runs on the first step after the tab returns, before any Game update could run, so the player comes back to an open menu. Opening the menu calls `controls.release()` right away (decision 4).

### 6. Music ducks, it doesn't stop

`Audio.js` gets `duckMusic(on)`: a module-level duck factor (1 or `PAUSE.musicDuck`, 0.25) multiplies `AUDIO.musicVolume`, and the current track fades to the new level over `PAUSE.duckFade` (150 ms) with the existing `fade()` helper. `music()` uses the factor as its fade-in target, and `stopMusic()` resets it to 1, so quitting to Title (which starts the title track) never leaves the music quiet.

*Alternative:* pause the track. Rejected: Phaser's sound manager resumes all audio when focus returns, which would restart a paused track under the menu after a tab switch, and a quiet loop makes it clear the game is only paused.

### 7. The Pause scene

`src/scenes/Pause.js`, registered in `main.js`. It draws a `UI.voidN` dim at 0.7, a `UI.chitinN` panel with `UI.plateN` border (like GameOver), PAUSED in `UI.biolume` at ×2, RESUME and QUIT TO TITLE as `uiText` lines with the selected one in `UI.amber` and a `>` marker, the others in `UI.pearl`, the `pauseLabel()` prompt in `UI.plasma`, and `addMuteButton` at the same spot as in the HUD. Each choice has a hit zone for tap/click. All inputs are ignored until `PAUSE.inputDelay` (150 ms) has passed on a real-time timer (Pause's own clock is fine, since Pause isn't paused). A `left` flag stops a double close. RESUME calls `Game.closePause()` and stops Pause; QUIT plays `confirm`, stops Game, HUD and Pause, and starts Title. Both play the `confirm` SFX.

### 8. Tunables

`PAUSE` in `src/config.js`: `inputDelay: 150`, `musicDuck: 0.25`, `duckFade: 150`, `buttonX: GAME_WIDTH - 110`, and the panel and choice positions.

### 9. e2e approach

`e2e/pause.spec.js` uses the existing helpers (`openGame`, `startGame`, `waitFrames`, `inGame`, `tap`, the fake pad, `godMode`, `loseAllShips`). It reads `scene.isPaused('Game')`, `isActive('Pause')`, `game.scene.getScene('Game').time.now` and enemy positions. A hidden tab is faked by overriding `document.hidden` / `visibilityState` and dispatching `visibilitychange`, which Phaser's visibility handler listens to. Blur is a `window.dispatchEvent(new Event('blur'))`, which `ignoreWindowBlur` lets through because it's untrusted.

Found while writing it: the scene clock's `time.now` follows the game loop even while the scene is paused, but timer events only advance when their scene updates. So the freeze checks read the elapsed time of a long probe timer, not `time.now`. And a newly started scene's gamepad plugin doesn't report a button that was already held, so holding Start can't bounce the menu. The input delay is tested with an Esc sent just after the menu is created, and that test fails when `PAUSE.inputDelay` is 0.

## Risks / Trade-offs

- [A paused scene's keyboard plugin might still fire `keydown-ESC` on Game, so one press could reopen pause from under the menu] → Pause is only opened through `openPause()`, which refuses while pause is open; the e2e "one press doesn't bounce" check covers it. Verify early in task 2.
- [Pad Start is also a confirm on Title and GameOver] → `onPause` is only wired in Game and Pause, so there's no overlap on those screens.
- [Phaser's BLUR fires on the dev tools or a click into another iframe, so pause may open more than players expect] → That matches Splat Attack and the ticket; it's always one press to resume.
- [The pause button shares the top band with HI and the speaker on a 720 px canvas] → It's placed at x 610, clear of the centred HI text; the HUD e2e checks still run against the band.
- [Existing e2e specs that tap the top-right corner could hit the new button] → Run the full suite in task 3 and adjust any tap coordinates that land in its hit area.
