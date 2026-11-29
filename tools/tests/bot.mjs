// Autopilot for balance data. Usage: node bot.mjs <runId> <maxMinutes>
import { chromium } from "playwright-core";

const runId = process.argv[2] ?? "1";
const maxMin = Number(process.argv[3] ?? 6);
const browser = await chromium.launch({
	executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true,
	args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
	let P;
	Object.defineProperty(window, "Phaser", {
		configurable: true, get: () => P,
		set: (v) => { const B = v.Game; v.Game = class extends B { constructor(c) { super(c); window.__game = this; } }; P = v; }
	});
});
await page.goto("http://127.0.0.1:8765/index.html" + (process.argv[4] ?? ""));
await page.waitForFunction(() => window.__game?.scene.isActive("Title"), null, { timeout: 15000 });
await page.keyboard.press("Enter");
await page.waitForFunction(() => window.__game.scene.isActive("Game"));

await page.evaluate(() => {
	const g = window.__game.scene.getScene("Game");
	const log = window.__log = { start: performance.now(), stages: {}, deaths: [], boss: [], end: null };
	const stageRec = (s) => (log.stages[s] ??= { t0: (performance.now() - log.start) / 1000, deaths: 0, t1: null });
	g.registry.events.on("changedata-stage", (p, s) => {
		const prev = log.stages[s - 1]; if (prev) prev.t1 = (performance.now() - log.start) / 1000;
		stageRec(s);
	});
	g.registry.events.on("changedata-lives", (p, v, prev) => {
		if (v < prev) {
			const s = g.registry.get("stage"); stageRec(s).deaths++;
			log.deaths.push({ stage: s, t: Math.round((performance.now() - log.start) / 100) / 10, boss: g.boss.active });
		}
	});
	g.events.on("boss-start", () => log.boss.push({ start: (performance.now() - log.start) / 1000 }));
	g.events.on("boss-defeated", () => { const b = log.boss[log.boss.length - 1]; b.end = (performance.now() - log.start) / 1000; });

	// Steering: each frame, pick the safest x near a target and set the touch steer (which also fires).
	const P = g.player;
	const nearShip = (o, r) => Math.abs(o.x - P.sprite.x) < r && Math.abs(o.y - P.sprite.y) < r;
	const kb = g.dives.killBullet.bind(g.dives);
	g.dives.killBullet = (b) => { if (nearShip(b, 60)) window.__last = { by: "shot", t: performance.now() }; kb(b); };
	const bkb = g.boss.killBullet.bind(g.boss);
	g.boss.killBullet = (b) => { if (nearShip(b, 60)) window.__last = { by: "boss-shot", t: performance.now() }; bkb(b); };
	const ke = g.killEnemy.bind(g);
	g.killEnemy = (e) => { if (nearShip(e, 90)) window.__last = { by: "ram-" + e.type, t: performance.now() }; ke(e); };
	// Death cause: what was touching the ship when it died.
	const origHit = g.hitPlayer.bind(g);
	g.hitPlayer = () => {
		if (P.canBeHit) {
			const px = P.sprite.x, py = P.sprite.y;
			const near = (o, r) => Math.abs(o.x - px) < r && Math.abs(o.y - py) < r;
			const bullet = [...g.dives.bullets.getChildren(), ...g.boss.bullets.getChildren()].find((b) => b.active && near(b, 50));
			const diver = g.enemies.getChildren().find((e) => e.active && near(e, 70));
			const recent = window.__last && performance.now() - window.__last.t < 5 ? window.__last.by : null;
			const by = recent ?? (bullet ? "shot" : diver ? "ram-" + diver.type : (g.boss.active ? "boss-body" : "?"));
			(window.__causes ??= []).push(by);
		}
		origHit();
	};
	g.events.on("preupdate", () => {
		if (!P.alive) { g.controls.pointerX = null; return; }
		const px = P.sprite.x, py = P.sprite.y;
		const threats = [];
		const addBullets = (grp) => {
			for (const b of grp.getChildren()) {
				if (!b.active || b.body.velocity.y <= 0) continue;
				const t = (py - b.y) / b.body.velocity.y;
				if (t > 0 && t < 0.9) threats.push({ x: b.x + b.body.velocity.x * t, r: 46, w: 1 - t });
			}
		};
		addBullets(g.dives.bullets); addBullets(g.boss.bullets);
		for (const e of g.enemies.getChildren()) {
			if (e.active && e.state === "diving" && e.y > py - 420) threats.push({ x: e.x, r: 75, w: 1.2 });
		}
		if (g.boss.active && g.boss.sprite.y > 650) threats.push({ x: g.boss.sprite.x, r: 160, w: 2 });

		// Target: the Queen's core (with a little lead), else the lowest diver, else the nearest enemy.
		let target = px;
		if (g.boss.vulnerable) {
			const vx = (g.boss.sprite.x - (g.__lastBossX ?? g.boss.sprite.x)) * 60;
			g.__lastBossX = g.boss.sprite.x;
			target = g.boss.sprite.x + vx * 0.7;
		} else {
			const es = g.enemies.getChildren().filter((e) => e.active && e.y > 80);
			const divers = es.filter((e) => e.state === "diving" && e.y < py - 250);
			const pool = divers.length ? divers : es;
			let best = null;
			for (const e of pool) if (!best || Math.abs(e.x - px) < Math.abs(best.x - px)) best = e;
			if (best) target = best.x;
		}

		let bestX = px, bestCost = Infinity;
		for (let x = 60; x <= 660; x += 15) {
			let danger = 0;
			for (const t of threats) if (Math.abs(x - t.x) < t.r) danger += t.w * (1 - Math.abs(x - t.x) / t.r);
			// Can't teleport: also penalise threats between here and there.
			const cost = danger * 1000 + Math.abs(x - target) * 0.6 + Math.abs(x - px) * 0.25;
			if (cost < bestCost) { bestCost = cost; bestX = x; }
		}
		g.controls.pointerX = bestX;
	});
});

const deadline = Date.now() + maxMin * 60000;
while (Date.now() < deadline) {
	if (await page.evaluate(() => window.__game.scene.isActive("GameOver"))) break;
	await page.waitForTimeout(2000);
}
const out = await page.evaluate(() => {
	const g = window.__game.scene.getScene("Game"), log = window.__log;
	return {
		over: window.__game.scene.isActive("GameOver"), time: Math.round((performance.now() - log.start) / 1000),
		stage: g.registry.get("stage"), loop: g.registry.get("loop"), score: g.registry.get("score"), lives: g.registry.get("lives"), bossHp: g.registry.get("bossHp") + "/" + g.registry.get("bossMax"), bossPhase: g.boss.phase,
		stages: Object.fromEntries(Object.entries(log.stages).map(([k, v]) => [k, { dur: v.t1 ? Math.round(v.t1 - v.t0) : null, deaths: v.deaths }])),
		boss: log.boss.map((b) => ({ dur: b.end ? Math.round(b.end - b.start) : null })),
		deaths: log.deaths, causes: window.__causes
	};
});
console.log(`RUN ${runId}: ` + JSON.stringify(out));
if (errors.length) console.log("ERRORS: " + errors.join(" | "));
await browser.close();
