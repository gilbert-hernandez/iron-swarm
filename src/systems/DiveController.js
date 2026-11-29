import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, WAVES, DIVES } from '../config.js';

/** @typedef {import('./Enemy.js').default} Enemy */
/** @typedef {Phaser.Physics.Arcade.Sprite} ArcadeSprite */

// Peels enemies off the formation and sends them on curved dives at the player.
//
// - Dives start DIVES.startDelay ms after the wave has fully docked ("wave-arrived").
// - Each wave's diveRate (dives/s) and maxDivers come from waves.json, scaled per loop.
// - Wasps are picked most often (ENEMIES[type].weight) and dive fastest in a deep S-curve.
// - Divers fire aimed shots at fixed points along the path (DIVES.shotAt).
// - A diver that survives leaves through the bottom, re-enters from the top and
//   flies back to its slot (WaveManager homes it).
export default class DiveController {
  /**
   * @param {Phaser.Scene} scene
   * @param {import("./WaveManager.js").default} waves
   * @param {Phaser.Physics.Arcade.Group} enemies
   * @param {import("./Player.js").default} player
   */
  constructor(scene, waves, enemies, player) {
    this.scene = scene;
    this.waves = waves;
    this.enemies = enemies;
    this.player = player;

    this.bullets = scene.physics.add.group({
      defaultKey: 'enemy-bullet',
      maxSize: DIVES.maxBullets,
      allowGravity: false,
    });

    this.enabled = false;
    this.nextDive = 0;

    scene.events.on('wave-start', () => (this.enabled = false));
    scene.events.on('boss-start', () => (this.enabled = false));
    scene.events.on('wave-arrived', () => {
      this.enabled = true;
      this.nextDive = DIVES.startDelay;
    });
  }

  get loop() {
    return this.waves.loop;
  }

  get rate() {
    return (this.waves.wave?.diveRate ?? 0) * Math.pow(DIVES.rateLoopMul, this.loop - 1);
  }

  get maxDivers() {
    return Math.min(DIVES.maxDiversCap, (this.waves.wave?.maxDivers ?? 0) + this.loop - 1);
  }

  get speedMul() {
    return Math.pow(WAVES.loopSpeedMul, this.loop - 1);
  }

  /** @returns {Enemy[]} */
  divers() {
    return /** @type {Enemy[]} */ (this.enemies.getChildren()).filter((e) => e.active && e.state === 'diving');
  }

  /** @param {number} delta ms */
  update(delta) {
    this.updateDivers(delta);
    this.recycleBullets();

    if (!this.enabled || this.rate <= 0 || !this.player.alive) {
      return;
    }

    this.nextDive -= delta;
    if (this.nextDive > 0) {
      return;
    }

    if (this.divers().length < this.maxDivers) {
      this.launch();
    }
    // Randomised gap around 1/rate so dives don't feel metronomic.
    this.nextDive = (1000 / this.rate) * Phaser.Math.FloatBetween(0.6, 1.4);
  }

  /** Picks a docked enemy (weighted by type) and sends it diving. */
  launch() {
    const docked = /** @type {Enemy[]} */ (this.enemies.getChildren()).filter((e) => e.active && e.state === 'docked');
    if (!docked.length) return;

    const total = docked.reduce((s, e) => s + e.def.weight, 0);
    let roll = Math.random() * total;
    let pick = docked[0];
    for (const e of docked) {
      roll -= e.def.weight;
      if (roll <= 0) {
        pick = e;
        break;
      }
    }

    this.startDive(pick);
  }

