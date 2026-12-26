import * as THREE from 'three';
import { COPIES } from './shade.js';

// Turns one side-on cut-out into a solid you can turn. The outline of the photo
// gives the profile, a sneaker-last footprint gives the width, and the photo is
// the skin. No 3D model needed, so any new cut-out works straight away.
export const SHOE_LENGTH = 4, SOLE = 0.44; // in scene units
// Where the rubber stops and the upper starts, read off the photos at nine even steps from heel
// to toe. It dips in the middle. New cut-out with another sole? Measure it again.
export const soleLine = (leather) => (leather ? [0.41, 0.41, 0.405, 0.392, 0.365, 0.345, 0.345, 0.37, 0.44] : [0.405, 0.355, 0.342, 0.325, 0.289, 0.252, 0.248, 0.292, 0.44]);
const soleAt = (x, line) => { const p = Math.min(7.999, Math.max(0, (x / SHOE_LENGTH + 0.5) * 8)), i = Math.floor(p); return line[i] + (line[i + 1] - line[i]) * (p - i); };
const L = SHOE_LENGTH;

const footprint = (u) => {
  const pts = [[0, 0.115], [0.18, 0.125], [0.42, 0.112], [0.72, 0.158], [0.88, 0.14], [1, 0.1]];
  let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
  const [a, b] = [pts[i], pts[i + 1]];
  let t = (u - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t);
  const w = a[1] + (b[1] - a[1]) * t;
  const end = (d, r) => (d >= r ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / r) ** 2)));
  return w * end(u, 0.1) * end(1 - u, 0.17) * L;
};

