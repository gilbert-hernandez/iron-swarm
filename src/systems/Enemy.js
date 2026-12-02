import Phaser from 'phaser';
import { ENEMIES, FORMATION } from '../config.js';
import { between, defaultRng } from '../util/rng.js';

// One clockwork bug. WaveManager moves it; the state decides the score value.
//   "entering": flying its entry path, then homing to its slot
//   "docked":   holding its formation slot
//   "diving":   reserved for DiveController (IS-9)
export default class Enemy extends Phaser.Physics.Arcade.Sprite {
  /**
   * @param {Phaser.Scene} scene
   * @param {"drone"|"wasp"|"beetle"} type
   * @param {number} slot index into Formation slots
   * @param {{ rng?: import('../util/rng.js').Rng }} [opts]  only picks the idle animation's start frame
   */
  constructor(scene, type, slot, { rng = defaultRng } = {}) {
    const def = ENEMIES[type];
    super(scene, -200, -200, def.key);

    this.rng = rng;
    this.type = type;
    this.def = def;
    this.slot = slot;
    this.hp = def.hp;
    this.state = 'entering';

    // Entry-path progress, set by WaveManager.
    this.path = null;
    this.pathT = 0;
    this.pathLen = 1;

    // Set by other systems: DiveController (shots still to fire on this dive), Boss (a summoned
    // drone with no slot) and PowerUps (drops a capsule when killed).
    /** @type {number[]} */
    this.shotsLeft = [];
    this.summoned = false;
    this.carrier = false;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    /** @type {Phaser.Physics.Arcade.Body} */ (this.body).setAllowGravity(false);
    this.body.setSize(FORMATION.bodySize, FORMATION.bodySize);
    this.setScale(FORMATION.enemyScale);
    this.setDepth(5);
    this.playIdle(def.key);
  }

  /** Loops the art's idle animation, if it has one, from a random frame. */
  playIdle(key) {
    this.anims.stop();
    if (this.scene.anims.exists(key))
      this.play({ key, startFrame: between(this.rng, 0, this.scene.anims.get(key).frames.length - 1) });
  }

  /** Points for killing it now: more while it's out of formation. */
  get points() {
    return this.def.pts[this.state === 'docked' ? 0 : 1];
  }

  /** Applies one hit. Returns true if this hit killed it. */
  hit() {
    this.hp--;

    if (this.hp > 0) {
      if (this.def.damagedKey) {
        this.setTexture(this.def.damagedKey);
        this.playIdle(this.def.damagedKey);
      }
      this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.scene.time.delayedCall(60, () => this.active && this.clearTint());
      return false;
    }

    return true;
  }

  /**
   * Moves to (x, y) and turns to face the direction of travel.
   * The art faces down (+y), hence the -90°.
   */
  moveTo(x, y, faceTravel = true) {
    const dx = x - this.x;
    const dy = y - this.y;

    if (faceTravel && dx * dx + dy * dy > 0.25) {
      const target = Math.atan2(dy, dx) - Math.PI / 2;
      this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, target, 0.25);
    } else if (!faceTravel) {
      this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, 0, 0.12);
    }

    this.setPosition(x, y);
    this.body.reset(x, y);
  }
}
