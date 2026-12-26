import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildGeometry, caster, skin, reliefTexture, buildNap, SHOE_LENGTH as L, soleLine } from './shoe-mesh.js';
import { dress, warmGrain } from './grain.js';
import { threads } from './thread.js';
import { Shade } from './shade.js';
import { Pace } from './pace.js';

// One steady light: the shoe looks the same moving and still. The soft shadow on the page is
// the real one, added up from many fixed lamp and sky positions, all drawn in one go (shade.js).
// Once the shoe is still, a few more pictures, each moved by a fraction of a pixel, sharpen the
// edges. Nothing about the light changes then. After that it stops drawing altogether.
// It turns further towards the toe. Past MAX_YAW the heel shows, and the name on it can't be read off one side photo.
const MIN_YAW = -0.52, MAX_YAW = 0.26, MAX_PITCH = 0.22, STILL = 16;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Lets the browser draw and answer taps between two heavy steps.
const breathe = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
const V = THREE.Vector3, C = (s) => new THREE.Color(s);

// key: a big soft lamp (size 1 = 1.3 by 0.9 shoe lengths). sky / floor: light from above, and bounced off the page.
export const LIGHTS = {
  Noon: { key: 2.8, keyC: '#fff3de', pos: [-3.2, 6, 5], size: 0.85, sky: '#eef3ff', amb: 0.6, floor: 0.7, rim: 0.6, rimC: '#ffffff', shade: 1.15, expo: 1.04 },
  Dusk: { key: 3.1, keyC: '#ffb482', pos: [-6.6, 2.3, 3.4], size: 0.5, sky: '#c9c2e6', amb: 0.78, floor: 0.7, rim: 1.8, rimC: '#8fb2ff', shade: 1.15, expo: 1.3 },
  Night: { key: 2.5, keyC: '#dfe8ff', pos: [3.8, 6, 2.6], size: 0.34, sky: '#8ea2da', amb: 0.44, floor: 0.4, rim: 3.4, rimC: '#ffb765', shade: 0.8, expo: 1.12 },
};

// Where the camera can go for a closer look: a point on the shoe (heel -2 to toe 2, height, depth),
// how close, and which way the shoe turns to show it.
export const PARTS = {
  whole: null,
  stitches: { at: [0.75, 0.86, 0.5], k: 2.7, yaw: 0.1, pitch: 0.1, glow: 1, dim: 0.72 },
  upper: { at: [0.25, 0.97, 0.45], k: 2.5, yaw: 0.12, pitch: 0.1, glow: 0.4, dim: 0.08 }, toe: { at: [1.25, 0.6, 0.45], k: 1.9, yaw: -0.38, pitch: 0.16 },
  collar: { at: [-1.05, 1.3, 0.35], k: 1.85, yaw: 0.34, pitch: 0.21 }, laces: { at: [0.35, 1.2, 0.2], k: 1.95, yaw: -0.22, pitch: 0.2 },
  heel: { at: [-1.6, 0.85, 0.3], k: 1.8, yaw: 0.4, pitch: 0.08 }, sole: { at: [0.3, 0.2, 0.6], k: 1.7, yaw: -0.16, pitch: 0.03 }, tag: { at: [-0.1, 1.4, 0.12], k: 2.1, yaw: -0.1, pitch: 0.16 },
};

// An even spread of points.
const R = Array.from({ length: 8 }, (_, d) => { let g = 2; for (let i = 0; i < 30; i++) g = (1 + g) ** (1 / 9); return g ** -(d + 1); });
const rnd = (i, d) => (0.5 + R[d] * ((i * [1, 7, 11, 13, 17, 19, 23, 29][d]) % 4096)) % 1;

const quad = (uniforms, fragmentShader, extra) => new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', ...extra,
}));

