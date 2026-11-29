// The Hive Queen (was tools/tests/test-boss.mjs, 16 checks). Every test starts at her with ?wave=6.
import { expect, test } from '@playwright/test';
import { expectNoProblems, godMode, inGame, openGame, startGame, waitFor, waitForSpawned } from './support.js';

/** Open ?wave=6, start, god mode on, count boss events, and wait until she has settled. */
async function openBoss(page) {
  const problems = await openGame(page, '/?wave=6');
  await startGame(page);
  await godMode(page);
  await inGame(page, (g) => {
    const ev = { fired: { fan: 0, burst: 0 }, summoned: 0, maxSummoned: 0, maxY: 0, bonus: null };
    /** @type {any} */ (window).__ev = ev;
    g.events.on('boss-fired', (k) => ev.fired[k]++);
    g.events.on('boss-summon', (n) => (ev.summoned += n));
    g.events.on('bonus', (pts, label) => (ev.bonus = { pts, label }));
    g.events.on('postupdate', () => {
      ev.maxSummoned = Math.max(ev.maxSummoned, g.enemies.getChildren().filter((e) => e.active && e.summoned).length);
      if (g.boss.active) ev.maxY = Math.max(ev.maxY, g.boss.sprite.y);
    });
  });
  await waitFor(page, (g) => g.boss.mode === 'fight', undefined, { timeout: 30_000 });
  return problems;
}

const events = (page) => page.evaluate(() => /** @type {any} */ (window).__ev);

/**
 * Fire one real player bullet straight up at horizontal offset dx from the Queen's centre, wait
 * until it's gone, and return the HP lost and points scored meanwhile.
 */
async function shootAt(page, dx) {
  await waitFor(
    page,
    (g, dx) => {
      const s = g.boss.sprite;
      const b = g.player.bullets.get(s.x + dx, s.y + 130);
      if (!b) return false; // shot cap: try again next frame
      b.setActive(true).setVisible(true);
      b.body.enable = true;
      b.body.reset(s.x + dx, s.y + 130);
      b.setVelocityY(-1100);
      /** @type {any} */ (window).__shot = { b, hp: g.boss.hp, score: g.registry.get('score') };
      return true;
    },
    dx,
  );
  return waitFor(page, (g) => {
    const s = /** @type {any} */ (window).__shot;
    if (s.b.active) return false;
    return { hpLost: s.hp - g.boss.hp, scored: g.registry.get('score') - s.score };
  });
}

test('she arrives at stage 6 with 60 HP; armour blocks, the core takes hits', async ({ page }) => {
  test.slow();
  const problems = await openBoss(page);
  const s = await inGame(page, (g, _a, game) => ({
    stage: g.registry.get('stage'),
    max: g.registry.get('bossMax'),
    hp: g.registry.get('bossHp'),
    y: Math.round(g.boss.sprite.y),
    bar: game.scene.getScene('HUD').bossBar.visible,
  }));
  expect(s.stage, 'boss is stage 6').toBe(6);
  expect(s.y, 'she settles at her entry height').toBeGreaterThanOrEqual(285);
  expect(s.y).toBeLessThanOrEqual(315);
  expect([s.max, s.hp, s.bar], 'HP 60 and the HUD bar shown').toEqual([60, 60, true]);

  expect(await shootAt(page, 80), 'a shot on the armour is blocked').toEqual({ hpLost: 0, scored: 0 });
  expect(await shootAt(page, 0), 'a shot up the centre hits the core: -1 HP, +10').toEqual({ hpLost: 1, scored: 10 });

  // Realistic play: the ship tracks the Queen with a held touch (which also fires), leading her the way
  // the autopilot does (her speed x the shot's travel time), until 2 core hits land or 20 game seconds
  // pass. The old 3 s window assumed 60 fps; software WebGL with two games running can drop to 2 fps.
  await inGame(page, (g) => {
    const t = { hp0: g.boss.hp, until: g.time.now + 20_000, done: false, lastX: g.boss.sprite.x };
    /** @type {any} */ (window).__track = t;
    const track = (_time, delta) => {
      const bx = g.boss.sprite.x;
      const vx = delta > 0 ? ((bx - t.lastX) * 1000) / delta : 0;
      t.lastX = bx;
      if (g.time.now < t.until && t.hp0 - g.boss.hp < 2) {
        const travel = (g.player.sprite.y - (g.boss.sprite.y + 70)) / 1100;
        g.controls.pointerX = bx + vx * travel;
        return;
      }
      g.events.off('preupdate', track);
      g.controls.pointerX = null;
      t.done = true;
    };
    g.events.on('preupdate', track);
  });
  const hits = await waitFor(
    page,
    (g) => {
      const t = /** @type {any} */ (window).__track;
      return t.done && { hits: t.hp0 - g.boss.hp };
    },
    undefined,
    { timeout: 120_000 },
  );
  expect(hits.hits, 'tracking the Queen and firing lands core hits').toBeGreaterThanOrEqual(2);
  expectNoProblems(problems);
});

