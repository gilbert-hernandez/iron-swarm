import { chromium } from "playwright-core";

const URL = "http://127.0.0.1:8765/index.html?wave=6";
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
const wait = (ms) => page.waitForTimeout(ms);
const results = [];
const check = (name, ok, info = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  (" + info + ")" : ""}`);
const G = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 16 }).then(() => true, () => false);

await page.goto(URL);
await until(() => window.__game?.scene.isActive("Title"));
await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("Game"));
await G(() => {
	const g = window.__game.scene.getScene("Game");
	window.__god = true;
	Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } });
	window.__ev = { fired: { fan: 0, burst: 0 }, summoned: 0, maxSummoned: 0, maxY: 0, bonus: null };
	g.events.on("boss-fired", (k) => window.__ev.fired[k]++);
	g.events.on("boss-summon", (n) => window.__ev.summoned += n);
	g.events.on("bonus", (pts, label) => window.__ev.bonus = { pts, label });
	g.events.on("postupdate", () => {
		window.__ev.maxSummoned = Math.max(window.__ev.maxSummoned, g.enemies.getChildren().filter((e) => e.active && e.summoned).length);
		if (g.boss.active) window.__ev.maxY = Math.max(window.__ev.maxY, g.boss.sprite.y);
	});
});

// 1) ?wave=6 goes straight to the boss; she flies in and settles.
const started = await until(() => window.__game.scene.getScene("Game").boss.mode === "fight", null, 10000);
const s1 = await G(() => { const g = window.__game.scene.getScene("Game"); return { stage: g.registry.get("stage"), max: g.registry.get("bossMax"), hp: g.registry.get("bossHp"), y: Math.round(g.boss.sprite.y), bar: window.__game.scene.getScene("HUD").bossBar.visible }; });
check("Boss appears after wave 5 (stage 6) and settles", started && s1.stage === 6 && s1.y >= 285 && s1.y <= 315, JSON.stringify(s1));
check("HP 60 and HUD bar shown", s1.max === 60 && s1.hp === 60 && s1.bar);
await page.screenshot({ path: `${OUT}/boss1.png` });

// Helper: fire one real player bullet at offset dx from the boss, from below.
const shootAt = (dx) => G((dx) => new Promise((res) => {
	const g = window.__game.scene.getScene("Game");
	const tryShoot = () => {
		const s = g.boss.sprite;
		const b = g.player.bullets.get(s.x + dx, s.y + 130);
		if (!b) return setTimeout(tryShoot, 30);
		b.setActive(true).setVisible(true); b.body.enable = true;
		b.body.reset(s.x + dx, s.y + 130); b.setVelocityY(-1100);
		window.__shot = b;
		const before = { hp: g.boss.hp, score: g.registry.get("score") };
		setTimeout(() => res({ hpLost: before.hp - g.boss.hp, scored: g.registry.get("score") - before.score, bulletGone: !b.active || b.y > s.y + 200 }), 400);
	};
	tryShoot();
}), dx);

// 2) Armour blocks; 3) core takes damage and scores 10.
const armour = await shootAt(80);
check("Shot on the armour is blocked, no damage", armour.hpLost === 0 && armour.scored === 0, JSON.stringify(armour));
const core = await shootAt(0);
check("Shot up the centre hits the core: -1 HP, +10", core.hpLost === 1 && core.scored === 10, JSON.stringify(core));

// 3b) Realistic play: the ship tracks the Queen and holds fire (touch drag) for 3 s.
const real = await G(() => new Promise((res) => {
	const g = window.__game.scene.getScene("Game");
	const hp0 = g.boss.hp;
	const track = () => { g.controls.pointerX = g.boss.sprite.x; };
	g.events.on("preupdate", track);
	setTimeout(() => { g.events.off("preupdate", track); g.controls.pointerX = null; res({ hits: hp0 - g.boss.hp }); }, 3000);
}));
check("Tracking the Queen and firing lands core hits", real.hits >= 2, `${real.hits} hits in 3 s`);

// 4) Phase 1 attacks over a few seconds.
await wait(9000);
let ev = await G(() => window.__ev);
check("Phase 1 fires sweeping fans", ev.fired.fan >= 3, `${ev.fired.fan} fans`);
check("Phase 1 summons diving drones (max 8)", ev.summoned > 0 && ev.maxSummoned <= 8, `summoned ${ev.summoned}, max alive ${ev.maxSummoned}`);
check("No bursts in phase 1", ev.fired.burst === 0);
await page.screenshot({ path: `${OUT}/boss-phase1.png` });

