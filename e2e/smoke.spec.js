import { expect, test } from '@playwright/test';
import { clearWave, expectNoProblems, godMode, inGame, openGame, startGame, waitForWaveStart } from './support.js';

test('boots to Title, starts a game and clears wave 1', async ({ page }) => {
  const problems = await openGame(page);
  // Which software renderer ran (Mesa llvmpipe or the SwiftShader fallback; see e2e/launch.js).
  const renderer = await page.evaluate(() => {
    const gl = /** @type {any} */ (window).__GAME__.renderer.gl;
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'canvas';
  });
  test.info().annotations.push({ type: 'renderer', description: renderer });
  console.log(`WebGL renderer: ${renderer}`);
  await startGame(page);
  await godMode(page);
  await waitForWaveStart(page, 1);
  await clearWave(page);
  await waitForWaveStart(page, 2);
  expect(await inGame(page, (g) => g.registry.get('stage'))).toBe(2);
  expectNoProblems(problems);
});
