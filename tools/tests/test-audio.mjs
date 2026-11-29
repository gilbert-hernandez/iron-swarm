import { chromium } from "playwright-core";

const BASE = "http://127.0.0.1:8765/index.html";
const OUT = process.argv[2] ?? ".";
const browser = await chromium.launch({
	executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true,
	args: ["--autoplay-policy=no-user-gesture-required"]
});
const ctx = await browser.newContext({ viewport: { width: 540, height: 960 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.type() + ": " + m.text()); });
await page.addInitScript(() => {
	localStorage.removeItem("ironswarm.muted");
	let P;
	Object.defineProperty(window, "Phaser", {
		configurable: true, get: () => P,
		set: (v) => { const B = v.Game; v.Game = class extends B { constructor(c) { super(c); window.__game = this; window.__played = []; } }; P = v; }
	});
	// Fake pad for the Back button.
	const pad = { id: "Fake", index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0],
		buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
	window.__padOn = false;
	navigator.getGamepads = () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]);
	window.__setBtn = (i, d) => { pad.buttons[i] = { pressed: d, touched: d, value: d ? 1 : 0 }; pad.timestamp = performance.now(); };
});
const wait = (ms) => page.waitForTimeout(ms);
const results = [];
const check = (name, ok, info = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  (" + info + ")" : ""}`);
const G = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 16 }).then(() => true, () => false);
const spy = () => G(() => {
	const sm = window.__game.sound;
	if (sm.__spied) return;
	sm.__spied = true;
	const orig = sm.play.bind(sm);
	sm.play = (key, cfg) => { window.__played.push(key); return orig(key, cfg); };
});
const playing = () => G(() => window.__game.sound.getAllPlaying().map((s) => s.key).filter((k) => k.startsWith("music-")));
const played = (key) => G((k) => window.__played.includes(k), key);
const clearPlayed = () => G(() => { window.__played = []; });

await page.goto(BASE);
await until(() => window.__game?.scene.isActive("Title"));
await spy();

// 1) Everything loaded.
const loaded = await G(() => {
	const keys = ["shoot", "enemy-shot", "boss-fan", "explode-s", "explode-m", "explode-l", "crack", "armour", "core-hit", "dive",
		"wave-start", "bonus", "extra-life", "boss-warning", "game-over", "confirm"].map((r) => "sfx-" + r)
		.concat(["music-title", "music-waves", "music-boss"]);
	return keys.filter((k) => !window.__game.cache.audio.exists(k));
});
check("All 16 SFX and 3 music tracks loaded", loaded.length === 0, loaded.join(", "));

// 2) Title music, speaker button doesn't start the game, M toggles mute.
await until(() => window.__game.sound.getAllPlaying().some((s) => s.key === "music-title"), null, 5000);
check("Title music plays", (await playing()).includes("music-title"));
const box = await page.locator("canvas").boundingBox();
const toPage = (gx, gy) => [box.x + gx * box.width / 720, box.y + gy * box.height / 1280];
await page.mouse.click(...toPage(720 - 42, 40));
await wait(300);
check("Speaker tap mutes and does NOT start the game", await G(() => window.__game.sound.mute && window.__game.scene.isActive("Title") && localStorage.getItem("ironswarm.muted") === "1"));
await page.keyboard.press("m"); await wait(120);
check("M unmutes", await G(() => !window.__game.sound.mute && localStorage.getItem("ironswarm.muted") === "0"));
await page.evaluate(() => window.__padOn = true); await wait(150);
await G(() => window.__setBtn(8, true)); await wait(80); await G(() => window.__setBtn(8, false)); await wait(80);
check("Pad Back toggles mute", await G(() => window.__game.sound.mute));
await G(() => window.__setBtn(8, true)); await wait(80); await G(() => window.__setBtn(8, false)); await wait(80);
await page.evaluate(() => window.__padOn = false);

// 3) Start: confirm sound, wave music replaces title music, wave-start jingle.
await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("Game"));
await G(() => {
	const g = window.__game.scene.getScene("Game");
	window.__god = true;
	Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } });
});
check("Confirm sound on start", await played("sfx-confirm"));
await until(() => window.__game.registry.get("stage") === 1);
await wait(1200);
const mus = await playing();
check("Wave music replaces title music", mus.includes("music-waves") && !mus.includes("music-title"), mus.join(","));
check("Wave-start jingle", await played("sfx-wave-start"));

