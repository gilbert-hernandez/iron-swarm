// Pause menu (IS-39): inputs on all three devices, the freeze, auto-pause, the menu and the edge cases.
import { expect, test } from '@playwright/test';
import {
  expectNoProblems,
  godMode,
  inGame,
  killPlayer,
  openGame,
  padButton,
  padConnect,
  padPress,
  startGame,
  tap,
  waitFor,
  waitForScene,
  waitForSpawned,
  waitFrames,
} from './support.js';

// Standard Gamepad API indices.
const PAD = { A: 0, B: 1, START: 9, UP: 12, DOWN: 13 };
// Game-space positions from PAUSE in src/config.js.
const PAUSE_BUTTON = [610, 34];
const RESUME = [360, 600];
const QUIT = [360, 680];

const pauseScene = (page, fn) =>
  page.evaluate(
    ([src]) => new Function('s', `return (${src})(s);`)(window.__GAME__.scene.getScene('Pause')),
    [fn.toString()],
  );

/** True while Game and HUD are paused under an open pause menu. */
const isPaused = (page) =>
  page.evaluate(() => {
    const s = window.__GAME__.scene;
    return s.isPaused('Game') && s.isPaused('HUD') && s.isActive('Pause');
  });

/** Wait until the pause menu is open and past its input delay. */
async function waitPauseReady(page) {
  await waitForScene(page, 'Pause');
  await page.waitForFunction(() => window.__GAME__.scene.getScene('Pause').ready === true);
}

/** Wait until the pause menu has closed and Game runs again. */
async function waitResumed(page) {
  await page.waitForFunction(() => {
    const s = window.__GAME__.scene;
    return s.isActive('Game') && s.isActive('HUD') && !s.isActive('Pause');
  });
  await waitFrames(page, 2);
}

/**
 * Game clock, score and the first enemies' positions: everything that should hold still while paused.
 * The clock is a probe timer's elapsed time (see playing()): `time.now` follows the game loop even
 * while the scene is paused, but timers only advance when the scene updates.
 */
const snapshot = (page) =>
  inGame(page, (g) => ({
    clock: Math.round(g.__probe.getElapsed()),
    score: g.registry.get('score'),
    enemies: g.enemies
      .getChildren()
      .filter((e) => e.active)
      .slice(0, 6)
      .map((e) => [Math.round(e.x * 10), Math.round(e.y * 10)]),
  }));

const musicVolume = (page) =>
  page.evaluate(() => {
    const m = window.__GAME__.sound.getAll().find((s) => s.key.startsWith('music-') && s.isPlaying);
    return m ? m.volume : null;
  });

/** Make the page report itself hidden or visible, as a tab switch does, and fire visibilitychange. */
const setHidden = (page, hidden) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

/** Count every time the Pause scene is created from now on; read window.__pauseOpens. */
const countPauseOpens = (page) =>
  page.evaluate(() => {
    window.__pauseOpens = 0;
    window.__GAME__.scene.getScene('Pause').sys.events.on('create', () => window.__pauseOpens++);
  });

async function playing(page) {
  const problems = await openGame(page);
  await startGame(page);
  await godMode(page);
  await waitForSpawned(page);
  await inGame(page, (g) => (g.__probe = g.time.addEvent({ delay: 1e9 })));
  await waitFrames(page, 10);
  return problems;
}

test('P freezes everything and ducks the music; one press does not bounce; Esc resumes', async ({ page }) => {
  const problems = await playing(page);
  await expect.poll(() => musicVolume(page), { message: 'wave music at full volume' }).toBeCloseTo(0.35, 2);

  await page.keyboard.press('p');
  await waitForScene(page, 'Pause');
  const before = await snapshot(page);
  await waitFrames(page, 20);
  expect(await isPaused(page), 'one P press opens Pause and it stays open').toBe(true);
  expect(await snapshot(page), 'clock, score and enemies hold still').toEqual(before);
  await expect.poll(() => musicVolume(page), { message: 'music ducks' }).toBeCloseTo(0.35 * 0.25, 2);

  await waitPauseReady(page);
  await page.keyboard.press('Escape');
  await waitResumed(page);
  const after = await snapshot(page);
  expect(after.clock - before.clock, 'the clock picks up where it stopped').toBeLessThan(400);
  await waitFrames(page, 10);
  expect((await snapshot(page)).clock, 'the clock runs again').toBeGreaterThan(after.clock);
  await expect.poll(() => musicVolume(page), { message: 'music comes back' }).toBeCloseTo(0.35, 2);

  // Esc opens it too.
  await page.keyboard.press('Escape');
  await waitPauseReady(page);
  expect(await isPaused(page)).toBe(true);
  expectNoProblems(problems);
});

