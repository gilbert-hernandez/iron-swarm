// Title, HUD and Game Over art and bitmap text (was tools/tests/test-hud.mjs, 12 checks).
import { expect, test } from '@playwright/test';
import { expectNoProblems, godMode, inGame, openGame, startGame, waitFor, waitForScene } from './support.js';

const HUD_KEYS = ['font-score', 'hud-life', 'hud-wave-badge', 'hud-boss-frame', 'hud-boss-fill', 'title-logo'];

test('Title: HUD art and font load, logo and bitmap prompt, attract loop both ways', async ({ page }) => {
  test.slow();
  const problems = await openGame(page);
  const t = await page.evaluate((keys) => {
    const g = /** @type {any} */ (window).__GAME__;
    const s = g.scene.getScene('Title');
    return {
      loaded: keys.every((k) => g.textures.exists(k)),
      font: g.cache.bitmapFont.exists('font-score'),
      logo: !!s.logo,
      prompt: `${s.prompt.type}:${s.prompt.text}`,
    };
  }, HUD_KEYS);
  expect([t.loaded, t.font], 'IS-14 textures loaded and bitmap font registered').toEqual([true, true]);
  expect(t.logo, 'Title shows the logo').toBe(true);
  expect(t.prompt, 'bitmap prompt').toBe('BitmapText:PRESS SPACE TO START');

  // The panel swaps every 6 s of game time, which can be over 30 s of wall time at 2 fps.
  const panel = (i) =>
    page.waitForFunction((i) => /** @type {any} */ (window).__GAME__.scene.getScene('Title').panelIndex === i, i, {
      timeout: 120_000,
    });
  await panel(1); // attract loop switches to the score table
  await panel(0); // ...and back to the high-score panel
  expectNoProblems(problems);
});

test('in play: STAGE 1 on the badge, reserve icons, stage label, registry updates, x2 bonus banner', async ({
  page,
}) => {
  const problems = await openGame(page);
  await startGame(page);
  await godMode(page);

  const h1 = await waitFor(page, (g, _a, game) => {
    const h = game.scene.getScene('HUD');
    if (!(h.badge?.alpha > 0 && h.banner.text === 'STAGE 1')) return false;
    return {
      icons: h.lifeIcons.filter((i) => i.visible).length,
      lives: game.registry.get('lives'),
      stage: h.stageText.text,
    };
  });
  expect(h1.icons, 'reserve ship icons = lives - 1').toBe(h1.lives - 1);
  expect(h1.stage, 'bottom stage label').toBe('STAGE 1');

  await inGame(page, (g) => {
    g.registry.set('score', 12340);
    g.registry.set('lives', 5);
  });
  const h2 = await waitFor(page, (_g, _a, game) => {
    const h = game.scene.getScene('HUD');
    const out = { score: h.scoreText.text, icons: h.lifeIcons.filter((i) => i.visible).length };
    return out.score === '12340' && out;
  });
  expect(h2, 'score text and life icons update from the registry').toEqual({ score: '12340', icons: 4 });

  await inGame(page, (g) => g.events.emit('bonus', 500, 'WAVE CLEAR'));
  const h3 = await waitFor(page, (_g, _a, game) => {
    const h = game.scene.getScene('HUD');
    return h.banner.text === 'WAVE CLEAR\n+500' && { scale: h.banner.scaleX, badge: h.badge.alpha };
  });
  expect(h3, 'bonus banner uses the font at x2 without the badge').toEqual({ scale: 2, badge: 0 });
  expectNoProblems(problems);
});

test('the boss bar is cropped to HP; Game Over shows score, HI and NEW HIGH SCORE in the font', async ({ page }) => {
  test.slow();
  const problems = await openGame(page, '/?wave=6');
  await startGame(page);
  await godMode(page);
  await waitFor(page, (g) => g.boss.mode === 'fight', undefined, { timeout: 30_000 });

  await inGame(page, (g) => g.registry.set('bossHp', g.registry.get('bossMax') / 2));
  const bar = await waitFor(page, (_g, _a, game) => {
    const h = game.scene.getScene('HUD');
    return h.bossFill.isCropped && { vis: h.bossBar.visible, crop: h.bossFill._crop.width, full: h.bossFillW };
  });
  expect(bar.vis, 'boss bar visible').toBe(true);
  expect(Math.abs(bar.crop - bar.full / 2), 'cropped to half HP (within 1 px)').toBeLessThanOrEqual(1);

  await page.evaluate(() => {
    const g = /** @type {any} */ (window).__GAME__;
    g.registry.set('score', 98765);
    g.registry.set('highScore', 98765);
    g.registry.set('newHigh', true);
    g.scene.getScene('Game').scene.launch('GameOver');
  });
  await waitForScene(page, 'GameOver');
  const texts = await page.evaluate(() =>
    /** @type {any} */ (window).__GAME__.scene
      .getScene('GameOver')
      .children.list.filter((c) => c.type === 'BitmapText')
      .map((c) => c.text),
  );
  expect(texts, 'GameOver shows score, high score and NEW HIGH SCORE in the font').toEqual(
    expect.arrayContaining(['GAME OVER', '98765', 'NEW HIGH SCORE!']),
  );
  expectNoProblems(problems);
});
