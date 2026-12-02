import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, PAUSE, UI } from '../config.js';
import Controls from '../systems/Controls.js';
import GameAudio, { addMuteButton } from '../systems/Audio.js';
import { uiText, setUiText, setUiColor } from '../systems/UiText.js';

const CHOICES = ['RESUME', 'QUIT TO TITLE'];

// Pause menu (IS-39), launched by Game.openPause() over the paused Game and HUD.
// RESUME hands back to Game.closePause(); QUIT TO TITLE ends the run like Game Over does.
// Inputs (Controls): Esc / P / pad Start / pad B resume; Up / Down, d-pad or stick move;
// Space / Enter / A pick; each choice can also be tapped. Every input is ignored for
// PAUSE.inputDelay ms after opening, so the press that paused can't also resume.
export default class Pause extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create() {
    const cx = GAME_WIDTH / 2;
    const { panel } = PAUSE;
    this.ready = false;
    this.left = false;
    this.selected = 0;

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI.voidN, 0.7).setOrigin(0);
    this.add.rectangle(cx, panel.y, panel.w, panel.h, UI.chitinN, 0.92).setStrokeStyle(6, UI.plateN);
    this.add.rectangle(cx, panel.y, panel.w - 24, panel.h - 24).setStrokeStyle(2, UI.biolumeN, 0.4);
    uiText(this, cx, PAUSE.titleY, 'PAUSED', { color: UI.biolume, scale: 2 }).setOrigin(0.5);

    // The selected choice sits on a plate-coloured bar and turns amber.
    this.cursor = this.add.rectangle(cx, PAUSE.choiceY[0], panel.w - 80, 56, UI.plateN, 0.6);
    this.choices = CHOICES.map((label, i) => {
      const y = PAUSE.choiceY[i];
      const zone = this.add.zone(cx, y, panel.w - 80, 64).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', (p, lx, ly, e) => {
        e?.stopPropagation();
        this.registry.set('inputDevice', 'touch');
        if (!this.ready) return;
        this.select(i);
        this.choose();
      });
      return uiText(this, cx, y, label, { color: UI.pearl }).setOrigin(0.5);
    });
    this.select(0);

    this.controls = new Controls(this);
    this.audio = new GameAudio(this);
    addMuteButton(this, GAME_WIDTH - 44, PAUSE.buttonY);

    this.prompt = uiText(this, cx, PAUSE.promptY, this.controls.pauseLabel(), {
      color: UI.plasma,
    }).setOrigin(0.5);

    const whenReady = (fn) => () => this.ready && fn();
    this.controls.onPause(whenReady(() => this.resume()));
    this.controls.onMenu({
      up: whenReady(() => this.select(this.selected - 1)),
      down: whenReady(() => this.select(this.selected + 1)),
      select: whenReady(() => this.choose()),
      back: whenReady(() => this.resume()),
    });
    this.time.delayedCall(PAUSE.inputDelay, () => (this.ready = true));
  }

  /** @param {number} i wraps around the choices */
  select(i) {
    const n = this.choices.length;
    this.selected = ((i % n) + n) % n;
    this.choices.forEach((t, j) => setUiColor(t, j === this.selected ? UI.amber : UI.pearl));
    this.cursor.setY(PAUSE.choiceY[this.selected]);
  }

  choose() {
    if (this.selected === 0) this.resume();
    else this.quit();
  }

  resume() {
    if (this.left) return;
    this.left = true;
    this.audio.play('confirm');
    /** @type {import('./Game.js').default} */ (this.scene.get('Game')).closePause();
    this.scene.stop();
  }

  quit() {
    if (this.left) return;
    this.left = true;
    this.audio.play('confirm');
    /** @type {import('./Game.js').default} */ (this.scene.get('Game')).endRun(); // a quit run is recorded too
    this.scene.stop('HUD');
    this.scene.stop('Game');
    this.scene.start('Title');
  }

  updatePrompt() {
    const label = this.controls.pauseLabel();
    if (this.prompt.text !== label) setUiText(this.prompt, label);
  }

  update() {
    this.updatePrompt();
  }
}