export async function buildGeometry(img, pause) {
  const W = 2000, H = 960, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, W, H);
  const a = x.getImageData(0, 0, W, H).data;
  const top = new Float32Array(W).fill(-1), bot = new Float32Array(W);
  let x0 = W, x1 = 0;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) if (a[(j * W + i) * 4 + 3] > 110) {
    if (top[i] < 0) top[i] = j; bot[i] = j + 1; x0 = Math.min(x0, i); x1 = Math.max(x1, i);
  }
  // Where the heel or toe curves in, the skin uses the nearest solid pixel in that row.
  const rowL = new Int16Array(H).fill(-1), rowR = new Int16Array(H);
  for (let j = 0; j < H; j++) for (let i = x0; i <= x1; i++) if (a[(j * W + i) * 4 + 3] > 200) { if (rowL[j] < 0) rowL[j] = i; rowR[j] = i; }
  await pause();
  // Pull the outline a few pixels inside the photo, then smooth it. The mesh itself
  // is the shoe's edge, so it stays crisp at any angle.
  const pass = (arr, R, f) => { const o = arr.slice(); for (let i = x0; i <= x1; i++) o[i] = f(arr.subarray(Math.max(x0, i - R), Math.min(x1, i + R) + 1)); return o; };
  const mean = (v) => { let n = 0; for (const e of v) n += e; return n / v.length; };
  const sTop = pass(pass(pass(top, 3, (v) => Math.max(...v)), 3, mean), 3, mean).map((v) => v + 1.5);
  // The sole's edge is a long, even curve on a real shoe. Any ripple comes from the cut-out, so smooth it hard, but not at the tips where it turns up.
  const near = pass(pass(bot, 3, (v) => Math.min(...v)), 3, mean), edge = near.map((v) => v - 15), long = pass(pass(near, 44, mean), 30, mean);
  const sBot = near.map((v, i) => { const f = Math.min(1, Math.max(0, (Math.min(i - x0, x1 - i) - 60) / 90)); return v + (long[i] - v) * f - 1.5; });
  // The outline has a small notch where the toe meets the sole. Turned towards you it would be a dent, so bridge it.
  for (let i = x1 - 170; i < x1 - 4;) { let to = i + 1, best = 1e9; for (let j = i + 1; j <= x1 - 4; j++) { const m = (sTop[j] - sTop[i]) / (j - i); if (m <= best) { best = m; to = j; } } for (let j = i + 1; j < to; j++) sTop[j] += (sTop[i] + best * (j - i) - sTop[j]) * 0.85; i = to; }
  x0 += 2; x1 -= 2;
  const at = (arr, p) => { const i = Math.floor(p), f = p - i; return arr[i] * (1 - f) + arr[Math.min(x1, i + 1)] * f; };
  const NX = 260, NY = 110, k = L / (x1 - x0), mid = (x0 + x1) / 2;
  let base = 0; for (let i = x0; i <= x1; i++) base = Math.max(base, bot[i]);
  const pos = [], uv = [], idx = [], soleH = SOLE;
  for (const side of [1, -1]) {
    await pause(); const off = pos.length / 3;
    for (let i = 0; i <= NX; i++) {
      // More columns at the heel and toe, where the shape turns fastest.
      const v = i / NX, u = v * 0.35 + (0.5 - 0.5 * Math.cos(Math.PI * v)) * 0.65, px = x0 + (x1 - x0) * u;
      // The very tips borrow the outline from slightly further in, so they close cleanly.
      const inn = Math.min(x1 - 10, Math.max(x0 + 10, px)), t0 = at(sTop, inn), b0 = at(sBot, inn), w = footprint(u);
      const q = Math.sqrt(Math.max(0, 1 - ((px - inn) / 10.5) ** 2)), m = (t0 + b0) / 2, t = m + (t0 - m) * q, b = m + (b0 - m) * q;
      // Where the sole sticks out past the upper, its top has to be joined across too.
      const lid = 1 - THREE.MathUtils.smoothstep((base - t) * k, soleH + 0.05, soleH + 0.4), out = Math.max(0, b0 - at(edge, inn)) * q;
      const h = Math.max(0.05, (base - t) * k - soleH);
      for (let j = 0; j <= NY; j++) {
        const s = 0.5 - 0.5 * Math.cos(Math.PI * (j / NY)), py = b + (t - b) * s, y = (base - py) * k;
        const r = Math.min(1, Math.max(0, (y - soleH) / h));
        const z = w * (1 - 0.05 * THREE.MathUtils.smoothstep(y, soleH - 0.12, soleH + 0.12)) * Math.sqrt(1 - (1 - Math.min(1, ((b - py) * k) / 0.045)) ** 2)
          * Math.pow(1 - Math.pow(r, 2.3), 1 / 2.1) * (1 - lid * (1 - Math.sqrt(1 - (1 - Math.min(1, (1 - s) * 10)) ** 2)));
        // The photo shows the sole arching a little. On the ground it lies flat, but for the toe.
        const lift = (base - b0) * k * (0.92 - 0.45 * THREE.MathUtils.smoothstep(u, 0.84, 1)), flat = y - lift * Math.max(0, 1 - y / soleH);
        const look = py - out * Math.min(1, Math.max(0, 1 - (b - py) * k / soleH)); // the skin stays inside the photo where the smoothed edge steps outside it
        pos.push((px - mid) * k, flat, z * side); const row = Math.min(H - 1, Math.max(0, Math.round(look))), solid = rowL[row] < 0 ? inn : Math.min(rowR[row] - 8, Math.max(rowL[row] + 8, inn));
        uv.push(solid / W, 1 - look / H);
      }
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const p = off + i * (NY + 1) + j, q = p + NY + 1;
      side > 0 ? idx.push(p, q, p + 1, q, q + 1, p + 1) : idx.push(p, p + 1, q, q, p + 1, q + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  await pause(); g.setIndex(idx); g.computeVertexNormals(); g.userData = { NX, NY };
  // Leather bridges the steps in the outline. Even the light out along the shoe, or each step throws a stripe down the side.
  await pause(); const N = g.attributes.normal.array, was = N.slice(), R = 14;
  for (let s = 0; s < 2; s++) for (let i = 4; i <= NX - 4; i++) for (let j = 0; j <= NY; j++) {
    const up = pos[((s * (NX + 1) + i) * (NY + 1) + j) * 3 + 1], keep = 1 - THREE.MathUtils.smoothstep(up, soleH, soleH + 0.1) * (1 - THREE.MathUtils.smoothstep(j / NY, 0.86, 1)), r = Math.min(R, i - 1, NX - i - 1), o = ((s * (NX + 1) + i) * (NY + 1) + j) * 3, v = [0, 0, 0]; if (keep > 0.99) continue;
    for (let d = -r; d <= r; d++) { const w = 1 + Math.cos((Math.PI * d) / (r + 1)), p = o + d * (NY + 1) * 3; for (let c = 0; c < 3; c++) v[c] += was[p + c] * w; }
    const l = Math.hypot(...v) || 1; for (let c = 0; c < 3; c++) N[o + c] = was[o + c] * keep + (v[c] / l) * (1 - keep);
  }
  return g;
}

// The same shoe with about a twentieth of the triangles, used only for the shadow on the ground. It
// borrows the full shoe's points and skips most of them.
export function caster(full) {
  const { NX, NY } = full.userData, idx = [], X = 4, Y = 5, off = (NX + 1) * (NY + 1);
  for (const s of [0, off]) for (let i = 0; i < NX; i += X) for (let j = 0; j < NY; j += Y) {
    const p = s + i * (NY + 1) + j, q = p + X * (NY + 1); idx.push(p, q, p + Y, q, q + Y, p + Y);
  }
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = COPIES; g.setAttribute('position', full.attributes.position); g.setIndex(idx);
  const m = new THREE.Mesh(g); m.frustumCulled = false; return m;
}

// Spread the photo's edge colours outwards, so no dark fringe shows at the outline.
export function skin(img) {
  const c = document.createElement('canvas'); c.width = 2000; c.height = 960; const x = c.getContext('2d');
  for (const r of [36, 24, 16, 8, 4, 2]) for (let a = 0; a < 12; a++) x.drawImage(img, Math.cos(a * 0.5236) * r, Math.sin(a * 0.5236) * r, 2000, 960);
  x.drawImage(img, 0, 0, 2000, 960); return c;
}

// Panels have thickness. The two suedes are told apart by colour, and the height drops into
// a groove wherever one meets the other, so every panel gets a rounded edge.
async function panels(img, pause) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 480; const x = c.getContext('2d', { willReadFrequently: true }), n = 480000;
  x.filter = 'blur(2px)'; x.drawImage(img, 0, 0, 1000, 480); const id = x.getImageData(0, 0, 1000, 480), d = id.data, own = d.slice();
  const suede = (i) => { const hi = Math.max(d[i], d[i + 1], d[i + 2]); return d[i + 3] > 240 && (hi - Math.min(d[i], d[i + 1], d[i + 2])) / (hi || 1) > 0.3; };
  let A = [255, 200, 90], B = [20, 10, 5];
  for (let k = 0; k < 6; k++) { const s = [0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < n * 4; i += 44) if (suede(i)) { const o = near(d, i, A, B) ? 0 : 4; s[o] += d[i]; s[o + 1] += d[i + 1]; s[o + 2] += d[i + 2]; s[o + 3]++; } A = [0, 1, 2].map((q) => s[q] / (s[3] || 1)); B = [4, 5, 6].map((q) => s[q] / (s[7] || 1)); }
  await pause(); for (let i = 0; i < n * 4; i += 4) { const v = near(own, i, A, B) ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  x.filter = 'none'; x.putImageData(id, 0, 0); x.filter = 'blur(5px)'; x.drawImage(c, 0, 0); const e = x.getImageData(0, 0, 1000, 480).data, out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.min(1, Math.abs(e[i * 4] / 127.5 - 1) * 1.15) * 30 - 24;
  return out;
}
const near = (d, i, A, B) => (d[i] - A[0]) ** 2 + (d[i + 1] - A[1]) ** 2 + (d[i + 2] - A[2]) ** 2 < (d[i] - B[0]) ** 2 + (d[i + 1] - B[1]) ** 2 + (d[i + 2] - B[2]) ** 2;

// Local contrast only, so stitches and nap catch the light but colour blocks don't.
export async function reliefTexture(img, leather, pause) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 480;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, 1000, 480); const a = x.getImageData(0, 0, 1000, 480);
  x.clearRect(0, 0, 1000, 480); x.filter = 'blur(5px)'; x.drawImage(img, 0, 0, 1000, 480); x.filter = 'none';
  const b = x.getImageData(0, 0, 1000, 480).data, d = a.data;
  await pause(); const puff = leather ? null : await panels(img, pause); await pause();
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i + 3] < 200 || b[i + 3] < 240 ? 128 : 128 + ((d[i] + d[i + 1] + d[i + 2]) - (b[i] + b[i + 1] + b[i + 2])) / 3 + (puff ? puff[i / 4] : 0);
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  x.putImageData(a, 0, 0);
  return new THREE.CanvasTexture(c);
}


