// HB-11: parallax background layers on Title, Game and the boss.
// node test-bg.mjs <outDir>   (run from a folder with playwright-core; serve the game on :8765)
import { chromium } from "playwright-core";

const BASE = "http://127.0.0.1:8765/index.html";
const OUT = process.argv[2] ?? ".";
const KEYS = ["bg-nebula", "bg-stars-far", "bg-stars-near"];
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
const layerState = (scene) => G(([scene, keys]) => {
	const g = window.__game, s = g.scene.getScene(scene), st = s.stars;
	return {
		loaded: keys.every((k) => g.textures.exists(k)),
		fallback: !!st.fallback,
		layers: (st.layers ?? []).map((l) => ({ key: l.sprite.texture.key, y: l.sprite.tilePositionY, d: l.sprite.depth, w: l.sprite.width, h: l.sprite.height, sizes: [l.sprite.texture.getSourceImage().width, l.sprite.texture.getSourceImage().height] }))
	};
}, [scene, KEYS]);

await page.goto(BASE);
await until(() => window.__game?.scene.isActive("Title"));
await wait(300);
const a = await layerState("Title");
check("Background textures loaded", a.loaded);
check("Title uses the 3 art layers, not the fallback", !a.fallback && a.layers.length === 3 && a.layers.map((l) => l.key).join() === KEYS.join(), JSON.stringify(a.layers.map((l) => l.key)));
check("Layers are 720 wide, tile widths fit the screen", a.layers.every((l) => l.w === 720 && l.h === 1280 && 720 % l.sizes[0] === 0), JSON.stringify(a.layers.map((l) => l.sizes)));
check("Layers sit behind gameplay (depth < 0, nebula furthest)", a.layers.every((l) => l.d < 0) && a.layers[0].d < a.layers[2].d);
await wait(1000);
const b = await layerState("Title");
const moved = b.layers.map((l, i) => a.layers[i].y - l.y);
check("Every layer scrolls downward", moved.every((m) => m > 0), moved.map((m) => m.toFixed(0)).join(","));
check("Parallax: near > far > nebula", moved[2] > moved[1] && moved[1] > moved[0]);
check("Scroll snaps to whole pixels", b.layers.every((l) => Number.isInteger(l.y)));
await page.screenshot({ path: `${OUT}/bg-title.png` });

await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("Game"));
await wait(2500);
const c = await layerState("Game");
check("Game uses the 3 art layers", !c.fallback && c.layers.length === 3);
await page.screenshot({ path: `${OUT}/bg-game.png` });

await page.goto(BASE + "?wave=6");
await until(() => window.__game?.scene.isActive("Title"));
await page.keyboard.press("Enter");
await until(() => window.__game.scene.isActive("Game"));
await wait(5000);
await page.screenshot({ path: `${OUT}/bg-boss.png` });

check("No console errors or warnings", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log(results.join("\n"));
await browser.close();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
