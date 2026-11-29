// IS-17: power-ups (carriers, capsules, spread levels, 1UP) and the new lives rules.
// Revised 2026-11-29: rapid fire and shield removed; carriers on only some waves.
// node test-powerups.mjs <outDir>   (run from a folder with playwright-core; serve the game on :8765)
import { chromium } from "playwright-core";

const BASE = "http://127.0.0.1:8765/index.html";
const OUT = process.argv[2] ?? ".";
const browser = await chromium.launch({
	executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true
});
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.type() + ": " + m.text()); });
await page.addInitScript(() => {
	let P;
	Object.defineProperty(window, "Phaser", {
		configurable: true, get: () => P,
		set: (v) => { const B = v.Game; v.Game = class extends B { constructor(c) { super(c); window.__game = this; } }; P = v; }
	});
});
const results = [];
const check = (name, ok, info = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  (" + info + ")" : ""}`);
const G = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 16 }).then(() => true, () => false);
const wait = (ms) => page.waitForTimeout(ms);

// Drops a capsule right on the ship and waits until it's collected.
const grab = async (kind) => {
	await G((kind) => {
		const g = window.__game.scene.getScene("Game"), s = g.player.sprite;
		g.powerUps.drop(kind, s.x, s.y - 30);
	}, kind);
	return until(() => window.__game.scene.getScene("Game").powerUps.capsules.countActive() === 0, null, 3000);
};
// Fires one volley right now and returns the active bullets.
const volley = () => G(() => {
	const g = window.__game.scene.getScene("Game"), p = g.player;
	for (const b of p.bullets.getChildren()) if (b.active) p.killBullet(b);
	p.fire(g.time.now);
	return p.bullets.getChildren().filter((b) => b.active).map((b) => ({ x: Math.round(b.x), vx: Math.round(b.body.velocity.x) }));
});

await page.goto(BASE);
await until(() => window.__game?.scene.isActive("Title"));
await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("HUD"));
// God mode for everything except the explicit hitPlayer() calls below.
await G(() => { const g = window.__game.scene.getScene("Game"); window.__god = true; Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } }); });

const r0 = await G(() => { const g = window.__game; return { lives: g.registry.get("lives"), icons: g.scene.getScene("HUD").lifeIcons.filter((i) => i.visible).length }; });
check("Start with 4 ships (3 reserve icons)", r0.lives === 4 && r0.icons === 3, JSON.stringify(r0));

// Carriers: force one onto wave 1 (it's a chance per wave), then check it.
await until(() => { const g = window.__game.scene.getScene("Game"); return g.waves.pending === 0 && g.enemies.countActive() > 0; });
const c1 = await G(() => {
	const g = window.__game.scene.getScene("Game"), es = g.enemies.getChildren().filter((e) => e.active);
	const natural = es.filter((e) => e.carrier).length;
	if (!natural) g.powerUps.markCarrier(es[0]);
	return { natural, carriers: es.filter((e) => e.carrier).length, halos: g.powerUps.halos.size };
});
check("At most 1 carrier per wave, with a halo", c1.natural <= 1 && c1.carriers === 1 && c1.halos === 1, JSON.stringify(c1));

// Carrier rate: simulate 1000 loop-1 waves.
const rate = await G(() => {
	const pu = window.__game.scene.getScene("Game").powerUps, w = pu.waves, saved = w.pending;
	let n = 0;
	w.pending = 40;
	for (let i = 0; i < 1000; i++) { pu.onWaveStart(); n += pu.carrierAt.size; }
	w.pending = saved;
	pu.carrierAt = new Set();
	return n / 1000;
});
check("About 40 % of loop-1 waves have a carrier", rate > 0.33 && rate < 0.47, rate.toFixed(2));

// Drop table: only spread and life.
const kinds = await G(() => { const pu = window.__game.scene.getScene("Game").powerUps, k = new Set(); for (let i = 0; i < 400; i++) k.add(pu.rollKind()); return [...k].sort().join(","); });
check("Drops are only spread and 1UP", kinds === "life,spread", kinds);

// Killing the carrier drops a capsule.
const dropped = await G(() => new Promise((res) => {
	const g = window.__game.scene.getScene("Game");
	g.events.once("powerup-dropped", (k) => res(k));
	g.killEnemy(g.enemies.getChildren().find((e) => e.active && e.carrier));
	setTimeout(() => res(null), 500);
}));
check("Killing the carrier drops a capsule", !!dropped, String(dropped));
await G(() => window.__game.scene.getScene("Game").powerUps.capsules.clear(true, true));
const haloGone = await until(() => window.__game.scene.getScene("Game").powerUps.halos.size === 0, null, 2000);
check("Halo is removed with its carrier", haloGone);

