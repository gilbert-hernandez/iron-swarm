import { GAME_WIDTH, FORMATION } from '../config.js';

// The formation grid. It sways side to side all the time, and "breathes"
// (spreads and contracts) once every enemy of the wave has docked.
// Slots are numbered row * cols + col; only the cells in FORMATION.rowCols exist.
export default class Formation {
  constructor() {
    const F = FORMATION;
    this.time = 0;
    this.breatheAmount = 0; // eased between 0 and 1
    this.breathing = false;

    /** @type {{ index: number, row: number, col: number, type: string }[]} */
    this.slots = [];
    F.rowCols.forEach((cols, row) => {
      for (const col of cols) {
        this.slots.push({ index: row * F.cols + col, row, col, type: F.rowTypes[row] });
      }
    });
    this.byIndex = new Map(this.slots.map((s) => [s.index, s]));
  }

  /** @param {number} delta ms */
  update(delta) {
    this.time += delta;
    const target = this.breathing ? 1 : 0;
    this.breatheAmount += (target - this.breatheAmount) * Math.min(1, delta / 600);
  }

  /** Restarts the sway at the centre for a new wave. */
  reset() {
    this.time = 0;
    this.breathing = false;
    this.breatheAmount = 0;
  }

  /**
   * Picks `count` free slots for an enemy type, centre-first.
   * @param {string} type @param {number} count @param {Set<number>} taken
   * @returns {number[]}
   */
  takeSlots(type, count, taken) {
    const centre = (FORMATION.cols - 1) / 2;
    const free = this.slots
      .filter((s) => s.type === type && !taken.has(s.index))
      .sort((a, b) => Math.abs(a.col - centre) - Math.abs(b.col - centre) || b.row - a.row || a.col - b.col);

    if (free.length < count) {
      console.warn(`Formation: wave wants ${count} ${type}s but only ${free.length} ${type} slots are free`);
    }

    const picked = free.slice(0, count).map((s) => s.index);
    picked.forEach((i) => taken.add(i));
    return picked;
  }

  /** World position of a slot right now, including sway and breathe. */
  slotPos(index) {
    const F = FORMATION;
    const s = this.byIndex.get(index);
    const sway = Math.sin((this.time / F.swayPeriod) * Math.PI * 2) * F.swayX;
    const b = 1 + Math.sin((this.time / F.breathePeriod) * Math.PI * 2) * F.breathe * this.breatheAmount;
    const centre = (F.cols - 1) / 2;

    return {
      x: GAME_WIDTH / 2 + sway + (s.col - centre) * F.colGap * b,
      y: F.top + s.row * F.rowGap * (1 + (b - 1) * 0.5),
    };
  }
}
