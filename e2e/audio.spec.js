// Sound, music, mute, extra ships and hit-stop (was tools/tests/test-audio.mjs, 20 checks).
import { expect, test } from '@playwright/test';
import {
  dragTo,
  expectNoProblems,
  godMode,
  inGame,
  openGame,
  padConnect,
  padDisconnect,
  padPress,
  startGame,
  tap,
  waitFor,
  waitForScene,
  waitFrames,
} from './support.js';

const SFX = [
  'shoot',
  'enemy-shot',
  'boss-fan',
  'explode-s',
  'explode-m',
  'explode-l',
  'crack',
  'armour',
  'core-hit',
  'dive',
  'wave-start',
  'bonus',
  'extra-life',
  'boss-warning',
  'game-over',
  'confirm',
];
const MUSIC = ['music-title', 'music-waves', 'music-boss'];

/** Record every key passed to the global sound manager's play() from now on, in window.__keys. */
const spyOnSound = (page) =>
  page.evaluate(() => {
    const w = /** @type {any} */ (window);
    const sm = w.__GAME__.sound;
    w.__keys = [];
    if (sm.__spied) return;
    sm.__spied = true;
    const play = sm.play.bind(sm);
    sm.play = (key, cfg) => {
      w.__keys.push(key);
      return play(key, cfg);
    };
  });
const played = (page) => page.evaluate(() => /** @type {any} */ (window).__keys.slice());
const clearPlayed = (page) => page.evaluate(() => /** @type {any} */ (window.__keys.length = 0));
/** Wait until a sound key has been played. */
const waitPlayed = (page, key) =>
  page.waitForFunction((k) => /** @type {any} */ (window).__keys.includes(k), key, { timeout: 30_000 });
const musicPlaying = (page) =>
  page.evaluate(() =>
    /** @type {any} */ (window).__GAME__.sound
      .getAllPlaying()
      .map((s) => s.key)
      .filter((k) => k.startsWith('music-')),
  );
const muteState = (page) =>
  page.evaluate(() => ({
    muted: /** @type {any} */ (window).__GAME__.sound.mute,
    saved: localStorage.getItem('ironswarm.muted'),
  }));

test('Title: everything loads, title music plays; the speaker, M and pad Back toggle mute', async ({ page }) => {
  const problems = await openGame(page);
  const missing = await page.evaluate(
    (keys) => keys.filter((k) => !(/** @type {any} */ (window).__GAME__.cache.audio.exists(k))),
    [...SFX.map((r) => `sfx-${r}`), ...MUSIC],
  );
  expect(missing, 'all 16 SFX and 3 music tracks loaded').toEqual([]);

  await expect.poll(() => musicPlaying(page), { message: 'title music plays' }).toContain('music-title');

  // The speaker button sits in the top UI band, right side.
  await tap(page, 720 - 42, 40);
  expect(await muteState(page), 'speaker tap mutes and is saved').toEqual({ muted: true, saved: '1' });
  expect(await page.evaluate(() => /** @type {any} */ (window).__GAME__.scene.isActive('Title'))).toBe(true);

  await page.keyboard.press('m');
  await waitFrames(page, 2);
  expect(await muteState(page), 'M unmutes').toEqual({ muted: false, saved: '0' });

  await padConnect(page, 'Title');
  await padPress(page, 8);
  expect((await muteState(page)).muted, 'pad Back toggles mute').toBe(true);
  await padPress(page, 8);
  await padDisconnect(page);
  expectNoProblems(problems);
});

