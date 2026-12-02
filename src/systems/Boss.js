import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, PLAYER, BOSS } from '../config.js';
import { bossMaxHp, defeatBonus, entersPhase2 } from '../rules/boss.js';
import { loopSpeedMul } from '../rules/waves.js';
import Enemy from './Enemy.js';

// The Hive Queen (IS-13). Started by Game on WaveManager's "boss-start".
//
// Modes: "off" → "entering" → "fight" ⇄ ("warn" → "dive", phase 2 only) → "dying" → "off".
// - Only the furnace core takes damage (coreZone). The armour zones either side
//   block player shots with a spark. The core is the furnace mouth between the
//   sawblade mandibles (IS-12 art); the column below it is open.
// - Phase 1: a sweeping 5-shot fan, plus drone summons that dive at once.
// - Phase 2 (HP ≤ 50 %): damaged texture, faster drift, aimed 3-shot bursts, and a
//   dive at the player's row every 10 s after a 0.8 s core-flash warning.
// - HP goes to the registry (bossHp / bossMax) for the HUD bar.
// Scene events: "boss-phase2", "boss-hit", "boss-dive", "boss-dying", "boss-defeated" (bonus),
// "boss-fired" (kind), "boss-summon" (n).
/** @typedef {Phaser.GameObjects.Zone & { body: Phaser.Physics.Arcade.Body, offX?: number, offY?: number }} HitZone */
/** @typedef {Phaser.Physics.Arcade.Sprite} ArcadeSprite */

