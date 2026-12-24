// Le meuble est peint : chaque peinture est projetée sur un vrai volume, ce qui garde la profondeur quand on défile.
import * as T from 'three';
const HI = 25.4, EP = 1.7, PROF = 16, L = 25.4, D0 = 45, LARGE = 832 / 28.1, HAUT = 1056 / 28.1; // cadrage des peintures, en centimètres
export function coque() {
  const h = L / 2, v = HI / 2, z = -PROF, pos = [], idx = [];
  const face = (a, b, c, d) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  face([-h, -v, z], [h, -v, z], [h, v, z], [-h, v, z]);                                  // fond
  face([-h, -v, 0], [h, -v, 0], [h, -v, z], [-h, -v, z]); face([-h, v, z], [h, v, z], [h, v, 0], [-h, v, 0]);  // tablette et plafond
  face([-h, -v, 0], [-h, -v, z], [-h, v, z], [-h, v, 0]); face([h, -v, z], [h, -v, 0], [h, v, 0], [h, v, z]);  // côtés
  face([-LARGE / 2, -v - EP, 0], [LARGE / 2, -v - EP, 0], [LARGE / 2, -v, 0], [-LARGE / 2, -v, 0]);   // chant de la tablette
  for (const s of [-1, 1]) face([s < 0 ? -LARGE / 2 : h, -v, 0], [s < 0 ? -h : LARGE / 2, -v, 0], [s < 0 ? -h : LARGE / 2, v, 0], [s < 0 ? -LARGE / 2 : h, v, 0]); // montants
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.partage = true; return g;
}
export const matCoque = (map, lueur) => new T.ShaderMaterial({
  uniforms: { map: { value: map }, lueur: { value: new T.Color(...lueur) } }, side: T.DoubleSide,
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D map; uniform vec3 lueur; varying vec3 p; void main(){ vec2 q = p.xy * ${D0.toFixed(1)} / (${D0.toFixed(1)} - p.z); vec2 uv = vec2(q.x / ${LARGE.toFixed(4)}, q.y / ${HAUT.toFixed(4)}) + .5; vec3 c = texture2D(map, uv).rgb; vec2 h = (p.xy - vec2(0., 13.)) / vec2(15., 19.); float g = exp(-dot(h, h) * 1.6) * smoothstep(1., -6., p.z); gl_FragColor = vec4(c * (1. + lueur * g), 1.);\n#include <colorspace_fragment>\n}`
});
// la façade peinte tient sur une image : la corniche en haut, le socle en bas
const LF = 832 / 28.1, HF = 832, CO = 520, SO = 540;
export function facade(q) {
  const h = (q === 'haut' ? CO : HF - SO) / 28.1, g = new T.PlaneGeometry(LF, h), u = g.attributes.uv; g.translate(0, q === 'haut' ? h / 2 - 0.02 : -h / 2 + 0.02, 0);
  for (let i = 0; i < u.count; i++) u.setY(i, q === 'haut' ? 1 - (1 - u.getY(i)) * CO / HF : u.getY(i) * (1 - SO / HF)); return g;
}