export class Viewer {
  constructor(flat) {
    this.el = document.createElement('div'); this.el.className = 'viewer';
    this.canvas = document.createElement('canvas');
    // The photo the server sent stays up until the 3D picture is ready to take over from it.
    this.fallback = flat; this.el.append(flat, this.canvas);
    this.el.tabIndex = 0; this.el.setAttribute('role', 'img');
    this.yaw = this.tYaw = -0.3; this.pitch = this.tPitch = 0.09; this.sway = this.tSway = this.spin = this.lean = 0;
    this.aim = { x: 0, y: 0.8, z: 0, w: 0, k: 1 }; this.tAim = { ...this.aim };
    // The lit stitches: how bright, how far the light has run, how much the room dims. And a small lamp under the mouse.
    this.lit4 = new THREE.Vector4(0, 0, 0, 0); this.lamp = new THREE.Vector4(-1e4, 0, 1, 0); this.tLit = { x: 0, z: 0 }; this.tip = [0, 0]; this.tLamp = 0;
    this.cache = new Map(); this.leaving = []; this.i = 0; this.weight = 0; this.vy = 0; this.pace = new Pace(innerWidth < 820 ? 2 : 3); this.scrolled = -1e9;
    this.field = C('#f0c65a'); this.tField = C('#f0c65a'); this.page = C('#000'); // page: how bright the lit page is, for reflections
    try { this.r = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, premultipliedAlpha: true }); } catch { this.canvas.remove(); return; }
    this.r.autoClear = false; this.r.setClearColor(0, 0); this.r.toneMapping = THREE.NoToneMapping;
    this.setup(); this.setLight('Noon', true);
    this.canvas.addEventListener('webglcontextlost', () => this.quit('the graphics card let go'));
    new ResizeObserver(() => this.resize()).observe(this.el);
    new IntersectionObserver(([e]) => { this.on = e.isIntersecting; if (this.on) this.kick(); }).observe(this.el);
    addEventListener('scroll', () => { this.scrolled = performance.now(); }, { passive: true });
    this.controls();
  }

  setup() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(20, 1, 0.5, 60);
    this.key = new THREE.DirectionalLight(); this.key.target.position.set(0, 0.6, 0); this.scene.add(this.key, this.key.target);
    this.fill = new THREE.HemisphereLight(); this.rim = new THREE.DirectionalLight(); this.rim.position.set(-3, 3.4, -4);
    this.scene.add(this.fill, this.rim);

    this.shade = new Shade(); this.scene.add(this.shade.ground);

    // The room, seen only in reflections: dark, with a few feathered cards. Shape comes
    // from the dark gaps between them.
    const box = new THREE.Scene(), card = (p, w, h, v, tint = '#fff', roll = 0) => {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: C(tint).multiplyScalar(v) } },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 u;uniform vec3 c;void main(){vec2 e=smoothstep(vec2(0.),vec2(.16),u)*smoothstep(vec2(0.),vec2(.16),1.-u);gl_FragColor=vec4(c*e.x*e.y,1.);}' }));
      b.position.set(...p); b.lookAt(0, 0, 0); b.rotateZ(roll); box.add(b);
    };
    box.background = new THREE.Color(0.1, 0.102, 0.11);
    card([-4, 5, 5], 5, 3.4, 2.4, '#fff3e2', 0.2); card([6, 2.2, 2], 1.4, 6.5, 3.4, '#e8f0ff', 0.12); card([-6.5, 1, -2], 1.8, 7, 2.6, '#eef3ff');
    card([0, 6.5, -3], 9, 2.2, 3.8); card([1.5, 1.2, 7.5], 0.5, 5, 1.5, '#fff', -0.5);
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(box, 0.012).texture; pm.dispose();

    this.add = quad({ t: { value: null } }, 'uniform sampler2D t;varying vec2 u;void main(){vec4 c=texture2D(t,u);if(any(isnan(c))||any(isinf(c)))c=vec4(0.);gl_FragColor=min(c,vec4(7.));}',
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor });
    // One film curve, once, at the very end. Part of it holds the hue, so rust stays rust.
    this.out = quad({ t: { value: null }, expo: { value: 1 } }, `uniform sampler2D t;uniform float expo;varying vec2 u;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 curve(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
      vec3 film(vec3 c){float p=max(c.r,max(c.g,c.b));return mix(curve(c),c/max(p,1e-4)*curve(vec3(p)),.45);}
      void main(){vec4 c=texture2D(t,u);float a=clamp(c.a,0.,1.);if(a<.002){gl_FragColor=vec4(0.);return;}
        vec3 k=film(max(c.rgb/a,0.)*expo)*.988+vec3(.0025,.003,.0045);
        k=mix(12.92*k,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k));
        k+=(h(gl_FragCoord.xy)-.5)*.022*(1.-.5*k.g);
        gl_FragColor=vec4(clamp(k,0.,1.)*a,a);}`, { blending: THREE.NoBlending });
  }

  controls() {
    this.button();
    let p = null;
    this.el.addEventListener('pointerdown', (e) => { this.spin = 0; if (p && e.pointerType === 'touch') { this.two = { a: p, b: { x: e.clientX, y: e.clientY, id: e.pointerId }, far: Math.hypot(e.clientX - p.x, e.clientY - p.y) }; return; } p = { id: e.pointerId, at: this.at, x: e.clientX, y: e.clientY, yaw: this.tYaw, pitch: this.tPitch, d: 0, t: e.timeStamp }; this.held = true; this.el.setPointerCapture(e.pointerId); this.el.classList.add('held'); });
    this.el.addEventListener('pointermove', (e) => {
      const b = this.el.getBoundingClientRect(); this.tip = [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2];
      if (this.two) { // two fingers: apart goes closer, together goes back
        const t = this.two; (e.pointerId === t.b.id ? t.b : t.a).nx = e.clientX; (e.pointerId === t.b.id ? t.b : t.a).ny = e.clientY; const now = Math.hypot((t.a.nx ?? t.a.x) - (t.b.nx ?? t.b.x), (t.a.ny ?? t.a.y) - (t.b.ny ?? t.b.y));
        if (now > t.far * 1.2) this.closer(true); else if (now < t.far * 0.8) this.closer(false); return;
      }
      if (e.pointerType === 'mouse') this.tLamp = 1;
      if (this.near) { if (e.pointerType === 'mouse') this.roam(this.tip[0] * 1.05, this.tip[1] * 1.1); else if (p) this.roam(p.at[0] - ((e.clientX - p.x) / b.width) * 1.5, p.at[1] + ((e.clientY - p.y) / b.height) * 2); return this.kick(); }
      if (!p) { // The shoe leans a little towards the mouse.
        if (calm || e.pointerType !== 'mouse') return;
        this.tSway = ((e.clientX - b.left) / b.width - 0.5) * 0.16; return this.kick();
      }
      p.d = Math.max(p.d, Math.hypot(e.clientX - p.x, e.clientY - p.y)); if (p.d > 4) this.touched = true;
      const was = this.tYaw, gap = Math.max(1, e.timeStamp - p.t); p.t = e.timeStamp;
      this.tYaw = THREE.MathUtils.clamp(p.yaw + (e.clientX - p.x) * 0.005, MIN_YAW, MAX_YAW);
      if (Math.abs(p.yaw + (e.clientX - p.x) * 0.005 - this.tYaw) > 0.12) this.more();
      this.spin = THREE.MathUtils.lerp(this.spin, ((this.tYaw - was) / gap) * 1000, 0.5);
      this.tPitch = THREE.MathUtils.clamp(p.pitch + (e.clientY - p.y) * 0.003, 0.02, MAX_PITCH);
      this.kick();
    });
    const up = (e) => { if (this.two) { this.two = null; p = null; this.held = false; this.el.classList.remove('held'); return; } if (p && p.d < 5 && !this.near) this.hop(); if (!p || calm || e.timeStamp - p.t > 80) this.spin = 0; this.held = false; this.kick(); p = null; this.el.classList.remove('held'); };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', () => { p = this.two = null; this.held = false; this.spin = 0; this.el.classList.remove('held'); });
    this.el.addEventListener('pointerleave', () => { this.tSway = 0; this.tLamp = 0; this.kick(); });
    this.el.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); if (Math.abs(e.deltaY) > 1) this.closer(e.deltaY < 0); }, { passive: false });
    this.el.addEventListener('keydown', (e) => {
      if (this.near) { const m = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.3], ArrowDown: [0, -0.3] }[e.key]; if (m) { e.preventDefault(); this.roam(this.at[0] + m[0], this.at[1] + m[1]); } if (e.key === 'Escape') this.closer(false); return; }
      const d = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key]; if (!d) return;
      e.preventDefault(); this.touched = true;
      this.tYaw = THREE.MathUtils.clamp(this.tYaw + d, MIN_YAW, MAX_YAW); this.kick();
    });
  }

  // One photo can't show the back. Pull past the end and the hint leads to the photos that do.
  more() {
    const h = this.el.closest('section,article')?.querySelector('.hint'), a = h?.querySelector('a'); if (!a) return;
    const buy = [...document.querySelectorAll('[data-hero] .hero-buy')].find((x) => !x.hidden)?.querySelector('a.btn'); if (buy) a.href = `${buy.href.split('#')[0]}#photos`;
    h.classList.add('every');
  }

  // Is the shoe really there? Reads one line of dots across the middle, once.
  drawn() {
    const gl = this.r.getContext(), row = new Uint8Array(this.W * 4); gl.readPixels(0, Math.round(this.H * 0.42), this.W, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
    let solid = 0, lit = 0; for (let i = 0; i < row.length; i += 4) if (row[i + 3] > 200) { solid++; if (row[i] + row[i + 1] + row[i + 2] > 30) lit++; }
    return solid > this.W * 0.1 && lit > solid * 0.3;
  }
  // Gives the place back to the photo. stage.js decides whether to try again.
  quit(why) { if (this.dead) return; this.dead = true; this.el.classList.remove('live'); this.el.dispatchEvent(new CustomEvent('quit', { bubbles: true, detail: why })); }

  mount(host) { host.append(this.el); this.resize(); }

  resize() {
    if (!this.r) return;
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    const ratio = Math.min(this.pace.low ? 1 : devicePixelRatio, innerWidth < 820 ? 1.75 : 2, Math.sqrt(2.6e6 / (w * h))), W = Math.round(w * ratio), H = Math.round(h * ratio);
    if (this.W === W && this.H === H) return this.kick();
    this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    const float = this.r.extensions.has('EXT_float_blend') && this.r.extensions.has('EXT_color_buffer_float');
    this.rest = this.rig(this.rest, W, H, float); this.move = this.moveRig(); this.on3d = null;
    this.weight = 0; this.cam.aspect = w / h;
    // Fit the shoe's length to the box, whatever shape the box is.
    const t = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    this.dist = Math.max((L * 1.2) / 2 / (t * this.cam.aspect), 2.75 / 2 / t); this.kick();
  }

  // A place to draw one sample, and one to add them up in.
  rig(old, W, H, float) {
    old?.shot.dispose(); old?.sum.dispose(); const f = float ? THREE.NearestFilter : THREE.LinearFilter;
    return { W, H, shot: new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), sum: new THREE.WebGLRenderTarget(W, H, { type: float ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: f, magFilter: f }) };
  }
  moveRig() { const s = Math.min(1, Math.sqrt(this.pace.pixels / (this.W * this.H))); return this.rig(this.move, Math.round(this.W * s), Math.round(this.H * s)); }
  use(rig) { if (this.on3d !== rig) { this.on3d = rig; this.weight = 0; } }

  // Goes in on one part of the shoe, or back out to all of it.
  look(part) {
    const p = PARTS[part]; if (this.near) { this.near = false; this.el.classList.remove('roam'); this.el.dispatchEvent(new CustomEvent('near', { bubbles: true, detail: false })); }
    this.light4(p?.glow, p?.dim);
    if (p) { const [x, y, z] = p.at; if (!this.aim.w) Object.assign(this.aim, { x, y, z }); this.tAim = { x, y, z, w: 1, k: p.k }; this.tYaw = p.yaw; this.tPitch = p.pitch; } else { this.tAim = { ...this.tAim, w: 0, k: 1 }; this.tYaw = -0.3; this.tPitch = 0.09; }
    this.spin = 0; this.kick();
  }
  // The "Closer" button by the shoe.
  button() {
    const say = (on) => document.querySelectorAll('[data-closer]').forEach((b) => b.setAttribute('aria-pressed', on)), press = (e) => { if (this.dead || !e.target.closest('[data-closer]')) return; this.closer(!this.near); };
    this.near = false; document.addEventListener('click', press); 
    // Up close it goes dark, so the thread is what you see. Going back brings your light back.
    let was = null; const light = (n) => document.querySelector(`[data-light=${n}]`);
    this.el.addEventListener('near', (e) => { say(e.detail); if (e.detail) { was = document.querySelector('[data-light][aria-pressed=true]'); light('Night')?.click(); } else { if (light('Night')?.ariaPressed === 'true') was?.click(); was = null; } });
    this.el.addEventListener('quit', () => { document.removeEventListener('click', press); say(false); });
  }
  // Lights the thread. Going from dark to lit, the light runs along every seam once.
  light4(glow = 0, dim = 0) { if (glow && this.lit4.x < 0.05) this.lit4.y = calm ? 1 : 0; this.tLit = { x: glow, z: dim }; }
  // Right up close, to roam over the shoe: the mouse or a finger moves the camera.
  closer(on) {
    if (on === this.near || !this.el.closest('[data-stage]')) return; if (!on) return this.look(null);
    this.spin = 0; this.near = true; this.el.classList.add('roam'); this.light4(1, 0.35); this.roam(this.tip[0] * 0.5 + 0.12, this.tip[1] * 0.5);
    if (!this.aim.w) Object.assign(this.aim, { x: this.tAim.x, y: this.tAim.y, z: this.tAim.z }); this.tYaw = 0; this.tPitch = 0.07;
    this.el.dispatchEvent(new CustomEvent('near', { bubbles: true, detail: true })); this.kick();
  }
  roam(x, y) { const c = THREE.MathUtils.clamp; this.at = [c(x, -1, 1), c(y, -1, 1)]; this.tAim = { x: this.at[0] * 1.45, y: 0.85 + this.at[1] * 0.42 - this.at[0] * 0.18, z: 0.4, w: 1, k: innerWidth < 820 ? 2.3 : 2.6 }; this.kick(); }
  // Where the part being looked at is on the screen, from 0 to 1 across and down.
  spot() { if (!this.mesh || !this.tAim.w) return null; const p = this.tAim, v = new V(p.x, p.y, p.z); this.mesh.updateMatrixWorld(); v.applyMatrix4(this.mesh.matrixWorld).project(this.cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }

  setLight(name, instant) { this.light = LIGHTS[name]; if (instant || !this.now) this.now = { ...this.light, keyC: C(this.light.keyC), sky: C(this.light.sky), rimC: C(this.light.rimC), pos: new V(...this.light.pos) }; this.lit = 0; this.kick(); }
  // The page's colour, so the shoe can pick up its bounce.
  setField(hex) { this.tField.set(hex); this.lit = 0; this.kick(); }

  blend(k) {
    const l = this.light, n = this.now;
    for (const f of ['key', 'size', 'amb', 'floor', 'rim', 'shade', 'expo']) n[f] += (l[f] - n[f]) * k;
    for (const f of ['keyC', 'sky', 'rimC']) n[f].lerp(C(l[f]), k);
    n.pos.lerp(new V(...l.pos), k); this.field.lerp(this.tField, k); this.lit = (this.lit || 0) + k;
    this.fill.color.copy(n.sky); this.fill.groundColor.copy(this.field).multiplyScalar(n.floor); this.fill.intensity = n.amb * Math.PI;
    this.rim.color.copy(n.rimC); this.rim.intensity = n.rim;
    const kd = n.pos.clone().normalize(); this.kd = kd;
    this.key.position.copy(kd).multiplyScalar(9).add(this.key.target.position); this.key.color.copy(n.keyC); this.key.intensity = n.key;
    this.shade.light(n, kd, this.field);
    this.out.material.uniforms.expo.value = n.expo;
    this.page.copy(this.field).multiplyScalar(n.floor * ((n.key * kd.y) / Math.PI + n.amb));
  }

  // early: made ahead of time, so it stands aside whenever the shoe on show is moving.
  async load(shoe, early) {
    if (this.cache.has(shoe.id)) return this.cache.get(shoe.id);
    const pause = async () => { await breathe(); while (early && this.want !== shoe.id && (this.moving || performance.now() - this.scrolled < 300)) await new Promise((ok) => setTimeout(ok, 120)); };
    const job = (async () => {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.src = innerWidth > 820 ? shoe.image : shoe.image.replace(/-2000\.webp/, '-1400.webp').replace(/width=2000/, 'width=1400'); /* a phone already has that one */ await img.decode();
      await pause(); const leather = shoe.material !== 'suede', cv = skin(img); await pause();
      const relief = await reliefTexture(img, leather, pause); await pause(); await warmGrain(leather, pause);
      const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
      const mat = new THREE.MeshPhysicalMaterial({
        side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, map, bumpMap: relief, bumpScale: leather ? 1.9 : 3,
        roughness: leather ? 0.46 : 0.9, envMapIntensity: leather ? 0.6 : 0.4,
      });
      await pause(); const sewn = threads(shoe.image); dress(mat, leather, this.page, soleLine(leather), sewn, this.lit4, this.lamp);
      await pause(); const geo = await buildGeometry(img, pause); await pause(); const m = new THREE.Mesh(geo, mat); m.userData.caster = caster(geo); // a light stand-in casts the shadow; nobody can tell from a soft shadow
      if (leather) mat.color.setScalar(0.94); else m.add(await buildNap(geo, cv, pause, sewn));
      const g = new THREE.Group(); g.add(m); g.userData.caster = m.userData.caster;
      // Send it to the graphics card in pieces too, rather than all in its first frame.
      await pause(); this.r.initTexture(map); await pause(); this.r.initTexture(relief); await pause(); this.r.initTexture(sewn); await pause();
      this.r.setRenderTarget(this.rest?.shot || null); 
      // Some graphics drivers never say they are done, so don't wait for ever: drawing finishes the job.
      await Promise.race([this.r.compileAsync(g, this.cam, this.scene), new Promise((ok) => setTimeout(ok, 6000))]); return g;
    })();
    this.cache.set(shoe.id, job); return job;
  }

  async show(shoe, first) {
    this.want = shoe.id;
    this.el.setAttribute('aria-label', shoe.alt + (this.r ? '. Use the left and right arrow keys to turn it.' : ''));
    if (!this.r) return;
    // Not made yet? Its photo stands in, so the page never shows one shoe under another's name.
    const wait = setTimeout(() => { if (this.want === shoe.id && this.mesh) this.el.classList.remove('live'); }, 200);
    const mesh = await this.load(shoe).finally(() => clearTimeout(wait));
    if (this.want !== shoe.id) return;
    if (this.mesh === mesh) { if (this.ready) this.el.classList.add('live'); return; }
    const swap = !calm && !first && this.el.classList.contains('live'); // else the new shoe's photo is already up
    if (this.mesh) { if (!swap) this.scene.remove(this.mesh); else this.leaving.push(this.mesh); }
    this.leaving = this.leaving.filter((m) => m !== mesh);
    this.mesh = mesh; this.el.dataset.shoe = shoe.id; this.vy = 0; mesh.scale.set(1, 1, 1);
    // The first shoe takes over from its own photo and turns towards you. Later ones drop in.
    if (!swap) { mesh.position.y = 0; this.air = false; } else { mesh.position.y = 3.3; this.air = true; this.vy = -2; }
    this.scene.add(mesh); this.ready = swap; this.shown = 0;
    if (!this.touched) { this.yaw = calm ? -0.3 : swap ? 0.15 : 0; this.tYaw = -0.3; }
    this.weight = 0; this.kick();
  }

  // Gets the other shoes ready while nothing is happening, so picking one is instant. A slow
  // device skips this and makes each one when it is picked.
  async prepare(shoes) { for (const s of shoes) { while (this.r && !this.settled && !this.dead) await new Promise((ok) => setTimeout(ok, 250)); if (!this.r || this.dead || this.pace.low) return; await this.load(s, true).catch(() => {}); } }

  hop(v = 2.5) { if (calm || !this.mesh || this.air) return; this.vy = v; this.air = true; this.kick(); }
  kick() { if (this.settled) { this.settled = false; this.el.classList.remove('settled'); } if (!this.raf && !this.dead && this.on && this.r && this.rest) { this.last = 0; this.raf = requestAnimationFrame((t) => this.tick(t)); } }

  // Moves everything on by dt. Returns true while something is still moving.
  step(dt) {
    const k = calm ? 1 : 1 - Math.exp(-dt * (this.held || this.spin ? 16 : 7)), y0 = this.yaw, p0 = this.pitch, s0 = this.sway;
    this.yaw += (this.tYaw - this.yaw) * k; this.pitch += (this.tPitch - this.pitch) * k; this.sway += (this.tSway - this.sway) * k;
    if (this.spin && !this.held) { // let go mid-turn and it carries on, fading in about 0.3 s
      this.tYaw = THREE.MathUtils.clamp(this.tYaw + this.spin * dt, MIN_YAW, MAX_YAW); this.spin *= Math.exp(-dt / 0.12); if (Math.abs(this.spin) < 0.02) this.spin = 0;
    }
    // The body leans a touch late into a turn, which is what gives it weight.
    const l0 = this.lean; if (!calm) this.lean += (THREE.MathUtils.clamp((this.yaw - y0) / dt, -3, 3) * 0.022 - this.lean) * (1 - Math.exp(-dt * 6));
    let busy = Math.abs(this.lean - l0) > 1e-4 || Math.abs(this.yaw - y0) + Math.abs(this.pitch - p0) + Math.abs(this.sway - s0) > 2e-4;
    const a = this.aim, b = this.tAim, q = calm ? 1 : 1 - Math.exp(-dt * 4.2); let far = 0;
    for (const n in b) { const d = b[n] - a[n]; far += Math.abs(d); a[n] = Math.abs(d) < 4e-4 ? b[n] : a[n] + d * q; }
    if (far > 4e-3) busy = true;
    const s4 = this.lit4, z4 = calm ? 1 : 1 - Math.exp(-dt * 5), lx = this.tLit.x - s4.x, lz = this.tLit.z - s4.z, lw = (this.near ? this.tLamp * 0.4 : this.tLamp * 0.85) - this.lamp.w;
    s4.x += lx * z4; s4.z += lz * z4; this.lamp.w += lw * z4; if (this.tLit.x && s4.y < 1) s4.y = Math.min(1, s4.y + dt / 1.7);
    if (Math.abs(lx) + Math.abs(lz) + Math.abs(lw) > 3e-3 || (this.tLit.x && s4.y < 1)) busy = true; else { s4.x = this.tLit.x; s4.z = this.tLit.z; this.lamp.w += lw; }
    if (this.lit < 5) { this.blend(calm ? 1 : k * 0.8); if (calm) this.lit = 9; busy = true; }
    const m = this.mesh;
    if (m) {
      if (this.air) {
        busy = true; this.vy -= 17 * dt; m.position.y += this.vy * dt;
        if (m.position.y <= 0) { // lands on its sole, with one small bounce
          const hit = -this.vy; m.position.y = 0; this.sq = Math.min(0.055, hit * 0.007); this.sqv = 0;
          if (hit > 4) this.el.dispatchEvent(new CustomEvent('land', { bubbles: true }));
          this.vy = hit * 0.24; if (this.vy < 0.7) { this.vy = 0; this.air = false; }
        }
      }
      if (this.sq) { // the sole gives, then springs back
        busy = true; this.sqv = (this.sqv || 0) + (-420 * this.sq - 24 * (this.sqv || 0)) * dt; this.sq += this.sqv * dt;
        if (Math.abs(this.sq) < 4e-4 && Math.abs(this.sqv) < 0.01) this.sq = 0;
        m.scale.set(1 + this.sq * 0.35, 1 - this.sq, 1 + this.sq * 0.35);
      }
      m.rotation.set(-this.lean, this.yaw + this.sway, this.air ? Math.min(0.12, m.position.y * 0.05) : 0);
    }
    this.leaving = this.leaving.filter((o) => { busy = true; o.position.y += dt * (3 + o.position.y * 7); o.rotation.z = o.position.y * 0.05; if (o.position.y > 4.6) { this.scene.remove(o); return false; } return true; });
    return busy;
  }

  // One picture. nudge: the fraction of a pixel it is moved by, to smooth edges once still.
  sample(nudge) {
    const { W, H, shot, sum } = this.on3d, cam = this.cam, yaw = this.yaw + this.sway, a = this.aim, D = this.dist / a.k, mix = THREE.MathUtils.lerp,
      cx = mix(-Math.sin(yaw) * 0.28, a.x * Math.cos(yaw) + a.z * Math.sin(yaw), a.w), cy = mix(0.8, a.y, a.w), cz = mix(0, a.z * Math.cos(yaw) - a.x * Math.sin(yaw), a.w);
    cam.updateProjectionMatrix(); cam.position.set(cx, cy + Math.sin(this.pitch) * D, cz + Math.cos(this.pitch) * D); cam.lookAt(cx, cy, cz);
    if (nudge) { const e = cam.projectionMatrix.elements; e[8] += ((rnd(this.weight, 0) - 0.5) * 2) / W; e[9] += ((rnd(this.weight, 1) - 0.5) * 2) / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    const n = this.now, r = this.r; this.lamp.x = ((this.tip[0] + 1) / 2) * W; this.lamp.y = ((this.tip[1] + 1) / 2) * H; this.lamp.z = Math.min(W, H) * 0.24;
    this.mesh?.traverse((o) => { const f = o.material?.uniforms?.keyDir; if (f) { const u = o.material.uniforms; f.value.copy(this.kd); const q = 1 - this.lit4.z; u.keyL.value.copy(n.keyC).multiplyScalar((n.key / Math.PI) * q); u.up.value.copy(n.sky).multiplyScalar(n.amb * q); u.dn.value.copy(this.field).multiplyScalar(n.floor * n.amb); u.fine.value = W / this.W; } });
    if (!nudge || !this.weight) this.shade.render(r, [this.mesh, ...this.leaving].filter(Boolean));
    r.setRenderTarget(shot); r.clear(); r.render(this.scene, cam);
    this.add.material.uniforms.t.value = shot.texture; this.add.material.blendAlpha = 1 / ++this.weight;
    r.setRenderTarget(sum); if (this.weight === 1) r.clear(); this.add.render(r);
  }

  tick(t) {
    this.raf = 0; const gap = this.last ? t - this.last : 0, again = () => { this.raf = requestAnimationFrame((x) => this.tick(x)); };
    if (gap && this.pace.skip(gap)) return again();
    this.last = t;
    // Small steps, but as many as the clock asks for, so a slow device skips ahead instead of
    // playing everything in slow motion.
    let left = Math.min(0.6, Math.max(0.001, (gap || 16) / 1000)), moving = false;
    while (left > 1e-4) { const dt = Math.min(0.034, left); if (this.step(dt)) moving = true; left -= dt; } // a jump that ends within one frame still counts, or the old view stays in the picture
    this.moving = moving;
    if (moving) {
      if (this.still !== 0 && this.pace.begin()) this.move = this.moveRig();
      if (gap && this.pace.frame(gap)) { this.move = this.moveRig(); this.on3d = null; }
      this.use(this.move); this.weight = 0; this.still = 0; this.sample(); // each frame stands alone: no smearing
    } else {
      if (this.pace.low && !this.eased) { this.eased = true; this.resize(); }
      if (this.weight && performance.now() - this.scrolled < 150) return this.on ? again() : undefined; // scrolling comes first
      if (!this.still || !this.on3d) { this.use(this.rest); this.weight = 0; this.still = 1; }
      this.sample(true);
    }
    if (this.dead) return;
    this.onframe?.();
    this.r.setRenderTarget(null); this.r.clear(); this.out.material.uniforms.t.value = this.on3d.sum.texture; this.out.render(this.r);
    // The photo steps aside only once there is a real picture to take its place.
    if (!this.ready && this.mesh && (this.shown = (this.shown || 0) + 1) > 2) { if (!this.drawn()) return this.quit('nothing was drawn'); this.ready = true; this.el.classList.add('live'); }
    const done = this.weight >= STILL;
    if ((moving || !done) && this.on) again(); else { this.settled = true; this.el.classList.add('settled'); }
  }
}
