import Phaser from 'phaser';
import { GAME_WIDTH, PLAYER, CONTROLS, POWERUPS } from '../config.js';
import { SPREAD_AFTER_DEATH, collectSpread } from '../rules/powerups.js';

// Player fighter: horizontal movement, capped shots, respawn invulnerability.
// Power-ups (IS-17): spread level 0-4 (POWERUPS.spread volley patterns), lost when the ship dies.
// Input comes from the scene's Controls (keyboard A/D + Space, touch drag, gamepad).
export default class Player {
  /** @param {Phaser.Scene} scene @param {import("./Controls.js").default} controls */
  constructor(scene, controls) {
    this.scene = scene;
    this.alive = true;
    this.invulnerable = false;
    this.lastShot = 0;
    this.spread = 0;

    // Engine flames sit under the hull, one per nozzle.
    this.flames = scene.anims.exists('flame')
      ? [-16, 16].map((dx, i) =>
          scene.add
            .sprite(0, 0, 'fx-engine-flame')
            .setOrigin(0.5, 0)
            .setData('dx', dx)
            .play({ key: 'flame', repeat: -1, startFrame: i * 2 }),
        )
      : [];

    this.sprite = scene.physics.add.sprite(GAME_WIDTH / 2, PLAYER.y, 'player-ship');
    this.sprite.body.setAllowGravity(false);
    // Hitbox smaller than the art so near-misses feel fair (IS-16: was 56×60).
    this.sprite.body.setSize(PLAYER.hitbox[0], PLAYER.hitbox[1]);

    this.bullets = scene.physics.add.group({
      defaultKey: 'player-bullet',
      // PLAYER.maxShots volleys of the widest spread. fire() enforces the cap.
      maxSize: PLAYER.maxShots * Math.max(...POWERUPS.spread.map((v) => v.length)),
      allowGravity: false,
    });

    this.controls = controls;

    if (scene.anims.exists('player-ship')) this.sprite.play('player-ship');
    this.muzzle = scene.anims.exists('muzzle')
      ? scene.add.sprite(0, 0, 'fx-muzzle').setOrigin(0.5, 1).setVisible(false)
      : null;
    this.muzzle?.on('animationcomplete', () => this.muzzle.setVisible(false));
    const sync = () => this.syncFx();
    scene.events.on('postupdate', sync);
    scene.events.once('shutdown', () => scene.events.off('postupdate', sync));
    this.syncPowers();
  }

  /** Keeps the flames and muzzle flash on the ship after physics has moved it. */
  syncFx() {
    const s = this.sprite;
    for (const f of this.flames)
      f.setPosition(Math.round(s.x + f.getData('dx')), Math.round(s.y + 40))
        .setVisible(s.visible)
        .setAlpha(s.alpha);
    this.muzzle?.setPosition(Math.round(s.x), Math.round(s.y - 42));
    if (!s.visible) this.muzzle?.setVisible(false);
  }

  /** Alive and not blinking after a respawn. */
  get canBeHit() {
    return this.alive && !this.invulnerable;
  }

  /** @param {number} time @param {number} _delta */
  update(time, _delta) {
    this.recycleBullets();

    if (!this.alive) {
      return;
    }

    const c = this.controls;
    let vx;

    if (c.pointerX !== null) {
      // Touch / mouse: ease toward the finger.
      const dx = c.pointerX - this.sprite.x;
      vx = Phaser.Math.Clamp(dx * CONTROLS.touchFollow, -PLAYER.speed, PLAYER.speed);
    } else {
      // Keyboard or gamepad: an analog stick gives partial speed.
      vx = c.moveX * PLAYER.speed;
    }

    this.sprite.setVelocityX(vx);
    this.sprite.x = Phaser.Math.Clamp(this.sprite.x, PLAYER.margin, GAME_WIDTH - PLAYER.margin);

    if (c.fire && time - this.lastShot >= PLAYER.fireCooldown) {
      this.fire(time);
    }
  }

  /** The current volley: [x offset, angle °] per shot. */
  get volley() {
    return POWERUPS.spread[this.spread];
  }

  /** Adds a spread level. Returns false if already at max. */
  addSpread() {
    const next = collectSpread(this.spread);
    if (next.bonus) return false;
    this.spread = next.level;
    this.syncPowers();
    return true;
  }

  fire(time) {
    const pattern = this.volley,
      n = pattern.length;
    if (this.bullets.countActive(true) + n > PLAYER.maxShots * n) {
      return; // PLAYER.maxShots volleys already on screen
    }

    const x = this.sprite.x,
      y = this.sprite.y - 44,
      v = PLAYER.bulletSpeed;
    for (const [dx, deg] of pattern) {
      const b = this.bullets.get(x + dx, y);
      if (!b) break;
      const rad = Phaser.Math.DegToRad(deg);
      b.setActive(true).setVisible(true).setAngle(deg);
      b.body.enable = true;
      b.body.reset(x + dx, y);
      b.setVelocity(Math.sin(rad) * v, -Math.cos(rad) * v);
    }

    this.lastShot = time;
    this.muzzle?.setVisible(true).play('muzzle');
    this.scene.events.emit('player-fired');
  }

  /** Mirrors the spread level into the registry for the HUD. */
  syncPowers() {
    this.scene.registry.set('pwrSpread', this.spread);
  }

  recycleBullets() {
    for (const b of /** @type {Phaser.Physics.Arcade.Sprite[]} */ (this.bullets.getChildren())) {
      if (b.active && (b.y < -30 || b.x < -30 || b.x > GAME_WIDTH + 30)) {
        this.killBullet(b);
      }
    }
  }

  /** @param {Phaser.Physics.Arcade.Sprite} b */
  killBullet(b) {
    b.setActive(false).setVisible(false);
    b.body.stop();
    b.body.enable = false;
  }

  /** Called when hit. Returns nothing; the scene decides on lives. */
  die() {
    this.alive = false;
    this.sprite.setVelocity(0, 0);
    this.sprite.setVisible(false);
    this.sprite.body.enable = false;
    this.spread = SPREAD_AFTER_DEATH;
    this.syncPowers();
  }

  respawn() {
    this.alive = true;
    this.sprite
      .setPosition(GAME_WIDTH / 2, PLAYER.y)
      .setVisible(true)
      .setAlpha(1);
    this.sprite.body.enable = true;
    this.blink(PLAYER.invulnTime);
  }

  /** Can't be hit for ms, blinking meanwhile. */
  blink(ms) {
    this.invulnerable = true;
    this.scene.tweens.killTweensOf(this.sprite);
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0.25,
      duration: 100,
      yoyo: true,
      repeat: Math.floor(ms / 200) - 1,
      onComplete: () => {
        this.sprite.setAlpha(1);
        this.invulnerable = false;
      },
    });
  }
}
