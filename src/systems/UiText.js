import Phaser from 'phaser';
import { UI } from '../config.js';

// IS-14 bitmap font. The chars must match FONT_CHARS in
// IronSwarm Art/HB-14/_source/hud.mjs, attached to IS-33 (the sheet is 16 glyphs per row).
export const FONT = {
  key: 'font-score',
  chars: ' !+-.:?/x0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  cellW: 24,
  cellH: 30, // 8×10 native, exported at ×3
  perRow: 16,
};

// Called once from Preload. Turns the font sheet into a bitmap font, if it loaded.
export function registerUiFont(scene) {
  if (!scene.textures.exists(FONT.key) || scene.cache.bitmapFont.exists(FONT.key)) return;
  // Parse returns the whole cache entry ({ data, texture, frame }).
  const entry = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: FONT.key,
    width: FONT.cellW,
    height: FONT.cellH,
    chars: FONT.chars,
    charsPerRow: FONT.perRow,
    // Phaser's RetroFontConfig type uses dotted keys; ParseRetroFont reads them as written.
    'spacing.x': 0,
    'spacing.y': 0,
    'offset.x': 0,
    'offset.y': 0,
    lineSpacing: 6,
  });
  scene.cache.bitmapFont.add(FONT.key, entry);
}

export const hasUiFont = (scene) => scene.cache.bitmapFont.exists(FONT.key);

// Pixel-font text with a palette tint ("#rrggbb" from UI). `scale` must be a whole number.
// Falls back to a plain Text object if the font is missing, so scenes never break.
// Change it later with setUiText / setUiColor, which handle both kinds.
// align: 0 left, 1 centre, 2 right (for multi-line text).
export function uiText(scene, x, y, text, { color = UI.pearl, scale = 1, align = 1 } = {}) {
  if (hasUiFont(scene)) {
    const t = scene.add.bitmapText(x, y, FONT.key, clean(text)).setScale(scale);
    t.align = align;
    t.setTint(Phaser.Display.Color.HexStringToColor(color).color);
    return t;
  }
  return scene.add
    .text(x, y, text, {
      fontFamily: 'arial black, arial',
      fontSize: `${22 * scale}px`,
      color,
      align: ['left', 'center', 'right'][align],
    })
    .setStroke(UI.void, 4 * scale);
}

export function setUiText(obj, text) {
  obj.setText(obj.type === 'BitmapText' ? clean(text) : text);
  return obj;
}

export function setUiColor(obj, color) {
  if (obj.type === 'BitmapText') obj.setTint(Phaser.Display.Color.HexStringToColor(color).color);
  else obj.setColor(color);
  return obj;
}

// The font only has upper case plus a few symbols; map everything else onto that set.
function clean(text) {
  return String(text)
    .toUpperCase()
    .replace(/×/g, 'x')
    .replace(/[^\n !+\-.:?/x0-9A-Z]/g, ' ');
}
