// Du lancement à l'étagère : elle lit, lève les yeux, puis on entre dans la pièce.
import { Tableau } from './tableau.js';
import { AMBIANCES } from './ambiances.js';

const DUREE = 5200, $ = s => document.querySelector(s), attendre = ms => new Promise(r => setTimeout(r, ms));
export class Piece {
  constructor(nom) { this.nom = nom; this.o = $('#ouverture'); this.t = new Tableau(this.o.querySelector('canvas')); }
  scene(k) { const a = AMBIANCES[k]; return { ...a, a: `ambiances/${k}.webp`, b: a.feu && `ambiances/${k}_feu.webp` }; }
  peindreTitre() {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1200; c.height = 470; x.textAlign = 'center'; x.shadowColor = 'rgba(12,4,8,.85)'; x.shadowBlur = 34; x.fillStyle = '#fff4dd';
    x.font = '600 148px "Cormorant Garamond"'; x.fillText(this.nom[0], 600, this.nom[1] ? 190 : 270); x.font = '600 168px Caveat'; const g = x.createLinearGradient(0, 240, 0, 400); g.addColorStop(0, '#ffe7ae'); g.addColorStop(1, '#e9a95a'); x.fillStyle = g; x.fillText(this.nom[1], 600, 360);
    this.t.titre = { t: this.t.texture(c), ratio: 470 / 1200, y: 0.8, o: 0 };
  }
  async ouvrir(k, pret) {
    let passer; const saut = new Promise(r => passer = r); this.o.onclick = passer; const ou = p => Promise.race([p, saut]), t = this.t;
    await Promise.all([document.fonts.load('600 20px "Cormorant Garamond"', 'aè'), document.fonts.load('600 20px Caveat', 'a')]); this.peindreTitre();
    await t.montrer({ a: 'ouverture/lit.webp', b: 'ouverture/sourit.webp', x: 0.48, cadre: 0.5, mini: 0.96, source: [0.48, 0.79, 0.42, 1], force: 0.9, ombre: 1 }); t.lum = 0; t.jouer(); this.o.dataset.pret = 1;
    const d = performance.now(); t.charger(this.scene(k).a); await ou(t.anime(700, v => t.lum = v)); t.lum = 1; t.anime(1100, v => t.titre.o = v);
    await ou(attendre(2300)); await ou(t.anime(420, v => t.melange = v)); await ou(attendre(DUREE - (performance.now() - d))); await pret;
    await this.entrer(k, 900); t.titre.y = 0.06; t.titre.o = 0; t.anime(900, v => t.titre.o = v);
  }
  entrer(k, ms = 900) { this.k = k; return this.t.montrer(this.scene(k), ms); }
  // la caméra s'approche de l'étagère, puis laisse place aux vrais livres
  async approcher() { const t = this.t, [bx, by] = AMBIANCES[this.k].biblio, v = t.vue(performance.now() / 1000), cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2; await t.anime(900, k => { t.cx = cx + (bx - cx) * k; t.cy = cy + (by - cy) * k; t.zoom = 1 + 1.5 * k; if (t.titre) t.titre.o = 1 - k; if (k > 0.55) this.o.style.opacity = 1 - (k - 0.55) / 0.45; }); this.o.hidden = true; t.arreter(); }
  async reculer() { const t = this.t; this.o.hidden = false; t.jouer(); const [bx, by] = AMBIANCES[this.k].biblio, z = t.zoom; t.cx = bx; t.cy = by; await t.anime(800, k => { t.zoom = z + (1 - z) * k; t.cy = by + (0.5 - by) * k; t.titre.o = k; this.o.style.opacity = Math.min(1, k * 2.5); }); t.x = Math.max(0, Math.min(1, (bx - t.vue()[2] / 2) / (1 - t.vue()[2]) || 0.5)); t.cx = null; }
}
