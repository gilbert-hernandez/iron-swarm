// ASSETS.md (the artist-facing spec) must agree with the asset pack, the files on disk and PIXEL_KEYS.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIXEL_KEYS } from '../src/config.js';

const root = new URL('../', import.meta.url);
const pub = new URL('public/', root);
const readText = (url) => readFileSync(url, 'utf8');

/**
 * @typedef {{ ticket: string, key: string, file: string, w: number, h: number,
 *   frames: number, filter: string, tag: string | null }} Row
 */

/**
 * Rows of the ASSETS.md tables: | IS-n | `key` | `file` | W×H | frames | pixel/smooth | notes |
 * Every other line is ignored. A `tag <name>` in the notes names the Aseprite tag when it isn't the key.
 * @param {string} md
 * @returns {Row[]}
 */
function parseAssetRows(md) {
  const rows = [];
  for (const line of md.split('\n')) {
    const m = line.match(
      /^\|\s*(IS-\d+)\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*(\d+)×(\d+)\s*\|\s*(\d+)\s*\|\s*(pixel|smooth)\s*\|(.*)\|\s*$/,
    );
    if (!m) continue;
    const tag = m[8].match(/tag `([^`]+)`/);
    rows.push({
      ticket: m[1],
      key: m[2],
      file: m[3],
      w: +m[4],
      h: +m[5],
      frames: +m[6],
      filter: m[7],
      tag: tag ? tag[1] : null,
    });
  }
  return rows;
}

/** @param {string} path a path under public/ */
function pngSize(path) {
  const buf = readFileSync(new URL(path, pub));
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // PNG signature (8 bytes), IHDR length + type (8 bytes), then width and height.
  return { w: view.getUint32(16), h: view.getUint32(20) };
}

const pack = JSON.parse(readText(new URL('assets/asset-pack.json', pub)));
/** @type {any[]} */
const textures = Object.values(pack)
  .flatMap((section) => section.files ?? [])
  .filter((f) => ['image', 'spritesheet', 'aseprite'].includes(f.type));
const rows = parseAssetRows(readText(new URL('ASSETS.md', root)));
const rowFor = Object.fromEntries(rows.map((r) => [r.key, r]));

describe('ASSETS.md vs asset-pack.json', () => {
  it('parses a row for every texture in the pack', () => {
    expect(textures.length).toBeGreaterThan(0);
    expect(rows.length, 'ASSETS.md rows parsed').toBeGreaterThanOrEqual(textures.length);
  });

  it('has no duplicate rows', () => {
    const keys = rows.map((r) => r.key);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });

  it('lists the same texture keys', () => {
    const packKeys = textures.map((f) => f.key).sort();
    const docKeys = rows.map((r) => r.key).sort();
    expect(
      packKeys.filter((k) => !docKeys.includes(k)),
      'in asset-pack.json but not ASSETS.md',
    ).toEqual([]);
    expect(
      docKeys.filter((k) => !packKeys.includes(k)),
      'in ASSETS.md but not asset-pack.json',
    ).toEqual([]);
  });

  it.each(textures.map((f) => [f.key, f]))('%s: same file and frame size', (key, f) => {
    const row = rowFor[key];
    if (!row) return; // reported by "lists the same texture keys"
    expect(row.file, `${key} file`).toBe(f.url ?? f.textureURL);
    if (f.type === 'spritesheet') {
      expect(`${row.w}×${row.h}`, `${key} frame size (ASSETS.md vs pack frameConfig)`).toBe(
        `${f.frameConfig.frameWidth}×${f.frameConfig.frameHeight}`,
      );
    }
  });
});

describe('delivered files vs ASSETS.md', () => {
  it.each(textures.map((f) => [f.key]))('%s: PNG is frame size × frames', (key) => {
    const row = rowFor[key];
    if (!row) return;
    const { w, h } = pngSize(row.file);
    expect(`${w}×${h}`, `${row.file} size (actual vs ASSETS.md)`).toBe(`${row.w * row.frames}×${row.h}`);
  });

  it.each(textures.filter((f) => f.type === 'aseprite').map((f) => [f.key, f]))(
    '%s: Aseprite JSON frames and tag',
    (key, f) => {
      const row = rowFor[key];
      if (!row) return;
      const json = JSON.parse(readText(new URL(f.atlasURL, pub)));
      const frames = Array.isArray(json.frames) ? json.frames : Object.values(json.frames);
      expect(frames.length, `${key} frame count`).toBe(row.frames);
      for (const fr of frames) {
        expect(`${fr.frame.w}×${fr.frame.h}`, `${key} frame size`).toBe(`${row.w}×${row.h}`);
      }
      const tags = (json.meta.frameTags ?? []).map((t) => t.name);
      expect(tags, `${key} tags`).toContain(row.tag ?? key);
    },
  );
});

describe('pixel filtering', () => {
  it('PIXEL_KEYS are exactly the rows marked pixel', () => {
    const pixelRows = rows.filter((r) => r.filter === 'pixel').map((r) => r.key);
    expect(
      PIXEL_KEYS.filter((k) => !pixelRows.includes(k)),
      'in PIXEL_KEYS but not marked pixel in ASSETS.md',
    ).toEqual([]);
    expect(
      pixelRows.filter((k) => !PIXEL_KEYS.includes(k)),
      'marked pixel in ASSETS.md but not in PIXEL_KEYS',
    ).toEqual([]);
  });
});

describe('parseAssetRows', () => {
  it('reads a row and an optional tag, and ignores other lines', () => {
    const md = [
      '| Ticket | Key | File | Size | Frames | Filter | Notes |',
      '| IS-4 | `fx-muzzle` | `assets/atlases/fx-muzzle.png` | 24×24 | 3 | pixel | ×2; tag `muzzle` |',
      '| IS-7 | `enemy-wasp` | `assets/spritesheets/enemy-wasp.png` | 80×80 | 4 | smooth | Idle |',
      'prose',
    ].join('\n');
    expect(parseAssetRows(md)).toEqual([
      {
        ticket: 'IS-4',
        key: 'fx-muzzle',
        file: 'assets/atlases/fx-muzzle.png',
        w: 24,
        h: 24,
        frames: 3,
        filter: 'pixel',
        tag: 'muzzle',
      },
      {
        ticket: 'IS-7',
        key: 'enemy-wasp',
        file: 'assets/spritesheets/enemy-wasp.png',
        w: 80,
        h: 80,
        frames: 4,
        filter: 'smooth',
        tag: null,
      },
    ]);
  });
});
