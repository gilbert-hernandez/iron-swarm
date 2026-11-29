import { chromium } from "playwright-core";

const URL = process.argv[2] ?? "http://127.0.0.1:8765/index.html";
const browser = await chromium.launch({
	executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	headless: true
});
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

// Expose the game instance, and a fake gamepad we can drive from the test.
await page.addInitScript(() => {
	let P;
	Object.defineProperty(window, "Phaser", {
		configurable: true,
		get: () => P,
		set: (v) => {
			const Base = v.Game;
			v.Game = class extends Base { constructor(c) { super(c); window.__game = this; } };
			P = v;
		}
	});
	const pad = {
		id: "Fake Standard Pad", index: 0, connected: true, mapping: "standard", timestamp: 0,
		axes: [0, 0, 0, 0],
		buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
	};
	window.__pad = pad;
	window.__padOn = false;
	navigator.getGamepads = () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]);
	window.__setBtn = (i, down) => { pad.buttons[i] = { pressed: down, touched: down, value: down ? 1 : 0 }; pad.timestamp = performance.now(); };
	window.__setAxis = (i, v) => { pad.axes[i] = v; pad.timestamp = performance.now(); };
});

const wait = (ms) => page.waitForTimeout(ms);
const active = () => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
const playerX = () => page.evaluate(() => Math.round(window.__game.scene.getScene("Game").player.sprite.x));
const prompt = () => page.evaluate(() => window.__game.scene.getScene("Title").prompt?.text);
const shotsFired = () => page.evaluate(() => window.__shots ?? 0);
const results = [];
const check = (name, ok, info = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  (" + info + ")" : ""}`);

await page.goto(URL);
await page.waitForFunction(() => window.__game?.scene.isActive("Title"), null, { timeout: 15000 });
await wait(300);
check("Title prompt is keyboard by default", (await prompt()) === "PRESS SPACE TO START", await prompt());

// Keyboard: Enter starts the game.
await page.keyboard.press("Enter");
await page.waitForFunction(() => window.__game.scene.isActive("Game"), null, { timeout: 5000 });
check("Enter starts the game", true);
await page.evaluate(() => { const g = window.__game.scene.getScene("Game"); g.events.on("player-fired", () => window.__shots = (window.__shots ?? 0) + 1); window.__god = true; Object.defineProperty(g.player, "canBeHit", { get() { return !window.__god && this.alive && !this.invulnerable; } }); });
await wait(300);

// WASD movement.
let x0 = await playerX();
await page.keyboard.down("ArrowRight"); await wait(400); await page.keyboard.up("ArrowRight");
let x1 = await playerX();
check("Right arrow moves right", x1 > x0 + 50, `${x0} -> ${x1}`);
await page.keyboard.down("ArrowLeft"); await wait(400); await page.keyboard.up("ArrowLeft"); await wait(150);
let x2 = await playerX();
check("Left arrow moves left", x2 < x1 - 50, `${x1} -> ${x2}`);

// Arrows unbound.
await page.keyboard.down("d"); await wait(400); await page.keyboard.up("d");
let x3 = await playerX();
check("D (WASD) does nothing", Math.abs(x3 - x2) < 2, `${x2} -> ${x3}`);

// Space fires; Z no longer does.
let s0 = await shotsFired();
await page.keyboard.down("z"); await wait(400); await page.keyboard.up("z");
check("Z does not fire", (await shotsFired()) === s0);
await page.keyboard.down(" "); await wait(600); await page.keyboard.up(" ");
check("Space fires", (await shotsFired()) > s0, `${s0} -> ${await shotsFired()}`);

// Gamepad: connect, stick right, d-pad left, A / RT fire.
await page.evaluate(() => window.__padOn = true);
await wait(200);
check("Gamepad detected", await page.evaluate(() => !!window.__game.scene.getScene("Game").controls.pad));
x0 = await playerX();
await page.evaluate(() => window.__setAxis(0, 0.9)); await wait(400); await page.evaluate(() => window.__setAxis(0, 0)); await wait(150);
x1 = await playerX();
check("Left stick moves right", x1 > x0 + 50, `${x0} -> ${x1}`);
await page.evaluate(() => window.__setAxis(0, 0.15)); await wait(400); await page.evaluate(() => window.__setAxis(0, 0));
check("Stick drift inside deadzone ignored", Math.abs((await playerX()) - x1) < 2);
await page.evaluate(() => window.__setBtn(14, true)); await wait(400); await page.evaluate(() => window.__setBtn(14, false));
x2 = await playerX();
check("D-pad left moves left", x2 < x1 - 50, `${x1} -> ${x2}`);
for (const [btn, name] of [[0, "A"], [7, "RT"], [5, "RB"]]) {
	await wait(1200); s0 = await shotsFired();
	await page.evaluate((b) => window.__setBtn(b, true), btn); await wait(500); await page.evaluate((b) => window.__setBtn(b, false), btn);
	check(`Pad ${name} fires`, (await shotsFired()) > s0);
}
check("lastDevice = gamepad", (await page.evaluate(() => window.__game.scene.getScene("Game").controls.lastDevice)) === "gamepad");

// Touch / mouse drag: steer toward finger and auto-fire.
const box = await page.locator("canvas").boundingBox();
const toPage = (gx, gy) => [box.x + gx * box.width / 720, box.y + gy * box.height / 1280];
s0 = await shotsFired();
await page.mouse.move(...toPage(150, 1100)); await page.mouse.down(); await wait(200);
await page.mouse.move(...toPage(600, 1100), { steps: 5 }); await wait(1300);
x0 = await playerX();
await page.mouse.up();
check("Drag steers toward finger", Math.abs(x0 - 600) < 30, `x=${x0}`);
check("Holding auto-fires", (await shotsFired()) > s0);

// Game over -> prompt matches device -> pad A returns to Title.
await page.evaluate(() => window.__setBtn(0, true)); await wait(50); await page.evaluate(() => window.__setBtn(0, false));
// One hit per remaining ship (PLAYER.startLives; 4 since HB-17).
const ships = await page.evaluate(() => window.__game.registry.get("lives"));
for (let i = 0; i < ships; i++) { await page.waitForFunction(() => window.__game.scene.getScene("Game").player.canBeHit, null, { timeout: 8000 }).catch(() => {}); await page.evaluate(() => { window.__god = false; window.__game.scene.getScene("Game").hitPlayer(); }); await wait(300); }
await page.waitForFunction(() => window.__game.scene.isActive("GameOver"), null, { timeout: 5000 });
const goText = await page.evaluate(() => window.__game.scene.getScene("GameOver").children.list.filter((o) => o.type === "Text" || o.type === "BitmapText").map((t) => t.text));
check("GameOver shows a device prompt", goText.some((t) => /TO CONTINUE/.test(t)), goText.join(" | "));
await wait(1000);
await page.evaluate(() => window.__setBtn(9, true)); await wait(100); await page.evaluate(() => window.__setBtn(9, false));
await page.waitForFunction(() => window.__game.scene.isActive("Title"), null, { timeout: 5000 }).then(() => check("Pad Start returns to Title", true), () => check("Pad Start returns to Title", false));
await wait(200);
check("Title prompt follows gamepad", (await prompt()) === "PRESS A TO START", await prompt());

// Touch-only start: tap on Title.
await page.evaluate(() => window.__padOn = false);
await page.mouse.click(...toPage(360, 640));
await page.waitForFunction(() => window.__game.scene.isActive("Game"), null, { timeout: 5000 }).then(() => check("Tap starts the game", true), () => check("Tap starts the game", false));
await page.screenshot({ path: process.argv[3] ?? "shot.png" });

console.log(results.join("\n"));
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No console errors");
await browser.close();
