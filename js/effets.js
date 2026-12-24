// Le flou derrière le livre tenu en main, son ombre, le reflet sur la couverture et la poussière dorée.
import * as T from 'three';
import { toile, enTexture } from './textures.js';
const plein = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Fond {
  constructor(r) {
    this.r = r; const o = { type: T.HalfFloatType, depthBuffer: true, samples: 0 }; this.a = new T.WebGLRenderTarget(4, 4, o); this.b = new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }); this.c = new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.flou = new T.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new T.Vector2() } }, vertexShader: plein, depthTest: false, depthWrite: false, fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 c = vec3(0.); float s = 0.; for(int i = -8; i <= 8; i++){ float k = exp(-float(i*i) / 26.); c += min(texture2D(t, v + d * float(i)).rgb, 3.) * k; s += k; } gl_FragColor = vec4(c / s, 1.); }' });
    this.sc = new T.Scene(); this.sc.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.flou)); this.oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc.children[0].frustumCulled = false;
    this.plan = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: this.b.texture }, k: { value: 0 }, c: { value: new T.Color() }, f: { value: 0.5 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D t; uniform float k, f; uniform vec3 c; varying vec2 v; void main(){ vec3 a = texture2D(t, v).rgb; float r = length((v - vec2(.5, .54)) * vec2(1.05, 1.)); a = mix(a, c, f * (.55 + .75 * smoothstep(.12, .8, r))); gl_FragColor = vec4(a, k);\n#include <colorspace_fragment>\n}' })); this.plan.visible = false; this.plan.renderOrder = 5;
  }
  teinte(c, f) { this.plan.material.uniforms.c.value.set(c); this.plan.material.uniforms.f.value = f; }
  capture(scene, cam) { // photographie l'étagère en petit, puis la floute deux fois
    const r = this.r, h = 420, w = Math.max(2, Math.round(h * cam.aspect)), u = this.flou.uniforms, v = this.plan.visible, om = r.shadowMap.needsUpdate; this.a.setSize(w, h); this.b.setSize(w, h); this.c.setSize(w, h); this.plan.visible = false; r.setRenderTarget(this.a); r.clear(); r.render(scene, cam); r.shadowMap.needsUpdate = om;
    for (const [s, d, x, y] of [[this.a, this.c, 1, 0], [this.c, this.b, 0, 1], [this.b, this.c, 1.6, 0], [this.c, this.b, 0, 1.6]]) { u.t.value = s.texture; u.d.value.set(x / w, y / h); r.setRenderTarget(d); r.render(this.sc, this.oc); } r.setRenderTarget(null); this.plan.visible = v;
  }
  dose(k) { this.plan.material.uniforms.k.value = k; this.plan.visible = k > 0.002; }
  place(cam, y, dist) { const h = 2 * (dist - 9) * Math.tan(cam.fov * Math.PI / 360); this.plan.position.y = y; this.plan.scale.set(h * cam.aspect, h, 1); }
}
export function ombrePortee() { const [c, x] = toile(160, 200); x.filter = 'blur(15px)'; x.fillStyle = 'rgba(0,0,0,.95)'; x.fillRect(32, 34, 96, 132); const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: enTexture(c), transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); m.visible = false; m.renderOrder = 6; return m; }
export const reflet = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { p: { value: -1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float p; varying vec2 v; void main(){ float d = v.x * .8 + v.y * .45 - p; float k = exp(-d * d * 26.) * .2 + exp(-d * d * 260.) * .12; gl_FragColor = vec4(vec3(1., .93, .8) * k, 1.); }' });
// une poussière dorée s'élève du livre quand il s'ouvre
export class Poussiere {
  constructor(n = 70) {
    this.n = n; this.p = Array.from({ length: n }, () => ({ v: 9 })); const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array(n), 1));
    this.points = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(0xffd79a) } }, vertexShader: 'attribute float a; varying float o; void main(){ o = a; vec4 q = modelViewMatrix * vec4(position, 1.); gl_PointSize = (2. + 5. * fract(position.x * 7.3)) * 170. / -q.z; gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 c; varying float o; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c * o * smoothstep(.5, .0, d) * 1.1, 1.); }' })); this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 8;
  }
  souffle(o, d) { for (const q of this.p) { q.v = -0.25 - Math.random() * 0.9; q.d = 1.1 + Math.random() * 1.5; q.x = (Math.random() - 0.5) * 3 - d.w / 2; q.y = (Math.random() - 0.5) * d.h * 0.9; q.z = 1 + Math.random() * 2; q.vx = (Math.random() - 0.5) * 7; q.vy = 1.5 + Math.random() * 5; q.vz = 2 + Math.random() * 5; q.s = Math.random() * 6; } this.o = o; this.points.visible = true; }
  avance(dt) {
    if (!this.points.visible) return false; let vie = false; const P = this.g.attributes.position, A = this.g.attributes.a, b = this.o.position;
    this.p.forEach((q, i) => { q.v += dt; if (q.v < q.d) vie = true; const t = Math.max(0, q.v), k = Math.min(1, t / q.d), f = 1 - Math.exp(-t * 1.6); P.setXYZ(i, b.x + q.x + q.vx * f + Math.sin(q.s + t * 1.7) * 0.5, b.y + q.y + q.vy * f, b.z + q.z + q.vz * f); A.setX(i, q.v > 0 && k < 1 ? Math.sin(k * Math.PI) * (0.65 + 0.35 * Math.sin(q.s * 3 + t * 9)) : 0); }); P.needsUpdate = A.needsUpdate = true; if (!vie) this.points.visible = false; return vie;
  }
}
