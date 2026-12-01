import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, PAUSE, PLAYER, UI } from '../config.js';
import { addMuteButton } from '../systems/Audio.js';
import { addPauseButton } from '../systems/Controls.js';
import { uiText, setUiText, setUiColor } from '../systems/UiText.js';

// Overlay scene launched by Game. Reads score/lives from the game registry.
// UI uses the Biohive palette (see UI in config.js) and the IS-14 pixel art
// (bitmap font, life icons, wave badge, boss bar). Every piece falls back to
// plain shapes/text if its texture is missing.
export default class HUD extends Phaser.Scene {
  constructor() {
    super('HUD');
  }

  create() {
    const tex = (key) => this.textures.exists(key);

    // Top band: score (left), high score (centre), pause and speaker (right).
    this.add.rectangle(0, 0, GAME_WIDTH, 68, UI.chitinN, 0.7).setOrigin(0);
    this.add.rectangle(0, 68, GAME_WIDTH, 3, UI.plateN).setOrigin(0);

    this.scoreText = uiText(this, 20, 19, '0', { color: UI.amber }).setOrigin(0, 0);
    this.hiLabel = uiText(this, GAME_WIDTH / 2 - 8, 19, 'HI', { color: UI.pearl }).setOrigin(1, 0);
    this.highText = uiText(this, GAME_WIDTH / 2 + 8, 19, '0', { color: UI.amber }).setOrigin(0, 0);
    addMuteButton(this, GAME_WIDTH - 44, 34);
    addPauseButton(this, PAUSE.buttonX, PAUSE.buttonY, () =>
      /** @type {import('./Game.js').default} */ (this.scene.get('Game')).openPause(),
    );

    // Bottom row, arcade style: reserve ships (left) and the stage number (right).
    this.lifeIcons = [];
    for (let i = 0; i < PLAYER.maxLives; i++) {
      const x = 28 + i * 38,
        y = GAME_HEIGHT - 30;
      this.lifeIcons.push(
        tex('hud-life') ? this.add.image(x, y, 'hud-life') : this.add.triangle(x, y, 0, 24, 12, 0, 24, 24, UI.biolumeN),
      );
    }
    this.stageText = uiText(this, GAME_WIDTH - 20, GAME_HEIGHT - 45, '', { color: UI.plasma }).setOrigin(1, 0);

    // Spread level (IS-17), bottom centre: capsule icon + level number while above 0.
    // IS-18 art is a 4-frame Aseprite sheet: show frame "0" at its native ×2 size (40 px).
    const spreadFrame = this.textures.get('powerup-spread').has('0') ? '0' : undefined;
    this.spreadIcon = this.add.image(330, GAME_HEIGHT - 30, 'powerup-spread', spreadFrame);
    this.spreadLvl = uiText(this, 356, GAME_HEIGHT - 28, '', { color: UI.amber }).setOrigin(0, 0.5);

    // Centre banner for "STAGE n", bonuses and warnings. STAGE uses the wave badge.
    const by = GAME_HEIGHT * 0.45;
    this.badge = tex('hud-wave-badge') ? this.add.image(GAME_WIDTH / 2, by, 'hud-wave-badge').setAlpha(0) : null;
    this.banner = uiText(this, GAME_WIDTH / 2, by, '', { color: UI.biolume, scale: 2 })
      .setOrigin(0.5)
      .setAlpha(0);

    // Boss health bar (shown while bossMax > 0).
    const barY = 126; // label sits just under the 71-px top band
    this.bossBar = this.add.container(0, 0).setVisible(false);
    const label = uiText(this, GAME_WIDTH / 2, barY - 22, 'HIVE QUEEN', { color: UI.flesh }).setOrigin(0.5, 1);
    if (tex('hud-boss-frame') && tex('hud-boss-fill')) {
      const frame = this.add.image(GAME_WIDTH / 2, barY, 'hud-boss-frame');
      // The fill sits in the frame's channel between the end caps (native offset 8,3 → ×3).
      this.bossFill = this.add
        .image(frame.x - frame.width / 2 + 24, barY - frame.height / 2 + 9, 'hud-boss-fill')
        .setOrigin(0);
      this.bossFillW = this.bossFill.width;
      this.bossBar.add([label, frame, this.bossFill]);
    } else {
      const barW = 480,
        barX = (GAME_WIDTH - barW) / 2;
      this.bossFill = this.add.rectangle(barX + 3, barY - 7, barW - 6, 14, UI.fleshN).setOrigin(0);
      this.bossFillW = barW - 6;
      this.bossBar.add([
        label,
        this.add
          .rectangle(barX, barY - 10, barW, 20, UI.chitinN)
          .setOrigin(0)
          .setStrokeStyle(2, UI.plateN),
        this.bossFill,
      ]);
    }

    this.refresh();
    this.registry.events.on('changedata', this.refresh, this);
    this.registry.events.on('changedata-stage', this.onStage, this);

    const game = this.scene.get('Game');
    const onBonus = (pts, label = 'BONUS') => this.flash(`${label}\n+${pts}`, UI.amber);
    const onBoss = () => this.time.delayedCall(700, () => this.flash('WARNING\nHIVE QUEEN', UI.flesh));
    const onPhase2 = () => this.flash('CORE\nBREACHED', UI.flesh);
    const onExtra = () => this.flash('EXTRA SHIP', UI.biolume);
    const onPower = (kind, label) => this.flash(label, UI.plasma);
    game.events.on('powerup', onPower);
    game.events.on('extra-life', onExtra);
    game.events.on('bonus', onBonus);
    game.events.on('boss-start', onBoss);
    game.events.on('boss-phase2', onPhase2);

    this.events.once('shutdown', () => {
      this.registry.events.off('changedata', this.refresh, this);
      this.registry.events.off('changedata-stage', this.onStage, this);
      game.events.off('bonus', onBonus);
      game.events.off('boss-start', onBoss);
      game.events.off('boss-phase2', onPhase2);
      game.events.off('extra-life', onExtra);
      game.events.off('powerup', onPower);
    });
  }