test('Esc during the input delay is ignored; after it, Esc resumes', async ({ page }) => {
  const problems = await playing(page);
  // Send Esc the moment the menu exists (right after its create), so the menu hears it on its next
  // frame, inside its 150 ms delay. With no delay this press would close it (checked by setting
  // PAUSE.inputDelay to 0, which fails this test).
  await inGame(page, (g, _, game) => {
    game.scene.getScene('Pause').sys.events.once('create', () =>
      setTimeout(() => {
        window.__earlyReady = game.scene.getScene('Pause').ready;
        for (const type of ['keydown', 'keyup']) {
          const e = new KeyboardEvent(type, { key: 'Escape', code: 'Escape' });
          Object.defineProperty(e, 'keyCode', { get: () => 27 });
          window.dispatchEvent(e);
        }
      }),
    );
    g.openPause();
  });
  await waitForScene(page, 'Pause');
  await waitPauseReady(page);
  await waitFrames(page, 4);
  expect(await page.evaluate(() => window.__earlyReady), 'Esc was sent inside the delay').toBe(false);
  expect(await isPaused(page), 'the early Esc did not close the menu').toBe(true);

  await page.keyboard.press('Escape');
  await waitResumed(page);
  expectNoProblems(problems);
});

test('menu by keyboard: the selection moves and QUIT TO TITLE returns to Title', async ({ page }) => {
  const problems = await playing(page);
  await page.keyboard.press('p');
  await waitPauseReady(page);
  expect(await pauseScene(page, (s) => s.selected), 'RESUME is selected first').toBe(0);
  expect(await pauseScene(page, (s) => s.prompt.text)).toBe('PRESS ESC TO RESUME');

  await page.keyboard.press('ArrowDown');
  await waitFrames(page, 2);
  expect(await pauseScene(page, (s) => s.selected)).toBe(1);
  await page.keyboard.press('ArrowUp');
  await waitFrames(page, 2);
  expect(await pauseScene(page, (s) => s.selected)).toBe(0);
  await page.keyboard.press('ArrowUp');
  await waitFrames(page, 2);
  expect(await pauseScene(page, (s) => s.selected), 'the selection wraps').toBe(1);

  await page.keyboard.press('Enter');
  await waitForScene(page, 'Title');
  const running = await page.evaluate(() => ['Game', 'HUD', 'Pause'].filter((k) => window.__GAME__.scene.isActive(k)));
  expect(running, 'Game, HUD and Pause are gone').toEqual([]);
  expectNoProblems(problems);
});

test('menu by gamepad: Start opens without bouncing, the d-pad moves, A and B resume', async ({ page }) => {
  const problems = await playing(page);
  await padConnect(page);

  // Hold Start through the menu's first frames: the press that paused must not also resume.
  await padButton(page, PAD.START, true);
  await waitForScene(page, 'Pause');
  await waitFrames(page, 6);
  await padButton(page, PAD.START, false);
  await waitPauseReady(page);
  await waitFrames(page, 4);
  expect(await isPaused(page), 'holding Start does not bounce').toBe(true);
  expect(await pauseScene(page, (s) => s.prompt.text)).toBe('PRESS START TO RESUME');

  await padPress(page, PAD.DOWN);
  expect(await pauseScene(page, (s) => s.selected)).toBe(1);
  await padPress(page, PAD.UP);
  expect(await pauseScene(page, (s) => s.selected)).toBe(0);
  await padPress(page, PAD.A);
  await waitResumed(page);

  await padPress(page, PAD.START);
  await waitPauseReady(page);
  await padPress(page, PAD.B);
  await waitResumed(page);

  await padPress(page, PAD.START);
  await waitPauseReady(page);
  await padPress(page, PAD.START);
  await waitResumed(page);
  expectNoProblems(problems);
});

