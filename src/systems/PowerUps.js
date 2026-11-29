import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, POWERUPS } from '../config.js';

// Power-ups (IS-17).
// - A wave has a carrier with chance POWERUPS.carrierChance[loop] (a pulsing halo, "fx-carrier").
//   Killing a carrier drops a capsule ("powerup-<kind>") that falls; fly into it to collect.
// - After the last wave, a guaranteed 1UP appears before the Hive Queen.
// - When the Queen's hull breaks (phase 2) she drops a capsule from her mouth: a risky grab mid-fight.
// - Kinds: spread (one more spread level, POWERUPS.spread) and life.
// Events on the scene: "powerup" (kind, label) when collected; Game listens for the effects it owns.
export const KINDS = ['spread', 'life'];

export default class PowerUps {
  /**
   * @param {import("../scenes/Game.js").default} scene  PowerUps calls back into Game (boss, gainLife, addScore)
   * @param {{ player: import("./Player.js").default, waves: import("./WaveManager.js").default }} deps
   */
  constructor(scene, { player, waves }) {
    this.scene = scene;
    this.player = player;
    this.waves = waves;
    this.halos = new Map(); // carrier enemy → halo sprite
    this.capsules = scene.physics.add.group({ allowGravity: false });
    this.carrierAt = new Set();
    this.spawned = 0;

    const ev = scene.events;
    ev.on('wave-start', this.onWaveStart, this);
    ev.on('enemy-spawned', this.onSpawn, this);
    ev.on('enemy-killed', this.onKilled, this);
    ev.on('wave-cleared', this.onWaveCleared, this);
    ev.on('boss-phase2', this.onBossBreak, this);
    ev.once('shutdown', () => {
      ev.off('wave-start', this.onWaveStart, this);
      ev.off('enemy-spawned', this.onSpawn, this);
      ev.off('enemy-killed', this.onKilled, this);
      ev.off('wave-cleared', this.onWaveCleared, this);
      ev.off('boss-phase2', this.onBossBreak, this);
    });

    /** @param {Phaser.Physics.Arcade.Sprite} _ship @param {Phaser.Physics.Arcade.Sprite} cap */
    const pickUp = (_ship, cap) => {
      if (cap.active && this.player.alive) this.collect(cap);
    };
    scene.physics.add.overlap(player.sprite, this.capsules, pickUp);
  }

  /** Picks which spawn indices of this wave become carriers. WaveManager has scheduled them all by now. */
  onWaveStart() {
    const total = this.waves.pending;
    const chance = POWERUPS.carrierChance[Math.min(this.waves.loop, POWERUPS.carrierChance.length) - 1];
    const n = total > 0 && Math.random() < chance ? 1 : 0;
    this.carrierAt = new Set(Phaser.Utils.Array.Shuffle([...Array(total).keys()]).slice(0, n));
    this.spawned = 0;
  }

  /** @param {import("./Enemy.js").default} e */
  onSpawn(e) {
    if (this.carrierAt.has(this.spawned++)) this.markCarrier(e);
  }

  /** @param {import("./Enemy.js").default} e */
  markCarrier(e) {
    e.carrier = true;
    const halo = this.scene.add.sprite(e.x, e.y, 'fx-carrier', this.firstFrame('fx-carrier')).setDepth(e.depth - 1);
    if (this.scene.anims.exists('fx-carrier')) halo.play({ key: 'fx-carrier', repeat: -1 });
    else
      this.scene.tweens.add({
        targets: halo,
        alpha: 0.35,
        duration: 380,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    this.halos.set(e, halo);
  }

  /** @param {import("./Enemy.js").default} e */
  onKilled(e) {
    if (e.carrier) this.drop(this.rollKind(), e.x, e.y);
  }

  onWaveCleared(wave) {
    if (POWERUPS.preBossLife && wave === this.waves.waves.length) {
      this.drop('life', GAME_WIDTH / 2, POWERUPS.preBossY, true);
    }
  }

  onBossBreak() {
    const boss = this.scene.boss?.sprite;
    if (POWERUPS.bossBreakDrop && boss) this.drop(this.rollKind(), boss.x, boss.y + 90);
  }

  /** IS-18 art is an Aseprite sheet: start on frame "0", not the whole strip. Placeholders have no frames. */
  firstFrame(key) {
    return this.scene.textures.get(key).has('0') ? '0' : undefined;
  }

  rollKind() {
    const w = POWERUPS.drops;
    let r = Math.random() * KINDS.reduce((s, k) => s + (w[k] ?? 0), 0);
    for (const k of KINDS) {
      r -= w[k] ?? 0;
      if (r < 0) return k;
    }
    return KINDS[0];
  }

  /** Spawns a falling capsule. Debug/tests can call it directly. */
  drop(kind, x, y, fadeIn = false) {
    const key = `powerup-${kind}`;
    const cap = this.capsules.create(Phaser.Math.Clamp(x, 40, GAME_WIDTH - 40), y, key, this.firstFrame(key));
    cap.kind = kind;
    cap.setDepth(8).setDisplaySize(POWERUPS.size, POWERUPS.size);
    cap.body.setSize(POWERUPS.pickup / cap.scaleX, POWERUPS.pickup / cap.scaleY);
    cap.setVelocityY(POWERUPS.fallSpeed);
    if (this.scene.anims.exists(key)) cap.play({ key, repeat: -1 });
    else
      this.scene.tweens.add({
        targets: cap,
        angle: { from: -12, to: 12 },
        duration: 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    if (fadeIn) {
      cap.setAlpha(0);
      this.scene.tweens.add({ targets: cap, alpha: 1, duration: 500 });
    }
    this.scene.events.emit('powerup-dropped', kind);
    return cap;
  }

  collect(cap) {
    const kind = cap.kind;
    cap.destroy();
    const p = this.player;

    if (kind === 'life') {
      this.scene.gainLife(POWERUPS.lifeCappedBonus);
      return; // gainLife does its own banner and sound
    }

    if (p.addSpread()) this.scene.events.emit('powerup', kind, POWERUPS.labels.spread[p.spread - 1]);
    else {
      this.scene.addScore(POWERUPS.maxBonus);
      this.scene.events.emit('bonus', POWERUPS.maxBonus, 'MAX POWER');
    }
  }

  update() {
    for (const [e, halo] of this.halos) {
      if (!e.active) {
        halo.destroy();
        this.halos.delete(e);
        continue;
      }
      halo.setPosition(e.x, e.y).setVisible(e.visible);
    }
    for (const cap of /** @type {Phaser.Physics.Arcade.Sprite[]} */ (this.capsules.getChildren())) {
      if (cap.active && cap.y > GAME_HEIGHT + 60) cap.destroy();
    }
  }
}
