import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import Preload from './scenes/Preload.js';
import Title from './scenes/Title.js';
import Game from './scenes/Game.js';
import HUD from './scenes/HUD.js';
import GameOver from './scenes/GameOver.js';
import Pause from './scenes/Pause.js';

window.addEventListener('load', function () {
  const game = new Phaser.Game({
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    type: Phaser.AUTO,
    backgroundColor: '#0c0d11',
    // Adobe ships stay smooth; pixel FX get NEAREST per texture (see Preload).
    pixelArt: false,
    // Gamepad support (see src/systems/Controls.js). Browsers only expose a pad
    // after the player presses one of its buttons.
    input: { gamepad: true },
    physics: {
      default: 'arcade',
      arcade: { debug: false },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });

  if (import.meta.env.DEV) {
    window.__GAME__ = game; // read by browser tests
  }

  game.scene.add('Preload', Preload);
  game.scene.add('Title', Title);
  game.scene.add('Game', Game);
  game.scene.add('HUD', HUD);
  game.scene.add('GameOver', GameOver);
  game.scene.add('Pause', Pause);
  game.scene.add('Boot', Boot, true);
});

class Boot extends Phaser.Scene {
  create() {
    this.scene.start('Preload');
  }
}
