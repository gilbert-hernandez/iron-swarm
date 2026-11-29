// Autopilot for balance runs and gameplay recordings (IS-38, ported from tools/tests/bot.mjs).
// It drives the ship through the touch steering target (controls.pointerX, which also fires),
// picking each frame the safest x near a target: the Queen's core (with a little lead), else the
// lowest diver, else the nearest enemy. It also logs stage and boss timings and what killed the ship.
// Needs a dev build: it reaches the game through window.__GAME__.

/**
 * Install the autopilot and the run log on the current Game scene. Call after the game has started.
 * @param {import('@playwright/test').Page} page
 * @param {{ god?: boolean }} [options] god: the ship can't be hit (for recordings)
 */
export function installAutopilot(page, { god = false } = {}) {
  return page.evaluate((god) => {
    const w = /** @type {any} */ (window);
    const g = w.__GAME__.scene.getScene('Game');
    const now = () => performance.now();
    const log = (w.__log = { start: now(), stages: {}, deaths: [], boss: [], causes: [] });
    const stageRec = (s) => (log.stages[s] ??= { t0: (now() - log.start) / 1000, deaths: 0, t1: null });
    if (g.registry.get('stage') > 0) stageRec(g.registry.get('stage'));
    g.registry.events.on('changedata-stage', (_p, s) => {
      const prev = log.stages[s - 1];
      if (prev) prev.t1 = (now() - log.start) / 1000;
      stageRec(s);
    });
    g.registry.events.on('changedata-lives', (_p, v, prev) => {
      if (v < prev) {
        const s = g.registry.get('stage');
        stageRec(s).deaths++;
        log.deaths.push({ stage: s, t: Math.round((now() - log.start) / 100) / 10, boss: g.boss.active });
      }
    });
    g.events.on('boss-start', () => log.boss.push({ start: (now() - log.start) / 1000, end: null }));
    g.events.on('boss-defeated', () => {
      const b = log.boss[log.boss.length - 1];
      if (b) b.end = (now() - log.start) / 1000;
    });

    const P = g.player;
    if (god) {
      w.__god = true;
      Object.defineProperty(P, 'canBeHit', {
        configurable: true,
        get() {
          return !w.__god && this.alive && !this.invulnerable;
        },
      });
    }

    // Death cause: what was touching the ship when it died.
    const nearShip = (o, r) => Math.abs(o.x - P.sprite.x) < r && Math.abs(o.y - P.sprite.y) < r;
    let last = null;
    const kb = g.dives.killBullet.bind(g.dives);
    g.dives.killBullet = (b) => {
      if (nearShip(b, 60)) last = { by: 'shot', t: now() };
      kb(b);
    };
    const bkb = g.boss.killBullet.bind(g.boss);
    g.boss.killBullet = (b) => {
      if (nearShip(b, 60)) last = { by: 'boss-shot', t: now() };
      bkb(b);
    };
    const ke = g.killEnemy.bind(g);
    g.killEnemy = (e) => {
      if (nearShip(e, 90)) last = { by: `ram-${e.type}`, t: now() };
      ke(e);
    };
    const hit = g.hitPlayer.bind(g);
    g.hitPlayer = () => {
      if (P.canBeHit) {
        const bullet = [...g.dives.bullets.getChildren(), ...g.boss.bullets.getChildren()].find(
          (b) => b.active && nearShip(b, 50),
        );
        const diver = g.enemies.getChildren().find((e) => e.active && nearShip(e, 70));
        const recent = last && now() - last.t < 5 ? last.by : null;
        log.causes.push(recent ?? (bullet ? 'shot' : diver ? `ram-${diver.type}` : g.boss.active ? 'boss-body' : '?'));
      }
      hit();
    };

    let lastBossX = null;
    g.events.on('preupdate', () => {
      if (w.__autopilotOff) return;
      if (!P.alive) {
        g.controls.pointerX = null;
        return;
      }
      const px = P.sprite.x;
      const py = P.sprite.y;
      const threats = [];
      const addBullets = (grp) => {
        for (const b of grp.getChildren()) {
          if (!b.active || b.body.velocity.y <= 0) continue;
          const t = (py - b.y) / b.body.velocity.y;
          if (t > 0 && t < 0.9) threats.push({ x: b.x + b.body.velocity.x * t, r: 46, w: 1 - t });
        }
      };
      addBullets(g.dives.bullets);
      addBullets(g.boss.bullets);
      for (const e of g.enemies.getChildren()) {
        if (e.active && e.state === 'diving' && e.y > py - 420) threats.push({ x: e.x, r: 75, w: 1.2 });
      }
      if (g.boss.active && g.boss.sprite.y > 650) threats.push({ x: g.boss.sprite.x, r: 160, w: 2 });

      let target = px;
      if (g.boss.vulnerable) {
        const vx = (g.boss.sprite.x - (lastBossX ?? g.boss.sprite.x)) * 60;
        lastBossX = g.boss.sprite.x;
        target = g.boss.sprite.x + vx * 0.7;
      } else {
        const es = g.enemies.getChildren().filter((e) => e.active && e.y > 80);
        const divers = es.filter((e) => e.state === 'diving' && e.y < py - 250);
        const pool = divers.length ? divers : es;
        let best = null;
        for (const e of pool) if (!best || Math.abs(e.x - px) < Math.abs(best.x - px)) best = e;
        if (best) target = best.x;
      }

      let bestX = px;
      let bestCost = Infinity;
      for (let x = 60; x <= 660; x += 15) {
        let danger = 0;
        for (const t of threats) if (Math.abs(x - t.x) < t.r) danger += t.w * (1 - Math.abs(x - t.x) / t.r);
        // Can't teleport: also penalise distance from where the ship is now.
        const cost = danger * 1000 + Math.abs(x - target) * 0.6 + Math.abs(x - px) * 0.25;
        if (cost < bestCost) {
          bestCost = cost;
          bestX = x;
        }
      }
      g.controls.pointerX = bestX;
    });
  }, god);
}

/**
 * The run so far: whether it's over, the time, stage, loop, score, lives, boss state, per-stage
 * durations and deaths, boss fight durations, deaths and their causes.
 * @param {import('@playwright/test').Page} page
 */
export function readSummary(page) {
  return page.evaluate(() => {
    const w = /** @type {any} */ (window);
    const game = w.__GAME__;
    const g = game.scene.getScene('Game');
    const log = w.__log;
    return {
      over: game.scene.isActive('GameOver'),
      time: Math.round((performance.now() - log.start) / 1000),
      stage: g.registry.get('stage'),
      loop: g.registry.get('loop'),
      score: g.registry.get('score'),
      lives: g.registry.get('lives'),
      boss: `${g.registry.get('bossHp')}/${g.registry.get('bossMax')} phase ${g.boss.phase ?? '-'}`,
      stages: Object.fromEntries(
        Object.entries(log.stages).map(([k, v]) => [
          k,
          { secs: v.t1 ? Math.round(v.t1 - v.t0) : null, deaths: /** @type {any} */ (v).deaths },
        ]),
      ),
      bossFights: log.boss.map((b) => ({ secs: b.end ? Math.round(b.end - b.start) : null })),
      deaths: log.deaths,
      causes: log.causes,
    };
  });
}

/**
 * Exit with a message if the dev server isn't answering.
 * @param {string} url
 */
export async function requireDevServer(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch {
    console.error(`No dev server at ${url}. Start \`npm run dev\` first (or set URL=...).`);
    process.exit(1);
  }
}
