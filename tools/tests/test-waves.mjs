import { chromium } from "playwright-core";

const URL = "http://127.0.0.1:8765/index.html";
const OUT = process.argv[2] ?? ".";
const browser = await chromium.launch({
	executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	headless: true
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
await G(() => { const g = window.__game.scene.getScene("Game"); window.__god = true; Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } }); });

const state = () => G(() => {
	const g = window.__game.scene.getScene("Game");
	const es = g.enemies.getChildren().filter((e) => e.active);
	const by = (k) => es.filter((e) => e.type === k).length;
	// Bounds of the formation only: dives start DIVES.startDelay after docking, before the sample is taken.
	const fm = es.filter((e) => e.state === "docked");
	const xs = fm.map((e) => e.x), ys = fm.map((e) => e.y);
	return {
		stage: g.registry.get("stage"), loop: g.registry.get("loop"), score: g.registry.get("score"),
		total: es.length, drone: by("drone"), wasp: by("wasp"), beetle: by("beetle"),
		docked: es.filter((e) => e.state === "docked").length, pending: g.waves.pending,
		minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys),
		breathing: g.formation.breathing
	};
});

const expected = [
	{ drone: 16, wasp: 0, beetle: 0 }, { drone: 16, wasp: 8, beetle: 0 }, { drone: 20, wasp: 8, beetle: 2 },
	{ drone: 20, wasp: 12, beetle: 4 }, { drone: 20, wasp: 16, beetle: 4 }
];

// Wave 1: real shooting while it flies in.
await wait(2500);
await page.keyboard.down(" ");
await wait(3000);
await page.keyboard.up(" ");
const s1 = await state();
check("Shooting entering enemies scores the diving value", s1.score > 0 && s1.score % 50 === 0, `score ${s1.score}`);
const killedEarly = 16 - (s1.total + s1.pending);

for (let w = 0; w < 5; w++) {

	await page.waitForFunction((n) => window.__game.registry.get("stage") === n, w + 1, { timeout: 15000 });
	// Wait until the whole wave has docked.
	const ok = await page.waitForFunction(() => {
		const g = window.__game.scene.getScene("Game");
		const es = g.enemies.getChildren().filter((e) => e.active);
		return g.waves.pending === 0 && es.length > 0 && es.every((e) => e.state === "docked");
	}, null, { timeout: 25000 }).then(() => true, () => false);
	await wait(1500); // let it breathe
	const s = await state();
	const exp = expected[w];
	const expTotal = w === 0 ? 16 - killedEarly : exp.drone + exp.wasp + exp.beetle;
	check(`Wave ${w + 1} docks`, ok, `${s.docked}/${s.total} docked`);
	check(`Wave ${w + 1} mix`, w === 0 ? s.total === expTotal : (s.drone === exp.drone && s.wasp === exp.wasp && s.beetle === exp.beetle),
		`${s.drone}d ${s.wasp}w ${s.beetle}b`);
	check(`Wave ${w + 1} stays on screen`, s.minX >= 30 && s.maxX <= 690 && s.minY >= 150, `x ${Math.round(s.minX)}–${Math.round(s.maxX)}, y ${Math.round(s.minY)}–${Math.round(s.maxY)}`);
	check(`Wave ${w + 1} breathing once full`, s.breathing);
	await page.screenshot({ path: `${OUT}/wave${w + 1}.png` });

	if (w === 2) {
		// Beetle takes 2 hits, cracks on the first, scores formation value when docked.
		const b = await G(() => {
			const g = window.__game.scene.getScene("Game");
			const e = g.enemies.getChildren().find((e) => e.type === "beetle");
			const before = g.registry.get("score");
			const first = e.hit();
			const tex1 = e.texture.key;
			const second = e.hit();
			const pts = e.points;
			g.killEnemy(e);
			return { first, tex1, second, gained: g.registry.get("score") - before, pts };
		});
		check("Beetle survives the first hit and cracks", !b.first && b.tex1 === "enemy-beetle-damaged", b.tex1);
		check("Beetle dies on the second hit, docked value 150", b.second && b.gained === 150, `+${b.gained}`);
	}

	// Clear the wave.
	const before = (await state()).score;
	const killPts = await G(() => {
		const g = window.__game.scene.getScene("Game");
		let n = 0; for (const e of [...g.enemies.getChildren()]) if (e.active) { n += e.points; g.killEnemy(e); } return n;
	});
	await wait(300);
	const after = await state();
	if (w === 0) {
		check("Wave 1 no-miss bonus +500", after.score - before === killPts + 500, `+${after.score - before}`);
	}
	if (w === 1) {
		// Lose a ship during wave 3 to test that the bonus is skipped.
	}
}

await page.waitForFunction(() => window.__game.registry.get("stage") === 6, null, { timeout: 10000 });
const bossUp = await page.waitForFunction(() => window.__game.scene.getScene("Game").boss.mode === "fight", null, { timeout: 10000 }).then(() => true, () => false);
check("After wave 5 the Hive Queen appears (stage 6)", bossUp);
await G(() => { const b = window.__game.scene.getScene("Game").boss; b.hp = 1; b.hitCore(); });
await page.waitForFunction(() => window.__game.registry.get("stage") === 7, null, { timeout: 10000 });
const s6 = await state();
check("After the boss it loops back to wave 1, harder", s6.loop === 2, `stage ${s6.stage}, loop ${s6.loop}, speed ×${await G(() => window.__game.scene.getScene("Game").waves.speed / 440)}`);

// No-miss bonus skipped after losing a ship.
await G(() => { window.__god = false; window.__game.scene.getScene("Game").hitPlayer(); window.__god = true; });
await page.waitForFunction(() => {
	const g = window.__game.scene.getScene("Game");
	return g.waves.pending === 0 && g.enemies.countActive() > 0;
}, null, { timeout: 20000 });
const pre = (await state()).score;
const n = await G(() => {
	const g = window.__game.scene.getScene("Game");
	let n = 0; for (const e of [...g.enemies.getChildren()]) if (e.active) { n += e.points; g.killEnemy(e); }
	return n;
});
await wait(300);
check("No bonus after losing a ship", (await state()).score - pre === n, `+${(await state()).score - pre} vs kills ${n}`);

console.log(results.join("\n"));
console.log(errors.length ? "ERRORS/WARNINGS:\n" + errors.join("\n") : "No console errors or warnings");
await browser.close();
