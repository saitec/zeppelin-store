import * as THREE from 'three';
import { THREAD_PARS, THREAD_SKIN, THREAD_GLOW, THREAD_DIM } from './thread.js';

// Tileable surface grain, adapted from the studio realism kit supplied for this project
// (original code, free to reuse). One height field drives tilt, roughness and colour
// together: that is what tells suede, leather and rubber apart from plastic.
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// rg = slope, b = height
function relief(size, h, gain) {
  const px = new Uint8Array(size * size * 4), m = size - 1; let lo = Infinity, hi = -Infinity;
  for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const H = (x, y) => (h[(y & m) * size + (x & m)] - lo) / (hi - lo || 1), c = (v) => 128 + 127 * Math.max(-1, Math.min(1, v * gain));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = 4 * (y * size + x); px[i] = c(H(x + 1, y) - H(x - 1, y)); px[i + 1] = c(H(x, y + 1) - H(x, y - 1)); px[i + 2] = 255 * H(x, y); px[i + 3] = 255;
  }
  const t = new THREE.DataTexture(px, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Overlapping craters: suede nap, moulded rubber.
function blast(size) {
  const r = rng(11), h = new Float32Array(size * size), m = size - 1;
  for (let n = 0; n < size * size * 0.22; n++) {
    const cx = r() * size, cy = r() * size, rad = 1.3 + 3.2 * r() ** 3, depth = rad * (0.4 + 0.6 * r());
    for (let y = Math.ceil(cy - rad); y <= cy + rad; y++) for (let x = Math.ceil(cx - rad); x <= cx + rad; x++) { const d = ((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad); if (d < 1) h[(y & m) * size + (x & m)] -= depth * (1 - d) * (1 - 2.2 * d); }
  }
  return relief(size, h, 2.4);
}
// Uneven pebbles: leather.
async function pebble(size, pause, cells = 34) {
  const r = rng(5), h = new Float32Array(size * size), step = size / cells, pts = Array.from({ length: cells * cells }, () => [r(), r(), r()]);
  for (let y = 0; y < size; y++) { if (y % 64 === 63) await pause(); for (let x = 0; x < size; x++) {
    const gx = Math.floor(x / step), gy = Math.floor(y / step); let a = 9, b = 9, tone = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = pts[((gy + j + cells) % cells) * cells + ((gx + i + cells) % cells)], d = Math.hypot(gx + i + p[0] - x / step, gy + j + p[1] - y / step); if (d < a) { b = a; a = d; tone = p[2]; } else if (d < b) b = d; }
    h[y * size + x] = smooth(0.02, 0.42, b - a) * (0.75 + 0.25 * tone) - 0.18 * a * a;
  } }
  return relief(size, h, 3.2);
}
let B, P; const blastTex = () => (B ||= blast(512)), pebbleTex = () => P;
// Made before the first material asks for them.
let making; export async function warmGrain(leather, pause) { blastTex(); if (leather) { await pause(); P = await (making ||= pebble(512, pause)); } }

const PARS = `
uniform mat3 normalMatrix; uniform sampler2D kitBlast, kitSkin; uniform vec3 kitPage; uniform float kitSole[9];
varying vec3 vRest, vRestN, vWorldP; vec3 kitW; float kitPx, kitLost = 0.;
// Projected from three sides of the shoe at rest, so it needs no unwrapping and never slides.
// Grain too fine for the screen blurs away; the tilt that is lost comes back as roughness.
vec4 grain(sampler2D t, float f, float amp){
  vec3 p = vRest*f; vec4 o = vec4(.502,.502,0.,0.), x = texture2D(t,p.zy)-o, y = texture2D(t,p.xz+.37)-o, z = texture2D(t,p.xy+.71)-o;
  vec3 s = vec3(0.,x.y,x.x)*kitW.x + vec3(y.x,0.,y.y)*kitW.y + vec3(z.x,z.y,0.)*kitW.z;
  float gone = smoothstep(1.,9.,kitPx*f*512.); kitLost += amp*amp*.55*gone;
  return vec4(-2.*amp*s, mix(x.b*kitW.x+y.b*kitW.y+z.b*kitW.z,.55,gone));
}`;
const SUEDE = `
  g = grain(kitBlast,2.6,.34*skinM); slope += g.xyz; tint *= 1.+.30*skinM*(g.w-.5); rough += .10*skinM*(g.w-.5);
  g = grain(kitBlast,.43,.10*skinM); tint *= 1.+.22*skinM*(g.w-.5);`; // broad, brushed patches
const LEATHER = `
  g = grain(kitSkin,3.1,.17*skinM); slope += g.xyz; float valley = (1.-smoothstep(.12,.55,g.w))*skinM; rough += .14*valley; tint *= 1.-.07*valley;
  g = grain(kitSkin,9.7,.05*skinM); slope += g.xyz; rough += .10*skinM*(.5-g.w);`;
const RUBBER = `
  g = grain(kitBlast,3.6,.24*soleM); slope += g.xyz; rough += soleM*(.16*(g.w-.5)-.30); tint *= 1.+.10*soleM*(g.w-.5);`;

const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('three.js changed near: ' + a.slice(0, 60)); return s.replace(a, () => b); };
export function dress(mat, leather, page, sole, thread, lit, lamp) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { kitBlast: { value: blastTex() }, kitSkin: { value: leather ? pebbleTex() : blastTex() }, kitPage: { value: page }, kitSole: { value: sole }, kitThread: { value: thread }, kitLit: { value: lit }, kitLamp: { value: lamp } });
    s.vertexShader = swap('varying vec3 vRest, vRestN, vWorldP;\n' + s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vRestN = normal; vWorldP = (modelMatrix*vec4(position,1.)).xyz;');
    let f = swap(s.fragmentShader, '#include <common>', '#include <common>\n' + PARS + THREAD_PARS);
    f = swap(f, '#include <map_fragment>', `#include <map_fragment>
      float hi = max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)), sat = 1.-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))/max(hi,1e-3);
      float along = clamp((vRest.x/4.+.5)*8.,0.,7.999); int step9 = int(along); float edge = mix(kitSole[step9],kitSole[step9+1],fract(along));
      float soleM = 1.-smoothstep(edge-.012,edge+.012,vRest.y), skinM = (1.-soleM)*${leather ? '1.' : 'max(smoothstep(.3,.55,sat),1.-smoothstep(.01,.05,hi))'};
      ${leather ? '' : 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.08)) + .006*skinM*(1.-smoothstep(.0,.06,hi));'}${THREAD_SKIN}`);
    f = swap(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + THREAD_GLOW);
    f = swap(f, '#include <opaque_fragment>', THREAD_DIM + '#include <opaque_fragment>');
    f = swap(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 rn = normalize(vRestN); kitW = pow(abs(rn),vec3(6.)); kitW /= kitW.x+kitW.y+kitW.z; kitPx = max(length(dFdx(vRest)),length(dFdy(vRest)));
        vec3 slope = vec3(0.), tint = vec3(1.); float rough = 0.; vec4 g;
        ${leather ? LEATHER : SUEDE}${RUBBER}
        slope -= rn*dot(rn,slope); if (!(dot(normal,normal) > .5)) normal = nonPerturbedNormal; normal = normalize(normal+normalMatrix*slope); diffuseColor.rgb *= tint;
        roughnessFactor = clamp(sqrt(max(0.,(roughnessFactor+rough)*(roughnessFactor+rough)+kitLost)),.05,1.); }`);
    // The room is a sphere around the shoe, not infinitely far away, so reflections slide as it turns.
    f = swap(f, '#include <envmap_physical_pars_fragment>', swap(THREE.ShaderChunk.envmap_physical_pars_fragment, 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
      `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
       { vec3 o = (vWorldP-vec3(0.,1.,0.))/10.4; float b = dot(o,reflectVec); reflectVec = normalize(o+reflectVec*(sqrt(max(b*b-dot(o,o)+1.,0.))-b)); }`));
    // Cards are seen in reflections only; the sampled lamp and sky do the rest. Anything that
    // reflects downwards sees the page, darker close to the shoe.
    f = swap(f, '#include <lights_fragment_maps>', swap(THREE.ShaderChunk.lights_fragment_maps, 'irradiance += getIBLIrradiance( geometryNormal );', '') + `
      { vec3 R = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir,normal),viewMatrix); float cone = mix(.04,.95,material.roughness*material.roughness);
        float reach = vWorldP.y/max(.05,-R.y);
        // Close to the ground, little light gets under the sole.
        float under = clamp(-transformDirectionByInverseViewMatrix(normal,viewMatrix).y*1.4,0.,1.);
        irradiance *= mix(.6,1.,smoothstep(0.,.16,vWorldP.y))*mix(1.,smoothstep(.0,.9,vWorldP.y),under);
        float below = 1.-smoothstep(.15,.6,-normalize(vRestN).y); reflectedLight.directDiffuse *= below; reflectedLight.directSpecular *= below; radiance *= .15+.85*below; // the lamps never reach the underside radiance = mix(radiance, kitPage*mix(.12,1.,smoothstep(0.,2.2,reach)), .85*smoothstep(cone*.5+.02,-cone*.5-.02,R.y));
        ${leather ? '' : '// Suede drinks light: a room reflected in it reads as a pale haze that slides as it turns.\n        radiance *= .08+.92*soleM; reflectedLight.directSpecular *= .2+.8*soleM;'} }`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'zeppelin' + leather;
}
