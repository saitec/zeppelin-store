// Decides how much the 3D shoe draws in each frame while it moves. Steady beats sharp: the
// eye forgives a slightly softer moving shoe, never an uneven one. So it holds one level,
// steps down when frames are missed, and never tries a level again that has failed. It only
// steps up between two movements, so nothing changes under your finger.
const LEVELS = [[0.35e6, 1], [0.45e6, 2], [0.6e6, 3], [0.9e6, 3], [1.2e6, 4], [1.4e6, 5]]; // pixels, samples

export class Pace {
  constructor(level = 3) { this.level = level; this.top = LEVELS.length - 1; this.beat = 16.7; this.quick = this.good = this.bad = this.wait = 0; }
  get pixels() { return LEVELS[this.level][0]; }
  get samples() { return LEVELS[this.level][1]; }
  get low() { return this.level === 0; }
  // Samples a frame at full size once still: about the same work as while moving.
  refine(area) { return Math.max(1, Math.round((this.pixels * this.samples) / area)); }
  // On a 120 Hz screen that can't keep up, an even 60 looks better than a mix of the two.
  skip(gap) { return this.half && gap < 12; }
  // A movement starts. True if the drawing size changed.
  begin() { this.bad = 0; this.wait = 2; if (this.good < 150 || this.level >= this.top) return false; this.good = 0; this.level++; return true; }
  // Called with the time since the last frame. True if the drawing size changed.
  frame(gap) {
    // The screen's own rhythm: 16.7 ms at 60 Hz, 8.3 at 120.
    this.quick = !this.half && gap > 4 && gap < this.beat * 0.75 ? this.quick + 1 : 0; if (this.quick > 5) { this.beat = gap; this.quick = 0; }
    if (this.wait) { this.wait--; return false; }
    if (gap < this.beat * 1.5) { this.good++; this.bad = Math.max(0, this.bad - 0.05); return false; }
    this.good = 0; this.bad += gap > 100 ? 2 : 1; if (this.bad < 3) return false;
    this.bad = 0; this.wait = 6;
    if (this.beat < 11 && this.level <= 2) { this.half = true; this.beat = 16.7; return false; }
    if (!this.level) return false;
    this.level = Math.max(0, this.level - (gap > 100 ? 2 : 1)); this.top = this.level; return true;
  }
}