test('phase 1: sweeping fans and summoned drones (max 8), no bursts', async ({ page }) => {
  test.slow();
  const problems = await openBoss(page);
  await waitFor(
    page,
    () => {
      const ev = /** @type {any} */ (window).__ev;
      return ev.fired.fan >= 3 && ev.summoned > 0;
    },
    undefined,
    { timeout: 120_000 },
  );
  const ev = await events(page);
  expect(ev.fired.fan, 'phase 1 fires sweeping fans').toBeGreaterThanOrEqual(3);
  expect(ev.summoned, 'phase 1 summons diving drones').toBeGreaterThan(0);
  expect(ev.maxSummoned, 'at most 8 summoned drones').toBeLessThanOrEqual(8);
  expect(ev.fired.burst, 'no bursts in phase 1').toBe(0);
  expectNoProblems(problems);
});

test('phase 2 at 50 %: damaged texture, aimed bursts, a telegraphed dive and back', async ({ page }) => {
  test.slow();
  const problems = await openBoss(page);
  const p2 = await inGame(page, (g) => {
    const b = g.boss;
    b.hp = 31;
    b.hitCore();
    return { phase: b.phase, tex: b.sprite.texture.key };
  });
  expect(p2, 'phase 2 with the damaged texture').toEqual({ phase: 2, tex: 'boss-queen-damaged' });

  await page.evaluate(() => /** @type {any} */ (window.__ev.maxY = 0));
  await waitFor(page, (g) => g.boss.mode === 'warn', undefined, { timeout: 120_000 });
  await waitFor(page, () => /** @type {any} */ (window).__ev.maxY > 1000, undefined, { timeout: 30_000 });
  await waitFor(page, (g) => g.boss.mode === 'fight', undefined, { timeout: 30_000 });
  expect((await events(page)).fired.burst, 'phase 2 fires aimed bursts').toBeGreaterThanOrEqual(1);
  expectNoProblems(problems);
});

test('a boss shot costs a ship', async ({ page }) => {
  const problems = await openBoss(page);
  await godMode(page, false);
  await waitFor(page, (g) => g.player.canBeHit);
  const lives = await inGame(page, (g) => {
    const { x, y } = g.player.sprite;
    const b = g.boss.bullets.get(x, y - 150);
    b.setActive(true).setVisible(true);
    b.body.enable = true;
    b.body.reset(x, y - 150);
    b.setVelocity(0, 600);
    return g.registry.get('lives');
  });
  await waitFor(page, (g, n) => g.registry.get('lives') === n - 1, lives);
  expectNoProblems(problems);
});

test('defeat: +5000 QUEEN DESTROYED, bar hidden, summons cleared; loop 2 at stage 7 with a 75 HP Queen', async ({
  page,
}) => {
  test.slow();
  const problems = await openBoss(page);
  const before = await inGame(page, (g) => {
    const s = g.registry.get('score');
    g.boss.hp = 1;
    g.boss.hitCore();
    return s;
  });
  await waitFor(page, () => /** @type {any} */ (window).__ev.bonus !== null, undefined, { timeout: 30_000 });
  const d = await waitFor(
    page,
    (g, _a, game) =>
      g.boss.mode === 'off' && {
        bonus: /** @type {any} */ (window).__ev.bonus,
        bar: game.scene.getScene('HUD').bossBar.visible,
        summoned: g.enemies.getChildren().filter((e) => e.active && e.summoned).length,
        score: g.registry.get('score'),
      },
    undefined,
    { timeout: 30_000 },
  );
  expect(d.bonus, 'defeat bonus').toEqual({ pts: 5000, label: 'QUEEN DESTROYED' });
  expect(d.bar, 'boss bar hidden').toBe(false);
  expect(d.summoned, 'summons cleared').toBe(0);
  expect(d.score - before, 'bonus added to the score').toBeGreaterThanOrEqual(5010);

  await waitFor(page, (g) => g.registry.get('stage') === 7 && g.waves.running, undefined, { timeout: 30_000 });
  await waitForSpawned(page);
  const l = await inGame(page, (g) => ({ loop: g.registry.get('loop'), enemies: g.enemies.countActive(true) }));
  expect(l, 'loop 2 starts at wave 1 (stage 7)').toEqual({ loop: 2, enemies: 16 });

  // Skip to the loop-2 Queen: make this the last wave, then clear it.
  await inGame(page, (g) => {
    g.waves.waveIndex = g.waves.waves.length - 1;
    for (const e of g.enemies.getChildren().filter((e) => e.active)) g.killEnemy(e);
  });
  await waitFor(page, (g) => g.boss.mode === 'fight', undefined, { timeout: 30_000 });
  expect(await inGame(page, (g) => g.registry.get('bossMax')), 'loop 2 boss has 75 HP').toBe(75);
  expectNoProblems(problems);
});
