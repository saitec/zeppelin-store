import * as THREE from 'three';

// Turns one side-on cut-out into a solid you can turn. The outline of the photo
// gives the profile, a sneaker-last footprint gives the width, and the photo is
// the skin. No 3D model needed, so any new cut-out works straight away.
const L = 4;                 // shoe length in scene units
const MAX_YAW = 0.5, MAX_PITCH = 0.22;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const LIGHTS = {
  Noon: { amb: 2.0, sky: '#ffffff', ground: '#e8ddc8', key: 1.5, keyC: '#fff8ea', pos: [-1.5, 4, 5], rim: 0.6, rimC: '#ffffff' },
  Dusk: { amb: 1.5, sky: '#ffe6d2', ground: '#a9788a', key: 2.3, keyC: '#ffb07a', pos: [-5, 1.6, 3], rim: 2.2, rimC: '#8fb2ff' },
  Night: { amb: 0.95, sky: '#d3dcff', ground: '#3d4460', key: 1.9, keyC: '#e6ecff', pos: [3.5, 4.5, 2.4], rim: 3.2, rimC: '#ffb765' },
};

const footprint = (u) => {
  const pts = [[0, 0.115], [0.18, 0.125], [0.42, 0.112], [0.72, 0.158], [0.88, 0.14], [1, 0.1]];
  let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
  const [a, b] = [pts[i], pts[i + 1]];
  let t = (u - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t);
  const w = a[1] + (b[1] - a[1]) * t;
  const end = (d, r) => (d >= r ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / r) ** 2)));
  return w * end(u, 0.1) * end(1 - u, 0.17) * L;
};

