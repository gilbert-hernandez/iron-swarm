import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, UI } from '../config.js';
import Controls from '../systems/Controls.js';
import GameAudio, { addMuteButton } from '../systems/Audio.js';
import { uiText } from '../systems/UiText.js';

export default class GameOver extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create() {
    const cx = GAME_WIDTH / 2;
    const score = this.registry.get('score') ?? 0;
    const high = this.registry.get('highScore') ?? score;
    const isNew = this.registry.get('newHigh');

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, UI.voidN, 0.8).setOrigin(0);
    this.add.rectangle(cx, 640, 580, 420, UI.chitinN, 0.92).setStrokeStyle(6, UI.plateN);
    this.add.rectangle(cx, 640, 556, 396).setStrokeStyle(2, UI.fleshN, 0.5);

    uiText(this, cx, 500, 'GAME OVER', { color: UI.flesh, scale: 2 }).setOrigin(0.5);

    // Score vs high score, in two rows of label + value.
    uiText(this, cx - 30, 600, 'SCORE', { color: UI.pearl }).setOrigin(1, 0.5);
    uiText(this, cx + 10, 600, score, { color: UI.amber }).setOrigin(0, 0.5);
    uiText(this, cx - 30, 660, 'HI', { color: UI.pearl }).setOrigin(1, 0.5);
    uiText(this, cx + 10, 660, high, { color: isNew ? UI.biolume : UI.amber }).setOrigin(0, 0.5);

    if (isNew) {
      const flashText = uiText(this, cx, 760, 'NEW HIGH SCORE!', { color: UI.biolume }).setOrigin(0.5);
      this.tweens.add({ targets: flashText, alpha: 0.15, duration: 280, yoyo: true, repeat: -1 });
    }

    this.controls = new Controls(this);
    this.audio = new GameAudio(this);
    this.audio.stopMusic(1200);
    this.audio.play('game-over');
    addMuteButton(this, GAME_WIDTH - 44, 40);

    uiText(this, cx, GAME_HEIGHT - 360, this.controls.confirmLabel('CONTINUE'), { color: UI.plasma }).setOrigin(0.5);

    // Short delay so a held fire button doesn't skip the screen.
    this.time.delayedCall(800, () => {
      this.controls.onConfirm(() => {
        this.audio.play('confirm');
        this.scene.stop('Game');
        this.scene.stop('HUD');
        this.scene.start('Title');
      });
    });
  }
}
