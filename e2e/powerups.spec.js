// Carriers, capsules, spread levels and extra ships (was tools/tests/test-powerups.mjs, 18 checks).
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

/** Drop a capsule right on the ship and wait until it's collected. */
async function grab(page, kind) {
  await inGame(
    page,
    (g, kind) => {
      const s = g.player.sprite;
      g.powerUps.drop(kind, s.x, s.y - 30);
    },
    kind,
  );
  await waitFor(page, (g) => g.powerUps.capsules.countActive(true) === 0);
}

/** Fire one volley now (after clearing the screen) and return its bullets. */
const volley = (page) =>
  inGame(page, (g) => {
    const p = g.player;
    for (const b of p.bullets.getChildren()) if (b.active) p.killBullet(b);
    p.fire(g.time.now);
    return p.bullets
      .getChildren()
      .filter((b) => b.active)
      .map((b) => ({ x: Math.round(b.x), vx: Math.round(b.body.velocity.x) }));
  });

async function openPlaying(page, path = '/') {
  const problems = await openGame(page, path);
  await startGame(page);
  await godMode(page);
  return problems;
}

test('carriers: at most one per wave with a halo, ~40 % of waves, spread/1UP drops, halo goes with it', async ({
  page,
}) => {
  const problems = await openPlaying(page);
  const r0 = await inGame(page, (g, _a, game) => ({
    lives: g.registry.get('lives'),
    icons: game.scene.getScene('HUD').lifeIcons.filter((i) => i.visible).length,
  }));
  expect(r0, 'start with 4 ships (3 reserve icons)').toEqual({ lives: 4, icons: 3 });

  // A carrier is a chance per wave: force one onto wave 1 if it rolled none.
  await waitForSpawned(page);
  const c1 = await inGame(page, (g) => {
    const es = g.enemies.getChildren().filter((e) => e.active);
    const natural = es.filter((e) => e.carrier).length;
    if (!natural) g.powerUps.markCarrier(es[0]);
    return { natural, carriers: es.filter((e) => e.carrier).length, halos: g.powerUps.halos.size };
  });
  expect(c1.natural, 'at most 1 carrier per wave').toBeLessThanOrEqual(1);
  expect([c1.carriers, c1.halos], 'one carrier, with a halo').toEqual([1, 1]);

  // Carrier rate: 1000 simulated loop-1 wave starts (n = 1000 puts 0.33-0.47 about 5 sigma out).
  const rate = await inGame(page, (g) => {
    const pu = g.powerUps;
    const w = pu.waves;
    const saved = { pending: w.pending, carrierAt: pu.carrierAt, spawned: pu.spawned };
    let n = 0;
    w.pending = 40;
    for (let i = 0; i < 1000; i++) {
      pu.onWaveStart();
      n += pu.carrierAt.size;
    }
    Object.assign(w, { pending: saved.pending });
    Object.assign(pu, { carrierAt: saved.carrierAt, spawned: saved.spawned });
    return n / 1000;
  });
  expect(rate, 'about 40 % of loop-1 waves have a carrier').toBeGreaterThan(0.33);
  expect(rate).toBeLessThan(0.47);

  const kinds = await inGame(page, (g) => {
    const k = new Set();
    for (let i = 0; i < 400; i++) k.add(g.powerUps.rollKind());
    return [...k].sort();
  });
  expect(kinds, 'drops are only spread and 1UP').toEqual(['life', 'spread']);

  const dropped = await inGame(page, (g) => {
    let kind = null;
    g.events.once('powerup-dropped', (k) => (kind = k));
    g.killEnemy(g.enemies.getChildren().find((e) => e.active && e.carrier));
    return kind;
  });
  expect(['life', 'spread'], 'killing the carrier drops a capsule').toContain(dropped);
  await inGame(page, (g) => g.powerUps.capsules.clear(true, true));
  await waitFor(page, (g) => g.powerUps.halos.size === 0);
  expectNoProblems(problems);
});