test('touch: the HUD pause button pauses without steering; RESUME and QUIT can be tapped', async ({ page }) => {
  const problems = await playing(page);
  const x0 = await inGame(page, (g) => Math.round(g.player.sprite.x));
  const muted = await inGame(page, (g) => g.registry.get('muted'));

  await tap(page, ...PAUSE_BUTTON);
  await waitPauseReady(page);
  expect(await isPaused(page)).toBe(true);
  expect(await inGame(page, (g) => g.registry.get('muted')), 'the tap does not toggle mute').toBe(muted);
  expect(await pauseScene(page, (s) => s.prompt.text)).toBe('TAP RESUME');

  await tap(page, ...RESUME);
  await waitResumed(page);
  await waitFrames(page, 10);
  expect(await inGame(page, (g) => Math.round(g.player.sprite.x)), 'the ship did not steer to the tap').toBe(x0);
  expect(await inGame(page, (g) => g.controls.pointerX), 'no drag is left held').toBeNull();

  await tap(page, ...PAUSE_BUTTON);
  await waitPauseReady(page);
  await tap(page, ...QUIT);
  await waitForScene(page, 'Title');
  expectNoProblems(problems);
});

test('auto-pause: a hidden tab and a window blur open Pause, and it stays open on return', async ({ page }) => {
  const problems = await playing(page);

  await setHidden(page, true);
  await setHidden(page, false);
  await waitPauseReady(page);
  const before = await snapshot(page);
  await waitFrames(page, 15);
  expect(await isPaused(page), 'still paused after the tab is visible again').toBe(true);
  expect(await snapshot(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await waitResumed(page);

  // A drag that never gets its pointerup (the finger lifts while the window is unfocused).
  await inGame(page, (g) => (g.controls.pointerX = 100));
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await waitPauseReady(page);
  expect(await isPaused(page), 'a blur opens Pause').toBe(true);
  expect(await inGame(page, (g) => g.controls.pointerX), 'the lost drag is released').toBeNull();
  await page.keyboard.press('Escape');
  await waitResumed(page);
  expect(await inGame(page, (g) => g.controls.fire), 'nothing fires after resume').toBe(false);
  expectNoProblems(problems);
});

test('pausing during a hit-stop stays frozen after the hit-stop ends', async ({ page }) => {
  const problems = await playing(page);
  await waitFor(page, (g) => g.player.alive && !g.player.invulnerable);
  const frozen = await inGame(page, (g) => {
    const w = window;
    w.__god = false;
    g.hitPlayer(); // starts a 90 ms hit-stop
    w.__god = true;
    const wasFrozen = g.frozen;
    g.openPause();
    return wasFrozen;
  });
  expect(frozen, 'the hit-stop was running when Pause opened').toBe(true);

  await waitFor(page, (g) => !g.frozen); // its real-time timer has run out under the menu
  const before = await snapshot(page);
  await waitFrames(page, 15);
  expect(await isPaused(page)).toBe(true);
  expect(await snapshot(page), 'still frozen').toEqual(before);

  await waitPauseReady(page);
  await page.keyboard.press('Escape');
  await waitResumed(page);
  await waitFrames(page, 5);
  expect((await snapshot(page)).clock).toBeGreaterThan(before.clock);
  expectNoProblems(problems);
});

test('no pause once the last ship is lost, nor on the Game Over screen', async ({ page }) => {
  const problems = await playing(page);
  await countPauseOpens(page);
  await inGame(page, (g) => g.registry.set('lives', 1));

  await killPlayer(page);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await waitForScene(page, 'GameOver');

  await page.keyboard.press('p');
  await setHidden(page, true);
  await setHidden(page, false);
  await waitFrames(page, 10);
  expect(await page.evaluate(() => window.__pauseOpens), 'Pause never opened').toBe(0);
  expect(await page.evaluate(() => window.__GAME__.scene.isActive('GameOver'))).toBe(true);
  expectNoProblems(problems);
});
