// Objets photographiés sur fond uni puis détourés. Tailles réelles, en centimètres.
import * as T from 'three';
import { halo } from './textures.js';
const TAILLES = { bougie: 9, lanterne: 17, tasse: 9.5, pile: 9, globe: 14, chat: 9.5, lierre: 17, pampa: 21, theiere: 12, pivoines: 19, citrouilles: 13, fougere: 18 }, FLAMME = { bougie: 0.62, lanterne: 0.42 };
const charge = new T.TextureLoader(), cache = {}; let tache, lueur;
export async function objet(nom, g, fini) {
  let t; try { t = await (cache[nom] ??= charge.loadAsync(`objets/${nom}.webp`).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })); } catch { return; } const h = TAILLES[nom], l = h * t.image.width / t.image.height;
  const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.02, toneMapped: false })); m.position.y = h / 2 - h * 0.012; m.renderOrder = 2;
  tache ??= halo('rgba(0,0,0,1)'); const o = new T.Mesh(new T.PlaneGeometry(l * 1.25, 5), new T.MeshBasicMaterial({ map: tache, transparent: true, opacity: 0.62, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.04, 0.3); g.add(o, m); g.userData.l = l;
  if (FLAMME[nom]) { lueur ??= halo('rgba(255,170,80,1)'); const s = new T.Sprite(new T.SpriteMaterial({ map: lueur, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.5 })); s.scale.setScalar(h * 2.1); s.position.set(0, h * FLAMME[nom], 0.4); g.add(s); g.userData.flamme = s; }
  fini();
}
