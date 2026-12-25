// Does the 3D shoe hold an even pace? Drags it, in numbers, on six make-believe devices from
// a fast 120 Hz laptop to an old phone, and counts frames that take longer than the one before.
import { Pace } from '../src/js/pace.js';

// Millions of pixels shaded per ms, fixed cost of a sample in ms, pixels at full size.
const DEVICES = [['fast laptop, 60 Hz', 60, 2.2, 0.25, 2.6], ['fast laptop, 120 Hz', 120, 2.2, 0.25, 2.6], ['plain laptop, 60 Hz', 60, 0.7, 0.6, 2.6], ['good phone, 120 Hz', 120, 0.5, 0.6, 1.1], ['middling phone, 60 Hz', 60, 0.22, 1, 1.1], ['old phone, 60 Hz', 60, 0.08, 2, 1.1]];
let bad = 0;
for (const [name, hz, speed, fixed, full] of DEVICES) {
  const beat = 1000 / hz, pace = new Pace(full < 2 ? 2 : 3); let seed = 7, uneven = 0, count = 0, total = 0, gap = beat;
  const wobble = () => 0.9 + 0.2 * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let drag = 0; drag < 12; drag++) {
    pace.begin();
    for (let t = 0; t < 1500; t += gap) {
      const was = gap; pace.frame(gap);
      const work = pace.samples * (Math.min(full, pace.pixels / 1e6) / speed + fixed) * wobble() + 1;
      gap = Math.max(1, Math.ceil(work / beat)) * beat; if (pace.half) gap = Math.max(gap, 1000 / 60);
      if (drag > 1) { count++; total += gap; if (Math.abs(gap - was) > 2) uneven++; }
    }
  }
  const fps = Math.round((count * 1000) / total), ok = fps >= 55 && uneven / count < 0.03; if (!ok) bad++;
  console.log(`${ok ? 'ok ' : 'NO '} ${name}: ${fps} frames a second, ${((100 * uneven) / count).toFixed(1)}% uneven`);
}
if (bad) { console.error('The 3D shoe would stutter. Look at LEVELS and frame() in src/js/pace.js'); process.exit(1); }
