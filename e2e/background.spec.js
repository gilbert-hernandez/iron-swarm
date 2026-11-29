// The IS-11 parallax background (was tools/tests/test-bg.mjs, 9 checks).
import { expect, test } from '@playwright/test';
import { expectNoProblems, openGame, startGame, waitFrames } from './support.js';

const KEYS = ['bg-nebula', 'bg-stars-far', 'bg-stars-near'];

/** The Starfield of a scene: textures loaded, fallback or not, and each layer's state. */
const layerState = (page, scene) =>
  page.evaluate(
    ([scene, keys]) => {
      const g = /** @type {any} */ (window).__GAME__;
      const st = g.scene.getScene(scene).stars;
      return {
        loaded: keys.every((k) => g.textures.exists(k)),
        fallback: !!st.fallback,
        layers: (st.layers ?? []).map((l) => ({
          key: l.sprite.texture.key,
          y: l.sprite.tilePositionY,
          d: l.sprite.depth,
          w: l.sprite.width,
          h: l.sprite.height,
          tileW: l.sprite.texture.getSourceImage().width,
        })),
      };
    },
    [scene, KEYS],
  );

test('Title and Game use the 3 parallax art layers, behind gameplay, scrolling down at whole pixels', async ({
  page,
}) => {
  const problems = await openGame(page);
  const a = await layerState(page, 'Title');
  expect(a.loaded, 'background textures loaded').toBe(true);
  expect(a.fallback, 'not the code-drawn fallback').toBe(false);
  expect(
    a.layers.map((l) => l.key),
    'Title uses the 3 art layers, nebula first',
  ).toEqual(KEYS);
  for (const l of a.layers) {
    expect([l.w, l.h], `${l.key} covers the screen`).toEqual([720, 1280]);
    expect(720 % l.tileW, `${l.key} tile width fits the screen`).toBe(0);
    expect(l.d, `${l.key} sits behind gameplay`).toBeLessThan(0);
  }
  expect(a.layers[0].d, 'nebula furthest back').toBeLessThan(a.layers[2].d);

  await waitFrames(page, 30);
  const b = await layerState(page, 'Title');
  const moved = b.layers.map((l, i) => a.layers[i].y - l.y);
  expect(
    moved.every((m) => m > 0),
    `every layer scrolls downward (${moved.join(', ')})`,
  ).toBe(true);
  expect(moved[2], 'parallax: near > far').toBeGreaterThan(moved[1]);
  expect(moved[1], 'parallax: far > nebula').toBeGreaterThan(moved[0]);
  expect(
    b.layers.every((l) => Number.isInteger(l.y)),
    'scroll snaps to whole pixels',
  ).toBe(true);

  await startGame(page);
  const c = await layerState(page, 'Game');
  expect([c.fallback, c.layers.length], 'Game uses the 3 art layers').toEqual([false, 3]);
  expectNoProblems(problems);
});
