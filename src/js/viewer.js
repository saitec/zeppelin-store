import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildGeometry, caster, skin, reliefTexture, buildNap, SHOE_LENGTH as L, SOLE } from './shoe-mesh.js';
import { dress, warmGrain } from './grain.js';
import { Pace } from './pace.js';

// The realism comes from one honest method: draw the shoe many times, each time with the
// lens, the lamp and the sky moved a little, and average the results. Soft shadows, focus,
// light bounced off the coloured page and clean edges all come out of that one average.
// While the shoe moves it draws smaller, with a fixed few samples a frame (pace.js picks how
// many). Once still it hands over to full size and refines, waits while you scroll, then
// stops drawing altogether, so it costs nothing when nothing changes.
const MAX_YAW = 0.5, MAX_PITCH = 0.22, STILL = 160, SKY = 0.5; // SKY: share of ambient that casts shadow
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Lets the browser draw and answer taps between two heavy steps.
const breathe = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
const V = THREE.Vector3, C = (s) => new THREE.Color(s), smooth = THREE.MathUtils.smoothstep;

// key: a big soft lamp (size 1 = 1.3 by 0.9 shoe lengths). sky / floor: light from above, and bounced off the page.
export const LIGHTS = {
  Noon: { key: 2.7, keyC: '#fff3de', pos: [-3.2, 6, 5], size: 0.85, sky: '#eef3ff', amb: 0.72, floor: 0.7, rim: 0.6, rimC: '#ffffff', shade: 1.15, expo: 1.08 },
  Dusk: { key: 3.1, keyC: '#ffb482', pos: [-6.6, 2.3, 3.4], size: 0.5, sky: '#c9c2e6', amb: 0.78, floor: 0.7, rim: 1.8, rimC: '#8fb2ff', shade: 1.15, expo: 1.3 },
  Night: { key: 2.5, keyC: '#dfe8ff', pos: [3.8, 6, 2.6], size: 0.34, sky: '#8ea2da', amb: 0.44, floor: 0.4, rim: 3.4, rimC: '#ffb765', shade: 0.8, expo: 1.12 },
};

