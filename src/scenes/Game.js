import Phaser from 'phaser';
import { PLAYER, WAVES, JUICE, DEBUG, UI } from '../config.js';
import Starfield from '../systems/Starfield.js';
import Player from '../systems/Player.js';
import Controls from '../systems/Controls.js';
import Formation from '../systems/Formation.js';
import WaveManager from '../systems/WaveManager.js';
import DiveController from '../systems/DiveController.js';
import Explosions from '../systems/Explosions.js';
import Boss from '../systems/Boss.js';
import GameAudio, { duckMusic } from '../systems/Audio.js';
import PowerUps from '../systems/PowerUps.js';
import { startWaveFrom } from '../util/debug.js';
import { defaultRng } from '../util/rng.js';
import { addShip, extraShipsEarned } from '../rules/lives.js';
import { loadHighScore, recordRun, updateHighScore } from '../rules/score.js';

/** @typedef {import('../systems/Enemy.js').default} Enemy */
/** @typedef {Phaser.Physics.Arcade.Sprite} ArcadeSprite */

export default class Game extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  create() {
    const r = this.registry;
    r.set('score', 0);
    r.set('lives', PLAYER.startLives);
    r.set('highScore', loadHighScore());
    r.set('newHigh', false);
    r.set('stage', 0);
    r.set('loop', 1);
    r.set('bossMax', 0);
    r.set('bossHp', 0);
    this.nextExtraLife = PLAYER.extraLifeFirst;
    this.frozen = false;
    this.pauseOpen = false;
    this.gameOverPending = false; // the last ship is lost: no pausing from here on
    // The run as Arcade Scores records it (IS-46): play time (update isn't called while paused),
    // enemies destroyed, and whether a dev shortcut was used. endRun() records it once.
    this.playMs = 0;
    this.kills = 0;
    this.debugUsed = false;
    this.runEnded = false;
    // Gameplay randomness (dives, carriers, drops). One line to change for a seeded run (IS-45).
    this.rng = defaultRng;

    this.stars = new Starfield(this);
    this.controls = new Controls(this);
    this.audio = new GameAudio(this);
    this.player = new Player(this, this.controls);

    this.enemies = this.physics.add.group({ allowGravity: false });
    this.formation = new Formation();
    this.waves = new WaveManager(this, this.formation, this.enemies);
    this.dives = new DiveController(this, this.waves, this.enemies, this.player, { rng: this.rng });
    this.explosions = new Explosions(this);
    this.boss = new Boss(this, {
      player: this.player,
      dives: this.dives,
      enemies: this.enemies,
      explosions: this.explosions,
    });

    this.powerUps = new PowerUps(this, { player: this.player, waves: this.waves, rng: this.rng });

    this.setupCollisions();
    this.setupEvents();
    this.setupPause();

    // Dev-only shortcuts (DEBUG in config): the kill key, and ?wave=N to start at wave N.
    // Either one marks the run, so it isn't recorded as a score.
    this.controls.onDebugKill(() => {
      this.debugUsed = true;
      this.hitPlayer();
    });
    const startWave = startWaveFrom(location.search, DEBUG.enabled);
    if (startWave) {
      this.debugUsed = true;
      this.waves.skipTo(startWave);
    }

