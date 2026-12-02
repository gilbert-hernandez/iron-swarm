import { AUDIO, PAUSE, UI } from '../config.js';
import { loadString, saveString } from '../util/storage.js';
import { between, defaultRng } from '../util/rng.js';

// Sound effects and music (IS-16). Create one per scene: `this.audio = new GameAudio(this)`.
// - play(role): a one-shot SFX from AUDIO.sfx, with volume, a rate limit and random detune.
// - music(role): switches the looping track ("title" | "waves" | "boss") with a fade.
//   Music lives in the global sound manager, so it carries on across scene changes.
// - Mute is global, saved in localStorage (src/util/storage.js, so blocked storage just means
//   it isn't remembered), and mirrored to the registry key "muted"
//   for the speaker icon. Toggle it with toggleMute(game): M key, pad Back/Select
//   (wired in Controls) or the speaker button (addMuteButton).
// - duckMusic(on): drops the music to PAUSE.musicDuck while the pause menu is open (IS-39).

let current = null; // { key, sound }
let duck = 1; // music volume factor: PAUSE.musicDuck while paused, else 1

/** @type {WeakMap<object, ReturnType<typeof setInterval>>} the running fade per sound */
const fades = new WeakMap();

/** Volume fade that doesn't depend on any scene (scenes stop mid-fade). A new fade replaces the old one. */
function fade(sound, to, ms, done) {
  clearInterval(fades.get(sound));
  const from = sound.volume;
  const t0 = performance.now();
  const id = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    if (!sound.manager) {
      clearInterval(id);
      return;
    } // destroyed
    sound.setVolume(from + (to - from) * k);
    if (k >= 1) {
      clearInterval(id);
      done?.();
    }
  }, 30);
  fades.set(sound, id);
}

/**
 * Ducks the music while the game is paused, and brings it back on resume.
 * Stopping the music (or quitting to Title, which starts a new track) clears the duck.
 * @param {boolean} on
 */
export function duckMusic(on) {
  duck = on ? PAUSE.musicDuck : 1;
  if (current) fade(current.sound, AUDIO.musicVolume * duck, PAUSE.duckFade);
}

/** @param {Phaser.Game} game */
export function toggleMute(game) {
  const muted = !game.sound.mute;
  game.sound.mute = muted;
  saveString(AUDIO.muteKey, muted ? '1' : '0');
  game.registry.set('muted', muted);
  return muted;
}

export default class GameAudio {
  /** @param {Phaser.Scene} scene @param {{ rng?: import('../util/rng.js').Rng }} [opts]  only for the random detune */
  constructor(scene, { rng = defaultRng } = {}) {
    this.scene = scene;
    this.rng = rng;
    this.last = {};

    const muted = loadString(AUDIO.muteKey) === '1';
    scene.sound.mute = muted;
    scene.registry.set('muted', muted);
  }

  /** @param {keyof typeof AUDIO.sfx & string} role */
  play(role) {
    const def = AUDIO.sfx[role];
    const key = `sfx-${role}`;
    if (!def || !this.scene.cache.audio.exists(key)) return;

    // Real time, so the rate limit still works while hit-stop pauses the scene clock.
    const now = performance.now();
    if (now - (this.last[role] ?? -1e9) < (def.gap ?? 0)) return;
    this.last[role] = now;

    this.scene.sound.play(key, {
      volume: def.vol * AUDIO.sfxVolume,
      detune: def.detune ? between(this.rng, -def.detune, def.detune) : 0,
    });
  }

  /** @param {"title"|"waves"|"boss"} role */
  music(role) {
    const key = AUDIO.music[role];
    if (!this.scene.cache.audio.exists(key)) return;
    if (current?.key === key && current.sound.isPlaying) return;

    const start = () => {
      this.stopMusic();
      const sound = this.scene.sound.add(key, { loop: true, volume: 0 });
      sound.play();
      fade(sound, AUDIO.musicVolume * duck, AUDIO.musicFade);
      current = { key, sound };
    };

    // Browsers block audio until the first tap/click/key; Phaser unlocks it then.
    if (this.scene.sound.locked) {
      this.scene.sound.once('unlocked', start);
    } else {
      start();
    }
  }

  stopMusic(ms = AUDIO.musicFade) {
    duck = 1;
    if (!current) return;
    const { sound } = current;
    current = null;
    fade(sound, 0, ms, () => sound.destroy());
  }
}

/**
 * A speaker button for touch players (keyboard: M, gamepad: Back/Select).
 * It uses the UI palette and follows the registry key "muted".
 * @param {Phaser.Scene} scene
 */
export function addMuteButton(scene, x, y) {
  const g = scene.add.graphics().setDepth(100);
  const draw = () => {
    const muted = scene.registry.get('muted');
    g.clear();
    g.fillStyle(UI.pearlN, muted ? 0.45 : 0.9);
    g.fillRect(x - 14, y - 6, 8, 12);
    g.fillTriangle(x - 6, y - 6, x + 4, y - 14, x + 4, y + 14).fillRect(x - 6, y - 6, 10, 12);
    g.lineStyle(3, muted ? UI.fleshN : UI.plasmaN, 1);
    if (muted) {
      g.lineBetween(x + 9, y - 7, x + 21, y + 7);
      g.lineBetween(x + 21, y - 7, x + 9, y + 7);
    } else {
      g.beginPath();
      g.arc(x + 6, y, 8, -0.8, 0.8);
      g.strokePath();
      g.beginPath();
      g.arc(x + 6, y, 15, -0.8, 0.8);
      g.strokePath();
    }
  };
  draw();

  const hit = scene.add
    .zone(x + 2, y, 56, 52)
    .setInteractive({ useHandCursor: true })
    .setDepth(100);
  hit.on('pointerdown', (p, lx, ly, e) => {
    e?.stopPropagation();
    toggleMute(scene.game);
  });

  scene.registry.events.on('changedata-muted', draw);
  scene.events.once('shutdown', () => scene.registry.events.off('changedata-muted', draw));
  return hit;
}
