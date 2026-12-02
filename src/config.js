// Shared constants. Tune gameplay here rather than inside scenes.

export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

// Pixel-art textures (Aseprite): drawn with NEAREST filtering so they stay crisp, while the Adobe
// ship, enemy and boss art stays smooth. Must match the pixel rows in ASSETS.md (tests/assets.test.js).
export const PIXEL_KEYS = [
  'player-bullet',
  'enemy-bullet',
  'fx-muzzle',
  'fx-engine-flame',
  'explosion-s',
  'explosion-m',
  'explosion-l',
  'hit-spark',
  'font-score',
  'hud-life',
  'hud-wave-badge',
  'hud-boss-frame',
  'hud-boss-fill',
  'title-logo',
  'bg-nebula',
  'bg-stars-far',
  'bg-stars-near',
  'powerup-spread',
  'powerup-life',
  'fx-carrier',
];

// World / sprite palette: concept B "Ironswarm" (IS-3).
export const COLORS = {
  space: 0x0c0d11,
  gunmetal: 0x3a3f4a,
  steel: 0x8a93a3,
  brass: 0xc99a3b,
  copper: 0xb5562a,
  furnace: 0xff7a1a,
  optic: 0xff3b3b,
  hullOlive: 0x7f8f5a,
};

// UI palette: concept A "Biohive" (IS-3). Use for HUD, menus, text and panels only.
// Hex strings are for Text styles, numbers for shapes.
export const UI = {
  void: '#0d0618',
  voidN: 0x0d0618, // overlays, panel backs
  chitin: '#2a1446',
  chitinN: 0x2a1446, // panel fill
  plate: '#6b3fa0',
  plateN: 0x6b3fa0, // borders, outlines, title stroke
  flesh: '#c04a7a',
  fleshN: 0xc04a7a, // danger / game over / damage
  biolume: '#7cff4f',
  biolumeN: 0x7cff4f, // primary accent, title, lives
  amber: '#ffb627',
  amberN: 0xffb627, // score, high score, highlights
  pearl: '#e8f0ff',
  pearlN: 0xe8f0ff, // body text
  plasma: '#4fd8ff',
  plasmaN: 0x4fd8ff, // prompts, secondary info
};

export const PLAYER = {
  speed: 520, // px/s
  y: GAME_HEIGHT - 140,
  margin: 48, // keep the ship this far from the side walls
  fireCooldown: 180, // ms between shots
  maxShots: 2, // classic arcade limit on player shots on screen
  bulletSpeed: 1100, // px/s
  invulnTime: 2000, // ms of blinking after respawn
  startLives: 4, // IS-17: was 3
  extraLifeFirst: 10000, // first extra ship (IS-17: was 20k)
  extraLifeEvery: 10000, // then every 10k after that (IS-17: was 70k)
  maxLives: 6, // IS-17: was 5
  hitbox: [44, 48], // px, centred on the 96 px ship (IS-16: was 56×60)
};

// Enemy types (numbers from docs/design.md). pts = [in formation, diving/entering].
export const ENEMIES = {
  // Dive behaviour per type: diveSpeed px/s, shots per dive, weight = how often it's picked.
  drone: { key: 'enemy-drone', hp: 1, pts: [50, 100], diveSpeed: 330, shots: 1, weight: 1 },
  wasp: { key: 'enemy-wasp', hp: 1, pts: [80, 160], diveSpeed: 450, shots: 2, weight: 2.5 },
  beetle: {
    key: 'enemy-beetle',
    hp: 2,
    pts: [150, 400],
    diveSpeed: 280,
    shots: 1,
    weight: 0.7,
    damagedKey: 'enemy-beetle-damaged',
  },
};

