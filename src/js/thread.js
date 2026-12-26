import * as THREE from 'three';
import { SEAMS } from './seams.js';

// The stitches, drawn on a canvas that lies over the shoe like its photo does.
// red: the thread, one stitch at a time. green: the glow it throws on the leather around it.
// blue: how far along its seam a point is, so the light can run from one end to the other.
const W = 2000, H = 960;
export const SEAM = (url) => SEAMS[/shoe-(\w+)-\d/.exec(url)?.[1]];

function trace(x, p) {
  x.beginPath(); x.moveTo(p[0], p[1]); const n = p.length / 2, at = (i) => { i = Math.max(0, Math.min(n - 1, i)); return [p[i * 2], p[i * 2 + 1]]; };
  for (let i = 0; i < n - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); x.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
}
let none;
export function threads(url) {
  const s = SEAM(url); if (!s) { if (!none) { none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true; } return none; }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighten'; x.lineJoin = 'round';
  for (const p of s.lines) { // soft glow: wide faint lines under narrow bright ones
    trace(x, p); x.lineCap = 'round'; for (let w = 46; w > 4; w -= 3) { x.lineWidth = w; x.strokeStyle = `rgb(0,${Math.round(235 * (1 - w / 49) ** 2.2)},0)`; x.stroke(); }
    x.lineCap = 'butt'; const n = p.length / 2; let long = 0; const L = [0]; for (let i = 1; i < n; i++) L.push((long += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1])));
    x.lineWidth = 48; for (let i = 1; i < n; i++) { const g = x.createLinearGradient(p[i * 2 - 2], p[i * 2 - 1], p[i * 2], p[i * 2 + 1]), at = (d) => `rgb(0,0,${Math.round((255 * d) / long)})`; g.addColorStop(0, at(L[i - 1])); g.addColorStop(1, at(L[i])); x.strokeStyle = g; x.beginPath(); x.moveTo(p[i * 2 - 2], p[i * 2 - 1]); x.lineTo(p[i * 2], p[i * 2 + 1]); x.stroke(); }
    x.lineCap = 'round'; x.setLineDash([s.dash[0] - s.wide * 0.6, s.dash[1] + s.wide * 0.6]); trace(x, p); for (const [w, v] of [[1.5, 90], [1.1, 190], [0.7, 255]]) { x.lineWidth = s.wide * w; x.strokeStyle = `rgb(${v},0,0)`; x.stroke(); } x.setLineDash([]);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

export const THREAD_PARS = `
uniform sampler2D kitThread; uniform vec4 kitLit; uniform vec4 kitLamp; float kitOn; vec4 kitT;`;
// kitLit: how close we are, how far the light has run, how much the room dims, unused.
// kitLamp: where the mouse is on the screen, how wide its light, how strong.
export const THREAD_SKIN = `
  { kitT = texture2D(kitThread, vMapUv); kitT *= smoothstep(.0,.35,abs(normalize(vRestN).z));
    float ran = smoothstep(kitT.b, kitT.b+.05, kitLit.y*1.08), head = exp(-pow((kitLit.y*1.08-kitT.b-.02)/.045,2.))*step(kitLit.y,.999);
    vec2 q = (gl_FragCoord.xy-kitLamp.xy)/kitLamp.z; float near = exp(-dot(q,q))*kitLamp.w;
    kitOn = max(kitLit.x*(ran+1.6*head), near);
    diffuseColor.rgb *= 1.-kitLit.z*(1.-.45*kitT.g*min(kitOn,1.)); // the room goes quiet
    diffuseColor.rgb *= mix(vec3(1.), vec3(1.,.8,.58), min(1.,kitT.g*kitOn)); diffuseColor.rgb *= 1.-.85*kitT.r*min(1.,kitOn); }`;
export const THREAD_GLOW = `
  totalEmissiveRadiance += kitOn*(vec3(1.55,.72,.2)*kitT.r + vec3(1.,.42,.1)*(.1*kitT.g+.3*kitT.g*kitT.g)*(1.-kitT.r));`;
export const THREAD_DIM = `
  outgoingLight = (outgoingLight-totalEmissiveRadiance)*(1.-.75*kitLit.z*(1.-.4*kitT.g))+totalEmissiveRadiance;
`;