// An even spread of sample points; every use walks it in a different order.
const R = Array.from({ length: 8 }, (_, d) => { let g = 2; for (let i = 0; i < 30; i++) g = (1 + g) ** (1 / 9); return g ** -(d + 1); });
const rnd = (i, d) => (0.5 + R[d] * ((i * [1, 7, 11, 13, 17, 19, 23, 29][d]) % 4096)) % 1;
const disc = (a, b, r) => { const q = Math.sqrt(a) * r, t = b * Math.PI * 2; return [Math.cos(t) * q, Math.sin(t) * q]; };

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
    this.cache = new Map(); this.leaving = []; this.i = 0; this.weight = 0; this.vy = 0; this.pace = new Pace(innerWidth < 820 ? 2 : 3); this.scrolled = -1e9;
    this.field = C('#f0c65a'); this.tField = C('#f0c65a'); this.page = C('#000'); // page: how bright the lit page is, for reflections
    try { this.r = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, premultipliedAlpha: true }); } catch { this.canvas.remove(); return; }
    this.r.autoClear = false; this.r.setClearColor(0, 0); this.r.toneMapping = THREE.NoToneMapping;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.setup(); this.setLight('Noon', true);
    this.canvas.addEventListener('webglcontextlost', () => this.quit('the graphics card let go'));
    new ResizeObserver(() => this.resize()).observe(this.el);
    new IntersectionObserver(([e]) => { this.on = e.isIntersecting; if (this.on) this.kick(); }).observe(this.el);
    addEventListener('scroll', () => { this.scrolled = performance.now(); }, { passive: true });
    this.controls();
  }

  setup() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(20, 1, 0.5, 60);
    const lamp = (near, far) => {
      const l = new THREE.DirectionalLight(), s = l.shadow; l.castShadow = true; l.target.position.set(0, 0.6, 0);
      s.mapSize.set(1024, 1024); s.radius = 2.5; s.bias = -0.0006; s.normalBias = 0.025;
      Object.assign(s.camera, { left: -3.1, right: 3.1, top: 3.1, bottom: -3.1, near, far }); this.scene.add(l, l.target); return l;
    };
    this.key = lamp(1, 18); this.sky = lamp(1, 18);
    this.fill = new THREE.HemisphereLight(); this.rim = new THREE.DirectionalLight(); this.rim.position.set(-3, 3.4, -4);
    this.scene.add(this.fill, this.rim);

    // The page itself is the ground: this plane shows only the light the shoe takes away.
    this.ground = { full: { value: 1 }, mean: { value: 1 }, tint: { value: C('#000') } };
    const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.ground);
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vG; void main() { vG = position.xy;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float full, mean; uniform vec3 tint; varying vec2 vG; void main() {')
        .replace('#include <opaque_fragment>', `float lit = dot(reflectedLight.directDiffuse, vec3(.3333));
          float edge = 1. - smoothstep(.55, 1., length(vG / vec2(3.5, 2.6)));
          gl_FragColor = vec4(tint, max(0., (full - lit) / mean) * edge);`);
    };
    const g = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), m); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g);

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
    let p = null;
    this.el.addEventListener('pointerdown', (e) => { this.spin = 0; p = { x: e.clientX, y: e.clientY, yaw: this.tYaw, pitch: this.tPitch, d: 0, t: e.timeStamp }; this.held = true; this.el.setPointerCapture(e.pointerId); this.el.classList.add('held'); });
    this.el.addEventListener('pointermove', (e) => {
      if (!p) { // The shoe leans a little towards the mouse.
        if (calm || e.pointerType !== 'mouse') return;
        const b = this.el.getBoundingClientRect(); this.tSway = ((e.clientX - b.left) / b.width - 0.5) * 0.16; return this.kick();
      }
      p.d = Math.max(p.d, Math.hypot(e.clientX - p.x, e.clientY - p.y)); if (p.d > 4) this.touched = true;
      const was = this.tYaw, gap = Math.max(1, e.timeStamp - p.t); p.t = e.timeStamp;
      this.tYaw = THREE.MathUtils.clamp(p.yaw + (e.clientX - p.x) * 0.005, -MAX_YAW, MAX_YAW);
      this.spin = THREE.MathUtils.lerp(this.spin, ((this.tYaw - was) / gap) * 1000, 0.5);
      this.tPitch = THREE.MathUtils.clamp(p.pitch + (e.clientY - p.y) * 0.003, 0.02, MAX_PITCH);
      this.kick();
    });
    const up = (e) => { if (p && p.d < 5) this.hop(); if (!p || calm || e.timeStamp - p.t > 80) this.spin = 0; this.held = false; this.kick(); p = null; this.el.classList.remove('held'); };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', () => { p = null; this.held = false; this.spin = 0; this.el.classList.remove('held'); });
    this.el.addEventListener('pointerleave', () => { this.tSway = 0; this.kick(); });
    this.el.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key]; if (!d) return;
      e.preventDefault(); this.touched = true;
      this.tYaw = THREE.MathUtils.clamp(this.tYaw + d, -MAX_YAW, MAX_YAW); this.kick();
    });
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
    return { W, H, shot: new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }), sum: new THREE.WebGLRenderTarget(W, H, { type: float ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: f, magFilter: f }) };
  }
  moveRig() { const s = Math.min(1, Math.sqrt(this.pace.pixels / (this.W * this.H))); return this.rig(this.move, Math.round(this.W * s), Math.round(this.H * s)); }
  // Swaps between the two, carrying the picture so far across, so nothing jumps.
  use(rig) {
    const from = this.on3d; if (from === rig) return; this.on3d = rig;
    if (!from || !this.weight) { this.weight = 0; return; }
    this.add.material.uniforms.t.value = from.sum.texture; this.add.material.blendAlpha = 1; this.r.setRenderTarget(rig.sum); this.r.clear(); this.add.render(this.r); this.weight = Math.min(this.weight, 3);
  }

  setLight(name, instant) { this.light = LIGHTS[name]; if (instant || !this.now) this.now = { ...this.light, keyC: C(this.light.keyC), sky: C(this.light.sky), rimC: C(this.light.rimC), pos: new V(...this.light.pos) }; this.lit = 0; this.kick(); }
  // The page's colour, so the shoe can pick up its bounce.
  setField(hex) { this.tField.set(hex); this.lit = 0; this.kick(); }

  blend(k) {
    const l = this.light, n = this.now;
    for (const f of ['key', 'size', 'amb', 'floor', 'rim', 'shade', 'expo']) n[f] += (l[f] - n[f]) * k;
    for (const f of ['keyC', 'sky', 'rimC']) n[f].lerp(C(l[f]), k);
    n.pos.lerp(new V(...l.pos), k); this.field.lerp(this.tField, k); this.lit = (this.lit || 0) + k;
    const share = 1 - SKY;
    this.fill.color.copy(n.sky); this.fill.groundColor.copy(this.field).multiplyScalar(n.floor); this.fill.intensity = n.amb * Math.PI * share;
    this.rim.color.copy(n.rimC); this.rim.intensity = n.rim;
    this.ground.tint.value.copy(this.field).multiplyScalar(0.07);
    const kd = n.pos.clone().normalize();
    this.out.material.uniforms.expo.value = n.expo;
    this.page.copy(this.field).multiplyScalar(n.floor * ((n.key * kd.y) / Math.PI + n.amb));
    this.ground.mean.value = ((n.key * kd.y * lum(n.keyC)) / Math.PI + n.amb * SKY * lum(n.sky)) / n.shade;
  }

  // early: made ahead of time, so it stands aside whenever the shoe on show is moving.
  async load(shoe, early) {
    if (this.cache.has(shoe.id)) return this.cache.get(shoe.id);
    const pause = async () => { await breathe(); while (early && this.want !== shoe.id && (this.moving || performance.now() - this.scrolled < 300)) await new Promise((ok) => setTimeout(ok, 120)); };
    const job = (async () => {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.src = shoe.image; await img.decode();
      await pause(); const leather = shoe.material !== 'suede', cv = skin(img); await pause();
      const relief = await reliefTexture(img, leather, pause); await pause(); await warmGrain(leather, pause);
      const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
      const mat = new THREE.MeshPhysicalMaterial({
        side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, map, bumpMap: relief, bumpScale: leather ? 1.2 : 3,
        roughness: leather ? 0.46 : 0.9, envMapIntensity: leather ? 0.6 : 0.4,
        sheen: leather ? 0 : 0.1, sheenRoughness: 0.55, sheenColor: C(shoe.field),
      });
      dress(mat, leather, this.page, SOLE);
      await pause(); const geo = await buildGeometry(img, pause); await pause(); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true;
      m.add(caster(geo)); // a light stand-in casts the shadow; nobody can tell from a soft shadow
      if (leather) mat.color.setScalar(0.94); else m.add(await buildNap(geo, cv, pause));
      const g = new THREE.Group(); g.add(m);
      // Send it to the graphics card in pieces too, rather than all in its first frame.
      await pause(); this.r.initTexture(map); await pause(); this.r.initTexture(relief); await pause();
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
      this.tYaw = THREE.MathUtils.clamp(this.tYaw + this.spin * dt, -MAX_YAW, MAX_YAW); this.spin *= Math.exp(-dt / 0.12); if (Math.abs(this.spin) < 0.02) this.spin = 0;
    }
    // The body leans a touch late into a turn, which is what gives it weight.
    const l0 = this.lean; if (!calm) this.lean += (THREE.MathUtils.clamp((this.yaw - y0) / dt, -3, 3) * 0.022 - this.lean) * (1 - Math.exp(-dt * 6));
    let busy = Math.abs(this.lean - l0) > 1e-4 || Math.abs(this.yaw - y0) + Math.abs(this.pitch - p0) + Math.abs(this.sway - s0) > 2e-4;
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

  sample() {
    const { W, H, shot, sum } = this.on3d, i = this.i++, n = this.now, cam = this.cam, yaw = this.yaw + this.sway;
    // Lens: the eye moves over the aperture, the plane of focus stays put.
    const D = this.dist, cy = 0.8, cx = -Math.sin(yaw) * 0.28, [lx, ly] = disc(rnd(i, 0), rnd(i, 1), 0.07);
    cam.updateProjectionMatrix(); cam.position.set(cx, cy + Math.sin(this.pitch) * D, Math.cos(this.pitch) * D); cam.lookAt(cx, cy, 0);
    cam.translateX(lx); cam.translateY(ly);
    const e = cam.projectionMatrix.elements, focus = D - 0.45;
    e[8] += (-e[0] * lx) / focus + ((rnd(i, 2) - 0.5) * 2.2) / W; e[9] += (-e[5] * ly) / focus + ((rnd(i, 3) - 0.5) * 2.2) / H;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // Key: a point somewhere on a rectangular softbox.
    const kd = n.pos.clone().normalize(), a = new V(0, 1, 0).cross(kd).normalize(), b = kd.clone().cross(a), u = (rnd(i, 4) - 0.5) * 0.54 * n.size, v = (rnd(i, 5) - 0.5) * 0.38 * n.size;
    kd.addScaledVector(a, u).addScaledVector(b, v).normalize();
    this.key.position.copy(kd).multiplyScalar(9).add(this.key.target.position); this.key.color.copy(n.keyC); this.key.intensity = n.key;
    // Sky: one direction out of all of them. Below the horizon it is the page's colour.
    const z = rnd(i, 6) * 2 - 1, t = rnd(i, 7) * Math.PI * 2, q = Math.sqrt(1 - z * z), sd = new V(Math.cos(t) * q, z, Math.sin(t) * q);
    this.sky.position.copy(sd).multiplyScalar(9).add(this.sky.target.position);
    this.sky.color.copy(this.field).multiplyScalar(n.floor).lerp(n.sky, smooth(z, -0.12, 0.2)); this.sky.intensity = n.amb * 4 * Math.PI * SKY;
    this.ground.full.value = (n.key * Math.max(0, kd.y) * lum(n.keyC) + this.sky.intensity * Math.max(0, z) * lum(this.sky.color)) / Math.PI;
    this.mesh?.traverse((o) => { const f = o.material?.uniforms?.keyDir; if (f) { f.value.copy(kd); o.material.uniforms.keyL.value.copy(n.keyC).multiplyScalar(n.key / Math.PI); o.material.uniforms.up.value.copy(n.sky).multiplyScalar(n.amb); o.material.uniforms.dn.value.copy(this.field).multiplyScalar(n.floor * n.amb); o.material.uniforms.seed.value = i % 64; o.material.uniforms.fine.value = W / this.W; } });
    const r = this.r;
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
    while (left > 1e-4) { const dt = Math.min(0.034, left); moving = this.step(dt); left -= dt; }
    this.moving = moving;
    if (moving) {
      if (this.still !== 0 && this.pace.begin()) this.move = this.moveRig();
      if (gap && this.pace.frame(gap)) { this.move = this.moveRig(); this.on3d = null; }
      this.use(this.move);
      // Old samples fade out over a few frames, which reads as motion blur. On a slow device
      // frames are too far apart for that and would ghost, so each starts fresh.
      const n = gap > 40 ? Math.max(2, this.pace.samples) : this.pace.samples;
      this.weight = gap > 40 ? 0 : Math.min(this.weight, n * 2); this.still = 0; for (let j = 0; j < n; j++) this.sample();
    } else {
      if (this.pace.low && !this.eased) { this.eased = true; this.resize(); }
      if (this.weight && performance.now() - this.scrolled < 150) return this.on ? again() : undefined; // scrolling comes first
      if (!this.still) { this.use(this.rest); this.still = 1; this.spent = 0; }
      this.spent += gap;
      for (let j = this.pace.refine(this.W * this.H); j > 0; j--) this.sample();
    }
    if (this.dead) return;
    this.r.setRenderTarget(null); this.r.clear(); this.out.material.uniforms.t.value = this.on3d.sum.texture; this.out.render(this.r);
    // The photo steps aside only once there is a real picture to take its place.
    if (!this.ready && this.mesh && (this.shown = (this.shown || 0) + 1) > 2) { if (!this.drawn()) return this.quit('nothing was drawn'); this.ready = true; this.el.classList.add('live'); }
    // Good enough after four seconds of drawing: a slow device has better things to do.
    const done = this.weight >= STILL || (this.spent > 4000 && this.weight >= 12);
    if ((moving || !done) && this.on) again(); else { this.settled = true; this.el.classList.add('settled'); }
  }
}
const lum = (c) => (c.r + c.g + c.b) / 3;