// 5) Drop to 50 % -> phase 2.
await G(() => { const b = window.__game.scene.getScene("Game").boss; while (b.hp > 31) { b.hp--; } b.hitCore(); });
const p2 = await G(() => { const b = window.__game.scene.getScene("Game").boss; return { phase: b.phase, tex: b.sprite.texture.key, hp: b.hp }; });
check("Phase 2 at 50 %: damaged texture", p2.phase === 2 && p2.tex === "boss-queen-damaged", JSON.stringify(p2));

// 6) Phase 2: aimed bursts, then a telegraphed dive at the player's row and back.
await G(() => { window.__ev.maxY = 0; });
const warned = await until(() => window.__game.scene.getScene("Game").boss.mode === "warn", null, 9000);
await wait(400);
await page.screenshot({ path: `${OUT}/boss-warn.png` });
const dove = await until(() => window.__ev.maxY > 1000, null, 4000);
await page.screenshot({ path: `${OUT}/boss-dive.png` });
const back = await until(() => window.__game.scene.getScene("Game").boss.mode === "fight", null, 5000);
ev = await G(() => window.__ev);
check("Phase 2 fires aimed bursts", ev.fired.burst >= 1, `${ev.fired.burst} bursts`);
check("Phase 2 dive: warning, dives to the player's row, climbs back", warned && dove && back, `maxY ${Math.round(ev.maxY)}`);

// 7) Boss shots hurt.
await G(() => window.__god = false);
const hurt = await G(() => new Promise((res) => {
	const g = window.__game.scene.getScene("Game");
	const lives = g.registry.get("lives");
	const b = g.boss.bullets.get(g.player.sprite.x, g.player.sprite.y - 150);
	b.setActive(true).setVisible(true); b.body.enable = true;
	b.body.reset(g.player.sprite.x, g.player.sprite.y - 150); b.setVelocity(0, 600);
	setTimeout(() => res({ before: lives, after: g.registry.get("lives") }), 600);
}));
check("Boss shot costs a ship", hurt.after === hurt.before - 1, JSON.stringify(hurt));
await G(() => window.__god = true);

// 8) Defeat: bonus, bar hidden, loop 2, wave 1 starts.
const scoreBefore = await G(() => window.__game.registry.get("score"));
await G(() => { const b = window.__game.scene.getScene("Game").boss; b.hp = 1; b.hitCore(); });
await wait(600);
await page.screenshot({ path: `${OUT}/boss-death.png` });
const defeated = await until(() => window.__ev.bonus !== null, null, 5000);
const d = await G(() => { const g = window.__game.scene.getScene("Game"); return { bonus: window.__ev.bonus, mode: g.boss.mode, bar: window.__game.scene.getScene("HUD").bossBar.visible, summoned: g.enemies.getChildren().filter((e) => e.active && e.summoned).length }; });
check("Defeat: +5000 QUEEN DESTROYED, bar hidden, summons cleared", defeated && d.bonus.pts === 5000 && d.bonus.label === "QUEEN DESTROYED" && d.mode === "off" && !d.bar && d.summoned === 0, JSON.stringify(d));
const scoreAfter = await G(() => window.__game.registry.get("score"));
check("Bonus added to the score", scoreAfter - scoreBefore >= 5010, `+${scoreAfter - scoreBefore}`);
const looped = await until(() => window.__game.registry.get("stage") === 7, null, 6000);
await wait(2500);
const l = await G(() => { const g = window.__game.scene.getScene("Game"); return { loop: g.registry.get("loop"), stage: g.registry.get("stage"), enemies: g.enemies.countActive() + g.waves.pending }; });
check("Loop 2 starts at wave 1 (stage 7)", looped && l.loop === 2 && l.enemies === 16, JSON.stringify(l));

// 9) Second boss has +25 % HP.
await G(() => { const g = window.__game.scene.getScene("Game"); g.waves.waveIndex = 4; for (const e of [...g.enemies.getChildren()]) if (e.active) g.killEnemy(e); g.waves.pending = 0; });
// Kill any stragglers still spawning.
await until(() => { const g = window.__game.scene.getScene("Game"); for (const e of [...g.enemies.getChildren()]) if (e.active) g.killEnemy(e); return g.boss.mode === "fight"; }, null, 15000);
check("Loop 2 boss has 75 HP", (await G(() => window.__game.registry.get("bossMax"))) === 75, `${await G(() => window.__game.registry.get("bossMax"))}`);

console.log(results.join("\n"));
console.log(errors.length ? "ERRORS/WARNINGS:\n" + errors.join("\n") : "No console errors or warnings");
await browser.close();