// Power-ups (IS-17, revised after playtest 2026-11-29: rapid fire and shield removed, fewer drops).
// Some waves have a carrier (a marked enemy); killing it drops a capsule: a spread-shot level or a 1UP.
// Spread levels build up one per capsule and are all lost when you lose a ship.
export const POWERUPS = {
  carrierChance: [0.4, 0.5, 0.6], // chance a wave has a carrier, in loop 1, 2, 3+ (0 or 1 per wave)
  drops: { spread: 50, life: 50 }, // weights for a carrier's drop
  fallSpeed: 150, // px/s
  size: 40, // capsule display size (px)
  pickup: 64, // capsule hit box (px), generous so it's easy to catch
  preBossLife: true, // a guaranteed 1UP after the last wave, before the Hive Queen
  preBossY: 380, // where that 1UP appears (it fades in, then falls)
  bossBreakDrop: true, // the Hive Queen drops a capsule (rolled from drops) when her hull breaks (phase 2)
  // Volley per spread level: [x offset px, angle ° from straight up]. Level 0 = the normal single shot.
  spread: [
    [[0, 0]],
    [
      [-12, 0],
      [12, 0],
    ], // 1: twin
    [
      [0, 0],
      [-8, -10],
      [8, 10],
    ], // 2: 3-way spread
    [
      [-12, 0],
      [12, 0],
      [-8, -10],
      [8, 10],
    ], // 3: twin + spread
    [
      [0, 0],
      [-12, 0],
      [12, 0],
      [-8, -14],
      [8, 14],
    ], // 4: 5-way
  ],
  maxBonus: 1000, // points for a spread capsule at max level
  lifeCappedBonus: 2000, // points for a 1UP when you already have PLAYER.maxLives ships
  labels: { spread: ['TWIN SHOT', 'SPREAD SHOT', 'SPREAD 3', 'MAX SPREAD'], life: ['EXTRA SHIP'] },
};

export const DIVES = {
  rateLoopMul: 1.25, // diveRate multiplier per loop
  maxDiversCap: 5, // maxDivers + (loop - 1), capped here
  startDelay: 1200, // ms after the wave has fully docked before the first dive
  bulletSpeed: 380, // px/s, ×WAVES.loopSpeedMul per loop (IS-16: was 420)
  waspPass: [60, 100], // px to the side of the player that a wasp's last pass crosses (IS-16)
  maxBullets: 6, // enemy shots on screen
  maxAimX: 0.45, // limit sideways aim (vx/speed) so shots stay readable
  shotAt: [0.28, 0.42], // fractions of the dive path where shots 1 and 2 fire
  minShotGap: 260, // only fire while at least this far above the player (px)
};

export const FORMATION = {
  cols: 10,
  rows: 5,
  colGap: 62,
  rowGap: 64,
  top: 200, // y of row 0
  // Which columns each row uses, and which enemy type sits there.
  rowTypes: ['beetle', 'wasp', 'wasp', 'drone', 'drone'],
  rowCols: [
    [3, 4, 5, 6],
    [1, 2, 3, 4, 5, 6, 7, 8],
    [1, 2, 3, 4, 5, 6, 7, 8],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  ],
  swayX: 30, // px each side
  swayPeriod: 4000, // ms
  breathe: 0.05, // ±5 % spread once everyone is docked
  breathePeriod: 2000, // ms
  enemyScale: 0.8, // 80 px art cells shown at 64 px so 10 columns fit
  bodySize: 56, // square hitbox in texture px
};

export const WAVES = {
  entrySpeed: 440, // px/s along entry paths and while homing to a slot
  groupGap: 900, // ms between groups
  spacing: 120, // ms between enemies in a group
  clearDelay: 1500, // ms after a wave is cleared before the next one
  noMissBonus: 500,
  loopSpeedMul: 1.15, // entry speed multiplier per loop
};

// Hive Queen (IS-13). Numbers from docs/design.md.
export const BOSS = {
  key: 'boss-queen',
  damagedKey: 'boss-queen-damaged',
  hp: 60, // core hits in loop 1
  hpLoopMul: 0.25, // +25 % HP per loop
  corePoints: 10,
  defeatBonus: 5000, // × loop number
  entryY: 300, // where she settles after flying in
  entryTime: 2200, // ms
  driftX: 200, // px each side of centre
  driftPeriod: 9000, // ms per side-to-side cycle (phase 2 is 1.4× faster); slow enough to lead shots
  phase2Speed: 1.4,
  // Hit zones, relative to the sprite centre (texture px). Only the core takes damage;
  // the armour blocks shots on either side of the open centre column.
  core: { x: 0, y: 70, r: 24 }, // the furnace mouth between the mandibles (art radius 19), a little wider to be fair
  armour: { inner: 24, outer: 120, top: -110, bottom: 100 },
  // Phase 1: sweeping fan + drone summons.
  fanEvery: 1800,
  fanShots: 5,
  fanSpread: 12,
  fanSweep: 25,
  fanSpeed: 380,
  summonEvery: 8000,
  summonCount: 4,
  summonMax: 8,
  // Phase 2 (HP ≤ 50 %): aimed bursts + telegraphed dive.
  burstEvery: 1200,
  burstShots: 3,
  burstGap: 120,
  burstSpeed: 460,
  diveEvery: 10000,
  diveWarn: 800,
  diveTime: 900,
  diveHold: 250,
  muzzleY: 96, // shots leave from the furnace mouth
  maxBullets: 40,
};

