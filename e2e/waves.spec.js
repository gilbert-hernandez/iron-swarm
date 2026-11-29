// The 5 waves, scoring, the no-miss bonus, the boss hand-off and loop 2
// (was tools/tests/test-waves.mjs, 27 checks).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  clearWave,
  expectNoProblems,
  godMode,
  inGame,
  killPlayer,
  openGame,
  startGame,
  waitFor,
  waitForSpawned,
  waitForWaveStart,
} from './support.js';

const data = JSON.parse(readFileSync(new URL('../public/assets/data/waves.json', import.meta.url), 'utf8'));
/** Enemy count per type for each wave, from waves.json. */
const MIX = data.waves.map((w) => {
  const mix = { drone: 0, wasp: 0, beetle: 0 };
  for (const g of w.groups) mix[g.type] += g.count;
  return mix;
});

/**
 * Wait until the whole wave has docked and the formation breathes, and return a snapshot taken at
 * that moment (before any dive starts).
 */
const dockedSnapshot = (page) =>
  waitFor(
    page,
    (g) => {
      if (!g.waves.running || g.waves.pending > 0 || !g.formation.breathing) return false;
      const es = g.enemies.getChildren().filter((e) => e.active);
      const by = (k) => es.filter((e) => e.type === k).length;
      const xs = es.map((e) => e.x);
      const ys = es.map((e) => e.y);
      return {
        total: es.length,
        docked: es.filter((e) => e.state === 'docked').length,
        mix: { drone: by('drone'), wasp: by('wasp'), beetle: by('beetle') },
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minY: Math.min(...ys),
        breathing: g.formation.breathing,
      };
    },
    undefined,
    { timeout: 60_000 },
  );

/** Kill every active enemy and return the points they were worth at that moment. */
const killAll = (page) =>
  inGame(page, (g) => {
    let pts = 0;
    for (const e of g.enemies.getChildren().filter((e) => e.active)) {
      pts += e.points;
      g.killEnemy(e);
    }
    return pts;
  });

const score = (page) => inGame(page, (g) => g.registry.get('score'));

/** Docking, mix, on-screen and breathing checks for one wave (4 of the 27 checks per wave). */
function expectWave(snapshot, wave, mix) {
  expect(snapshot.docked, `wave ${wave} docks`).toBe(snapshot.total);
  expect(snapshot.mix, `wave ${wave} mix`).toEqual(mix);
  expect(snapshot.minX, `wave ${wave} stays on screen (left)`).toBeGreaterThanOrEqual(30);
  expect(snapshot.maxX, `wave ${wave} stays on screen (right)`).toBeLessThanOrEqual(690);
  expect(snapshot.minY, `wave ${wave} stays below the HUD`).toBeGreaterThanOrEqual(150);
  expect(snapshot.breathing, `wave ${wave} breathes once full`).toBe(true);
}

test('wave 1: entering kills score the diving value, it docks, and a clean clear pays +500', async ({ page }) => {
  test.slow();
  const problems = await openGame(page);
  await startGame(page);
  await godMode(page);
  await waitForWaveStart(page, 1);

  // Shoot an entering drone with a real player bullet fired from just below it (the ship's own aim
  // depends on where the wave happens to fly, which is luck at low frame rates). Each kill's state and
  // value are recorded as it happens.
  await inGame(page, (g) => {
    const kills = /** @type {any} */ (window.__kills = []);
    g.events.on('enemy-killed', (e) => kills.push({ state: e.state, type: e.type, pts: e.points }));
  });
  const kill = await waitFor(
    page,
    (g) => {
      const w = /** @type {any} */ (window);
      const hit = w.__kills.find((k) => k.state === 'entering' && k.type === 'drone');
      if (hit) return hit;
      if (w.__testShot?.active) return false; // still flying
      const e = g.enemies
        .getChildren()
        .find((e) => e.active && e.state === 'entering' && e.type === 'drone' && e.y > 160);
      if (!e) return false;
      const b = g.player.bullets.get(e.x, e.y + 60);
      if (!b) return false;
      b.setActive(true).setVisible(true);
      b.body.enable = true;
      b.body.reset(e.x, e.y + 60);
      b.setVelocityY(-1100);
      w.__testShot = b;
      return false;
    },
    undefined,
    { timeout: 60_000 },
  );
  expect(kill.pts, 'shooting an entering drone scores its diving value').toBe(100);

  const snap = await dockedSnapshot(page);
  const killedEarly = MIX[0].drone - snap.total;
  expect(killedEarly).toBeGreaterThan(0);
  expectWave(snap, 1, { ...MIX[0], drone: MIX[0].drone - killedEarly });

  const before = await score(page);
  const pts = await killAll(page);
  await waitFor(page, (g, s) => g.registry.get('score') >= s, before + pts + 500);
  expect((await score(page)) - before, 'wave 1 no-miss bonus +500').toBe(pts + 500);
  expectNoProblems(problems);
});

for (const wave of [2, 3, 4, 5]) {
  test(`wave ${wave} docks with the waves.json mix, on screen, breathing`, async ({ page }) => {
    test.slow(); // the bigger waves take close to a minute to fly in under software WebGL
    const problems = await openGame(page, `/?wave=${wave}`);
    await startGame(page);
    await godMode(page);
    await waitForWaveStart(page, wave);
    expectWave(await dockedSnapshot(page), wave, MIX[wave - 1]);

    if (wave === 3) {
      // A docked beetle survives the first hit and cracks, then dies on the second for 150.
      const b = await inGame(page, (g) => {
        const e = g.enemies.getChildren().find((e) => e.active && e.type === 'beetle');
        const before = g.registry.get('score');
        const first = e.hit();
        const tex1 = e.texture.key;
        const second = e.hit();
        g.killEnemy(e);
        return { first, tex1, second, gained: g.registry.get('score') - before };
      });
      expect(b.first, 'beetle survives the first hit').toBe(false);
      expect(b.tex1, 'beetle cracks').toBe('enemy-beetle-damaged');
      expect(b.second, 'beetle dies on the second hit').toBe(true);
      expect(b.gained, 'docked beetle scores 150').toBe(150);
    }
    expectNoProblems(problems);
  });
}

test('after wave 5 the Hive Queen appears at stage 6', async ({ page }) => {
  test.slow();
  const problems = await openGame(page, '/?wave=5');
  await startGame(page);
  await godMode(page);
  await waitForWaveStart(page, 5);
  await clearWave(page);
  await waitFor(page, (g) => g.registry.get('stage') === 6 && g.boss.mode === 'fight', undefined, { timeout: 30_000 });
  expectNoProblems(problems);
});

test('after the Queen it loops back to wave 1, and losing a ship skips the bonus', async ({ page }) => {
  const problems = await openGame(page, '/?wave=6');
  await startGame(page);
  await godMode(page);
  await waitFor(page, (g) => g.boss.mode === 'fight', undefined, { timeout: 30_000 });
  await inGame(page, (g) => {
    g.boss.hp = 1;
    g.boss.hitCore();
  });
  await waitFor(page, (g) => g.registry.get('stage') === 7 && g.waves.running, undefined, { timeout: 30_000 });
  expect(await inGame(page, (g) => g.registry.get('loop')), 'loop 2 after the boss').toBe(2);

  await killPlayer(page);
  await waitForSpawned(page);
  const before = await score(page);
  const pts = await killAll(page);
  // Wait until the wave is over (the next one is scheduled), then compare.
  await waitFor(page, (g) => !g.waves.running);
  expect((await score(page)) - before, 'no bonus after losing a ship').toBe(pts);
  expectNoProblems(problems);
});
