import { COLORS } from '../config.js';
import { between, defaultRng } from '../util/rng.js';

// Explosions and hit sparks.
// They play the IS-10 Aseprite animations (loaded in Preload). The particle bursts below
// are the fallback for any size whose animation ("explosion-s", "explosion-m",
// "explosion-l", "hit-spark") is missing from the pack.
const SIZES = {
  s: { anim: 'explosion-s', count: 18, speed: [60, 240], life: [250, 550], scale: 3 },
  m: { anim: 'explosion-m', count: 34, speed: [80, 340], life: [350, 800], scale: 4 },
  l: { anim: 'explosion-l', count: 60, speed: [100, 460], life: [450, 1100], scale: 5 },
  spark: { anim: 'hit-spark', count: 6, speed: [80, 200], life: [100, 220], scale: 2 },
};

export default class Explosions {
  /** @param {Phaser.Scene} scene @param {{ rng?: import('../util/rng.js').Rng }} [opts] */
  constructor(scene, { rng = defaultRng } = {}) {
    this.scene = scene;
    this.rng = rng;
    this.emitters = {};

    for (const [size, s] of Object.entries(SIZES)) {
      this.emitters[size] = scene.add
        .particles(0, 0, 'pixel', {
          speed: { min: s.speed[0], max: s.speed[1] },
          lifespan: { min: s.life[0], max: s.life[1] },
          scale: { start: s.scale, end: 0 },
          alpha: { start: 1, end: 0.2 },
          tint:
            size === 'spark'
              ? [0xffffff, 0xfff7c2, COLORS.brass]
              : [0xffffff, 0xfff7c2, COLORS.furnace, COLORS.furnace, COLORS.brass, COLORS.copper, COLORS.steel],
          blendMode: 'ADD',
          emitting: false,
        })
        .setDepth(20);
    }
  }

  /** @param {"s"|"m"|"l"|"spark"} size */
  play(size, x, y) {
    const s = SIZES[size];

    if (this.scene.anims.exists(s.anim)) {
      const fx = this.scene.add.sprite(x, y, undefined).setDepth(20); // texture comes from the animation
      fx.play(s.anim);
      fx.once('animationcomplete', () => fx.destroy());
      return;
    }

    this.emitters[size].explode(s.count, x, y);
  }

  /** Several large blasts spread over a sprite, for the boss's death. */
  chain(x, y, radius, count, gap) {
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * gap, () => {
        this.play(
          i % 3 === 2 ? 'l' : 'm',
          x + between(this.rng, -radius, radius),
          y + between(this.rng, -radius, radius),
        );
      });
    }
  }
}
