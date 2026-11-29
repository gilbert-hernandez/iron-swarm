import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, UI } from '../config.js';
import { createPlaceholders } from '../systems/Placeholders.js';
import { registerUiFont } from '../systems/UiText.js';

// Hand-written (not Scene Editor compiled): shows a progress bar while
// assets/asset-pack.json loads, then fills in any missing art with placeholders.
export default class Preload extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    const barW = 360;
    const x = (GAME_WIDTH - barW) / 2;
    const y = GAME_HEIGHT / 2;

    this.add
      .text(GAME_WIDTH / 2, y - 40, 'Loading...', {
        color: UI.pearl,
        fontFamily: 'arial',
        fontSize: '28px',
      })
      .setOrigin(0.5);

    this.add.rectangle(x, y, barW, 20).setOrigin(0, 0).setStrokeStyle(2, UI.plateN);
    const bar = this.add.rectangle(x, y, 0, 20, UI.biolumeN).setOrigin(0, 0);

    this.load.on('progress', (p) => (bar.width = p * barW));

    this.load.pack('asset-pack', 'assets/asset-pack.json');
  }

  create() {
    createPlaceholders(this);

    // Pixel-art textures from Aseprite: list their keys here so they render
    // crisp while the Adobe ship art stays smooth.
    const pixelKeys = [
      'player-bullet',
      'enemy-bullet',
      'fx-muzzle',
      'fx-engine-flame',
      'explosion-s',
      'explosion-m',
      'explosion-l',
      'hit-spark',
      'font-score',
      'hud-life',
      'hud-wave-badge',
      'hud-boss-frame',
      'hud-boss-fill',
      'title-logo',
      'bg-nebula',
      'bg-stars-far',
      'bg-stars-near',
      'powerup-spread',
      'powerup-life',
      'fx-carrier',
    ];
    for (const key of pixelKeys) {
      if (this.textures.exists(key)) {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }

    // Idle loops: one animation per sprite strip, named like its texture key.
    const fps = {
      'player-ship': 12,
      'enemy-drone': 10,
      'enemy-wasp': 14,
      'enemy-beetle': 3,
      'enemy-beetle-damaged': 6,
      'boss-queen': 3,
      'boss-queen-damaged': 6,
    };
    for (const [key, frameRate] of Object.entries(fps)) {
      if (this.textures.get(key).frameTotal > 2) {
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(key), frameRate, repeat: -1 });
      }
    }
    for (const key of [
      'fx-muzzle',
      'fx-engine-flame',
      'explosion-s',
      'explosion-m',
      'explosion-l',
      'hit-spark',
      'powerup-spread',
      'powerup-life',
      'fx-carrier',
    ]) {
      if (this.textures.exists(key)) this.anims.createFromAseprite(key);
    }

    // IS-14 pixel font for the HUD, Title and GameOver.
    registerUiFont(this);

    this.scene.start('Title');
  }
}