export default class Boss {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ player: import("./Player.js").default, dives: import("./DiveController.js").default,
   *           enemies: Phaser.Physics.Arcade.Group, explosions: import("./Explosions.js").default }} deps
   */
  constructor(scene, deps) {
    this.scene = scene;
    this.player = deps.player;
    this.dives = deps.dives;
    this.enemies = deps.enemies;
    this.explosions = deps.explosions;
    this.mode = 'off';

    this.sprite = scene.physics.add
      .sprite(GAME_WIDTH / 2, -200, BOSS.key)
      .setDepth(4)
      .setVisible(false);
    this.sprite.body.setAllowGravity(false);
    this.sprite.body.setSize(200, 200);
    this.sprite.body.enable = false;

    /** @returns {HitZone} */
    const zone = (w, h) => {
      const z = /** @type {HitZone} */ (scene.add.zone(0, 0, w, h));
      scene.physics.add.existing(z);
      z.body.setAllowGravity(false);
      z.body.enable = false;
      return z;
    };
    const A = BOSS.armour;
    this.coreZone = zone(BOSS.core.r * 2, BOSS.core.r * 2);
    this.armourZones = [-1, 1].map((side) => {
      const z = zone(A.outer - A.inner, A.bottom - A.top);
      z.offX = (side * (A.inner + A.outer)) / 2;
      z.offY = (A.top + A.bottom) / 2;
      return z;
    });

    this.bullets = scene.physics.add.group({
      defaultKey: 'enemy-bullet',
      maxSize: BOSS.maxBullets,
      allowGravity: false,
    });
  }

  get active() {
    return this.mode !== 'off';
  }

  /** Loops the 2-frame idle (core pulse) for the current texture; setTexture alone stops it. */
  playIdle(key) {
    this.sprite.anims.stop();
    if (this.scene.anims.exists(key)) this.sprite.play(key);
  }

  /** Can the core be damaged right now? */
  get vulnerable() {
    return this.mode === 'fight' || this.mode === 'warn' || this.mode === 'dive';
  }

  /** @param {number} loop */
  start(loop) {
    this.loop = loop;
    this.speedMul = loopSpeedMul(loop);
    this.maxHp = bossMaxHp(loop);
    this.hp = this.maxHp;
    this.phase = 1;
    this.driftT = 0;
    this.fanT = BOSS.fanEvery;
    this.summonT = BOSS.summonEvery / 2;
    this.burstT = BOSS.burstEvery;
    this.diveT = BOSS.diveEvery;

    const r = this.scene.registry;
    r.set('bossMax', this.maxHp);
    r.set('bossHp', this.hp);

    const s = this.sprite;
    s.setTexture(BOSS.key)
      .setPosition(GAME_WIDTH / 2, -180)
      .setVisible(true)
      .setAlpha(1)
      .clearTint()
      .setRotation(0);
    this.playIdle(BOSS.key);
    s.body.enable = true;
    this.setZones(true);

    this.mode = 'entering';
    this.scene.tweens.add({
      targets: s,
      y: BOSS.entryY,
      duration: BOSS.entryTime,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (this.mode === 'entering') this.mode = 'fight';
      },
    });
  }

  setZones(on) {
    for (const z of [this.coreZone, ...this.armourZones]) z.body.enable = on;
  }

  /** @param {number} delta ms */
  update(delta) {
    this.recycleBullets();
    if (!this.active) return;

    const s = this.sprite;

    if (this.mode === 'fight') {
      const speed = this.phase === 2 ? BOSS.phase2Speed : 1;
      this.driftT += delta * speed;
      s.x = this.driftX();
      s.y = BOSS.entryY + Math.sin(this.driftT / 700) * 10;
      this.attack(delta);
    }

    // Keep the bodies with the sprite (tweens move it during entry and dives).
    s.body.reset(s.x, s.y);
    this.coreZone.body.reset(s.x + BOSS.core.x, s.y + BOSS.core.y);
    for (const z of this.armourZones) z.body.reset(s.x + z.offX, s.y + z.offY);
  }

  driftX() {
    return GAME_WIDTH / 2 + Math.sin((this.driftT / BOSS.driftPeriod) * Math.PI * 2) * BOSS.driftX;
  }

  attack(delta) {
    if (this.phase === 1) {
      this.fanT -= delta;
      if (this.fanT <= 0) {
        this.fireFan();
        this.fanT = BOSS.fanEvery;
      }

      this.summonT -= delta;
      if (this.summonT <= 0) {
        this.summon();
        this.summonT = BOSS.summonEvery;
      }
    } else {
      this.burstT -= delta;
      if (this.burstT <= 0) {
        this.fireBurst();
        this.burstT = BOSS.burstEvery;
      }

      this.diveT -= delta;
      if (this.diveT <= 0 && this.player.alive) {
        this.startDive();
        this.diveT = BOSS.diveEvery;
      }
    }
  }

  /** Fires one shot. angle is in degrees from straight down (positive = to the right). */
  fire(angle, speed) {
    const s = this.sprite;
    const b = this.bullets.get(s.x, s.y + BOSS.muzzleY);
    if (!b) return;

    const a = Phaser.Math.DegToRad(angle);
    const v = speed * this.speedMul;
    b.setActive(true).setVisible(true).setDepth(6);
    b.body.enable = true;
    b.body.reset(s.x, s.y + BOSS.muzzleY);
    b.setVelocity(Math.sin(a) * v, Math.cos(a) * v);
    b.rotation = -a;
  }

  /** Phase 1: a 5-shot fan whose centre sweeps left and right over time. */
  fireFan() {
    const centre = Math.sin(this.driftT / 900) * BOSS.fanSweep;
    const half = (BOSS.fanShots - 1) / 2;
    for (let i = 0; i < BOSS.fanShots; i++) {
      this.fire(centre + (i - half) * BOSS.fanSpread, BOSS.fanSpeed);
    }
    this.scene.events.emit('boss-fired', 'fan');
  }

  /** Phase 2: 3 quick shots aimed at the player. */
  fireBurst() {
    for (let i = 0; i < BOSS.burstShots; i++) {
      this.scene.time.delayedCall(i * BOSS.burstGap, () => {
        if (this.mode !== 'fight') return;
        const p = this.player.sprite,
          s = this.sprite;
        const angle = Phaser.Math.RadToDeg(Math.atan2(p.x - s.x, p.y - (s.y + BOSS.muzzleY)));
        this.fire(Phaser.Math.Clamp(angle, -40, 40), BOSS.burstSpeed);
      });
    }
    this.scene.events.emit('boss-fired', 'burst');
  }

  /** Phase 1: drones launch from the wings and dive straight away (worth their diving value). */
  summon() {
    const alive = /** @type {Enemy[]} */ (this.enemies.getChildren()).filter((e) => e.active && e.summoned).length;
    const n = Math.min(BOSS.summonCount, BOSS.summonMax - alive);

    for (let i = 0; i < n; i++) {
      this.scene.time.delayedCall(i * 180, () => {
        if (this.mode !== 'fight') return;
        const side = i % 2 ? 1 : -1;
        const e = new Enemy(this.scene, 'drone', -1);
        e.summoned = true;
        e.setPosition(this.sprite.x + side * 110, this.sprite.y + 40);
        this.enemies.add(e);
        this.dives.startDive(e);
      });
    }
    this.scene.events.emit('boss-summon', n);
  }

  /** Phase 2: flash the core as a warning, then dive at the player's row and climb back. */
  startDive() {
    const s = this.sprite;
    this.mode = 'warn';
    this.scene.tweens.add({
      targets: s,
      alpha: 0.55,
      duration: 100,
      yoyo: true,
      repeat: Math.floor(BOSS.diveWarn / 200) - 1,
      onStart: () => s.setTint(0xffe0b0),
      onComplete: () => {
        s.clearTint().setAlpha(1);
        if (this.mode !== 'warn') return;
        this.mode = 'dive';
        this.scene.events.emit('boss-dive');
        const tx = Phaser.Math.Clamp(this.player.sprite.x, 130, GAME_WIDTH - 130);
        this.scene.tweens.chain({
          targets: s,
          tweens: [
            { x: tx, y: PLAYER.y - 60, duration: BOSS.diveTime / this.speedMul, ease: 'Quad.easeIn' },
            { y: PLAYER.y - 70, duration: BOSS.diveHold },
            { x: this.driftX(), y: BOSS.entryY, duration: BOSS.diveTime * 1.2, ease: 'Quad.easeOut' },
          ],
          onComplete: () => {
            if (this.mode === 'dive') this.mode = 'fight';
          },
        });
      },
    });
  }

  /** A player shot reached the core. */
  hitCore() {
    if (!this.vulnerable) return;

    this.hp--;
    this.scene.registry.set('bossHp', Math.max(0, this.hp));
    this.explosions.play('spark', this.sprite.x + BOSS.core.x, this.sprite.y + BOSS.core.y + 20);
    this.scene.events.emit('boss-hit', BOSS.corePoints);

    if (this.mode === 'fight' || this.mode === 'dive') {
      this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.scene.time.delayedCall(50, () => this.mode !== 'warn' && this.sprite.clearTint());
    }

    if (this.hp <= 0) {
      this.die();
    } else if (entersPhase2(this.hp, this.maxHp, this.phase)) {
      this.enterPhase2();
    }
  }

  /** A player shot hit the armour: blocked, no damage. */
  hitArmour(x, y) {
    this.explosions.play('spark', x, y);
  }

  enterPhase2() {
    this.phase = 2;
    this.sprite.setTexture(BOSS.damagedKey);
    this.playIdle(BOSS.damagedKey);
    this.explosions.play('m', this.sprite.x - 50, this.sprite.y - 20);
    this.explosions.play('m', this.sprite.x + 50, this.sprite.y + 10);
    this.scene.cameras.main.shake(250, 0.008);
    this.burstT = BOSS.burstEvery;
    this.diveT = BOSS.diveEvery / 2;
    this.scene.events.emit('boss-phase2');
  }

  die() {
    this.mode = 'dying';
    this.scene.events.emit('boss-dying');
    this.setZones(false);
    this.sprite.body.enable = false;
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.clearTint().setAlpha(1);
    this.clearBullets();

    // Summoned drones break apart with her (no points).
    for (const e of /** @type {Enemy[]} */ ([...this.enemies.getChildren()])) {
      if (e.active && e.summoned) {
        this.explosions.play('s', e.x, e.y);
        e.destroy();
      }
    }

    const s = this.sprite;
    this.explosions.chain(s.x, s.y, 90, 12, 130);
    this.scene.cameras.main.shake(1600, 0.006);
    this.scene.tweens.add({ targets: s, alpha: 0, delay: 1200, duration: 500 });

    this.scene.time.delayedCall(1700, () => {
      this.explosions.play('l', s.x, s.y);
      this.explosions.play('l', s.x, s.y);
      s.setVisible(false).setPosition(GAME_WIDTH / 2, -200);
      this.mode = 'off';
      this.scene.registry.set('bossMax', 0);
      this.scene.events.emit('boss-defeated', defeatBonus(this.loop));
    });
  }

  recycleBullets() {
    for (const b of /** @type {ArcadeSprite[]} */ (this.bullets.getChildren())) {
      if (b.active && (b.y > GAME_HEIGHT + 30 || b.y < -30 || b.x < -30 || b.x > GAME_WIDTH + 30)) {
        this.killBullet(b);
      }
    }
  }

  killBullet(b) {
    b.setActive(false).setVisible(false);
    b.body.stop();
    b.body.enable = false;
  }

  clearBullets() {
    for (const b of this.bullets.getChildren()) if (b.active) this.killBullet(b);
  }
}