// Suede is never a clean edge: it carries a short nap. These are loose fibres standing off
// the surface, coloured from the photo underneath. They skip the sole, laces and stitching.
// Each is thinner than a pixel, so it is drawn a pixel wide and mostly see-through.
export async function buildNap(geo, canvas, pause, thread, count = 46000) {
  const sewn = thread?.image?.getContext?.('2d').getImageData(0, 0, 2000, 960).data; // no fur over a seam
  const px = canvas.getContext('2d').getImageData(0, 0, 2000, 960).data, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, I = geo.index;
  const line = soleLine(false), pos = [], nor = [], col = [], tip = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), c = new THREE.Color();
  for (let tries = 0; tries < count * 3 && tip.length < count * 2; tries++) {
    if (tries % 12000 === 11999) await pause();
    const f = ((Math.random() * I.count) / 3 | 0) * 3, ids = [I.getX(f), I.getX(f + 1), I.getX(f + 2)];
    let a = Math.random(), b = Math.random(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    ids.forEach((k, j) => v[j].fromBufferAttribute(P, k));
    const p = v[0].clone().multiplyScalar(1 - a - b).addScaledVector(v[1], a).addScaledVector(v[2], b);
    if (p.y < soleAt(p.x, line) + 0.03) continue;
    const x = U.getX(ids[0]) * 1999 | 0, y = (1 - U.getY(ids[0])) * 959 | 0, q = (y * 2000 + x) * 4, hi = Math.max(px[q], px[q + 1], px[q + 2]), lo = Math.min(px[q], px[q + 1], px[q + 2]);
    if (sewn?.[q + 1] > 90 || px[q + 3] < 200 || (hi - lo) / (hi || 1) < 0.24 || hi < 26) continue;
    n.fromBufferAttribute(N, ids[0]);
    const len = 0.003 + Math.random() ** 3 * 0.007, lean = 0.75;
    const t = p.clone().addScaledVector(n, len).add(new THREE.Vector3((Math.random() - 0.65) * lean * len, (Math.random() - 0.7) * lean * len, (Math.random() - 0.5) * lean * len));
    c.setRGB(px[q] / 255, px[q + 1] / 255, px[q + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.92 + Math.random() * 0.3);
    pos.push(p.x, p.y, p.z, t.x, t.y, t.z); for (let k = 0; k < 2; k++) { nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); tip.push(k); }
  }
  const g = new THREE.BufferGeometry(), at = (k, d, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(d, s));
  at('position', pos, 3); at('normal', nor, 3); at('color', col, 3); at('tip', tip, 1);
  const m = new THREE.ShaderMaterial({
    uniforms: { keyDir: { value: new THREE.Vector3(0, 1, 0) }, keyL: { value: new THREE.Color() }, up: { value: new THREE.Color() }, dn: { value: new THREE.Color() }, fine: { value: 1 } },
    vertexShader: `attribute vec3 color; attribute float tip; uniform vec3 keyDir, keyL, up, dn; varying vec3 c; varying float a;
      void main(){ vec3 n = normalize(mat3(modelMatrix) * normal + vec3(0., 1e-4, 0.)); float k = clamp((dot(n, keyDir) + .25) / 1.25, 0., 1.);
        c = pow(color, vec3(1.12)) * (keyL * k + mix(dn, up, n.y * .5 + .5) * .75) * (.85 + .2 * tip); a = mix(.5, .06, tip); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    transparent: true, depthWrite: false,
    fragmentShader: 'uniform float fine; varying vec3 c; varying float a; void main(){ gl_FragColor = vec4(clamp(c, 0., 4.), clamp(a * fine, 0., 1.)); }',
  });
  return new THREE.LineSegments(g, m);
}
