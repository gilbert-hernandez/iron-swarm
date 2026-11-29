// Keyboard, gamepad and touch through real browser input (was tools/tests/test-controls.mjs, 21 checks).
import { expect, test } from '@playwright/test';
import {
  countShots,
  dragTo,
  expectNoProblems,
  godMode,
  holdKey,
  inGame,
  loseAllShips,
  openGame,
  padAxis,
  padButton,
  padConnect,
  padPress,
  sceneTexts,
  shotCount,
  startGame,
  tap,
  waitFor,
  waitForConfirm,
  waitForScene,
  waitFrames,
} from './support.js';

// Standard Gamepad API indices.
const PAD = { A: 0, RB: 5, RT: 7, START: 9, LEFT: 14 };

const playerX = (page) => inGame(page, (g) => Math.round(g.player.sprite.x));
const titlePrompt = (page) => page.evaluate(() => window.__GAME__.scene.getScene('Title').prompt.text);
/** Wait until no player shot is on screen, so the shot cap can't hide a new volley. */
const shotsClear = (page) => waitFor(page, (g) => g.player.bullets.countActive(true) === 0);

test.describe('keyboard', () => {
  test('arrows move, Space fires, Enter starts; D and Z do nothing', async ({ page }) => {
    const problems = await openGame(page);
    expect(await titlePrompt(page)).toBe('PRESS SPACE TO START');

    await startGame(page);
    await godMode(page);
    await countShots(page);

    const x0 = await playerX(page);
    await holdKey(page, 'ArrowRight', 25);
    const x1 = await playerX(page);
    expect(x1, 'right arrow moves right').toBeGreaterThan(x0 + 50);

    await holdKey(page, 'ArrowLeft', 25);
    await waitFrames(page, 5);
    const x2 = await playerX(page);
    expect(x2, 'left arrow moves left').toBeLessThan(x1 - 50);

    await holdKey(page, 'd', 25);
    expect(Math.abs((await playerX(page)) - x2), 'D (WASD) does nothing').toBeLessThan(2);

    await holdKey(page, 'z', 25);
    expect(await shotCount(page), 'Z does not fire').toBe(0);

    await holdKey(page, ' ', 30);
    expect(await shotCount(page), 'Space fires').toBeGreaterThan(0);
    expectNoProblems(problems);
  });
});

test.describe('gamepad', () => {
  test('stick and d-pad move with a deadzone; A, RT and RB fire', async ({ page }) => {
    const problems = await openGame(page);
    await startGame(page);
    await godMode(page);
    await countShots(page);
    await padConnect(page);

    const x0 = await playerX(page);
    await padAxis(page, 0, 0.9);
    await waitFrames(page, 25);
    await padAxis(page, 0, 0);
    await waitFrames(page, 5);
    const x1 = await playerX(page);
    expect(x1, 'left stick moves right').toBeGreaterThan(x0 + 50);

    await padAxis(page, 0, 0.15);
    await waitFrames(page, 25);
    await padAxis(page, 0, 0);
    expect(Math.abs((await playerX(page)) - x1), 'stick drift inside the deadzone is ignored').toBeLessThan(2);

    await padButton(page, PAD.LEFT, true);
    await waitFrames(page, 25);
    await padButton(page, PAD.LEFT, false);
    expect(await playerX(page), 'd-pad left moves left').toBeLessThan(x1 - 50);

    for (const [index, name] of [
      [PAD.A, 'A'],
      [PAD.RT, 'RT'],
      [PAD.RB, 'RB'],
    ]) {
      await shotsClear(page);
      const before = await shotCount(page);
      await padButton(page, index, true);
      await waitFrames(page, 20);
      await padButton(page, index, false);
      expect(await shotCount(page), `pad ${name} fires`).toBeGreaterThan(before);
    }
    expect(await inGame(page, (g) => g.controls.lastDevice)).toBe('gamepad');
    expectNoProblems(problems);
  });

  test('Game Over prompt follows the pad, Start returns to Title, Title says PRESS A', async ({ page }) => {
    const problems = await openGame(page);
    await startGame(page);
    await padConnect(page);
    await padPress(page, PAD.A);
    await loseAllShips(page);

    const texts = await sceneTexts(page, 'GameOver');
    expect(
      texts.some((t) => /TO CONTINUE/.test(t)),
      texts.join(' | '),
    ).toBe(true);
    expect(texts).toContain('PRESS A TO CONTINUE');

    await waitForConfirm(page, 'GameOver');
    await padPress(page, PAD.START);
    await waitForScene(page, 'Title');
    await waitFrames(page, 5);
    expect(await titlePrompt(page)).toBe('PRESS A TO START');
    expectNoProblems(problems);
  });
});

test.describe('touch', () => {
  test('drag steers toward the finger and holding auto-fires', async ({ page }) => {
    const problems = await openGame(page);
    await startGame(page);
    await godMode(page);
    await countShots(page);

    await dragTo(page, [150, 1100], [600, 1100]);
    await waitFor(page, (g) => Math.abs(g.player.sprite.x - 600) < 30);
    await waitFrames(page, 10);
    const x = await playerX(page);
    await page.mouse.up();
    expect(Math.abs(x - 600), `drag steers toward the finger (x=${x})`).toBeLessThan(30);
    expect(await shotCount(page), 'holding auto-fires').toBeGreaterThan(0);
    expectNoProblems(problems);
  });

  test('a tap on Title starts the game', async ({ page }) => {
    const problems = await openGame(page);
    await tap(page, 360, 640);
    await waitForScene(page, 'Game');
    expect(await inGame(page, (g) => g.controls.lastDevice)).toBe('touch');
    expectNoProblems(problems);
  });
});