  onStage(parent, stage) {
    this.flash(`STAGE ${stage}`, UI.biolume, true);
  }

  // Pops the centre banner. withBadge puts the text on the IS-14 wave badge (one line, scale 1).
  flash(text, color, withBadge = false) {
    const useBadge = withBadge && this.badge;
    const targets = useBadge ? [this.banner, this.badge] : [this.banner];
    this.tweens.killTweensOf([this.banner, this.badge].filter(Boolean));
    this.badge?.setAlpha(0);

    setUiText(this.banner, text);
    setUiColor(this.banner, color);
    this.banner.setScale(useBadge || this.banner.type !== 'BitmapText' ? 1 : 2);
    const base = this.banner.scale;
    for (const t of targets) t.setAlpha(0);

    this.tweens.add({
      targets,
      alpha: 1,
      duration: 250,
      ease: 'Back.easeOut',
      hold: 900,
      yoyo: true,
    });
    // Integer scales only for pixel art, so pop with a short y-squash instead of a scale tween.
    this.banner.setScale(base, base * 0.5);
    this.tweens.add({ targets: this.banner, scaleY: base, duration: 160, ease: 'Back.easeOut' });
  }

  refresh() {
    const r = this.registry;
    setUiText(this.scoreText, r.get('score') ?? 0);
    setUiText(this.highText, r.get('highScore') ?? 0);

    // Icons show reserve ships: the one in play isn't counted.
    const reserve = Math.max(0, (r.get('lives') ?? 0) - 1);
    this.lifeIcons.forEach((icon, i) => icon.setVisible(i < reserve));

    const spread = r.get('pwrSpread') ?? 0;
    this.spreadIcon.setVisible(spread > 0);
    setUiText(this.spreadLvl, spread > 0 ? `x${spread}` : '');

    const stage = r.get('stage') ?? 0;
    setUiText(this.stageText, stage > 0 ? `STAGE ${stage}` : '');

    const max = r.get('bossMax') ?? 0;
    this.bossBar.setVisible(max > 0);
    if (max > 0) {
      const w = Math.max(0, Math.round(this.bossFillW * (r.get('bossHp') / max)));
      if (this.bossFill.type === 'Image')
        /** @type {Phaser.GameObjects.Image} */ (this.bossFill).setCrop(0, 0, w, this.bossFill.height);
      else this.bossFill.width = w;
    }
  }
}
