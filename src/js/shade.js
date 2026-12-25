import * as THREE from 'three';

// The shoe's soft shadow on the page. Every frame it flattens the shoe onto the ground along
// 40 fixed directions (points across the lamp, and all over the sky) and adds them up in one
// small picture. The directions never change, so the shadow is steady while the shoe turns.
const KEY = 16, SKY = 24, N = KEY + SKY, W = 9, H = 6; // W by H: the patch of ground, in scene units
const SHARE = 0.5; // how much of the sky's light the shoe can block
const lum = (c) => (c.r + c.g + c.b) / 3, V = THREE.Vector3;

const spread = (i, n) => [(i + 0.5) / n, (i * 0.618034 + 0.37) % 1];

export class Shade {
  constructor() {
    this.map = new THREE.WebGLRenderTarget(432, 288, { type: THREE.HalfFloatType, format: THREE.RGBAFormat }); this.soft = this.map.clone();
    this.dirs = Array.from({ length: N }, () => new THREE.Vector4());
    // One copy of the shoe per direction. Each copy sits in front of the last and lets a pixel
    // through once, so a direction counts once however many surfaces overlap.
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { dir: { value: this.dirs } }, side: THREE.DoubleSide, depthFunc: THREE.LessDepth, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false,
      vertexShader: `uniform vec4 dir[${N}]; flat out float w, z;
        void main(){ vec3 p = (modelMatrix*vec4(position,1.)).xyz; vec4 d = dir[gl_InstanceID]; vec2 g = p.xz - d.xz/d.y*max(p.y,0.);
          w = d.w; z = 1. - float(gl_InstanceID+1)/${N + 2}.; gl_Position = vec4(g.x/${(W / 2).toFixed(2)}, -g.y/${(H / 2).toFixed(2)}, 0., 1.); }`,
      fragmentShader: 'flat in float w, z; out vec4 c; void main(){ gl_FragDepth = z; c = vec4(w); }',
    });
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: this.map.texture } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      // Closer to the shoe the copies overlap and need little; further out they fan apart and need more.
      fragmentShader: `uniform sampler2D t;varying vec2 u;void main(){vec4 s=vec4(0.);float n=0.;float far=smoothstep(.15,.8,length((u-.5)*vec2(1.5,2.4)));
        for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){vec2 o=vec2(x,y);float k=exp(-dot(o,o)*.16);s+=k*texture2D(t,u+o*mix(1.1,2.6,far)/vec2(432.,288.));n+=k;}gl_FragColor=s/n;}` });
    this.blur = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur); this.blur.frustumCulled = false; this.post = new THREE.Scene(); this.post.add(this.blur);
    // The page itself is the ground: this plane shows only the light the shoe takes away.
    this.u = { t: { value: this.soft.texture }, mean: { value: 1 }, tint: { value: new THREE.Color() } };
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D t;uniform float mean;uniform vec3 tint;varying vec2 u;void main(){
        float edge=1.-smoothstep(.55,1.,length((u-.5)*vec2(9./3.5,6./2.6)));gl_FragColor=vec4(tint,clamp(texture2D(t,u).r/mean,0.,1.)*edge);}` }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.renderOrder = -1;
  }

  // n: the light as it is now. kd: where the lamp is. field: the page's colour.
  light(n, kd, field) {
    const a = new V(0, 1, 0).cross(kd).normalize(), b = kd.clone().cross(a), d = new V(), key = (n.key * kd.y * lum(n.keyC)) / Math.PI, sky = n.amb * SHARE * lum(n.sky);
    for (let i = 0; i < KEY; i++) { // a big square lamp
      const [x, y] = spread(i, KEY); d.copy(kd).addScaledVector(a, (x - 0.5) * 0.6 * n.size).addScaledVector(b, (y - 0.5) * 0.42 * n.size).normalize(); this.dirs[i].set(d.x, Math.max(0.12, d.y), d.z, key / KEY);
    }
    for (let i = 0; i < SKY; i++) { // all of the sky, more of it from above
      const [x, y] = spread(i, SKY), r = Math.sqrt(x * 0.96), t = y * Math.PI * 2; this.dirs[KEY + i].set(Math.cos(t) * r, Math.sqrt(1 - r * r), Math.sin(t) * r, sky / SKY);
    }
    this.u.mean.value = (key + sky) / n.shade; this.u.tint.value.copy(field).multiplyScalar(0.07);
  }

  render(r, shoes) {
    this.scene.clear();
    for (const g of shoes) { const c = g.userData.caster; if (!c) continue; c.material = this.mat; g.updateMatrixWorld(); c.matrixAutoUpdate = false; c.matrix.copy(g.matrixWorld); this.scene.add(c); }
    r.setRenderTarget(this.map); r.clear(); r.render(this.scene, this.cam);
    r.setRenderTarget(this.soft); r.clear(); r.render(this.post, this.cam);
  }
}
export const COPIES = N;