// Spread builds up one level per capsule.
const banner = () => G(() => window.__game.scene.getScene("HUD").banner.text);
const shots = [];
for (let lvl = 1; lvl <= 4; lvl++) {
	await grab("spread");
	await wait(120);
	const v = await volley();
	shots.push(`${v.length}/${v.filter((b) => b.vx !== 0).length}`);
	if (lvl === 1) check("Banner says TWIN SHOT", (await banner()) === "TWIN SHOT", await banner());
}
check("Spread levels fire 2, 3 (2 angled), 4 (2 angled), 5 (2 angled)", shots.join(" ") === "2/0 3/2 4/2 5/2", shots.join(" "));
const hud = await G(() => { const h = window.__game.scene.getScene("HUD"); return { icon: h.spreadIcon.visible, lvl: h.spreadLvl.text }; });
check("HUD shows the spread capsule and x4", hud.icon && hud.lvl === "X4", JSON.stringify(hud));
const s0 = await G(() => window.__game.registry.get("score"));
await grab("spread");
const s1 = await G(() => window.__game.registry.get("score"));
check("Spread capsule at max gives +1000 (MAX POWER)", s1 - s0 === 1000, `${s1 - s0}`);
const cap = await G(() => {
	const g = window.__game.scene.getScene("Game"), p = g.player;
	for (const b of p.bullets.getChildren()) if (b.active) p.killBullet(b);
	for (let i = 0; i < 5; i++) p.fire(g.time.now + i * 1000);
	return p.bullets.countActive(true);
});
check("Still 2 volleys on screen at max spread (10 shots)", cap === 10, String(cap));
await page.screenshot({ path: `${OUT}/powerups-armed.png` });

// Losing a ship resets the spread.
const dd = await G(() => {
	const g = window.__game.scene.getScene("Game"), p = g.player, before = g.registry.get("lives");
	window.__god = false;
	g.hitPlayer();
	window.__god = true;
	return { livesLost: before - g.registry.get("lives"), spread: p.spread, pw: g.registry.get("pwrSpread") };
});
check("Losing a ship resets the spread", dd.livesLost === 1 && dd.spread === 0 && dd.pw === 0, JSON.stringify(dd));
await until(() => window.__game.scene.getScene("Game").player.alive, null, 4000);

// Lives: 1UP capsule, the cap and the 10k thresholds.
const l0 = await G(() => window.__game.registry.get("lives"));
await grab("life");
const l1 = await G(() => window.__game.registry.get("lives"));
check("1UP capsule adds a ship", l1 === l0 + 1, `${l0}→${l1}`);
const th = await G(() => {
	const g = window.__game.scene.getScene("Game"), r = g.registry;
	r.set("lives", 3);
	const need = g.nextExtraLife - r.get("score");
	g.addScore(need);
	const a = r.get("lives");
	g.addScore(10000);
	return { a, b: r.get("lives"), next: g.nextExtraLife - r.get("score") };
});
check("Extra ship every 10,000 points", th.a === 4 && th.b === 5 && th.next === 10000, JSON.stringify(th));
const full = await G(() => {
	const g = window.__game.scene.getScene("Game"), r = g.registry;
	r.set("lives", 6);
	const s = r.get("score");
	g.gainLife(2000);
	return { lives: r.get("lives"), bonus: r.get("score") - s };
});
check("At 6 ships a 1UP gives +2000 instead", full.lives === 6 && full.bonus === 2000, JSON.stringify(full));

// Pre-boss 1UP: clear wave 5 and a life capsule appears.
await page.goto(BASE + "?wave=5");
await until(() => window.__game?.scene.isActive("Title"));
await page.keyboard.press("Enter");
await until(() => { const g = window.__game.scene.getScene("Game"); return g?.waves?.pending === 0 && g.enemies.countActive() > 0 && window.__game.registry.get("stage") === 5; });
await G(() => { const g = window.__game.scene.getScene("Game"); for (const e of [...g.enemies.getChildren()]) if (e.active) g.killEnemy(e); });
const pre = await until(() => window.__game.scene.getScene("Game").powerUps.capsules.getChildren().some((c) => c.active && c.kind === "life"), null, 4000);
check("Guaranteed 1UP appears after wave 5, before the Queen", pre);
await wait(900);
await page.screenshot({ path: `${OUT}/powerups-preboss.png` });

// The Queen's hull breaks (phase 2): she drops a capsule below her mouth.
await page.goto(BASE + "?wave=6");
await until(() => window.__game?.scene.isActive("Title"));
await page.keyboard.press("Enter");
await until(() => window.__game.scene.getScene("Game")?.boss?.vulnerable === true, null, 20000);
const brk = await G(() => {
	const g = window.__game.scene.getScene("Game"), b = g.boss;
	while (b.phase === 1 && b.hp > 0) b.hitCore();
	const caps = g.powerUps.capsules.getChildren().filter((c) => c.active);
	return { phase: b.phase, caps: caps.map((c) => c.kind), dy: caps.length ? Math.round(caps[0].y - b.sprite.y) : null };
});
check("Hull break (phase 2) drops a capsule below the Queen", brk.phase === 2 && brk.caps.length === 1 && brk.dy > 60, JSON.stringify(brk));
await wait(1200);
await page.screenshot({ path: `${OUT}/powerups-hullbreak.png` });

check("No console errors or warnings", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log(results.join("\n"));
await browser.close();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