function buildGeometry(img) {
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
  // Pull the outline a few pixels inside the photo, then smooth it. The mesh itself
  // is the shoe's edge, so it stays crisp at any angle.
  const pass = (arr, R, f) => { const o = arr.slice(); for (let i = x0; i <= x1; i++) o[i] = f(arr.subarray(Math.max(x0, i - R), Math.min(x1, i + R) + 1)); return o; };
  const mean = (v) => { let n = 0; for (const e of v) n += e; return n / v.length; };
  const sTop = pass(pass(pass(top, 3, (v) => Math.max(...v)), 3, mean), 3, mean).map((v) => v + 1.5);
  const sBot = pass(pass(pass(bot, 3, (v) => Math.min(...v)), 3, mean), 3, mean).map((v) => v - 1.5);
  x0 += 2; x1 -= 2;
  const at = (arr, p) => { const i = Math.floor(p), f = p - i; return arr[i] * (1 - f) + arr[Math.min(x1, i + 1)] * f; };
  const NX = 260, NY = 110, k = L / (x1 - x0), mid = (x0 + x1) / 2;
  let base = 0; for (let i = x0; i <= x1; i++) base = Math.max(base, bot[i]);
  const pos = [], uv = [], idx = [], soleH = 0.44;
  for (const side of [1, -1]) {
    const off = pos.length / 3;
    for (let i = 0; i <= NX; i++) {
      // More columns at the heel and toe, where the shape turns fastest.
      const v = i / NX, u = v * 0.35 + (0.5 - 0.5 * Math.cos(Math.PI * v)) * 0.65, px = x0 + (x1 - x0) * u;
      // The very tips borrow the outline from slightly further in, so they close cleanly.
      const inn = Math.min(x1 - 10, Math.max(x0 + 10, px)), t = at(sTop, inn), b = at(sBot, inn), w = footprint(u);
      const h = Math.max(0.05, (base - t) * k - soleH);
      for (let j = 0; j <= NY; j++) {
        const s = 0.5 - 0.5 * Math.cos(Math.PI * (j / NY)), py = b + (t - b) * s, y = (base - py) * k;
        const r = Math.min(1, Math.max(0, (y - soleH) / h));
        const z = w * (1 - 0.05 * THREE.MathUtils.smoothstep(y, soleH - 0.12, soleH + 0.12)) * Math.sqrt(1 - (1 - Math.min(1, s * 12)) ** 2)
          * Math.pow(1 - Math.pow(r, 2.3), 1 / 2.1);
        pos.push((px - mid) * k, y, z * side); uv.push(inn / W, 1 - py / H);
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
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Spread the photo's edge colours outwards, so no dark fringe shows at the outline.
function skin(img) {
  const c = document.createElement('canvas'); c.width = 2000; c.height = 960; const x = c.getContext('2d');
  for (const r of [36, 24, 16, 8, 4, 2]) for (let a = 0; a < 12; a++) x.drawImage(img, Math.cos(a * 0.5236) * r, Math.sin(a * 0.5236) * r, 2000, 960);
  x.drawImage(img, 0, 0, 2000, 960); return new THREE.CanvasTexture(c);
}

// Local contrast only, so stitches and nap catch the light but colour blocks don't.
function reliefTexture(img) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 480;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, 1000, 480); const a = x.getImageData(0, 0, 1000, 480);
  x.clearRect(0, 0, 1000, 480); x.filter = 'blur(5px)'; x.drawImage(img, 0, 0, 1000, 480); x.filter = 'none';
  const b = x.getImageData(0, 0, 1000, 480).data, d = a.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i + 3] < 200 || b[i + 3] < 240 ? 128 : 128 + ((d[i] + d[i + 1] + d[i + 2]) - (b[i] + b[i + 1] + b[i + 2])) / 2.2;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  x.putImageData(a, 0, 0);
  return new THREE.CanvasTexture(c);
}

export class Viewer {
  constructor() {
    this.el = document.createElement('div'); this.el.className = 'viewer';
    this.canvas = document.createElement('canvas');
    this.fallback = document.createElement('img'); this.fallback.className = 'flat';
    this.el.append(this.fallback, this.canvas);
    this.el.tabIndex = 0; this.el.setAttribute('role', 'img');
    this.yaw = this.tYaw = -0.3; this.pitch = this.tPitch = 0.05; this.cache = new Map(); this.leaving = [];
    try {
      this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    } catch { this.canvas.remove(); return; }
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
    this.hemi = new THREE.HemisphereLight(); this.key = new THREE.DirectionalLight(); this.rim = new THREE.DirectionalLight();
    this.rim.position.set(-3, 3, -4);
    this.scene.add(this.hemi, this.key, this.rim);
    this.shadow = this.makeShadow(); this.scene.add(this.shadow);
    this.setLight('Noon', true);
    new ResizeObserver(() => this.resize()).observe(this.el);
    new IntersectionObserver(([e]) => { this.on = e.isIntersecting; if (this.on) this.kick(); }).observe(this.el);
    this.controls();
  }

  makeShadow() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.45, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.16, 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; return m;
  }

  controls() {
    let p = null;
    this.el.addEventListener('pointerdown', (e) => { p = { x: e.clientX, y: e.clientY, yaw: this.tYaw, pitch: this.tPitch }; this.el.setPointerCapture(e.pointerId); this.el.classList.add('held'); });
    this.el.addEventListener('pointermove', (e) => {
      if (!p) return;
      this.touched = true;
      this.tYaw = THREE.MathUtils.clamp(p.yaw + (e.clientX - p.x) * 0.005, -MAX_YAW, MAX_YAW);
      this.tPitch = THREE.MathUtils.clamp(p.pitch + (e.clientY - p.y) * 0.003, -0.08, MAX_PITCH);
      this.kick();
    });
    const up = () => { p = null; this.el.classList.remove('held'); };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
    this.el.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key]; if (!d) return;
      e.preventDefault(); this.touched = true;
      this.tYaw = THREE.MathUtils.clamp(this.tYaw + d, -MAX_YAW, MAX_YAW); this.kick();
    });
  }

  mount(host) { host.append(this.el); this.resize(); }

  resize() {
    if (!this.r) return;
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.cam.aspect = w / h;
    // Fit the shoe's length to the box, whatever shape the box is.
    const t = Math.tan(THREE.MathUtils.degToRad(12));
    this.dist = Math.max((L * 1.18) / 2 / (t * this.cam.aspect), 2.6 / 2 / t);
    this.cam.updateProjectionMatrix(); this.kick();
  }

  setLight(name, instant) { this.light = LIGHTS[name]; if (instant) this.blend(1); this.kick(); }
  blend(k) {
    const l = this.light, c = (s) => new THREE.Color(s);
    this.hemi.intensity += (l.amb - this.hemi.intensity) * k; this.key.intensity += (l.key - this.key.intensity) * k; this.rim.intensity += (l.rim - this.rim.intensity) * k;
    this.hemi.color.lerp(c(l.sky), k); this.hemi.groundColor.lerp(c(l.ground), k); this.key.color.lerp(c(l.keyC), k); this.rim.color.lerp(c(l.rimC), k);
    this.key.position.lerp(new THREE.Vector3(...l.pos), k);
  }

  async load(shoe) {
    if (this.cache.has(shoe.slug)) return this.cache.get(shoe.slug);
    const job = (async () => {
      const img = new Image(); img.src = shoe.image; await img.decode();
      const map = skin(img); map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
      const mat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide,
        map, bumpMap: reliefTexture(img), bumpScale: shoe.drawing ? 0.35 : 1.4,
        roughness: shoe.drawing ? 0.5 : 0.92, sheen: shoe.drawing ? 0 : 0.18, sheenRoughness: 0.6, sheenColor: new THREE.Color(shoe.field),
      });
      const m = new THREE.Mesh(buildGeometry(img), mat); m.userData.dark = shoe.drawing ? 0.94 : 1; mat.color.setScalar(m.userData.dark);
      return m;
    })();
    this.cache.set(shoe.slug, job); return job;
  }

  async show(shoe) {
    this.fallback.src = shoe.image; this.want = shoe.slug;
    this.el.setAttribute('aria-label', shoe.alt + (this.r ? '. Use the left and right arrow keys to turn it.' : ''));
    if (!this.r) return;
    const mesh = await this.load(shoe);
    if (this.want !== shoe.slug || this.mesh === mesh) return;
    if (this.mesh) { if (calm) this.scene.remove(this.mesh); else this.leaving.push(this.mesh); }
    this.leaving = this.leaving.filter((m) => m !== mesh);
    this.mesh = mesh; mesh.position.y = calm || !this.el.classList.contains('live') ? 0 : -3.4;
    this.scene.add(mesh); this.el.classList.add('live');
    if (!this.touched) { this.yaw = calm ? -0.3 : 0.25; this.tYaw = -0.3; }
    this.kick();
  }

  kick() { if (!this.raf && this.on && this.r) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); } }

  tick(t) {
    this.raf = 0;
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016); this.last = t;
    const k = 1 - Math.exp(-dt * 6), float = calm ? 0 : Math.sin(t / 1100) * 0.045 + 0.06;
    this.yaw += (this.tYaw - this.yaw) * (calm ? 1 : k); this.pitch += (this.tPitch - this.pitch) * (calm ? 1 : k);
    this.blend(calm ? 1 : k * 0.7);
    if (this.mesh) { this.mesh.position.y += (float - this.mesh.position.y) * (calm ? 1 : k); this.mesh.rotation.y = this.yaw; }
    this.leaving = this.leaving.filter((m) => { m.position.y += dt * (3 + m.position.y * 5); m.rotation.y = this.yaw; if (m.position.y > 4.5) { this.scene.remove(m); return false; } return true; });
    const lift = this.mesh ? Math.min(1, Math.abs(this.mesh.position.y) / 1.2) : 1;
    this.shadow.rotation.z = this.yaw; this.shadow.material.opacity = 0.75 * (1 - lift);
    const cy = 0.82, cx = -Math.sin(this.yaw) * 0.32; this.cam.position.set(cx, cy + Math.sin(this.pitch) * this.dist, Math.cos(this.pitch) * this.dist); this.cam.lookAt(cx, cy, 0);
    this.r.render(this.scene, this.cam);
    const busy = !calm || Math.abs(this.tYaw - this.yaw) > 1e-3;
    if (busy && this.on) this.raf = requestAnimationFrame((n) => this.tick(n));
  }
}