test('in play: confirm, wave music and jingle, shoot and kill sounds, extra ships, hit-stop', async ({ page }) => {
  const problems = await openGame(page);
  await spyOnSound(page);
  await startGame(page);
  await godMode(page);
  expect(await played(page), 'confirm sound on start').toContain('sfx-confirm');

  await waitPlayed(page, 'sfx-wave-start');
  await expect.poll(() => musicPlaying(page), { message: 'wave music replaces title music' }).toEqual(['music-waves']);

  // A touch that starts in the HUD band doesn't steer.
  await dragTo(page, [100, 40], [100, 45]);
  await waitFrames(page, 3);
  expect(await inGame(page, (g) => g.controls.pointerX), "touch in the HUD band doesn't steer").toBeNull();
  await page.mouse.up();

  await clearPlayed(page);
  await page.keyboard.down(' ');
  await waitPlayed(page, 'sfx-shoot');
  await page.keyboard.up(' ');

  await waitFor(page, (g) => g.enemies.countActive(true) > 0);
  const pop = await inGame(page, (g) => {
    const e = g.enemies.getChildren().find((x) => x.active && x.type === 'drone');
    e.state = 'entering'; // worth the diving value
    g.killEnemy(e);
    return g.children.list.some((o) => o.type === 'Text' && o.text === '100');
  });
  expect(pop, "'100' pop-up for a non-docked drone").toBe(true);
  expect(await played(page), 'explosion sound').toContain('sfx-explode-s');

  const xl = await inGame(page, (g) => {
    const r = g.registry;
    r.set('lives', 3);
    const l0 = r.get('lives');
    g.addScore(g.nextExtraLife - r.get('score'));
    const l1 = r.get('lives');
    g.addScore(10000);
    const l2 = r.get('lives');
    g.addScore(10000 * 4);
    return { l0, l1, l2, l3: r.get('lives'), next: g.nextExtraLife - r.get('score') };
  });
  expect(xl, 'extra ship every 10k, capped at 6').toEqual({ l0: 3, l1: 4, l2: 5, l3: 6, next: 10000 });
  expect(await played(page), 'extra-life sound').toContain('sfx-extra-life');

  // Hit-stop: a death freezes physics briefly, then play resumes.
  await waitFor(page, (g) => g.player.alive && !g.player.invulnerable);
  const during = await inGame(page, (g) => {
    const w = /** @type {any} */ (window);
    w.__god = false;
    g.hitPlayer();
    w.__god = true;
    return g.frozen && g.physics.world.isPaused;
  });
  expect(during, 'hit-stop freezes on death').toBe(true);
  await waitFor(page, (g) => !g.frozen && !g.physics.world.isPaused);
  expect(await played(page), 'player explosion sound').toContain('sfx-explode-m');
  expectNoProblems(problems);
});

test('boss: music and alarm, core hit, fan, death; then the game-over jingle stops the music', async ({ page }) => {
  test.slow();
  const problems = await openGame(page, '/?wave=6');
  await spyOnSound(page);
  await startGame(page);
  await godMode(page);
  await waitFor(page, (g) => g.boss.mode === 'fight', undefined, { timeout: 30_000 });
  await expect.poll(() => musicPlaying(page), { message: 'boss music' }).toEqual(['music-boss']);
  expect(await played(page), 'warning alarm').toContain('sfx-boss-warning');

  await inGame(page, (g) => g.boss.hitCore());
  expect(await played(page), 'core-hit sound').toContain('sfx-core-hit');
  await waitPlayed(page, 'sfx-boss-fan');

  await inGame(page, (g) => {
    g.boss.hp = 1;
    g.boss.hitCore();
  });
  await waitPlayed(page, 'sfx-explode-l');
  await waitPlayed(page, 'sfx-bonus');

  // Game Over: the jingle plays and the music fades out.
  await waitFor(page, (g) => g.player.alive && !g.player.invulnerable);
  await inGame(page, (g) => {
    /** @type {any} */ (window).__god = false;
    g.registry.set('lives', 1);
    g.hitPlayer();
  });
  await waitForScene(page, 'GameOver');
  await waitPlayed(page, 'sfx-game-over');
  await expect.poll(() => musicPlaying(page), { message: 'music stopped', timeout: 30_000 }).toEqual([]);
  expectNoProblems(problems);
});
