import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, HIGH_SCORE_KEY, ENEMIES, BOSS, UI } from '../config.js';
import Starfield from '../systems/Starfield.js';
import Controls from '../systems/Controls.js';
import GameAudio, { addMuteButton } from '../systems/Audio.js';
import { uiText, setUiText } from '../systems/UiText.js';
import { versionLabel } from '../util/version.js';
import { loadNumber } from '../util/storage.js';

// Attract loop: the logo and START prompt stay put, and the middle panel
// alternates every ATTRACT_MS between the high score + controls and the score table.
const ATTRACT_MS = 6000;

export default class Title extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.stars = new Starfield(this);
    const cx = GAME_WIDTH / 2;

    // IS-14 logo (570×336, already ×6), with the old text title as a fallback.
    if (this.textures.exists('title-logo')) {
      this.logo = this.add.image(cx, 290, 'title-logo');
      this.tweens.add({ targets: this.logo, y: 282, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      this.add
        .text(cx, 300, 'IRON\nSWARM', {
          fontFamily: 'arial black, arial',
          fontSize: '96px',
          color: UI.biolume,
          align: 'center',
          lineSpacing: -12,
        })
        .setOrigin(0.5)
        .setStroke(UI.plate, 12);
    }

    this.panels = [this.makeHighScorePanel(cx), this.makeScoreTable(cx)];
    this.panelIndex = 0;
    this.panels[1].setAlpha(0).setVisible(false);
    this.time.addEvent({ delay: ATTRACT_MS, loop: true, callback: () => this.nextPanel() });

    this.controls = new Controls(this);

    // The prompt follows the last device used (keyboard, touch or gamepad).
    this.prompt = uiText(this, cx, GAME_HEIGHT - 230, this.controls.confirmLabel('START'), {
      color: UI.plasma,
    }).setOrigin(0.5);
    this.tweens.add({ targets: this.prompt, alpha: 0.2, duration: 600, yoyo: true, repeat: -1 });

    // Build version, bottom-right. The font has no parentheses, so the dev commit shows after two spaces.
    const version = versionLabel(__APP_VERSION__, __APP_COMMIT__, import.meta.env.DEV)
      .replace(/[()]/g, ' ')
      .trim();
    uiText(this, GAME_WIDTH - 16, GAME_HEIGHT - 16, version, { color: UI.pearl })
      .setOrigin(1, 1)
      .setAlpha(0.5);

    this.audio = new GameAudio(this);
    this.audio.music('title');
    addMuteButton(this, GAME_WIDTH - 44, 40);

    this.controls.onConfirm(() => {
      this.audio.play('confirm');
      this.scene.start('Game');
    });
  }

  makeHighScorePanel(cx) {
    const high = loadNumber(HIGH_SCORE_KEY);
    const panel = this.add.container(0, 0);
    panel.add([
      uiText(this, cx, 540, 'HIGH SCORE', { color: UI.pearl }).setOrigin(0.5),
      uiText(this, cx, 600, high, { color: UI.amber, scale: 2 }).setOrigin(0.5),
      // Small print stays as system text: it needs arrows and lower case.
      this.add
        .text(
          cx,
          780,
          'KEYBOARD   ← →  move    SPACE  fire\n' +
            'GAMEPAD   stick / d-pad  move    A / RT  fire\n' +
            'TOUCH   hold and drag to move and fire\n' +
            'PAUSE   ESC / P  /  START  /  pause icon\n' +
            'SOUND   M  /  BACK  /  speaker icon',
          {
            fontFamily: 'arial',
            fontSize: '22px',
            color: UI.pearl,
            align: 'center',
            lineSpacing: 8,
          },
        )
        .setOrigin(0.5)
        .setAlpha(0.6),
    ]);
    return panel;
  }

  // Enemy point values from config: in formation / diving.
  makeScoreTable(cx) {
    const panel = this.add.container(0, 0);
    panel.add([
      uiText(this, cx, 520, 'SCORE TABLE', { color: UI.biolume }).setOrigin(0.5),
      uiText(this, 380, 575, 'DOCKED', { color: UI.plasma }).setOrigin(0.5),
      uiText(this, 570, 575, 'DIVING', { color: UI.plasma }).setOrigin(0.5),
    ]);

    let y = 640;
    for (const type of ['drone', 'wasp', 'beetle']) {
      const { key, pts } = ENEMIES[type];
      const sprite = this.add.sprite(190, y, key);
      if (this.anims.exists(key)) sprite.play(key);
      panel.add([
        sprite,
        uiText(this, 380, y, pts[0], { color: UI.amber }).setOrigin(0.5),
        uiText(this, 570, y, pts[1], { color: UI.amber }).setOrigin(0.5),
      ]);
      y += 88;
    }

    const queen = this.add.sprite(190, y + 20, 'boss-queen').setScale(0.45);
    if (this.anims.exists('boss-queen')) queen.play('boss-queen');
    panel.add([
      queen,
      uiText(this, 475, y + 20, `HIVE QUEEN\n+${BOSS.defeatBonus}`, { color: UI.flesh }).setOrigin(0.5),
    ]);
    return panel;
  }

  nextPanel() {
    const out = this.panels[this.panelIndex];
    this.panelIndex = (this.panelIndex + 1) % this.panels.length;
    const into = this.panels[this.panelIndex];
    this.tweens.add({ targets: out, alpha: 0, duration: 300, onComplete: () => out.setVisible(false) });
    into.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: into, alpha: 1, duration: 300, delay: 250 });
  }

  update(time, delta) {
    this.stars.update(delta);

    const label = this.controls.confirmLabel('START');
    if (this.prompt.text !== label.toUpperCase()) {
      setUiText(this.prompt, label);
    }
  }
}
