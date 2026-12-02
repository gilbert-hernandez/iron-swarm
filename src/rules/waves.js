import { ENEMIES, FORMATION, GAME_WIDTH, WAVES } from '../config.js';

// Wave rules (IS-45): mirror paths, the waves.json consistency check and the per-loop speed-up. Phaser-free.

/** @typedef {number[]} Point  [x, y] in game space */
/** @typedef {Point[] | { mirror: string }} PathDef */
/** @typedef {{ type: string, count: number, paths: string[] }} WaveGroup */
/** @typedef {{ id?: number, diveRate?: number, maxDivers?: number, groups: WaveGroup[] }} WaveDef */
/** @typedef {{ paths: Record<string, PathDef>, waves: WaveDef[] }} WaveData */

/**
 * Turns waves.json path definitions into point lists. `{ "mirror": name }` flips another
 * (point-list) path left↔right. A mirror of a missing path or of another mirror is left out;
 * validateWaves reports it.
 * @param {Record<string, PathDef>} defs
 * @param {number} [width=GAME_WIDTH]
 * @returns {Record<string, Point[]>}
 */
export function resolvePaths(defs, width = GAME_WIDTH) {
  /** @type {Record<string, Point[]>} */
  const out = {};
  for (const [name, def] of Object.entries(defs)) {
    if (Array.isArray(def)) out[name] = def;
  }
  for (const [name, def] of Object.entries(defs)) {
    if (Array.isArray(def)) continue;
    const src = defs[def.mirror];
    if (Array.isArray(src)) out[name] = src.map(([x, y]) => [width - x, y]);
  }
  return out;
}

/**
 * Speed multiplier for loop n (entry paths, dives, enemy and boss shots): ×loopSpeedMul per loop after the first.
 * @param {number} loop 1-based
 * @param {number} [perLoop=WAVES.loopSpeedMul]
 */
export function loopSpeedMul(loop, perLoop = WAVES.loopSpeedMul) {
  return Math.pow(perLoop, loop - 1);
}

/**
 * How many formation slots each enemy type has.
 * @param {{ rowTypes: string[], rowCols: number[][] }} [formation=FORMATION]
 * @returns {Record<string, number>}
 */
export function slotsByType(formation = FORMATION) {
  /** @type {Record<string, number>} */
  const out = {};
  formation.rowTypes.forEach((type, row) => {
    out[type] = (out[type] ?? 0) + formation.rowCols[row].length;
  });
  return out;
}

/**
 * Checks waves.json. Returns one message per problem; an empty list means the data is valid.
 * @param {WaveData} data
 * @param {{ slots?: Record<string, number>, types?: string[] }} [opts]
 * @returns {string[]}
 */
export function validateWaves(data, { slots = slotsByType(), types = Object.keys(ENEMIES) } = {}) {
  const problems = [];
  const defs = data.paths ?? {};

  for (const [name, def] of Object.entries(defs)) {
    if (Array.isArray(def)) continue;
    const src = defs[def.mirror];
    if (src === undefined) problems.push(`path "${name}" mirrors "${def.mirror}", which doesn't exist`);
    else if (!Array.isArray(src)) problems.push(`path "${name}" mirrors "${def.mirror}", which is itself a mirror`);
  }

  if (!data.waves?.length) problems.push('there are no waves');

  (data.waves ?? []).forEach((wave, w) => {
    const label = `wave ${wave.id ?? w + 1}`;
    /** @type {Record<string, number>} */
    const wanted = {};
    for (const group of wave.groups ?? []) {
      if (!types.includes(group.type)) problems.push(`${label}: unknown enemy type "${group.type}"`);
      if (!(group.count >= 1)) problems.push(`${label}: a ${group.type} group has count ${group.count}`);
      if (!group.paths?.length) problems.push(`${label}: a ${group.type} group has no paths`);
      for (const p of group.paths ?? []) {
        if (!(p in defs)) problems.push(`${label}: path "${p}" doesn't exist`);
      }
      wanted[group.type] = (wanted[group.type] ?? 0) + (group.count > 0 ? group.count : 0);
    }
    for (const [type, n] of Object.entries(wanted)) {
      const have = slots[type] ?? 0;
      if (types.includes(type) && n > have)
        problems.push(`${label}: wants ${n} ${type}s but the formation has ${have} ${type} slots`);
    }
  });

  return problems;
}
