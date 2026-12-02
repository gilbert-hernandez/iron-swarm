import { GAME_WIDTH, GAME_HEIGHT } from '../config.js';
import { defaultRng, floatBetween } from '../util/rng.js';

// Parallax background (IS-11): three tileable Aseprite layers scrolling down at
// different speeds. Falls back to the old code-drawn starfield if the art is missing.
// Speeds are screen px/s. Positions snap to whole screen pixels so the NEAREST-scaled art stays crisp.
const LAYERS = [
  { key: 'bg-nebula', speed: 14 },
  { key: 'bg-stars-far', speed: 45 },
  { key: 'bg-stars-near', speed: 130 },
];

export default class Starfield {
  /** @param {Phaser.Scene} scene @param {{ rng?: import('../util/rng.js').Rng }} [opts] */
  constructor(scene, { rng = defaultRng } = {}) {
    if (LAYERS.every((l) => scene.textures.exists(l.key))) {
      this.layers = LAYERS.map((l, i) => ({
        speed: l.speed,
        y: floatBetween(rng, 0, scene.textures.get(l.key).getSourceImage().height),
        sprite: scene.add
          .tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, l.key)
          .setOrigin(0, 0)
          .setDepth(-12 + i),
      }));
    } else {
      this.fallback = new CodeStarfield(scene, rng);
    }
  }

  /** @param {number} delta ms */
  update(delta) {
    if (this.fallback) return this.fallback.update(delta);

    const dt = delta / 1000;
    for (const l of this.layers) {
      l.y += l.speed * dt;
      l.sprite.tilePositionY = -Math.round(l.y);
    }
  }
}

// The pre-IS-11 placeholder: three layers of dots drawn with one Graphics object.
class CodeStarfield {
  /** @param {Phaser.Scene} scene @param {import('../util/rng.js').Rng} rng */
  constructor(scene, rng, count = 120) {
    this.rng = rng;
    this.gfx = scene.add.graphics().setDepth(-10);
    this.stars = [];

    for (let i = 0; i < count; i++) {
      const layer = i % 3;
      this.stars.push({
        x: floatBetween(rng, 0, GAME_WIDTH),
        y: floatBetween(rng, 0, GAME_HEIGHT),
        speed: [40, 90, 180][layer],
        size: [1, 2, 3][layer],
        alpha: [0.35, 0.6, 0.95][layer],
      });
    }
  }

  update(delta) {
    const dt = delta / 1000;
    const g = this.gfx;
    g.clear();

    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > GAME_HEIGHT) {
        s.y -= GAME_HEIGHT;
        s.x = floatBetween(this.rng, 0, GAME_WIDTH);
      }
      g.fillStyle(0xe8f0ff, s.alpha);
      g.fillRect(s.x, s.y, s.size, s.size);
    }
  }
}