    this.scene.launch('HUD');
    this.time.delayedCall(600, () => this.waves.nextWave());
  }

  setupCollisions() {
    /** @param {ArcadeSprite} bullet @param {Enemy} enemy */
    const shotHitsEnemy = (bullet, enemy) => {
      if (!bullet.active || !enemy.active) return;
      this.player.killBullet(bullet);
      if (enemy.hit()) {
        this.killEnemy(enemy);
      } else {
        // Beetle cracked: spark, clank and a tiny freeze.
        this.explosions.play('spark', enemy.x, enemy.y + 10);
        this.audio.play('crack');
        this.cameras.main.shake(...JUICE.shake.crack);
        this.hitStop(JUICE.hitStop.crack);
      }
    };
    this.physics.add.overlap(this.player.bullets, this.enemies, shotHitsEnemy);

    // Boss: the core first (it takes damage), then the armour (blocks with a spark).
    /** @param {any} a @param {any} b @returns {ArcadeSprite} */
    const shot = (a, b) => (this.player.bullets.contains(a) ? a : b);
    this.physics.add.overlap(this.player.bullets, this.boss.coreZone, (a, b) => {
      const bullet = shot(a, b);
      if (!bullet.active) return;
      this.player.killBullet(bullet);
      this.boss.hitCore();
    });
    this.physics.add.overlap(this.player.bullets, this.boss.armourZones, (a, b) => {
      const bullet = shot(a, b);
      if (!bullet.active) return;
      this.player.killBullet(bullet);
      this.boss.hitArmour(bullet.x, bullet.y - 12);
      this.audio.play('armour');
    });
    /** @param {ArcadeSprite} _ship @param {ArcadeSprite} bullet */
    const bossShotHitsShip = (_ship, bullet) => {
      if (!bullet.active || !this.player.canBeHit) return;
      this.boss.killBullet(bullet);
      this.hitPlayer();
    };
    this.physics.add.overlap(this.player.sprite, this.boss.bullets, bossShotHitsShip);
    this.physics.add.overlap(this.player.sprite, this.boss.sprite, () => {
      if (this.boss.vulnerable && this.player.canBeHit) this.hitPlayer();
    });

    // Ramming: a diver that hits the ship destroys both (the kill still scores).
    /** @param {ArcadeSprite} _ship @param {Enemy} enemy */
    const ram = (_ship, enemy) => {
      if (!enemy.active || !this.player.canBeHit) return;
      this.killEnemy(enemy);
      this.hitPlayer();
    };
    this.physics.add.overlap(this.player.sprite, this.enemies, ram);

    /** @param {ArcadeSprite} _ship @param {ArcadeSprite} bullet */
    const diveShotHitsShip = (_ship, bullet) => {
      if (!bullet.active || !this.player.canBeHit) return;
      this.dives.killBullet(bullet);
      this.hitPlayer();
    };
    this.physics.add.overlap(this.player.sprite, this.dives.bullets, diveShotHitsShip);
  }

  setupEvents() {
    const ev = this.events;
    const a = this.audio;

    ev.on('player-fired', () => a.play('shoot'));
    ev.on('enemy-fired', () => a.play('enemy-shot'));
    ev.on('enemy-dive', () => a.play('dive'));

    ev.on('wave-start', () => {
      a.music('waves');
      a.play('wave-start');
    });
    ev.on('wave-cleared', (wave, noMiss) => {
      if (noMiss) {
        this.addScore(WAVES.noMissBonus);
        ev.emit('bonus', WAVES.noMissBonus, 'NO MISS');
      }
    });
    ev.on('bonus', () => a.play('bonus'));
    ev.on('powerup', () => a.play('bonus'));

    ev.on('boss-start', (loop) => {
      this.dives.clearBullets();
      a.music('boss');
      for (let i = 0; i < 3; i++) this.time.delayedCall(i * 900, () => a.play('boss-warning'));
      this.time.delayedCall(1200, () => this.boss.start(loop));
    });
    ev.on('boss-fired', (kind) => a.play(kind === 'fan' ? 'boss-fan' : 'enemy-shot'));
    ev.on('boss-dive', () => a.play('dive'));
    ev.on('boss-hit', (pts) => {
      this.addScore(pts);
      a.play('core-hit');
    });
    ev.on('boss-phase2', () => {
      a.play('explode-m');
      this.cameras.main.flash(160, 255, 236, 200);
      this.cameras.main.shake(...JUICE.shake.bossPhase);
      this.hitStop(JUICE.hitStop.bossPhase);
    });
    ev.on('boss-dying', () => {
      this.hitStop(JUICE.hitStop.bossDeath);
      this.cameras.main.flash(300, 255, 255, 255);
      for (let i = 0; i < 5; i++) this.time.delayedCall(i * 320, () => a.play(i % 2 ? 'explode-m' : 'explode-l'));
    });
    ev.on('boss-defeated', (bonus) => {
      a.play('explode-l');
      this.addScore(bonus);
      ev.emit('bonus', bonus, 'QUEEN DESTROYED');
      this.time.delayedCall(2600, () => this.waves.nextLoop());
    });
  }

  // Pause (IS-39): Esc / P / pad Start, the HUD pause button, and auto-pause when the tab
  // is hidden or the window loses focus.
  setupPause() {
    this.controls.onPause(() => this.openPause());

    const auto = () => this.openPause();
    const gameEvents = this.game.events;
    gameEvents.on(Phaser.Core.Events.HIDDEN, auto);
    gameEvents.on(Phaser.Core.Events.BLUR, auto);
    this.events.once('shutdown', () => {
      gameEvents.off(Phaser.Core.Events.HIDDEN, auto);
      gameEvents.off(Phaser.Core.Events.BLUR, auto);
    });
  }

  /**
   * Freezes Game and HUD and opens the pause menu. Scene pause stops physics, the clock,
   * tweens and every system's update, so nothing else needs to know about it. A hit-stop
   * that ends meanwhile only unfreezes systems that don't step while the scene is paused.
   * Refused once Game Over is on its way, and while the Game Over screen (which pauses Game) is up.
   */
  openPause() {
    if (this.pauseOpen || this.gameOverPending || !this.scene.isActive()) return;
    this.pauseOpen = true;
    this.controls.release();
    duckMusic(true);
    this.scene.pause();
    this.scene.pause('HUD');
    this.scene.launch('Pause');
  }

  /** Called by the pause menu's RESUME. */
  closePause() {
    if (!this.pauseOpen) return;
    this.pauseOpen = false;
    this.controls.release();
    duckMusic(false);
    this.scene.resume('HUD');
    this.scene.resume();
  }

  /** @param {import("../systems/Enemy.js").default} enemy */
  killEnemy(enemy) {
    const pts = enemy.points;
    this.kills++;
    this.events.emit('enemy-killed', enemy); // PowerUps: carriers drop a capsule
    this.addScore(pts);
    this.explosions.play('s', enemy.x, enemy.y);
    this.audio.play('explode-s');
    if (pts >= JUICE.popupMinPoints) {
      this.popup(enemy.x, enemy.y, pts);
    }
    enemy.destroy();
  }

  /** Floating score text where something was destroyed. */
  popup(x, y, pts) {
    const t = this.add
      .text(x, y, String(pts), {
        fontFamily: 'arial black, arial',
        fontSize: '26px',
        color: UI.amber,
      })
      .setOrigin(0.5)
      .setStroke(UI.void, 5)
      .setDepth(30);

    this.tweens.add({
      targets: t,
      y: y - 50,
      alpha: 0,
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  addScore(points) {
    const r = this.registry;
    const score = r.get('score') + points;
    r.set('score', score);

    // HI follows the score live; it's saved once, when the run ends (endRun).
    const high = updateHighScore(score, r.get('highScore'));
    if (high.isNew) r.set('highScore', high.high);

    // Extra ship at PLAYER.extraLifeFirst, then every extraLifeEvery (the `lives` spec).
    const earned = extraShipsEarned(score, this.nextExtraLife);
    this.nextExtraLife = earned.next;
    for (let i = 0; i < earned.count; i++) this.gainLife();
  }

  /**
   * One more ship, up to PLAYER.maxLives. At the cap, cappedBonus points are given instead
   * (the 1UP capsule passes one; score thresholds pass none).
   */
  gainLife(cappedBonus = 0) {
    const r = this.registry;
    const ship = addShip(r.get('lives'), cappedBonus);
    if (ship.lives > r.get('lives')) {
      r.set('lives', ship.lives);
      this.audio.play('extra-life');
      this.events.emit('extra-life');
    } else if (ship.bonus) {
      this.addScore(ship.bonus);
      this.events.emit('bonus', ship.bonus, 'SHIPS FULL');
    }
  }

  hitPlayer() {
    const p = this.player;
    if (!p.canBeHit) return;

    this.explosions.play('m', p.sprite.x, p.sprite.y);
    this.audio.play('explode-m');
    p.die();
    this.waves.onPlayerDeath();
    this.cameras.main.shake(...JUICE.shake.playerDeath);
    this.cameras.main.flash(120, 255, 200, 160);
    this.hitStop(JUICE.hitStop.playerDeath);

    const lives = this.registry.get('lives') - 1;
    this.registry.set('lives', lives);

    if (lives <= 0) {
      this.gameOverPending = true;
      this.time.delayedCall(1000, () => {
        this.endRun();
        this.scene.pause();
        this.scene.launch('GameOver');
      });
    } else {
      this.time.delayedCall(1200, () => p.respawn());
    }
  }

  /**
   * Freezes the action for a moment on big impacts. Particles and sound keep going,
   * which is what makes it feel punchy.
   */
  hitStop(ms) {
    if (this.frozen || !ms) return;
    this.frozen = true;
    this.physics.world.pause();
    this.tweens.pauseAll();
    this.time.paused = true;

    setTimeout(() => {
      if (!this.sys || !this.frozen) return; // scene shut down meanwhile
      this.frozen = false;
      this.physics.world.resume();
      this.tweens.resumeAll();
      this.time.paused = false;
    }, ms);
  }

  /**
   * Ends the run: records it under Arcade Scores v1, once (Game Over or QUIT TO TITLE), and puts the
   * result in the registry for GameOver: `newHigh` is true only when a new best was saved, and
   * `highScore` is the saved best (the live value when nothing could be read or saved).
   * @returns {{ best: import('../rules/score.js').Best | null, isNew: boolean } | null} null if
   *   already ended, a debug run, or not recordable
   */
  endRun() {
    if (this.runEnded) return null;
    this.runEnded = true;
    const r = this.registry;
    const result = recordRun({
      score: r.get('score'),
      timeMs: this.playMs,
      stage: r.get('stage'),
      loop: r.get('loop'),
      kills: this.kills,
      debugUsed: this.debugUsed,
    });
    r.set('newHigh', result?.isNew ?? false);
    if (result?.best) r.set('highScore', result.best.score);
    return result;
  }

  update(time, delta) {
    this.playMs += delta;
    this.stars.update(delta);
    if (this.frozen) return;

    this.player.update(time, delta);
    this.formation.update(delta);
    this.waves.update(delta);
    this.dives.update(delta);
    this.boss.update(delta);
    this.powerUps.update();
  }
}
