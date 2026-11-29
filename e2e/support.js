// Shared browser-test helpers (IS-38). Wait on game state, events or frames, never on wall-clock time.
//
// Dev builds expose the running Phaser.Game as window.__GAME__ (src/main.js); production builds don't,
// so production.spec.js uses only the page-level taps at the bottom of this file.
import { expect } from '@playwright/test';

export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

// Headless GPU noise that isn't the game's fault (the same filter Saddle Shot uses).
const NOISE = /GPU stall|GL Driver/;

/**
 * Run `fn(g, arg, game)` in the page, where `g` is the Game scene and `game` is window.__GAME__.
 * `fn` must be self-contained: it's sent as source, so it can't close over test variables.
 * @template T
 * @param {import('@playwright/test').Page} page
 * @param {(g: any, arg: any, game: any) => T} fn
 * @param {any} [arg]
 * @returns {Promise<T>}
 */
export function inGame(page, fn, arg) {
  return page.evaluate(
    ([src, a]) => {
      const game = /** @type {any} */ (window).__GAME__;
      return new Function('g', 'arg', 'game', `return (${src})(g, arg, game);`)(game.scene.getScene('Game'), a, game);
    },
    [fn.toString(), arg],
  );
}

/**
 * Wait until `fn(g, arg, game)` returns something truthy in the page (see inGame), and return it.
 * @param {import('@playwright/test').Page} page
 * @param {(g: any, arg: any, game: any) => any} fn
 * @param {any} [arg]
 * @param {{ timeout?: number }} [options]
 */
export async function waitFor(page, fn, arg, options = {}) {
  const handle = await page.waitForFunction(
    ([src, a]) => {
      const game = /** @type {any} */ (window).__GAME__;
      if (!game) return false;
      return new Function('g', 'arg', 'game', `return (${src})(g, arg, game);`)(game.scene.getScene('Game'), a, game);
    },
    [fn.toString(), arg],
    { timeout: options.timeout },
  );
  return handle.jsonValue();
}

/** Wait until a scene is active. */
export function waitForScene(page, key, options = {}) {
  return page.waitForFunction((k) => /** @type {any} */ (window).__GAME__?.scene.isActive(k), key, options);
}

/** Wait until the game loop has run `n` more frames. */
export async function waitFrames(page, n = 5) {
  const from = await page.evaluate(() => /** @type {any} */ (window).__GAME__.loop.frame);
  await page.waitForFunction((until) => /** @type {any} */ (window).__GAME__.loop.frame >= until, from + n, {
    timeout: 60_000,
  });
}

/**
 * Keep the browser's own focus changes from reaching the game, since a headless page can lose focus
 * at any time (IS-39 will make a focus loss open Pause). Blurs a test sends itself (untrusted) still
 * get through.
 */
export function ignoreWindowBlur(page) {
  return page.addInitScript(() => {
    window.addEventListener('blur', (e) => e.isTrusted && e.stopImmediatePropagation(), true);
  });
}

/**
 * A fake standard-mapping gamepad, disconnected until padConnect(). Phaser polls
 * navigator.getGamepads(), so overriding it is enough.
 */
