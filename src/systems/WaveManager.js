import Phaser from 'phaser';
import { WAVES, GAME_WIDTH } from '../config.js';
import Enemy from './Enemy.js';

// Runs the waves defined in assets/data/waves.json (pack key "waves").
//
// Each wave is a list of groups that fly in one after another:
//   { "type": "drone", "count": 8, "paths": ["swoopL", "swoopR"] }
// Enemy i of a group flies paths[i % paths.length]; enemies sharing an index
// slot launch together, so two paths give mirrored pairs.
// Paths are lists of [x, y] spline points in 720×1280 game space. A path can
// be defined as { "mirror": "otherPath" } to flip another path left↔right.
// After its path, an enemy homes to its formation slot and docks.
//
// Events on the scene: "wave-start" (wave), "wave-arrived" (wave: all docked,
// dives may begin), "wave-cleared" (wave, noMiss), "boss-start" (loop) after the last wave,
// "enemy-spawned" (enemy) for each enemy that enters.
// Enemies in state "diving" belong to DiveController; when a dive ends it
// sets them back to "entering" (path null) and this class homes them to their slot.
export default class WaveManager {
  /**
   * @param {Phaser.Scene} scene
   * @param {import("./Formation.js").default} formation
   * @param {Phaser.Physics.Arcade.Group} enemies
   */
  constructor(scene, formation, enemies) {
    this.scene = scene;
    this.formation = formation;
    this.enemies = enemies;

    const data = scene.cache.json.get('waves');
    this.waves = data.waves;
    this.paths = this.buildPaths(data.paths);

    this.waveIndex = -1;
    this.loop = 1;
    this.pending = 0; // enemies scheduled but not yet spawned
    this.running = false;
    this.lostShip = false;
    this.arrived = false;
  }

  /** @returns {Record<string, Phaser.Curves.Spline>} */
  buildPaths(defs) {
    const toSpline = (pts) => new Phaser.Curves.Spline(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)));
    const out = {};

    for (const [name, def] of Object.entries(defs)) {
      if (Array.isArray(def)) {
        out[name] = toSpline(def);
      }
    }
    for (const [name, def] of Object.entries(defs)) {
      if (!Array.isArray(def) && def.mirror) {
        out[name] = toSpline(defs[def.mirror].map(([x, y]) => [GAME_WIDTH - x, y]));
      }
    }
    return out;
  }

  get speed() {
    return WAVES.entrySpeed * Math.pow(WAVES.loopSpeedMul, this.loop - 1);
  }

  /** The current wave's data (diveRate, maxDivers… for IS-9). */
  get wave() {
    return this.waves[this.waveIndex];
  }

  /**
   * Starts the next wave. After the last wave it emits "boss-start" (loop) instead.
   * Game calls nextLoop() once the Hive Queen is defeated.
   */
  nextWave() {
    this.waveIndex++;
    const r = this.scene.registry;
    r.set('stage', (r.get('stage') ?? 0) + 1);
    r.set('loop', this.loop);

    if (this.waveIndex >= this.waves.length) {
      this.running = false;
      this.arrived = false;
      this.scene.events.emit('boss-start', this.loop);
      return;
    }

    this.formation.reset();
    this.lostShip = false;
    this.arrived = false; // true once every enemy of the wave has docked; dives may start
    this.running = true;

    const taken = new Set();
    let at = 0;

    for (const group of this.wave.groups) {
      const slots = this.formation.takeSlots(group.type, group.count, taken);
      const paths = group.paths;

      slots.forEach((slot, i) => {
        const path = this.paths[paths[i % paths.length]];
        if (!path) {
          console.warn(`WaveManager: unknown path "${paths[i % paths.length]}"`);
          return;
        }
        const delay = at + Math.floor(i / paths.length) * WAVES.spacing;
        this.pending++;
        this.scene.time.delayedCall(delay, () => this.spawn(group.type, slot, path));
      });

      at += Math.ceil(slots.length / paths.length) * WAVES.spacing + WAVES.groupGap;
    }

    this.scene.events.emit('wave-start', this.waveIndex + 1);
  }

  /** After the boss: back to wave 1, one loop harder. */
  nextLoop() {
    this.loop++;
    this.waveIndex = -1;
    this.nextWave();
  }

  /**
   * Jumps so the next nextWave() call starts wave n (1-based; waves.length + 1 = boss).
   * Debug only (?wave=N in the URL).
   */
  skipTo(n) {
    n = Phaser.Math.Clamp(n, 1, this.waves.length + 1);
    this.waveIndex = n - 2;
    this.scene.registry.set('stage', n - 1); // so the stage banner reads N
  }

  spawn(type, slot, path) {
    this.pending--;
    if (!this.running) return;

    const e = new Enemy(this.scene, type, slot);
    e.path = path;
    e.pathLen = path.getLength();
    e.pathT = 0;
    const p = path.getPoint(0);
    e.setPosition(p.x, p.y);
    this.enemies.add(e);
    this.scene.events.emit('enemy-spawned', e); // PowerUps marks carriers
  }

  /** Called by Game when the player loses a ship (for the no-miss bonus). */
  onPlayerDeath() {
    this.lostShip = true;
  }

  /** @param {number} delta ms */
  update(delta) {
    if (!this.running) return;

    const step = (this.speed * delta) / 1000;
    let allDocked = true;
    const tmp = new Phaser.Math.Vector2();

    for (const e of /** @type {Enemy[]} */ (this.enemies.getChildren())) {
      if (!e.active) continue;

      if (e.state === 'entering') {
        allDocked = false;

        if (e.path) {
          e.pathT = Math.min(1, e.pathT + step / e.pathLen);
          e.path.getPointAt(e.pathT, tmp);
          e.moveTo(tmp.x, tmp.y);
          if (e.pathT >= 1) e.path = null;
        } else {
          // Home in on the (moving) slot.
          const s = this.formation.slotPos(e.slot);
          const dx = s.x - e.x,
            dy = s.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d <= step) {
            e.state = 'docked';
            e.moveTo(s.x, s.y, false);
          } else {
            e.moveTo(e.x + (dx / d) * step, e.y + (dy / d) * step);
          }
        }
      } else if (e.state === 'docked') {
        const s = this.formation.slotPos(e.slot);
        e.moveTo(s.x, s.y, false);
      }
    }

    // Enemies out on a dive (state "diving") don't stop the formation breathing.
    this.formation.breathing = allDocked && this.pending === 0;
    if (this.formation.breathing && !this.arrived) {
      this.arrived = true;
      this.scene.events.emit('wave-arrived', this.waveIndex + 1);
    }

    if (this.pending === 0 && this.enemies.countActive() === 0) {
      this.running = false;
      this.scene.events.emit('wave-cleared', this.waveIndex + 1, !this.lostShip);
      this.scene.time.delayedCall(WAVES.clearDelay, () => this.nextWave());
    }
  }
}