test('spread levels 1-4, the HUD icon, +1000 at max, the 2-volley cap, and reset on death', async ({ page }) => {
  const problems = await openPlaying(page);
  const banner = () => page.evaluate(() => /** @type {any} */ (window).__GAME__.scene.getScene('HUD').banner.text);

  const shots = [];
  for (let lvl = 1; lvl <= 4; lvl++) {
    await grab(page, 'spread');
    if (lvl === 1) await expect.poll(banner, { message: 'banner says TWIN SHOT' }).toBe('TWIN SHOT');
    const v = await volley(page);
    shots.push(`${v.length}/${v.filter((b) => b.vx !== 0).length}`);
  }
  expect(shots.join(' '), 'levels fire 2, 3 (2 angled), 4 (2 angled), 5 (2 angled)').toBe('2/0 3/2 4/2 5/2');

  const hud = await page.evaluate(() => {
    const h = /** @type {any} */ (window).__GAME__.scene.getScene('HUD');
    return { icon: h.spreadIcon.visible, lvl: h.spreadLvl.text };
  });
  expect(hud, 'HUD shows the spread capsule and x4').toEqual({ icon: true, lvl: 'X4' });

  const s0 = await inGame(page, (g) => g.registry.get('score'));
  await grab(page, 'spread');
  expect((await inGame(page, (g) => g.registry.get('score'))) - s0, 'a spread capsule at max gives +1000').toBe(1000);

  const cap = await inGame(page, (g) => {
    const p = g.player;
    for (const b of p.bullets.getChildren()) if (b.active) p.killBullet(b);
    for (let i = 0; i < 5; i++) p.fire(g.time.now + i * 1000);
    return p.bullets.countActive(true);
  });
  expect(cap, 'still 2 volleys on screen at max spread (10 shots)').toBe(10);

  const lives = await inGame(page, (g) => g.registry.get('lives'));
  await killPlayer(page);
  const after = await inGame(
    page,
    (g, lives, game) => ({
      lost: lives - g.registry.get('lives'),
      spread: g.player.spread,
      pw: g.registry.get('pwrSpread'),
      icon: game.scene.getScene('HUD').spreadIcon.visible,
    }),
    lives,
  );
  expect(after, 'losing a ship resets the spread and the HUD icon').toEqual({ lost: 1, spread: 0, pw: 0, icon: false });
  expectNoProblems(problems);
});

test('1UP adds a ship; an extra ship every 10,000 points; at 6 ships a 1UP gives +2000', async ({ page }) => {
  const problems = await openPlaying(page);
  const l0 = await inGame(page, (g) => g.registry.get('lives'));
  await grab(page, 'life');
  expect(await inGame(page, (g) => g.registry.get('lives')), '1UP capsule adds a ship').toBe(l0 + 1);

  const th = await inGame(page, (g) => {
    const r = g.registry;
    r.set('lives', 3);
    g.addScore(g.nextExtraLife - r.get('score'));
    const a = r.get('lives');
    g.addScore(10000);
    return { a, b: r.get('lives'), next: g.nextExtraLife - r.get('score') };
  });
  expect(th, 'an extra ship every 10,000 points').toEqual({ a: 4, b: 5, next: 10000 });

  const full = await inGame(page, (g) => {
    const r = g.registry;
    r.set('lives', 6);
    const s = r.get('score');
    g.gainLife(2000);
    return { lives: r.get('lives'), bonus: r.get('score') - s };
  });
  expect(full, 'at 6 ships a 1UP gives +2000 instead').toEqual({ lives: 6, bonus: 2000 });
  expectNoProblems(problems);
});

test('a guaranteed 1UP appears after wave 5, before the Queen', async ({ page }) => {
  const problems = await openPlaying(page, '/?wave=5');
  await waitForWaveStart(page, 5);
  await clearWave(page);
  await waitFor(page, (g) => g.powerUps.capsules.getChildren().some((c) => c.active && c.kind === 'life'));
  expectNoProblems(problems);
});

test("the Queen's hull break (phase 2) drops a capsule below her", async ({ page }) => {
  const problems = await openPlaying(page, '/?wave=6');
  await waitFor(page, (g) => g.boss.vulnerable === true, undefined, { timeout: 30_000 });
  const brk = await inGame(page, (g) => {
    const b = g.boss;
    while (b.phase === 1 && b.hp > 0) b.hitCore();
    const caps = g.powerUps.capsules.getChildren().filter((c) => c.active);
    return { phase: b.phase, caps: caps.length, dy: caps.length ? Math.round(caps[0].y - b.sprite.y) : null };
  });
  expect(brk.phase).toBe(2);
  expect(brk.caps, 'one capsule drops').toBe(1);
  expect(brk.dy, 'below the Queen').toBeGreaterThan(60);
  expectNoProblems(problems);
});