// 4) Touch in the HUD band doesn't steer.
await page.mouse.move(...toPage(100, 40)); await page.mouse.down(); await wait(150);
check("Touch in the HUD band doesn't steer", (await G(() => window.__game.scene.getScene("Game").controls.pointerX)) === null);
await page.mouse.up();

// 5) Shooting / kills: sounds, pop-up for diving kills.
await clearPlayed();
await page.keyboard.down(" "); await wait(700); await page.keyboard.up(" ");
check("Shoot sound", await played("sfx-shoot"));
const pop = await G(() => {
	const g = window.__game.scene.getScene("Game");
	const e = g.enemies.getChildren().find((x) => x.active);
	e.state = "entering";   // worth the diving value
	g.killEnemy(e);
	return g.children.list.some((o) => o.type === "Text" && o.text === "100");
});
check("Kill: explosion sound + '100' pop-up for a non-docked drone", pop && await played("sfx-explode-s"));

// 6) Extra lives every 10k (IS-17), capped at 6.
const xl = await G(() => {
	const g = window.__game.scene.getScene("Game"), r = g.registry;
	r.set("lives", 3);
	const l0 = r.get("lives");
	g.addScore(g.nextExtraLife - r.get("score"));
	const l1 = r.get("lives");
	g.addScore(10000);
	const l2 = r.get("lives");
	g.addScore(10000 * 4);
	return { l0, l1, l2, l3: r.get("lives"), next: g.nextExtraLife - r.get("score") };
});
check("Extra ship every 10k, capped at 6", xl.l1 === xl.l0 + 1 && xl.l2 === xl.l0 + 2 && xl.l3 === 6 && xl.next === 10000, JSON.stringify(xl));
check("Extra-life sound", await played("sfx-extra-life"));

// 7) Hit-stop on a player death, then the game resumes.
await G(() => window.__god = false);
const hs = await G(() => new Promise((res) => {
	const g = window.__game.scene.getScene("Game");
	g.hitPlayer();
	const during = g.frozen && g.physics.world.isPaused;
	setTimeout(() => res({ during, after: !g.frozen && !g.physics.world.isPaused }), 250);
}));
check("Hit-stop freezes briefly on death, then resumes", hs.during && hs.after, JSON.stringify(hs));
check("Player explosion sound", await played("sfx-explode-m"));
await G(() => window.__god = true);
await page.screenshot({ path: `${OUT}/audio-hud.png` });

// 8) Boss: music switch, warning alarm, core-hit, armour, death.
await page.goto(BASE + "?wave=6");
await until(() => window.__game?.scene.isActive("Title"));
await spy();
await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("Game"));
await G(() => { const g = window.__game.scene.getScene("Game"); window.__god = true; Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } }); });
await until(() => window.__game.scene.getScene("Game").boss.mode === "fight", null, 10000);
await wait(800);
check("Boss music + warning alarm", (await playing()).includes("music-boss") && await played("sfx-boss-warning"), (await playing()).join(","));
await G(() => { const b = window.__game.scene.getScene("Game").boss; b.hitCore(); });
await G(() => { const g = window.__game.scene.getScene("Game"); g.boss.hitArmour(g.boss.sprite.x + 80, g.boss.sprite.y); g.audio.play("armour"); });
check("Core-hit sound", await played("sfx-core-hit"));
await wait(2500);
check("Boss fan sound", await played("sfx-boss-fan"));
await G(() => { const b = window.__game.scene.getScene("Game").boss; b.hp = 1; b.hitCore(); });
await wait(2200);
check("Boss death: large explosions + bonus coin", await played("sfx-explode-l") && await played("sfx-bonus"));

// 9) Game over: jingle, music fades out.
await G(() => { window.__god = false; const g = window.__game.scene.getScene("Game"); g.registry.set("lives", 1); g.player.invulnerable = false; g.hitPlayer(); });
await until(() => window.__game.scene.isActive("GameOver"), null, 5000);
await wait(1600);
check("Game-over jingle, music stopped", await played("sfx-game-over") && (await playing()).length === 0, (await playing()).join(","));

console.log(results.join("\n"));
console.log(errors.length ? "ERRORS/WARNINGS:\n" + errors.join("\n") : "No console errors or warnings");
await browser.close();
