// Dives, enemy fire, ramming and the dev kill key (was tools/tests/test-dives.mjs, 10 checks; its
// "Debug K key disabled" check moved to production.spec.js, since K works in dev builds since IS-36).
import { expect, test } from '@playwright/test';
import {
  clearPlayedSounds,
  expectNoProblems,
  godMode,
  inGame,
  openGame,
  playedSounds,
  startGame,
  waitFor,
  waitForScene,
  waitForSpawned,
  waitFrames,
} from './support.js';

/** Count dive events and track the largest number of divers and enemy shots, every frame. */
const instrument = (page) =>
  inGame(page, (g) => {
    const ev = { dive: 0, fired: 0, arrived: 0, maxDivers: 0, maxBullets: 0, divedBeforeArrive: false };
    /** @type {any} */ (window).__ev = ev;
    g.events.on('enemy-dive', () => {
      ev.dive++;
      if (!g.waves.arrived) ev.divedBeforeArrive = true;
    });
    g.events.on('enemy-fired', () => ev.fired++);
    g.events.on('wave-arrived', () => ev.arrived++);
    g.events.on('postupdate', () => {
      ev.maxDivers = Math.max(ev.maxDivers, g.dives.divers().length);
      ev.maxBullets = Math.max(ev.maxBullets, g.dives.bullets.countActive(true));
    });
  });
const events = (page) => page.evaluate(() => /** @type {any} */ (window).__ev);

test('wave 1 dives: only after docking, max 1 diver, aimed shots capped at 6, wrap and re-dock', async ({ page }) => {
  test.slow(); // over a minute under software WebGL
  const problems = await openGame(page);
  await startGame(page);
  await godMode(page);
  await instrument(page);

  await waitFor(page, () => /** @type {any} */ (window).__ev.arrived === 1, undefined, { timeout: 60_000 });
  expect((await events(page)).divedBeforeArrive, 'no dives before the wave has docked').toBe(false);

  // Speed the test up: raise the dive rate, keep wave 1's maxDivers.
  await inGame(page, (g) => (g.waves.wave.diveRate = 3));

  // Follow the first diver every frame: it leaves through the bottom, re-enters and docks again.
  await waitFor(page, (g) => {
    const d = g.dives.divers()[0];
    if (!d) return false;
    const log = { maxY: d.y, states: [d.state] };
    /** @type {any} */ (window).__track = log;
    g.events.on('postupdate', () => {
      if (!d.active) return;
      log.maxY = Math.max(log.maxY, d.y);
      if (log.states[log.states.length - 1] !== d.state) log.states.push(d.state);
    });
    return true;
  });
  const track = await waitFor(
    page,
    () => {
      const log = /** @type {any} */ (window).__track;
      return log.states.join(',') === 'diving,entering,docked' && log;
    },
    undefined,
    { timeout: 60_000 },
  );
  expect(track.maxY, 'diver goes off the bottom').toBeGreaterThan(1280);

  // Let a few more dives happen, then check the caps.
  await waitFor(page, () => /** @type {any} */ (window).__ev.fired >= 3, undefined, { timeout: 60_000 });
  const ev = await events(page);
  expect(ev.maxDivers, 'wave 1 never exceeds 1 diver').toBeLessThanOrEqual(1);
  expect(ev.fired, 'divers fire at the player').toBeGreaterThan(0);
  expect(ev.maxBullets, 'enemy shots capped at 6').toBeLessThanOrEqual(6);

  // A diving drone is worth its diving value.
  const pts = await waitFor(page, (g) => {
    const d = g.dives.divers().find((e) => e.type === 'drone');
    if (!d) return false;
    const before = g.registry.get('score');
    g.killEnemy(d);
    return { gained: g.registry.get('score') - before };
  });
  expect(pts.gained, 'diving drone kill scores 100').toBe(100);
  expectNoProblems(problems);
});

test('an enemy shot and a ram each cost a ship', async ({ page }) => {
  const problems = await openGame(page);
  await startGame(page);
  await waitForSpawned(page);

  // Enemy shot: fire one straight down at the ship from 200 px above.
  await waitFor(page, (g) => g.player.canBeHit);
  const livesBefore = await inGame(page, (g) => {
    const lives = g.registry.get('lives');
    const { x, y } = g.player.sprite;
    const b = g.dives.bullets.get(x, y - 200);
    b.setActive(true).setVisible(true);
    b.body.enable = true;
    b.body.reset(x, y - 200);
    b.setVelocity(0, 600);
    return lives;
  });
  await waitFor(page, (g, n) => g.registry.get('lives') === n - 1, livesBefore);

  // Ram: send an enemy on a dive straight through the ship.
  await waitFor(page, (g) => g.player.canBeHit, undefined, { timeout: 30_000 });
  const ram = await waitFor(page, (g) => {
    const d = g.enemies.getChildren().find((e) => e.active && e.state !== 'diving');
    if (!d) return false;
    g.dives.startDive(d);
    const V = d.path.points[0].constructor;
    const Spline = d.path.constructor;
    const { x, y } = g.player.sprite;
    d.path = new Spline([new V(x, y - 60), new V(x, y + 2000)]);
    d.pathLen = d.path.getLength();
    d.pathT = 0;
    d.setPosition(x, y - 60);
    /** @type {any} */ (window).__ram = d;
    return { lives: g.registry.get('lives') };
  });
  const after = await waitFor(
    page,
    (g, n) => {
      const d = /** @type {any} */ (window).__ram;
      return g.registry.get('lives') === n - 1 && { alive: d.active };
    },
    ram.lives,
  );
  expect(after.alive, 'ramming destroys the diver').toBe(false);
  expectNoProblems(problems);
});

test('enemies alone can end the game', async ({ page }) => {
  test.slow(); // over a minute under software WebGL
  const problems = await openGame(page);
  await startGame(page);
  await waitForSpawned(page);
  // A swarm that dives hard and often, without god mode.
  await inGame(page, (g) => {
    g.waves.wave.diveRate = 4;
    g.waves.wave.maxDivers = 4;
  });
  await waitForScene(page, 'GameOver', { timeout: 85_000 });
  expectNoProblems(problems);
});

test('K kills the ship in a dev build', async ({ page }) => {
  const problems = await openGame(page);
  await startGame(page);
  await waitFor(page, (g) => g.player.canBeHit);
  const lives = await inGame(page, (g) => g.registry.get('lives'));
  await clearPlayedSounds(page);

  await page.keyboard.press('k');
  await waitFor(page, (g, n) => g.registry.get('lives') === n - 1 && !g.player.alive, lives);
  expect(await playedSounds(page), 'player explosion sound').toContain('sfx/explode-m');
  // ...and the ship comes back.
  await waitFor(page, (g) => g.player.alive);

  // K while respawning (invulnerable) does nothing.
  await page.keyboard.press('k');
  await waitFrames(page, 5);
  expect(await inGame(page, (g) => g.registry.get('lives'))).toBe(lives - 1);
  expectNoProblems(problems);
});
