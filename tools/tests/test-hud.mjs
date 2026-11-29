// HB-15: HUD / Title / GameOver with the HB-14 pixel art.
// node test-hud.mjs <outDir>   (run from a folder with playwright-core; serve the game on :8765)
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

// --- Title
await page.goto(BASE);
await until(() => window.__game?.scene.isActive("Title"));
await wait(400);
const t1 = await G(() => {
	const g = window.__game, s = g.scene.getScene("Title");
	return {
		font: g.cache.bitmapFont.exists("font-score"), logo: !!s.logo, panel: s.panelIndex,
		prompt: s.prompt.type + ":" + s.prompt.text, loaded: ["font-score", "hud-life", "hud-wave-badge", "hud-boss-frame", "hud-boss-fill", "title-logo"].every((k) => g.textures.exists(k))
	};
});
check("HB-14 textures loaded and bitmap font registered", t1.loaded && t1.font, JSON.stringify(t1));
check("Title shows logo and bitmap prompt", t1.logo && t1.prompt === "BitmapText:PRESS SPACE TO START", t1.prompt);
await page.screenshot({ path: `${OUT}/title-a.png` });
const flipped = await until(() => window.__game.scene.getScene("Title").panelIndex === 1, null, 8000);
await wait(700);
check("Attract loop switches to the score table", flipped);
await page.screenshot({ path: `${OUT}/title-b.png` });
const back = await until(() => window.__game.scene.getScene("Title").panelIndex === 0, null, 8000);
check("Attract loop returns to the high-score panel", back);

// --- HUD in a wave
await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("HUD"));
await G(() => {
	const g = window.__game.scene.getScene("Game");
	window.__god = true;
	Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } });
});
await until(() => window.__game.registry.get("stage") === 1, null, 8000);
await wait(450);
await page.screenshot({ path: `${OUT}/hud-stage-banner.png` });
const h1 = await G(() => {
	const h = window.__game.scene.getScene("HUD"), r = window.__game.registry;
	return { badge: h.badge?.alpha > 0, banner: h.banner.text, lives: h.lifeIcons.filter((i) => i.visible).length, livesReg: r.get("lives"), stage: h.stageText.text, score: h.scoreText.text };
});
check("STAGE 1 banner shows on the wave badge", h1.badge && h1.banner === "STAGE 1", JSON.stringify(h1));
check("Reserve ship icons = lives - 1", h1.lives === h1.livesReg - 1, `${h1.lives} icons, lives ${h1.livesReg}`);
check("Bottom stage label", h1.stage === "STAGE 1");

await G(() => window.__game.registry.set("score", 12340));
await G(() => window.__game.registry.set("lives", 5));
const h2 = await G(() => { const h = window.__game.scene.getScene("HUD"); return { score: h.scoreText.text, lives: h.lifeIcons.filter((i) => i.visible).length }; });
check("Score text and life icons update from the registry", h2.score === "12340" && h2.lives === 4, JSON.stringify(h2));
await G(() => window.__game.scene.getScene("Game").events.emit("bonus", 500, "WAVE CLEAR"));
await wait(400);
await page.screenshot({ path: `${OUT}/hud-bonus.png` });
const h3 = await G(() => { const h = window.__game.scene.getScene("HUD"); return { text: h.banner.text, scale: h.banner.scaleX, badge: h.badge.alpha }; });
check("Bonus banner uses the font at x2 without the badge", h3.text === "WAVE CLEAR\n+500" && h3.scale === 2 && h3.badge === 0, JSON.stringify(h3));

// --- Boss bar
await page.goto(BASE + "?wave=6");
await until(() => window.__game?.scene.isActive("Title"));
await page.keyboard.press("Enter");
await until(() => window.__game.scene.getScene("Game")?.boss?.mode === "fight", null, 15000);
await G(() => {
	const g = window.__game.scene.getScene("Game");
	window.__god = true;
	Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } });
	g.registry.set("bossHp", g.registry.get("bossMax") / 2);
});
await wait(200);
const b1 = await G(() => { const h = window.__game.scene.getScene("HUD"); return { vis: h.bossBar.visible, crop: h.bossFill.isCropped ? h.bossFill._crop.width : -1, full: h.bossFillW }; });
check("Boss bar visible and cropped to HP", b1.vis && Math.abs(b1.crop - b1.full / 2) <= 1, JSON.stringify(b1));
await page.screenshot({ path: `${OUT}/hud-boss.png` });

// --- GameOver with a new high score
await G(() => {
	const g = window.__game;
	g.registry.set("score", 98765); g.registry.set("highScore", 98765); g.registry.set("newHigh", true);
	g.scene.getScene("Game").scene.launch("GameOver");
});
await until(() => window.__game.scene.isActive("GameOver"));
await wait(500);
await page.screenshot({ path: `${OUT}/gameover.png` });
const go = await G(() => window.__game.scene.getScene("GameOver").children.list.filter((c) => c.type === "BitmapText").map((c) => c.text));
check("GameOver shows score, high score and NEW HIGH SCORE in the font", go.includes("98765") && go.includes("NEW HIGH SCORE!") && go.includes("GAME OVER"), JSON.stringify(go));

check("No console errors or warnings", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log(results.join("\n"));
console.log(`${results.filter((r) => r.startsWith("PASS")).length}/${results.length} passed`);
await browser.close();