  /** @param {Enemy} e */
  startDive(e) {
    const side = e.x < GAME_WIDTH / 2 ? -1 : 1; // loop outward first
    const px = Phaser.Math.Clamp(this.player.sprite.x, 80, GAME_WIDTH - 80);
    const r = (n) => Phaser.Math.Between(-n, n);
    const bottom = GAME_HEIGHT + 80;
    const clampX = (x) => Phaser.Math.Clamp(x, 40, GAME_WIDTH - 40);

    // Peel-off: a short hop up and out, then down toward the player.
    const pts = [
      [e.x, e.y],
      [e.x + side * 36, e.y - 46],
      [e.x + side * 80, e.y + 10],
    ];

    if (e.type === 'wasp') {
      // Deep S-curve that crosses the player's position twice.
      const swing = 150 * -side;
      // Its last pass crosses the player's row just to one side, so it threatens the
      // space you might move into rather than guaranteeing a hit if you hold still.
      const near = Phaser.Math.Between(DIVES.waspPass[0], DIVES.waspPass[1]) * (Math.random() < 0.5 ? -1 : 1);
      pts.push(
        [clampX(px + swing), 620],
        [clampX(px - swing * 0.8), 900],
        [clampX(px + near), 1120],
        [clampX(px - swing * 0.5), bottom],
      );
    } else if (e.type === 'beetle') {
      // Slow, nearly straight press toward the player.
      pts.push([clampX((e.x + px) / 2), 600], [clampX(px + r(30)), 980], [clampX(px + r(60)), bottom]);
    } else {
      // Drone: shallow drifting dive that ends up near the player's column.
      pts.push([clampX((e.x * 2 + px) / 3 + r(60)), 640], [clampX(px + r(90)), 1000], [clampX(px + r(140)), bottom]);
    }

    e.state = 'diving';
    e.path = new Phaser.Curves.Spline(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)));
    e.pathLen = e.path.getLength();
    e.pathT = 0;
    e.shotsLeft = DIVES.shotAt.slice(0, e.def.shots);
    this.scene.events.emit('enemy-dive', e);
  }

  /** @param {number} delta */
  updateDivers(delta) {
    const tmp = new Phaser.Math.Vector2();

    for (const e of this.divers()) {
      const step = (e.def.diveSpeed * this.speedMul * delta) / 1000;
      e.pathT = Math.min(1, e.pathT + step / e.pathLen);
      e.path.getPointAt(e.pathT, tmp);
      e.moveTo(tmp.x, tmp.y);

      if (e.shotsLeft.length && e.pathT >= e.shotsLeft[0]) {
        e.shotsLeft.shift();
        this.fireAt(e);
      }

      if (e.pathT >= 1 && e.summoned) {
        // Boss-summoned drones have no slot: they're gone once they leave the screen.
        e.destroy();
      } else if (e.pathT >= 1) {
        // Wrap: re-enter from the top above the slot and home back in.
        const slot = this.waves.formation.slotPos(e.slot);
        e.path = null;
        e.state = 'entering';
        e.rotation = 0;
        e.moveTo(slot.x, -60, false);
      }
    }
  }

  /** Aimed shot from an enemy at the player, with limited sideways angle. */
  fireAt(e) {
    const p = this.player;
    if (!p.alive || p.sprite.y - e.y < DIVES.minShotGap) {
      return;
    }

    const b = this.bullets.get(e.x, e.y + 20);
    if (!b) return; // too many enemy shots on screen

    const speed = DIVES.bulletSpeed * this.speedMul;
    const dir = new Phaser.Math.Vector2(p.sprite.x - e.x, p.sprite.y - e.y).normalize();
    dir.x = Phaser.Math.Clamp(dir.x, -DIVES.maxAimX, DIVES.maxAimX);
    dir.y = Math.sqrt(1 - dir.x * dir.x);

    b.setActive(true).setVisible(true).setDepth(6);
    b.body.enable = true;
    b.body.reset(e.x, e.y + 20);
    b.setVelocity(dir.x * speed, dir.y * speed);
    b.rotation = Math.atan2(dir.y, dir.x) - Math.PI / 2;
    this.scene.events.emit('enemy-fired', e);
  }

  recycleBullets() {
    for (const b of /** @type {ArcadeSprite[]} */ (this.bullets.getChildren())) {
      if (b.active && (b.y > GAME_HEIGHT + 30 || b.x < -30 || b.x > GAME_WIDTH + 30)) {
        this.killBullet(b);
      }
    }
  }

  killBullet(b) {
    b.setActive(false).setVisible(false);
    b.body.stop();
    b.body.enable = false;
  }

  /** Stops everything (e.g. wave cleared or game over). */
  clearBullets() {
    for (const b of this.bullets.getChildren()) {
      if (b.active) this.killBullet(b);
    }
  }
}