// Audio (IS-16). Files and sources: assets/audio/README.md.
// vol = volume (0–1, × sfxVolume), gap = minimum ms between plays (stops stacking),
// detune = random ± cents for variety on repeated sounds.
export const AUDIO = {
  sfxVolume: 0.8,
  musicVolume: 0.35,
  muteKey: 'ironswarm.muted',
  sfx: {
    shoot: { vol: 0.35, gap: 50, detune: 80 },
    'enemy-shot': { vol: 0.3, gap: 60, detune: 80 },
    'boss-fan': { vol: 0.45, gap: 100 },
    'explode-s': { vol: 0.5, gap: 40, detune: 150 },
    'explode-m': { vol: 0.75, gap: 80 },
    'explode-l': { vol: 0.9, gap: 150 },
    crack: { vol: 0.6, gap: 40, detune: 60 },
    armour: { vol: 0.35, gap: 70, detune: 100 },
    'core-hit': { vol: 0.45, gap: 40, detune: 60 },
    dive: { vol: 0.3, gap: 250, detune: 120 },
    'wave-start': { vol: 0.55, gap: 500 },
    bonus: { vol: 0.6, gap: 200 },
    'extra-life': { vol: 0.7, gap: 500 },
    'boss-warning': { vol: 0.6, gap: 300 },
    'game-over': { vol: 0.7, gap: 1000 },
    confirm: { vol: 0.55, gap: 200 },
  },
  music: { title: 'music-title', waves: 'music-waves', boss: 'music-boss' },
  musicFade: 600, // ms cross-fade between tracks
};

// Juice (IS-16): hit-stop freezes the action for a few ms on big impacts.
export const JUICE = {
  hitStop: { crack: 30, playerDeath: 90, bossPhase: 140, bossDeath: 220 },
  shake: {
    crack: [80, 0.003],
    playerDeath: [260, 0.012],
    bossPhase: [250, 0.008],
  },
  popupMinPoints: 100, // score pop-ups for kills worth at least this (divers, docked beetles); bonuses use HUD banners
};

// Debug helpers. Turn them off before release (IS-16).
// Dev shortcuts: ?wave=N starts at wave N (6 = the Hive Queen) and the kill key destroys the
// player's ship. On in `npm run dev`, off in builds (Vite sets import.meta.env.DEV to false).
// The `?.` keeps this file importable from Node, where import.meta.env is undefined.
export const DEBUG = {
  enabled: import.meta.env?.DEV ?? false,
  killKey: 'K', // Phaser key name
};

export const CONTROLS = {
  padDeadzone: 0.25, // ignore left-stick drift below this
  padTrigger: 0.3, // analog trigger value that counts as pressed
  touchFollow: 10, // drag steering: velocity = distance to finger × this (capped at speed)
  uiBand: 80, // touches starting above this y are for UI buttons, not steering/confirm
};

// Pause menu (IS-39). Positions are in game space.
export const PAUSE = {
  inputDelay: 150, // ms after opening before pause, resume or confirm inputs count (as GH)
  musicDuck: 0.25, // music volume factor while paused
  duckFade: 150, // ms fade into and out of the duck
  buttonX: GAME_WIDTH - 110, // HUD pause button, left of the speaker (GAME_WIDTH - 44)
  buttonY: 34,
  panel: { y: 620, w: 520, h: 440 },
  titleY: 480,
  choiceY: [600, 680], // RESUME, QUIT TO TITLE
  promptY: 790,
};

// High scores use Arcade Scores v1 (IS-46): slug `iron-swarm` (the Arcade catalog key), one mode.
// They're stored under `arcade.scores.v1.iron-swarm`, written only through src/rules/score.js.
export const ARCADE_SCORES = { game: 'iron-swarm', mode: 'default' };

// The high-score key before 0.4.0. Only read, once, to migrate an old best (migrateLegacyHighScore).
export const HIGH_SCORE_KEY = 'ironswarm.highScore';