export function installFakePad(page) {
  return page.addInitScript(() => {
    const w = /** @type {any} */ (window);
    const pad = {
      id: 'Fake Standard Pad',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    w.__pad = pad;
    w.__padOn = false;
    navigator.getGamepads = () => /** @type {any} */ (w.__padOn ? [pad, null, null, null] : [null, null, null, null]);
  });
}

/** Plug the fake pad in and wait until the given scene's Controls sees it. */
export async function padConnect(page, sceneKey = 'Game') {
  await page.evaluate(() => /** @type {any} */ (window.__padOn = true));
  await page.waitForFunction((k) => !!(/** @type {any} */ (window).__GAME__.scene.getScene(k).controls.pad), sceneKey);
}

export function padDisconnect(page) {
  return page.evaluate(() => /** @type {any} */ (window.__padOn = false));
}

/** Press or release a fake pad button (standard index: 0 A, 5 RB, 7 RT, 8 Back, 9 Start, 14/15 d-pad). */
export function padButton(page, index, down) {
  return page.evaluate(
    ([i, d]) => {
      const pad = /** @type {any} */ (window).__pad;
      pad.buttons[i] = { pressed: d, touched: d, value: d ? 1 : 0 };
      pad.timestamp = performance.now();
    },
    [index, down],
  );
}

/** Set a fake pad axis (0 = left stick x). */
export function padAxis(page, index, value) {
  return page.evaluate(
    ([i, v]) => {
      const pad = /** @type {any} */ (window).__pad;
      pad.axes[i] = v;
      pad.timestamp = performance.now();
    },
    [index, value],
  );
}

/** Tap a pad button for a few frames. */
export async function padPress(page, index) {
  await padButton(page, index, true);
  await waitFrames(page, 3);
  await padButton(page, index, false);
  await waitFrames(page, 2);
}

/**
 * Open the game and wait for Title. Returns the list that collects page and console errors; pass it
 * to expectNoProblems() at the end of the test.
 * @param {import('@playwright/test').Page} page
 * @param {string} [path] e.g. '/?wave=6' (dev builds only)
 */
export async function openGame(page, path = '/') {
  /** @type {string[]} */
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await ignoreWindowBlur(page);
  await installFakePad(page);
  await installPageTaps(page);
  await page.goto(path);
  await waitForScene(page, 'Title');
  await waitFrames(page);
  return problems;
}

/** Fail the test on any page or console error other than headless GPU noise. */
export function expectNoProblems(problems) {
  expect(problems.filter((p) => !NOISE.test(p))).toEqual([]);
}

/**
 * Wait until a scene listens for confirm (Title at once; GameOver after its short input delay), so a
 * press isn't sent before the scene can hear it.
 */
export function waitForConfirm(page, sceneKey) {
  return page.waitForFunction((k) => {
    const s = /** @type {any} */ (window).__GAME__.scene.getScene(k);
    return s.sys.isActive() && s.input.keyboard.listenerCount('keydown-ENTER') > 0;
  }, sceneKey);
}

/** The bitmap/plain texts on a scene's display list (and inside its containers), visible ones only. */
export function sceneTexts(page, sceneKey) {
  return page.evaluate((k) => {
    const out = [];
    const walk = (list) => {
      for (const o of list) {
        if (o.list) walk(o.list);
        else if ((o.type === 'BitmapText' || o.type === 'Text') && o.visible) out.push(o.text);
      }
    };
    walk(/** @type {any} */ (window).__GAME__.scene.getScene(k).children.list);
    return out;
  }, sceneKey);
}

/** From Title, press Enter and wait until the Game scene and HUD run. */
export async function startGame(page) {
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Game');
  await waitForScene(page, 'HUD');
  await waitFrames(page);
}

/**
 * Turn god mode on or off: while on, the ship can't be hit by anything (collisions check
 * player.canBeHit). killPlayer() still works. Safe to call more than once.
 */
export function godMode(page, on = true) {
  return inGame(
    page,
    (g, on) => {
      const w = /** @type {any} */ (window);
      w.__god = on;
      const p = g.player;
      if (!p.__godPatched) {
        Object.defineProperty(p, 'canBeHit', {
          configurable: true,
          get() {
            return !w.__god && this.alive && !this.invulnerable;
          },
        });
        p.__godPatched = true;
      }
    },
    on,
  );
}

/**
 * Destroy the ship as an enemy hit would, once it can be hit (waits out a respawn blink). Keeps the
 * god-mode setting as it was.
 */
export async function killPlayer(page) {
  await waitFor(page, (g) => g.player.alive && !g.player.invulnerable);
  await inGame(page, (g) => {
    const w = /** @type {any} */ (window);
    const god = w.__god;
    w.__god = false;
    g.hitPlayer();
    w.__god = god;
  });
}

/** Lose every remaining ship and wait for Game Over. */
export async function loseAllShips(page) {
  const lives = await inGame(page, (g) => g.registry.get('lives'));
  for (let i = 0; i < lives; i++) await killPlayer(page);
  await waitForScene(page, 'GameOver');
}

/** Wait until the current wave has spawned every enemy and all of them have docked. */
export function waitForDocked(page, options = {}) {
  return waitFor(
    page,
    (g) => {
      const es = g.enemies.getChildren().filter((e) => e.active);
      return g.waves.running && g.waves.pending === 0 && es.length > 0 && es.every((e) => e.state === 'docked');
    },
    undefined,
    { timeout: 60_000, ...options },
  );
}

/** Wait until the current wave has spawned every enemy. */
export function waitForSpawned(page) {
  return waitFor(page, (g) => g.waves.running && g.waves.pending === 0 && g.enemies.countActive() > 0);
}

/**
 * Kill every enemy of the current wave through Game.killEnemy (so scoring and events still run), once
 * it has finished spawning. The game then moves on to the next wave by itself.
 */
export async function clearWave(page) {
  await waitForSpawned(page);
  await inGame(page, (g) => {
    for (const e of g.enemies.getChildren().filter((e) => e.active)) g.killEnemy(e);
  });
}

/** Wait for the next `wave-start` event and return the stage it starts. */
export async function waitForWaveStart(page, stage) {
  await waitFor(page, (g, s) => g.registry.get('stage') >= s && g.waves.running, stage, { timeout: 60_000 });
}

/** The canvas's page box, for mapping game coordinates to mouse positions. */
async function canvasBox(page) {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('no canvas on the page');
  return box;
}

/** Game coordinates (720x1280) to page pixels. */
export async function toCanvas(page, gx, gy) {
  const box = await canvasBox(page);
  return { x: box.x + (gx * box.width) / GAME_WIDTH, y: box.y + (gy * box.height) / GAME_HEIGHT };
}

/** A short tap (mouse down and up a couple of frames apart) at a game position. */
export async function tap(page, gx, gy) {
  const at = await toCanvas(page, gx, gy);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await waitFrames(page, 2);
  await page.mouse.up();
  await waitFrames(page, 2);
}

/** Press at `from`, drag to `to` (game coordinates) and keep holding; release with page.mouse.up(). */
export async function dragTo(page, from, to) {
  const a = await toCanvas(page, from[0], from[1]);
  const b = await toCanvas(page, to[0], to[1]);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await waitFrames(page, 2);
  await page.mouse.move(b.x, b.y, { steps: 5 });
}

/** Hold a key down for `frames` game frames. */
export async function holdKey(page, key, frames = 20) {
  await page.keyboard.down(key);
  await waitFrames(page, frames);
  await page.keyboard.up(key);
}

/** Count `player-fired` events from now on; read with shotCount(). */
export function countShots(page) {
  return inGame(page, (g) => {
    const w = /** @type {any} */ (window);
    w.__shots = 0;
    if (!g.__shotCounter) {
      g.events.on('player-fired', () => w.__shots++);
      g.__shotCounter = true;
    }
  });
}

export function shotCount(page) {
  return page.evaluate(() => /** @type {any} */ (window).__shots ?? 0);
}

// ---------------------------------------------------------------------------------------------
// Page-level taps: they work without window.__GAME__, so the production spec can use them too.
// ---------------------------------------------------------------------------------------------

/**
 * Init script that records:
 * - `window.__frames`: a requestAnimationFrame counter (page frames, for builds without the hook).
 * - `window.__played`: every audio file that starts playing through Web Audio, as 'folder/name'
 *   ('sfx/shoot', 'music/boss').
 *   Phaser loads audio with XHR and decodes it with decodeAudioData, so the URL is carried from the
 *   response to the decoded buffer and read back when a buffer source starts.
 */
export function installPageTaps(page) {
  return page.addInitScript(() => {
    const w = /** @type {any} */ (window);
    w.__frames = 0;
    const tick = () => {
      w.__frames++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    w.__played = [];
    const urls = new WeakMap(); // ArrayBuffer or AudioBuffer → 'folder/name', e.g. 'music/waves'
    const name = (url) =>
      String(url)
        .split('?')[0]
        .split('/')
        .slice(-2)
        .join('/')
        .replace(/\.[^.]*$/, '');

    const XHR = XMLHttpRequest.prototype;
    const open = XHR.open;
    XHR.open = function (method, url, ...rest) {
      this.__url = url;
      return /** @type {any} */ (open).call(this, method, url, ...rest);
    };
    const responseGetter = Object.getOwnPropertyDescriptor(XHR, 'response').get;
    Object.defineProperty(XHR, 'response', {
      configurable: true,
      get() {
        const r = responseGetter.call(this);
        if (r instanceof ArrayBuffer && this.__url) urls.set(r, name(this.__url));
        return r;
      },
    });

    const Ctx = /** @type {any} */ (window).BaseAudioContext ?? window.AudioContext;
    const decode = Ctx.prototype.decodeAudioData;
    Ctx.prototype.decodeAudioData = function (data, ok, fail) {
      const file = urls.get(data);
      const tag = (buf) => {
        if (file && buf) urls.set(buf, file);
        return buf;
      };
      const p = decode.call(this, data, ok && ((b) => ok(tag(b))), fail);
      return p && p.then ? p.then(tag) : p;
    };

    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const file = this.buffer && urls.get(this.buffer);
      if (file) w.__played.push(file);
      return start.apply(this, args);
    };
  });
}

/** Audio files started so far, e.g. ['music/title', 'sfx/confirm']. */
export function playedSounds(page) {
  return page.evaluate(() => /** @type {any} */ (window).__played.slice());
}

/** Forget the sounds played so far. */
export function clearPlayedSounds(page) {
  return page.evaluate(() => /** @type {any} */ (window.__played.length = 0));
}

/** Wait for `n` more page frames (requestAnimationFrame), without the game hook. */
export async function waitPageFrames(page, n) {
  const from = await page.evaluate(() => /** @type {any} */ (window).__frames);
  await page.waitForFunction((until) => /** @type {any} */ (window).__frames >= until, from + n, {
    timeout: 120_000,
  });
}

/**
 * Measure the Title version label (bottom-right, drawn in the bitmap font at alpha 0.5) from
 * screenshots alone, so it works on a production build. Takes 5 screenshots of the label strip a few
 * frames apart and keeps only pixels that are lit in all of them: the stars scroll, the label doesn't.
 * Returns the width of the static lit run in game pixels (0 if nothing was found).
 * @param {import('@playwright/test').Page} page
 */
export async function measureVersionLabel(page) {
  const box = await canvasBox(page);
  const s = box.width / GAME_WIDTH;
  // Game-space strip that holds the label: right-aligned at x 704, bottom at y 1264, 30 px tall.
  const clip = { x: box.x + 160 * s, y: box.y + 1222 * s, width: 560 * s, height: 50 * s };
  const shots = [];
  for (let i = 0; i < 5; i++) {
    shots.push((await page.screenshot({ clip })).toString('base64'));
    await waitPageFrames(page, 4);
  }
  const run = await page.evaluate(async (shots) => {
    const decode = async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, c.width, c.height);
    };
    const frames = await Promise.all(shots.map(decode));
    const { width, height } = frames[0];
    // Pearl text at half alpha over a dark background: a pale, bluish-white pixel.
    const lit = (d, i) => d[i] > 100 && d[i + 1] > 100 && d[i + 2] > 110 && d[i + 2] >= d[i] - 8;
    let left = -1;
    let right = -1;
    for (let x = 0; x < width; x++) {
      let n = 0;
      for (let y = 0; y < height; y++) {
        const i = (y * width + x) * 4;
        if (frames.every((f) => lit(f.data, i))) n++;
      }
      if (n >= 2) {
        if (left < 0) left = x;
        right = x;
      }
    }
    return left < 0 ? 0 : right - left + 1;
  }, shots);
  return run / s;
}
