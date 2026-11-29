import { chromium } from "playwright-core";

const URL = "http://127.0.0.1:8765/index.html";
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

await page.goto(URL);
await page.waitForFunction(() => window.__game?.scene.isActive("Title"), null, { timeout: 15000 });
await page.keyboard.press("Enter");
await page.waitForFunction(() => window.__game.scene.isActive("Game"));

// Instrument: a god-mode toggle and event counters.
await G(() => {
	const g = window.__game.scene.getScene("Game");
	window.__god = true;
	Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } });
	window.__ev = { dive: 0, fired: 0, arrived: 0, maxDivers: 0, maxBullets: 0, divedBeforeArrive: false };
	g.events.on("enemy-dive", () => { window.__ev.dive++; if (!g.waves.arrived) window.__ev.divedBeforeArrive = true; });
	g.events.on("enemy-fired", () => window.__ev.fired++);
	g.events.on("wave-arrived", () => window.__ev.arrived++);
	g.events.on("postupdate", () => {
		window.__ev.maxDivers = Math.max(window.__ev.maxDivers, g.dives.divers().length);
		window.__ev.maxBullets = Math.max(window.__ev.maxBullets, g.dives.bullets.countActive());
	});
});

// 1) No dives while entering; dives after arrival (wave 1: 0.15/s, max 1).
await page.waitForFunction(() => window.__ev.arrived === 1, null, { timeout: 30000 });
check("No dives before the wave has docked", !(await G(() => window.__ev.divedBeforeArrive)));
// Speed up the test: raise the rate, keep maxDivers.
await G(() => { window.__game.scene.getScene("Game").waves.wave.diveRate = 3; });
await page.waitForFunction(() => window.__ev.dive >= 1, null, { timeout: 10000 });
await wait(700);
await page.screenshot({ path: `${OUT}/dive1.png` });

// 2) Follow one diver: goes below the screen, wraps, returns to its slot.
const tracked = await page.waitForFunction(() => {
	const d = window.__game.scene.getScene("Game").dives.divers()[0];
	if (!d) return false;
	window.__tracked = d; window.__trackLog = { maxY: d.y, states: [d.state] };
	return true;
}, null, { timeout: 10000 }).then(() => true, () => false);
await page.waitForFunction(() => {
	const d = window.__tracked, L = window.__trackLog;
	if (!d.active) return true;
	L.maxY = Math.max(L.maxY, d.y);
	if (L.states[L.states.length - 1] !== d.state) L.states.push(d.state);
	return L.states.join(",") === "diving,entering,docked";
}, null, { timeout: 20000, polling: 16 }).catch(() => {});
const log = await G(() => window.__trackLog);
check("Diver dives off the bottom, wraps and re-docks", tracked && log.maxY > 1280 && log.states.join(",") === "diving,entering,docked",
	`maxY ${Math.round(log.maxY)}, states ${log.states.join("→")}`);

// 3) Max divers respected and shots fired (wave 1 max 1 diver).
await wait(4000);
const ev = await G(() => window.__ev);
check("Wave 1 never exceeds 1 diver", ev.maxDivers <= 1, `max ${ev.maxDivers}`);
check("Divers fire at the player", ev.fired > 0, `${ev.fired} shots`);
check("Enemy shots capped at 6", ev.maxBullets <= 6, `max ${ev.maxBullets}`);

// 4) Killing a diver scores its diving value.
const pts = await page.waitForFunction(() => {
	const g = window.__game.scene.getScene("Game");
	const d = g.dives.divers().find((e) => e.type === "drone");
	if (!d) return false;
	const before = g.registry.get("score");
	g.killEnemy(d);
	return g.registry.get("score") - before;
}, null, { timeout: 10000 }).then((h) => h.jsonValue(), () => -1);
check("Diving drone kill scores 100", pts === 100, `+${pts}`);

// 5) Enemy bullet hits the player -> life lost; ramming kills both.
await G(() => window.__god = false);
const shot = await page.waitForFunction(() => {
	const g = window.__game.scene.getScene("Game");
	if (!g.player.canBeHit) return false;
	const lives = g.registry.get("lives");
	const b = g.dives.bullets.get(g.player.sprite.x, g.player.sprite.y - 200);
	if (!b) return false;
	b.setActive(true).setVisible(true); b.body.enable = true;
	b.body.reset(g.player.sprite.x, g.player.sprite.y - 200); b.setVelocity(0, 600);
	window.__livesBefore = lives;
	return true;
}, null, { timeout: 10000 }).then(() => true, () => false);
await wait(800);
check("Enemy shot kills the player", shot && (await G(() => window.__game.registry.get("lives"))) === (await G(() => window.__livesBefore)) - 1,
	`lives ${await G(() => window.__livesBefore)} → ${await G(() => window.__game.registry.get("lives"))}`);

await page.waitForFunction(() => window.__game.scene.getScene("Game").player.canBeHit, null, { timeout: 8000 });
const ram = await page.waitForFunction(() => {
	const g = window.__game.scene.getScene("Game");
	const d = g.dives.divers()[0] ?? g.enemies.getChildren().find((e) => e.active && e.state === "docked");
	if (!d) return false;
	if (d.state === "docked") g.dives.startDive(d);
	window.__ram = { enemy: d, lives: g.registry.get("lives"), score: g.registry.get("score") };
	// Park the diver right on the ship: freeze its path progress there.
	d.pathT = 0.999; d.path = new Phaser.Curves.Spline([new Phaser.Math.Vector2(g.player.sprite.x, g.player.sprite.y - 40), new Phaser.Math.Vector2(g.player.sprite.x, g.player.sprite.y + 2000)]);
	d.pathLen = d.path.getLength(); d.pathT = 0;
	return true;
}, null, { timeout: 10000 }).then(() => true, () => false);
await wait(400);
const ramRes = await G(() => ({ alive: window.__ram.enemy.active, lives: window.__game.registry.get("lives"), before: window.__ram.lives }));
check("Ramming destroys the diver and costs a ship", ram && !ramRes.alive && ramRes.lives === ramRes.before - 1, JSON.stringify(ramRes));

// 6) Without god mode and a high dive rate, the swarm can end the game.
await G(() => { const g = window.__game.scene.getScene("Game"); g.waves.wave.diveRate = 4; g.waves.wave.maxDivers = 4; });
const over = await page.waitForFunction(() => window.__game.scene.isActive("GameOver"), null, { timeout: 60000 }).then(() => true, () => false);
await page.screenshot({ path: `${OUT}/dive-gameover.png` });
check("Enemies can end the game (no debug key needed)", over);

// 7) K is off.
check("Debug K key disabled", !(await G(() => window.__game.scene.getScene("Game").input.keyboard.listenerCount("keydown-K"))));

console.log(results.join("\n"));
console.log(errors.length ? "ERRORS/WARNINGS:\n" + errors.join("\n") : "No console errors or warnings");
await browser.close();
