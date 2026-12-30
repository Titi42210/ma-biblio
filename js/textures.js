// Tout ce qui est peint à la main dans un canvas : bois, tranches, pages, plaques.
import * as T from 'three';

export function hasard(graine) {
  let h = 2166136261;
  for (const c of String(graine)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
export function toile(l, h) { const c = document.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d')]; }
export function enTexture(c, repete) {
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repete) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const clarte = h => { const [r, v, b] = rvb(h); return (0.3 * r + 0.59 * v + 0.11 * b) / 255; };
export const melange = (a, b, k) => { const x = rvb(a), y = rvb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

// Bois : veines longues dans le sens horizontal.
export function bois({ fond, veine, clair, force = 1 }) {
  const [c, x] = toile(1024, 512), r = hasard(fond);
  x.fillStyle = fond; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) {
    const y = r() * 512, e = 0.6 + r() * 3.4, a = 3 + r() * 9, p = r() * 6;
    x.strokeStyle = r() < 0.62 ? veine : clair; x.globalAlpha = (0.05 + r() * 0.17) * force; x.lineWidth = e;
    x.beginPath();
    for (let k = 0; k <= 1024; k += 32) { const yy = y + Math.sin(k / 1024 * Math.PI * 2 + p) * a + Math.sin(k / 1024 * Math.PI * 4 + p * 2) * a * 0.35; k ? x.lineTo(k, yy) : x.moveTo(k, yy); }
    x.stroke();
  }
  for (let i = 0; i < 1500; i++) { x.globalAlpha = 0.08 * force; x.fillStyle = r() < 0.7 ? veine : clair; x.fillRect(r() * 1024, r() * 512, 8 + r() * 40, 1); }
  x.globalAlpha = 1;
  return c;
}

export function mur({ fond, motif, genre }) {
  const [c, x] = toile(512, 512); x.fillStyle = fond; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = x.fillStyle = motif; x.lineWidth = 3; x.lineCap = 'round';
  if (genre === 'rayures') for (let i = 0; i < 8; i++) { x.globalAlpha = 0.35; x.fillRect(i * 64, 0, 30, 512); }
  else for (const [px, py] of [[128, 128], [384, 384], [384, 128], [128, 384]]) {
    // petit rameau, comme sur un papier peint
    x.save(); x.translate(px, py); x.rotate(px === py ? 0.35 : -0.35); x.globalAlpha = 0.55;
    x.beginPath(); x.moveTo(0, 74); x.quadraticCurveTo(10, 0, 0, -74); x.stroke();
    for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) { x.save(); x.translate(3, k * 19 + 6); x.rotate(s * 0.95); x.beginPath(); x.ellipse(0, -17, 6.5, 16, 0, 0, 7); x.fill(); x.restore(); }
    x.restore();
  }
  x.globalAlpha = 1; return c;
}

const poser = (x, police, taille) => { x.font = police.replace('$', Math.round(taille)); };
function couper(x, texte, largeur) {
  const mots = texte.split(/\s+/), lignes = []; let l = '';
  for (const m of mots) { const e = l ? l + ' ' + m : m; if (l && x.measureText(e).width > largeur) { lignes.push(l); l = m; } else l = e; }
  if (l) lignes.push(l); return lignes;
}
export const POLICES = ['600 $px "Cormorant Garamond"', '700 $px "Barlow Condensed"', '640 $px Fraunces', '700 $px "Barlow Condensed"'];
const allure = l => { const r = hasard(l.auteur + l.id.slice(-1)); return { police: POLICES[Math.floor(hasard(l.auteur || l.id)() * 4)], style: Math.floor(r() * 3), r }; };
const encre = l => { const f = clarte(l.fond), a = clarte(l.accent); return Math.abs(f - a) > 0.48 ? l.accent : f > 0.55 ? '#231a20' : '#fbf4e6'; };

// Une tranche se lit de bas en haut, comme sur les livres français.
export function tranche(l, ep, image, tex) {
  const H = 1024, E = Math.max(56, Math.round(H * ep / l.h)), [c, x] = toile(E, H), { police, style, r } = allure(l), ink = encre(l);
  x.fillStyle = l.fond; x.fillRect(0, 0, E, H);
  if (image) { x.globalAlpha = 0.62; x.drawImage(image, 0, 0, E, H); x.globalAlpha = 1; }
  const deux = clarte(l.fond) > 0.55 ? melange(l.fond, '#231a20', 0.72) : melange(l.fond, '#ffffff', 0.72);
  x.save(); x.translate(0, H); x.rotate(-Math.PI / 2);          // x : le long du dos, y : l'épaisseur
  const pied = 78; let debut = pied + 26, fin = H - 34;
  if (style === 0) { x.fillStyle = l.accent; x.fillRect(H - 210, 0, 6, E); x.fillRect(pied, 0, 6, E); }
  if (style === 1) { x.fillStyle = melange(l.fond, '#000000', 0.28); x.fillRect(0, 0, pied + 4, E); }
  if (style === 2) { x.fillStyle = l.accent; x.globalAlpha = 0.9; for (const p of [pied, pied + 10, H - 24, H - 34]) x.fillRect(p, 0, 3, E); x.globalAlpha = 1; fin -= 14; }
  x.textBaseline = 'middle'; x.fillStyle = ink; x.shadowColor = clarte(ink) > 0.5 ? 'rgba(0,0,0,.55)' : 'rgba(255,250,240,.5)'; x.shadowBlur = 7;
  const nom = (l.auteur || '').split(',')[0], place = fin - debut, titre = style === 1 || police.includes('Barlow') ? l.titre.toUpperCase() : l.titre;
  let lt = l.auteur ? place * 0.66 : place, t = E * 0.6, lignes = [titre];
  poser(x, police, t); const w = x.measureText(titre).width; if (w > lt) t *= lt / w;
  if (t < E * 0.3 && E > 84) { t = E * 0.36; poser(x, police, t); while (t > 14 && (lignes = couper(x, titre, lt)).length > 2) poser(x, police, --t); }
  t = Math.min(t, 96); poser(x, police, t);
  x.textAlign = 'left'; lignes.forEach((s, i) => x.fillText(s, debut, E / 2 + (i - (lignes.length - 1) / 2) * t * 0.98 + t * 0.04, lt));
  if (nom) { x.fillStyle = deux; x.textAlign = 'right'; let a = Math.min(E * 0.34, 40); const pa = police.includes('Barlow') ? '500 $px "Barlow Condensed"' : '500 $px "Cormorant Garamond"'; poser(x, pa, a); const la = style === 0 ? 158 : place * 0.3, wa = x.measureText(nom).width; if (wa > la) a = Math.max(20, a * la / wa); poser(x, pa, a); x.fillText(nom, fin, E / 2, la); }
  x.shadowBlur = 0;
  if (l.mention) { const o = x.createLinearGradient(0, 0, 0, E); ['#a9782b', '#fff0b8', '#d9a944', '#8f6220'].forEach((q, i) => o.addColorStop(i / 3, q)); x.fillStyle = o; x.fillRect(pied - 4, 0, 20, E); x.fillRect(H - 40, 0, 20, E); }
  // marque d'éditeur ou numéro de tome
  x.fillStyle = x.strokeStyle = style === 1 ? '#ffffff' : ink; x.lineWidth = 3; const m = Math.min(E * 0.26, 22);
  if (l.mention) coeur(x, pied / 2, E / 2 + 2, m * 0.95, '#f3d489'); else if (l.tome) { x.save(); x.translate(pied / 2, E / 2); x.rotate(Math.PI / 2); x.textAlign = 'center'; poser(x, '700 $px "Barlow Condensed"', m * 2.1); x.fillText(l.tome, 0, 3); x.restore(); }
  else { x.globalAlpha = 0.8; x.beginPath(); r() < 0.5 ? x.arc(pied / 2, E / 2, m * 0.8, 0, 7) : (x.moveTo(pied / 2 - m, E / 2), x.lineTo(pied / 2, E / 2 - m), x.lineTo(pied / 2 + m, E / 2), x.lineTo(pied / 2, E / 2 + m), x.closePath()); x.stroke(); x.globalAlpha = 1; }
  x.restore();
  // grain de la toile, coiffes usées, charnières
  const v = hasard(l.id + 'grain'); for (let i = 0; i < E * 26; i++) { x.fillStyle = v() < 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.06)'; x.fillRect(v() * E, v() * H, 1 + v() * 2, 1 + v() * 9); }
  for (let i = 0; i < 46; i++) { const b = v() < 0.5; x.fillStyle = `rgba(255,248,232,${0.05 + v() * 0.16})`; x.fillRect(v() * E, b ? v() * 7 : H - v() * 7, 2 + v() * 12, 1.5); }
  for (const [y, k] of [[0, 1], [H, -1]]) { const q = x.createLinearGradient(0, y, 0, y + k * 22); q.addColorStop(0, 'rgba(0,0,0,.4)'); q.addColorStop(0.35, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, k > 0 ? 0 : H - 22, E, 22); }
  // plis et arrondi
  const g = x.createLinearGradient(0, 0, E, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.16, 'rgba(0,0,0,0)'); g.addColorStop(0.34, 'rgba(255,255,255,.13)'); g.addColorStop(0.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
  x.fillStyle = g; x.fillRect(0, 0, E, H);
  if (tex) { tex.image = c; tex.needsUpdate = true; return tex; }
  return enTexture(c);
}

// Couverture dessinée quand aucune image n'existe.
export function couvertureDessinee(l) {
  const L = 420, H = Math.round(L * l.ratio), [c, x] = toile(L, H), r = hasard(l.titre), pale = '#fbf0dc';
  const g = x.createLinearGradient(0, 0, L * 0.4, H); g.addColorStop(0, melange(l.fond, '#ffffff', 0.16)); g.addColorStop(1, melange(l.fond, '#000000', 0.3)); x.fillStyle = g; x.fillRect(0, 0, L, H);
  x.strokeStyle = x.fillStyle = l.accent;
  for (let i = 0; i < 46; i++) { const px = r() * L, py = r() * H, s = 1 + r() * 2.4; if (py > H * 0.2 && py < H * 0.62 && px > 40 && px < L - 40) continue; x.globalAlpha = 0.3 + r() * 0.6; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill(); }
  x.globalAlpha = 1; x.lineWidth = 2; x.strokeRect(20, 20, L - 40, H - 40); x.lineWidth = 1; x.strokeRect(27, 27, L - 54, H - 54);
  // rameaux qui montent du bas
  for (const s of [-1, 1]) { x.save(); x.translate(L / 2, H * 0.86); x.scale(s, 1); x.lineWidth = 2.5; x.beginPath(); x.moveTo(6, 0); x.bezierCurveTo(70, -4, 120, -40, 142, -120); x.stroke();
    for (let k = 1; k <= 8; k++) { const u = k / 8.6, v = 1 - u, px = v ** 3 * 6 + 3 * v * v * u * 70 + 3 * v * u * u * 120 + u ** 3 * 142, py = 3 * v * v * u * -4 + 3 * v * u * u * -40 + u ** 3 * -120; for (const q of [-1, 1]) { x.save(); x.translate(px, py); x.rotate(0.5 - u * 0.9 + q * 0.95); x.globalAlpha = 0.85; x.beginPath(); x.ellipse(0, -15, 5, 14, 0, 0, 7); x.fill(); x.restore(); } } x.restore(); }
  x.globalAlpha = 1; coeur(x, L / 2, H * 0.85, 13, l.accent);
  x.textAlign = 'center'; x.fillStyle = pale; let t = 58; poser(x, '640 $px Fraunces', t); let li;
  while ((li = couper(x, l.titre, L - 96)).length > 4 || li.some(s => x.measureText(s).width > L - 80)) { t -= 2; poser(x, '640 $px Fraunces', t); }
  const y0 = H * 0.4 - (li.length - 1) * t * 0.54; li.forEach((s, i) => x.fillText(s, L / 2, y0 + i * t * 1.08));
  if (l.tome) { poser(x, '500 $px "Cormorant Garamond"', 28); x.fillText('Tome ' + l.tome, L / 2, y0 + li.length * t * 1.08 + 4); }
  x.fillStyle = l.accent; poser(x, '600 $px "Cormorant Garamond"', 29); couper(x, l.auteur || '', L - 90).slice(0, 2).forEach((s, i) => x.fillText(s, L / 2, 74 + i * 32));
  return c;
}
export function coeur(x, px, py, s, c, plein = true) {
  x.save(); x.translate(px, py); x.scale(s / 10, s / 10); x.beginPath(); x.moveTo(0, 9); x.bezierCurveTo(-20, -5, -11, -18, 0, -8); x.bezierCurveTo(11, -18, 20, -5, 0, 9); x.closePath();
  if (plein) { x.fillStyle = c; x.fill(); } else { x.strokeStyle = c; x.lineWidth = 1.5; x.stroke(); } x.restore();
}

function papier(L, H, teinte) {
  const [c, x] = toile(L, H), r = hasard('papier'); x.fillStyle = teinte; x.fillRect(0, 0, L, H);
  for (let i = 0; i < 1400; i++) { x.globalAlpha = 0.05; x.fillStyle = r() < 0.5 ? '#8d6b45' : '#ffffff'; x.fillRect(r() * L, r() * H, 1 + r() * 9, 1); } x.globalAlpha = 1; return [c, x];
}
const pli = (x, L, H, gauche) => { const g = x.createLinearGradient(gauche ? L : 0, 0, gauche ? L - 150 : 150, 0); g.addColorStop(0, 'rgba(70,40,20,.42)'); g.addColorStop(0.35, 'rgba(70,40,20,.12)'); g.addColorStop(1, 'rgba(70,40,20,0)'); x.fillStyle = g; x.fillRect(0, 0, L, H); };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const enMois = m => m ? `${MOIS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}` : '';

// les résumés reçus ont parfois des « œ » perdus, des espaces oubliées ou les crédits de la couverture
const propre = s => s.replace(/\b([cs])Sur(s?)\b/g, '$1œur$2').replace(/\s*Création Studio[\s\S]*$/, '').replace(/([a-zà-ÿA-ZÀ-Ý]{2} ?[.!?…])(?=[A-ZÀ-Ý][a-zà-ÿA-ZÀ-Ý])/g, '$1 ');
export function pageFiche(l) {
  const L = 900, H = Math.round(L * l.h / l.w), [c, x] = papier(L, H, '#fbf3e3'), m = 84, lg = L - m * 2 - 20; let y = 128;
  x.fillStyle = '#3a2830'; x.textBaseline = 'alphabetic'; let t = 74, li; poser(x, '640 $px Fraunces', t);
  while ((li = couper(x, l.titre, lg)).length > 3) poser(x, '640 $px Fraunces', --t);
  li.forEach(s => { x.fillText(s, m, y); y += t * 1.04; });
  y += 6; x.fillStyle = '#a14a68'; poser(x, '600 $px "Cormorant Garamond"', 46); couper(x, l.auteur || '', lg).forEach(s => { x.fillText(s, m, y); y += 48; });
  x.fillStyle = '#7b6660'; poser(x, '500 $px "Cormorant Garamond"', 36);
  const infos = [l.tome && 'Tome ' + l.tome, l.editeur, l.annee, l.pagesSures && l.pages + ' pages', l.format === 'liseuse' && 'sur ma liseuse', l.temps && l.statut === 'lu' && `lu en ${Math.round(l.temps)} heures`, l.format === 'audio' && 'livre audio', l.format === 'BD' && 'bande dessinée'].filter(Boolean).join(', ');
  couper(x, infos, lg).forEach(s => { x.fillText(s, m, y); y += 40; });
  if (l.mention) { y += 22; x.fillStyle = '#b8863b'; poser(x, '600 $px Caveat', 54); x.fillText(l.mention.replace(/ ?♡/, ''), m, y); coeur(x, m + x.measureText(l.mention.replace(/ ?♡/, '')).width + 34, y - 14, 15, '#c9566f'); y += 34; }
  y += 22; x.fillStyle = '#d9b98a'; x.fillRect(m, y - 18, 110, 3); y += 44;
  x.fillStyle = '#4b3a3a'; const reste = H - y - 90;
  if (l.resume) { let k = 44, q; do { poser(x, '500 $px "Cormorant Garamond"', k); q = couper(x, propre(l.resume), lg); } while (q.length * k * 1.2 > reste && --k > 33); const n = Math.floor(reste / (k * 1.2)); if (q.length > n) { q = q.slice(0, n); q[n - 1] = q[n - 1].replace(/[\s,;:.]*\S*$/, '…'); } q.forEach(s => { x.fillText(s, m, y); y += k * 1.2; }); }
  else { x.fillStyle = '#a08c80'; poser(x, '500 $px "Cormorant Garamond"', 42); x.fillText('Pas encore de résumé.', m, y); }
  pli(x, L, H, true); return c;
}

export function pageCarnet(l, theme) {
  const L = 900, H = Math.round(L * l.h / l.w), [c, x] = papier(L, H, '#fdf6e9'), m = 96, d = L - 64, zones = [];
  x.strokeStyle = '#c3d3e8'; x.lineWidth = 2; for (let y = 236; y < H - 60; y += 62) { x.beginPath(); x.moveTo(40, y); x.lineTo(L - 24, y); x.stroke(); }
  x.strokeStyle = '#f0b3c2'; x.beginPath(); x.moveTo(74, 0); x.lineTo(74, H); x.stroke();
  const main = '600 $px Caveat', bleu = '#2b3a8f';
  x.fillStyle = theme.encre; poser(x, main, 82); x.fillText('Mon avis', m, 116);
  x.fillStyle = '#7b6660'; poser(x, '500 $px "Cormorant Garamond"', 38);
  let etat = (l.statut === 'envie' ? 'Dans ma pile à lire' : l.statut === 'cours' ? 'En cours de lecture' + (l.avance ? `, déjà ${l.avance} %` : '') : l.lu ? 'Lu en ' + enMois(l.lu) : 'Lu, année à préciser') + (l.prete ? `, prêté à ${l.prete}` : ''); while (x.measureText(etat).width > d - m) etat = etat.replace(/.…?$/, '…'); x.fillText(etat, m, 172);
  zones.push({ x0: 40, x1: L, y0: 130, y1: 190, quoi: 'ecrire' });
  for (let i = 0; i < 5; i++) { coeur(x, m + 34 + i * 92, 262, 33, i < (l.coeurs || 0) ? '#e0486b' : '#c98797', i < (l.coeurs || 0)); zones.push({ x0: m - 12 + i * 92, x1: m + 80 + i * 92, y0: 205, y1: 316, quoi: 'coeur', n: i + 1 }); }
  let y = 354 + 62 - 10; const lg = d - m, bas = H - 56; let k = 58; const pas = 62;
  zones.push({ x0: 40, x1: L, y0: 318, y1: H, quoi: 'ecrire' });
  x.fillStyle = bleu; poser(x, main, k);
  if (l.avis) for (const s of l.avis.split('\n').flatMap(p => couper(x, p, lg))) { if (y > bas) break; x.fillText(s, m, y); y += pas; }
  else { x.fillStyle = '#a08c84'; x.fillText('Touche la page pour écrire', m, y); x.fillText('ce que tu en as pensé…', m, y + pas); y += pas * 2; }
  if (l.citation) { y += pas; x.fillStyle = theme.encre; for (const s of couper(x, '« ' + l.citation + ' »', lg)) { if (y > bas) break; x.fillText(s, m, y); y += pas; } }
  pli(x, L, H, false); return { c, zones };
}
export function pageTitre(l) {
  const L = 600, H = Math.round(L * l.h / l.w), [c, x] = papier(L, H, '#fbf3e3'); x.textAlign = 'center'; x.fillStyle = '#4b3a3a';
  poser(x, '500 $px "Cormorant Garamond"', 34); x.fillText((l.auteur || '').split(',')[0], L / 2, H * 0.2); poser(x, '640 $px Fraunces', 50); couper(x, l.titre, L - 150).slice(0, 5).forEach((s, i) => x.fillText(s, L / 2, H * 0.36 + i * 56)); pli(x, L, H, false); return c;
}
export function champs() { // les pages vues de côté
  const [c, x] = toile(256, 64), r = hasard('champs'); x.fillStyle = '#f0e4cc'; x.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 64; i++) { x.globalAlpha = 0.12 + r() * 0.28; x.fillStyle = r() < 0.6 ? '#a88f6c' : '#fffaf0'; x.fillRect(0, i, 256, 1); } x.globalAlpha = 1; return enTexture(c, true);
}
export function plaque(texte, p) {
  const [mc, mx] = toile(8, 8); poser(mx, '600 $px "Cormorant Garamond"', 74); const lt = mx.measureText(texte).width, L = Math.ceil(lt + 110), H = 124, [c, x] = toile(L, H);
  const g = x.createLinearGradient(0, 0, L * 0.3, H); p.plaque.forEach((q, i) => g.addColorStop(i / (p.plaque.length - 1), q));
  x.fillStyle = g; x.beginPath(); x.roundRect(3, 3, L - 6, H - 6, p.rond ? 58 : 14); x.fill(); x.lineWidth = 3; x.strokeStyle = p.bordPlaque; x.stroke();
  x.lineWidth = 1.5; x.beginPath(); x.roundRect(13, 13, L - 26, H - 26, p.rond ? 48 : 8); x.stroke();
  x.fillStyle = p.textePlaque; x.textAlign = 'center'; x.textBaseline = 'middle'; poser(x, '600 $px "Cormorant Garamond"', 74); x.fillText(texte, L / 2, H / 2 + 3); return { t: enTexture(c), r: L / H };
}
export function enseigne(texte, p) {
  const [c, x] = toile(1536, 256); x.textAlign = 'center'; x.textBaseline = 'middle'; let t = 150; poser(x, '640 $px Fraunces', t); while (x.measureText(texte).width > 1440) poser(x, '640 $px Fraunces', t -= 4);
  x.fillStyle = p.ombreTitre; x.fillText(texte, 768, 133); x.fillStyle = p.eclatTitre; x.fillText(texte, 768, 126);
  const g = x.createLinearGradient(0, 60, 0, 200); p.titre.forEach((q, i) => g.addColorStop(i / (p.titre.length - 1), q)); x.fillStyle = g; x.fillText(texte, 768, 129); return enTexture(c);
}
export function halo(c1) { const [c, x] = toile(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c1); g.addColorStop(0.25, c1.replace(/[\d.]+\)$/, '.45)')); g.addColorStop(1, c1.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return enTexture(c); }
