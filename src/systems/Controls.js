import Phaser from 'phaser';
import { CONTROLS, DEBUG, UI } from '../config.js';
import { toggleMute } from './Audio.js';
import { pauseLabel, stickStep } from '../util/menuInput.js';

// One input layer for keyboard, touch/mouse and gamepad, so scenes never read
// devices directly. Create one per scene: `this.controls = new Controls(this)`.
//
// Keyboard: Left / Right arrows move, Space fires, Space / Enter confirms.
// Touch/mouse: hold and drag to steer; holding also fires; a tap confirms.
// Gamepad (standard mapping): left stick or d-pad moves, A / RB / RT fires,
//   A / Start confirms.
//
// Mute: M / pad Back (Select) / the speaker button (touch).
// Pause (IS-39): Esc or P / pad Start / the HUD pause button (addPauseButton).
// Menus (the pause menu): Up / Down or d-pad / stick to move, Space / Enter / A to pick,
//   pad B to go back. The ship only moves horizontally.

// Standard Gamepad API button indices.
const PAD = { A: 0, B: 1, RB: 5, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

export default class Controls {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;

    // The last device used is kept in the game registry, so prompts in every
    // scene (Title, GameOver, later menus) match what the player is holding.
    if (!scene.registry.has('inputDevice')) {
      scene.registry.set('inputDevice', scene.sys.game.device.input.touch ? 'touch' : 'keyboard');
    }

    /** @type {Record<'up' | 'down' | 'left' | 'right' | 'fire' | 'enter', Phaser.Input.Keyboard.Key>} */
    this.keys = /** @type {any} */ (
      scene.input.keyboard.addKeys({
        up: 'UP',
        down: 'DOWN',
        left: 'LEFT',
        right: 'RIGHT',
        fire: 'SPACE',
        enter: 'ENTER',
      })
    );
    scene.input.keyboard.on('keydown', () => (this.lastDevice = 'keyboard'));

    // Pointer: hold-and-drag steering target in world x, or null when not held.
    // Touches that start in the top UI band (speaker button, HUD) are ignored here.
    this.pointerX = null;
    scene.input.on('pointerdown', (p) => {
      this.lastDevice = 'touch';
      if (!this.inUiBand(p)) this.pointerX = p.worldX;
    });
    scene.input.on('pointermove', (p) => {
      if (p.isDown && this.pointerX !== null) this.pointerX = p.worldX;
    });
    scene.input.on('pointerup', () => (this.pointerX = null));

    this.gamepad = scene.input.gamepad ?? null;
    this.gamepad?.on('down', () => (this.lastDevice = 'gamepad'));

    // Mute: M on keyboard, Back/Select on a pad. Touch uses the speaker button.
    scene.input.keyboard.on('keydown-M', () => toggleMute(scene.game));
    this.gamepad?.on('down', (pad, button) => {
      if (button.index === PAD.BACK) toggleMute(scene.game);
    });
  }

  /** True if the pointer started in the top band reserved for UI buttons. */
  inUiBand(p) {
    return p.worldY < CONTROLS.uiBand;
  }

  /** The first connected pad, or null. Pads can connect at any time. */
  get pad() {
    return this.gamepad?.pad1 ?? null;
  }

  /** "keyboard" | "touch" | "gamepad": the last device used, shared by all scenes. */
  get lastDevice() {
    return this.scene.registry.get('inputDevice');
  }

  set lastDevice(device) {
    if (this.lastDevice !== device) {
      this.scene.registry.set('inputDevice', device);
    }
  }

  /** Horizontal intent from keyboard or gamepad, from -1 to 1. Touch uses pointerX. */
  get moveX() {
    const k = this.keys;
    let x = 0;
    if (k.left.isDown) x -= 1;
    if (k.right.isDown) x += 1;

    const pad = this.pad;
    if (pad) {
      const stick = pad.leftStick.x;
      if (Math.abs(stick) > CONTROLS.padDeadzone) {
        x += stick;
      }
      if (this.padButton(pad, PAD.LEFT)) x -= 1;
      if (this.padButton(pad, PAD.RIGHT)) x += 1;
    }

    return Phaser.Math.Clamp(x, -1, 1);
  }

  /** True while any fire input is held. */
  get fire() {
    if (this.keys.fire.isDown || this.pointerX !== null) {
      return true;
    }

    const pad = this.pad;
    return !!pad && (this.padButton(pad, PAD.A) || this.padButton(pad, PAD.RB) || this.padButton(pad, PAD.RT));
  }

  /** @param {Phaser.Input.Gamepad.Gamepad} pad @param {number} index */
  padButton(pad, index) {
    const b = pad.buttons[index];
    return !!b && (b.pressed || b.value > CONTROLS.padTrigger);
  }

  /**
   * Calls `cb` once on the first confirm press from any device
   * (Space / Enter, tap or click, pad A / Start), then removes all the listeners.
   * @param {() => void} cb
   */
  onConfirm(cb) {
    const { scene } = this;
    const kb = scene.input.keyboard;
    let done = false;

    const off = () => {
      kb.off('keydown-SPACE', fire);
      kb.off('keydown-ENTER', fire);
      scene.input.off('pointerdown', onTap);
      this.gamepad?.off('down', onPad);
    };
    const onTap = (p) => {
      if (!this.inUiBand(p)) fire();
    };
    const fire = () => {
      if (done) return;
      done = true;
      off();
      cb();
    };
    const onPad = (pad, button) => {
      if (button.index === PAD.A || button.index === PAD.START) fire();
    };

    kb.on('keydown-SPACE', fire);
    kb.on('keydown-ENTER', fire);
    scene.input.on('pointerdown', onTap);
    this.gamepad?.on('down', onPad);
    scene.events.once('shutdown', off);
  }

  /**
   * Dev builds only (DEBUG.enabled): calls `cb` on each press of DEBUG.killKey.
   * Keyboard-only by design: it's a developer shortcut, the one exception to
   * "every action on all three devices". Does nothing in production builds.
   * @param {() => void} cb
   */
  onDebugKill(cb) {
    if (!DEBUG.enabled) return;
    const kb = this.scene.input.keyboard;
    const event = `keydown-${DEBUG.killKey}`;
    kb.on(event, cb);
    this.scene.events.once('shutdown', () => kb.off(event, cb));
  }

  /**
   * Calls `cb` on each pause press: Esc or P, or pad Start. Game uses it to open the
   * pause menu and the pause menu uses it to resume. Touch uses addPauseButton.
   * @param {() => void} cb
   */
  onPause(cb) {
    const { scene } = this;
    const kb = scene.input.keyboard;
    const onPad = (pad, button) => {
      if (button.index === PAD.START) cb();
    };
    kb.on('keydown-ESC', cb);
    kb.on('keydown-P', cb);
    this.gamepad?.on('down', onPad);
    scene.events.once('shutdown', () => {
      kb.off('keydown-ESC', cb);
      kb.off('keydown-P', cb);
      this.gamepad?.off('down', onPad);
    });
  }

  /**
   * Menu navigation. up/down: Up / Down keys, pad d-pad, or the left stick (once per push).
   * select: Space, Enter or pad A. back: pad B. Touch menus use their own tap zones.
   * @param {{ up?: () => void, down?: () => void, select?: () => void, back?: () => void }} on
   */
  onMenu(on) {
    const { scene } = this;
    const kb = scene.input.keyboard;
    const up = () => on.up?.();
    const down = () => on.down?.();
    const select = () => on.select?.();
    const onPad = (pad, button) => {
      if (button.index === PAD.UP) up();
      else if (button.index === PAD.DOWN) down();
      else if (button.index === PAD.A) select();
      else if (button.index === PAD.B) on.back?.();
    };
    let stick = 0;
    const poll = () => {
      const { dir, step } = stickStep(stick, this.pad?.leftStick.y ?? 0, CONTROLS.padDeadzone);
      stick = dir;
      if (step < 0) up();
      else if (step > 0) down();
    };

    kb.on('keydown-UP', up);
    kb.on('keydown-DOWN', down);
    kb.on('keydown-SPACE', select);
    kb.on('keydown-ENTER', select);
    this.gamepad?.on('down', onPad);
    scene.events.on('update', poll);
    scene.events.once('shutdown', () => {
      kb.off('keydown-UP', up);
      kb.off('keydown-DOWN', down);
      kb.off('keydown-SPACE', select);
      kb.off('keydown-ENTER', select);
      this.gamepad?.off('down', onPad);
      scene.events.off('update', poll);
    });
  }

  /**
   * Treats every held key and drag as released. Called when the game pauses and resumes,
   * since a key-up or pointer-up that happens while paused or unfocused never arrives.
   * Pads are polled every frame, so they need nothing.
   */
  release() {
    this.pointerX = null;
    this.scene.input.keyboard.resetKeys();
  }

  /** The pause menu's resume prompt, for the last device used. */
  pauseLabel() {
    return pauseLabel(this.lastDevice);
  }

  /** A start/continue prompt that matches the last device used. */
  confirmLabel(action) {
    switch (this.lastDevice) {
      case 'touch':
        return `TAP TO ${action}`;
      case 'gamepad':
        return `PRESS A TO ${action}`;
      default:
        return `PRESS SPACE TO ${action}`;
    }
  }
}

/**
 * The touch pause button for the HUD top band (keyboard: Esc / P, gamepad: Start).
 * Drawn like the speaker button, in the UI palette. The tap doesn't reach other input.
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {() => void} onPress
 */
export function addPauseButton(scene, x, y, onPress) {
  scene.add
    .graphics()
    .setDepth(100)
    .fillStyle(UI.pearlN, 0.9)
    .fillRect(x - 11, y - 13, 8, 26)
    .fillRect(x + 3, y - 13, 8, 26);

  const hit = scene.add.zone(x, y, 56, 52).setInteractive({ useHandCursor: true }).setDepth(100);
  hit.on('pointerdown', (p, lx, ly, e) => {
    e?.stopPropagation();
    scene.registry.set('inputDevice', 'touch');
    onPress();
  });
  return hit;
}
