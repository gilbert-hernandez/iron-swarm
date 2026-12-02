// High scores under Arcade Scores v1 (IS-46): saved at the end of a run (Game Over or QUIT TO TITLE),
// shown on Title, migrated from the old key, posted to a framing Arcade page, and skipped for debug runs.
// Each test has a fresh browser context, so localStorage starts empty.
import { expect, test } from '@playwright/test';
import {
  expectNoProblems,
  ignoreWindowBlur,
  inGame,
  loseAllShips,
  openGame,
  sceneTexts,
  startGame,
  waitForConfirm,
  waitForScene,
  waitFrames,
} from './support.js';

const KEY = 'arcade.scores.v1.iron-swarm';

/** The parsed Arcade Scores key, or null. */
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);

/** Set an exact score (and the live HI with it, as addScore would). */
const setScore = (page, score) =>
  inGame(
    page,
    (g, s) => {
      g.registry.set('score', s);
      if (s > g.registry.get('highScore')) g.registry.set('highScore', s);
    },
    score,
  );

/** Play a run to Game Over with an exact score. */
async function runTo(page, score) {
  await startGame(page);
  await setScore(page, score);
  await loseAllShips(page);
}

/** From Game Over, confirm back to Title. */
async function backToTitle(page) {
  await waitForConfirm(page, 'GameOver');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Title');
  await waitFrames(page);
}

test('a new best is saved at Game Over and shown on Title; a lower run is queued but not a best', async ({ page }) => {
  const problems = await openGame(page);
  expect(await stored(page), 'fresh profile').toBeNull();

  await runTo(page, 12340);
  expect(await sceneTexts(page, 'GameOver')).toContain('NEW HIGH SCORE!');
  let data = await stored(page);
  expect(data.best.default.score).toBe(12340);
  expect(data.pending).toHaveLength(1);
  const entry = data.pending[0];
  expect(entry).toMatchObject({ v: 1, game: 'iron-swarm', mode: 'default', score: 12340 });
  expect(entry.gameVersion).toMatch(/^\d+\.\d+\.\d+$/);
  expect(entry.timeMs).toBeGreaterThan(0);
  expect(Object.keys(entry.stats).sort()).toEqual(['kills', 'loop', 'stage']);
  expect(entry.stats.loop).toBe(1);
  expect(entry.stats.stage).toBeGreaterThanOrEqual(1);

  await backToTitle(page);
  expect(await sceneTexts(page, 'Title')).toContain('12340');

  await runTo(page, 500);
  expect(await sceneTexts(page, 'GameOver')).not.toContain('NEW HIGH SCORE!');
  data = await stored(page);
  expect(data.best.default.score, 'the best is unchanged').toBe(12340);
  expect(data.pending.map((e) => e.score)).toEqual([12340, 500]);
  expectNoProblems(problems);
});

test('QUIT TO TITLE records the run once', async ({ page }) => {
  const problems = await openGame(page);
  await startGame(page);
  await setScore(page, 3000);
  await page.keyboard.press('p');
  await waitForScene(page, 'Pause');
  await page.waitForFunction(() => window.__GAME__.scene.getScene('Pause').ready === true);
  await page.keyboard.press('ArrowDown');
  await waitFrames(page, 2);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Title');
  await waitFrames(page);

  const data = await stored(page);
  expect(data.best.default.score).toBe(3000);
  expect(data.pending.map((e) => e.score)).toEqual([3000]);
  expect(await sceneTexts(page, 'Title')).toContain('3000');
  expectNoProblems(problems);
});

test('an old ironswarm.highScore is migrated once, with nothing pending', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ironswarm.highScore', '25000'));
  const problems = await openGame(page);
  expect(await sceneTexts(page, 'Title')).toContain('25000');
  const data = await stored(page);
  expect(data.best.default).toMatchObject({ score: 25000, gameVersion: 'pre-0.4.0' });
  expect(data.pending).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('ironswarm.highScore')), 'old key kept').toBe('25000');
  expectNoProblems(problems);
});

test('framed by a same-origin page, the run is posted to the parent with its pending id', async ({ page }) => {
  await ignoreWindowBlur(page);
  /** @type {string[]} */
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.route('**/__frame.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!DOCTYPE html><html><body style="margin:0">
<script>window.__msgs = []; addEventListener('message', (e) => window.__msgs.push({ data: e.data, origin: e.origin }));</script>
<iframe id="game" src="/" width="540" height="960" style="border:0"></iframe></body></html>`,
    }),
  );
  await page.goto('/__frame.html');
  const frame = page.frameLocator('#game');
  await expect(frame.locator('canvas')).toBeVisible({ timeout: 60_000 });
  const game = page.frames().find((f) => f !== page.mainFrame());
  await game.waitForFunction(() => window.__GAME__?.scene.isActive('Title'), null, { timeout: 60_000 });

  // Start, set the score and lose the only ship, all inside the frame.
  await game.evaluate(() => window.__GAME__.scene.getScene('Title').scene.start('Game'));
  await game.waitForFunction(() => {
    const g = window.__GAME__.scene.getScene('Game');
    return g.sys.isActive() && g.player.alive && !g.player.invulnerable;
  });
  await game.evaluate(() => {
    const g = window.__GAME__.scene.getScene('Game');
    g.registry.set('score', 4321);
    g.registry.set('lives', 1);
    g.hitPlayer();
  });
  await game.waitForFunction(() => window.__GAME__.scene.isActive('GameOver'));

  const msgs = await page.evaluate(() => window.__msgs.filter((m) => m.data?.type === 'arcade:score'));
  expect(msgs).toHaveLength(1);
  expect(msgs[0].origin).toBe(new URL(page.url()).origin);
  expect(msgs[0].data).toMatchObject({ v: 1, game: 'iron-swarm', mode: 'default', score: 4321 });
  const pending = await game.evaluate((k) => JSON.parse(localStorage.getItem(k)).pending, KEY);
  expect(msgs[0].data.id).toBe(pending.at(-1).id);
  expectNoProblems(problems);
});

test('dev shortcuts: a ?wave=N run and a run with the K kill key are not recorded', async ({ page }) => {
  let problems = await openGame(page, '/?wave=6');
  await runTo(page, 9000);
  expect(await stored(page), '?wave=6 run').toBeNull();
  expect(await sceneTexts(page, 'GameOver')).not.toContain('NEW HIGH SCORE!');
  expectNoProblems(problems);

  problems = await openGame(page, '/');
  await startGame(page);
  await setScore(page, 9000);
  await page.waitForFunction(() => {
    const p = window.__GAME__.scene.getScene('Game').player;
    return p.alive && !p.invulnerable;
  });
  await page.keyboard.press('k');
  await loseAllShips(page);
  expect(await stored(page), 'K run').toBeNull();
  expectNoProblems(problems);
});

test('with storage blocked the game plays through and shows no NEW HIGH SCORE!', async ({ page }) => {
  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    Object.defineProperty(window, 'localStorage', { get: blocked, configurable: true });
  });
  const problems = await openGame(page);
  expect(await sceneTexts(page, 'Title')).toContain('0');
  await runTo(page, 700);
  expect(await sceneTexts(page, 'GameOver')).not.toContain('NEW HIGH SCORE!');
  expect(await sceneTexts(page, 'GameOver')).toContain('700');
  await backToTitle(page);
  expectNoProblems(problems);
});
