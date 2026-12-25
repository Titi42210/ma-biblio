// « Mon année en histoire » : quelques tableaux posés sur la pièce, puis une image à envoyer.
// Tout est peint dans une toile WebGL, pour garder les vraies couleurs en mode sombre.
import { Tableau } from './tableau.js';
import { AMBIANCES } from './ambiances.js';
import { coeur } from './textures.js';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const nb = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0'), pl = (n, m) => `${nb(n)} ${m}${n > 1 ? 's' : ''}`, attendre = ms => new Promise(r => setTimeout(r, ms));
const GARAMOND = '"Cormorant Garamond"', OR = '#f3d08a', CREME = '#fff3dc';
const premier = (L, f) => { const m = new Map(); for (const l of L) for (const k of [f(l)].flat()) if (k) m.set(k, [...(m.get(k) || []), l]); return [...m].sort((a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(b[0], 'fr')); };
export const lusEn = (livres, an) => livres.filter(l => l.statut === 'lu' && l.lu?.startsWith(an)).sort((a, b) => a.lu.localeCompare(b.lu) || a.id.localeCompare(b.id));

export function bilan(livres, an) {
  const L = lusEn(livres, an), P = L.filter(l => l.pagesSures && l.format !== 'audio').sort((a, b) => b.pages - a.pages), mois = premier(L, l => l.lu.slice(5)), record = mois.filter(m => m[1].length === mois[0]?.[1].length).sort((a, b) => b[0] - a[0])[0];
  return { an, L, P, pages: P.reduce((s, l) => s + l.pages, 0), parMois: MOIS.map((_, i) => L.filter(l => +l.lu.slice(5) === i + 1).length), record, genres: premier(L, l => l.genre !== 'À classer' && l.genre), auteurs: premier(L, l => (l.auteur || '').split(', ')), coups: L.filter(l => l.coeurs >= 4).sort((a, b) => b.coeurs - a.coeurs), mention: L.find(l => l.mention) };
}
const charger = async L => new Map(await Promise.all(L.map(async l => { if (!l.image) return [l.id, null]; const i = new Image(); i.src = l.image; try { await i.decode(); return [l.id, i]; } catch { return [l.id, null]; } })));

// ---- de quoi peindre
function couper(x, t, l) { const L = []; let c = ''; for (const m of String(t).split(' ')) { const e = c ? c + ' ' + m : m; if (c && x.measureText(e).width > l) { L.push(c); c = m; } else c = e; } if (c) L.push(c); return L; }
function ecrire(x, t, cx, y, police, taille, large, couleur, lignes = 2) {
  let L; x.textAlign = 'center'; do { x.font = police.replace('$', taille); L = couper(x, t, large); } while ((L.length > lignes || L.some(s => x.measureText(s).width > large)) && --taille > 18);
  x.fillStyle = couleur; L.forEach((s, i) => x.fillText(s, cx, y + i * taille * 1.08)); return y + (L.length - 1) * taille * 1.08;
}
function livre(x, im, l, cx, cy, large, angle = 0) {
  const h = large * (l.ratio || 1.52); x.save(); x.translate(cx, cy); x.rotate(angle); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = large * 0.16; x.shadowOffsetY = large * 0.07; x.fillStyle = l.fond || '#8a3b52'; x.beginPath(); x.roundRect(-large / 2, -h / 2, large, h, large * 0.022); x.fill(); x.shadowColor = 'transparent'; x.clip();
  if (im) x.drawImage(im, -large / 2, -h / 2, large, h); else { ecrire(x, l.titre + (l.tome ? ' ' + l.tome : ''), 0, -h * 0.12, '640 $px Fraunces', large * 0.13, large * 0.82, l.accent || '#f0d9a8', 4); x.strokeStyle = l.accent || '#f0d9a8'; x.lineWidth = large * 0.01; x.strokeRect(-large * 0.44, -h / 2 + large * 0.06, large * 0.88, h - large * 0.12); }
  const g = x.createLinearGradient(-large / 2, 0, -large * 0.4, 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.35, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-large / 2, -h / 2, large * 0.1, h); x.restore();
}
// couvertures rangées en grille dans un cadre, aussi grandes que possible
function grille(x, I, L, x0, y0, l, h) {
  let mieux = [0]; for (let c = 1; c <= L.length; c++) { const r = Math.ceil(L.length / c), w = Math.min(l / (c + (c - 1) * 0.12), h / (r * 1.58 + (r - 1) * 0.12)); if (w > mieux[0]) mieux = [w, c, r]; } const [w, c, r] = mieux, pas = w * 1.12, py = w * 1.7, H = r * w * 1.58 + (r - 1) * w * 0.12;
  L.forEach((b, i) => { const li = Math.floor(i / c), n = li === r - 1 ? L.length - li * c : c; livre(x, I.get(b.id), { ...b, ratio: Math.min(1.58, b.ratio || 1.52) }, x0 + l / 2 + (i % c - (n - 1) / 2) * pas, y0 + (h - H) / 2 + w * 0.79 + li * py, w); });
}
const eventail = (x, I, L, cx, cy, w) => { const n = L.length; w = Math.min(w, cx * 1.84 / ((n - 1) * (n > 3 ? 0.46 : 0.6) + 1 + n * 0.06)); const o = L.map((b, i) => [b, i - (n - 1) / 2]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); for (const [b, d] of o) livre(x, I.get(b.id), b, cx + d * w * (n > 3 ? 0.46 : 0.6), cy + d * d * w * 0.045, w, d * 0.085); };
const filet = (x, cx, y, u) => { x.fillStyle = OR; x.fillRect(cx - 26 * u, y, 52 * u, 1.6 * u); };

// ---- les tableaux : chacun a un texte (haut), une image (bas) et une phrase pour les lecteurs d'écran
function tableaux(b, nom) {
  const T = [], n = b.L.length, SERIF = `600 $px ${GARAMOND}`, FIN = `500 $px ${GARAMOND}`, MAIN = '600 $px Caveat';
  const T1 = (sur, grand, sous, bas, dit) => T.push({ dit, haut(x, W, H, u) { let y = H * 0.17; if (sur) { ecrire(x, sur, W / 2, y, FIN, 25 * u, W * 0.84, CREME); y += 24 * u; } y = ecrire(x, grand, W / 2, y + 52 * u, SERIF, 62 * u, W * 0.88, OR, 2); if (sous) ecrire(x, sous, W / 2, y + 40 * u, FIN, 23 * u, W * 0.82, CREME, 4); }, bas });
  T.push({ dit: `Ton année de lecture ${b.an}`, haut(x, W, H, u) { ecrire(x, nom, W / 2, H * 0.32, SERIF, 32 * u, W * 0.86, CREME); ecrire(x, b.an, W / 2, H * 0.32 + 118 * u, SERIF, 132 * u, W * 0.9, OR); filet(x, W / 2, H * 0.32 + 152 * u, u); ecrire(x, 'Ton année de lecture', W / 2, H * 0.32 + 202 * u, MAIN, 42 * u, W * 0.86, CREME); }, bas() { } });
  T1('Cette année, tu as refermé', pl(n, 'livre'), null, (x, I, W, H, u) => grille(x, I, b.L, W * 0.07, H * 0.36, W * 0.86, H * 0.5), `Cette année, tu as refermé ${pl(n, 'livre')}.`);
  if (b.pages) { const h = b.pages / 45, s = (b.P.length < n ? `sur les ${nb(b.P.length)} livres dont je connais l’épaisseur. ` : '') + `Environ ${pl(h, 'heure')} rien qu’à toi.`; T1('Tu as tourné', pl(b.pages, 'page'), s[0].toUpperCase() + s.slice(1), (x, I, W, H, u) => { const L = b.P.slice(0, 1)[0]; livre(x, I.get(L.id), L, W / 2, H * 0.62, Math.min(W * 0.42, H * 0.2)); ecrire(x, `Le plus épais : ${nb(L.pages)} pages`, W / 2, H * 0.84, MAIN, 32 * u, W * 0.86, CREME); }, `Tu as tourné ${pl(b.pages, 'page')}. ${s}`); }
  if (b.record && b.record[1].length > 1) { const m = MOIS[+b.record[0] - 1], k = b.record[1].length; T1('Ton mois record', m[0].toUpperCase() + m.slice(1), `${pl(k, 'livre')} en un mois`, (x, I, W, H, u) => {
    eventail(x, I, b.record[1].slice(0, 5), W / 2, H * 0.57, Math.min(W * 0.32, H * 0.16)); const mx = Math.max(...b.parMois), l = Math.min(W * 0.8, 420 * u), y = H * 0.85, p = l / 12; b.parMois.forEach((v, i) => { const h = v / mx * H * 0.08, cx = W / 2 - l / 2 + p * (i + 0.5); x.fillStyle = i === +b.record[0] - 1 ? OR : 'rgba(255,243,220,.42)'; x.beginPath(); x.roundRect(cx - p * 0.3, y - h, p * 0.6, h, [3 * u, 3 * u, 0, 0]); x.fill(); x.textAlign = 'center'; x.font = `600 ${15 * u}px ${GARAMOND}`; x.fillStyle = CREME; x.fillText(MOIS[i][0].toUpperCase(), cx, y + 19 * u); }); }, `Ton mois record : ${m}, avec ${pl(k, 'livre')}.`); }
  if (b.genres.length) { const [g, L] = b.genres[0], d = b.genres[1]; T1('Ton genre de cœur', g, `${nb(L.length)} de tes ${nb(n)} livres${d ? `, devant « ${d[0]} » (${nb(d[1].length)})` : ''}`, (x, I, W, H) => grille(x, I, L.filter(l => l.image).slice(-6), W * 0.12, H * 0.45, W * 0.76, H * 0.4), `Ton genre de cœur : ${g}, ${pl(L.length, 'livre')}.`); }
  if (b.auteurs[0]?.[1].length > 1) { const [a, L] = b.auteurs[0], s = b.auteurs.slice(1).filter(q => q[1].length > 1).slice(0, 2).map(q => `${q[0]} (${q[1].length})`).join(' et '); T1('Ta plume préférée', a, `${pl(L.length, 'livre')} cette année${s ? `. Ensuite : ${s}` : ''}`, (x, I, W, H) => L.length > 5 ? grille(x, I, L.slice(0, 9), W * 0.1, H * 0.45, W * 0.8, H * 0.4) : eventail(x, I, L, W / 2, H * 0.65, Math.min(W * 0.36, H * 0.19)), `Ta plume préférée : ${a}, ${pl(L.length, 'livre')}.`); }
  if (b.coups.length) T1('Tes coups de cœur', b.coups.length > 1 ? 'Tu les as adorés' : b.coups[0].titre, null, (x, I, W, H, u) => { eventail(x, I, b.coups.slice(0, 5), W / 2, H * 0.6, Math.min(W * 0.38, H * 0.2)); for (let i = 0; i < 5; i++) coeur(x, W / 2 + (i - 2) * 40 * u, H * 0.84, 13 * u, '#e8627f', i < b.coups[0].coeurs); }, `Tes coups de cœur : ${b.coups.slice(0, 5).map(l => l.titre).join(', ')}.`);
  if (b.mention) { const m = b.mention.mention.replace(/ ?♡/, ''); T1('Et un livre', 'pas comme les autres', null, (x, I, W, H, u) => { livre(x, I.get(b.mention.id), b.mention, W / 2, H * 0.57, Math.min(W * 0.48, H * 0.25)); const y = ecrire(x, m, W / 2, H * 0.83, MAIN, 38 * u, W * 0.86, CREME); coeur(x, W / 2, y + 34 * u, 13 * u, '#e8627f'); }, `Et un livre pas comme les autres : ${b.mention.titre}. ${m}.`); }
  return T;
}

// L'image à envoyer, au format des stories.
async function affiche(b, I, fond) {
  const W = 1080, H = 1920, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; const i = new Image(); i.src = fond.src; await i.decode(); const e = Math.max(W / i.width, H / i.height), l = i.width * e; x.filter = 'blur(5px)'; x.drawImage(i, -(l - W) * fond.x - 8, (H - i.height * e) / 2 - 8, l + 16, i.height * e + 16); x.filter = 'none';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(18,8,6,.84)'); g.addColorStop(0.5, 'rgba(18,8,6,.6)'); g.addColorStop(1, 'rgba(18,8,6,.9)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(243,208,138,.75)'; x.lineWidth = 3; x.strokeRect(38, 38, W - 76, H - 76);
  ecrire(x, 'Mon année de lecture', W / 2, 165, '600 $px Caveat', 92, 900, CREME); ecrire(x, b.an, W / 2, 330, `600 $px ${GARAMOND}`, 190, 900, OR);
  grille(x, I, b.L.slice(-60), 100, 390, W - 200, 900);
  const cases = [[nb(b.L.length), b.L.length > 1 ? 'livres lus' : 'livre lu'], b.pages && [nb(b.pages), 'pages tournées'], b.record && [nb(b.record[1].length), `livre${b.record[1].length > 1 ? 's' : ''} en ${MOIS[+b.record[0] - 1]}`]].filter(Boolean), p = (W - 160) / cases.length;
  cases.forEach(([v, t], k) => { const cx = 80 + p * (k + 0.5); ecrire(x, v, cx, 1430, `600 $px ${GARAMOND}`, 96, p * 0.92, OR); ecrire(x, t, cx, 1484, `500 $px ${GARAMOND}`, 40, p * 0.92, CREME); });
  let y = 1590; for (const [t, v] of [['Mon genre de cœur', b.genres[0]?.[0]], ['Ma plume préférée', b.auteurs[0]?.[1].length > 1 && b.auteurs[0][0]]]) if (v) { ecrire(x, t, W / 2, y, `500 $px ${GARAMOND}`, 40, 860, CREME); ecrire(x, v, W / 2, y + 70, '600 $px Caveat', 74, 860, OR, 1); y += 150; }
  return c;
}

export async function raconter({ livres, an, nom, decor, suivre }) {
  const b = bilan(livres, an), a = AMBIANCES[decor],
    D = document.createElement('dialog'); D.id = 'histoire'; D.setAttribute('aria-label', `Mon année ${an} en histoire`);
  D.innerHTML = `<canvas></canvas><p class="lu" role="status"></p><div class="fils" aria-hidden="true"></div><button class="fermer" aria-label="Fermer l’histoire"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><nav hidden><button data-q="revoir">Revoir</button><button data-q="envoyer" class="vif">Envoyer l’image</button></nav>`; document.body.append(D); D.showModal(); suivre();
  const $ = s => D.querySelector(s), t = new Tableau($('canvas')), fini = new Promise(r => D.addEventListener('close', r, { once: true })); let vivant = true; fini.then(() => { vivant = false; });
  const fermer = () => D.close(); D.addEventListener('cancel', e => { e.preventDefault(); fermer(); }); $('.fermer').onclick = fermer;
  const [I] = await Promise.all([charger(b.L), t.montrer({ ...a, a: `ambiances/${decor}.webp`, b: a.feu && `ambiances/${decor}_feu.webp`, force: 1 }), ...[`600 40px ${GARAMOND}`, `500 40px ${GARAMOND}`, '600 40px Caveat', '640 40px Fraunces'].map(f => document.fonts.load(f, 'aé'))]);
  const T = tableaux(b, nom); let i = -1, image = null, fichier = null, minuteur = 0, reste = 0, debut = 0, tour = 0; const auto = !t.calme, DUREE = 6200, fils = $('.fils');
  const poser = (peindre, y = 0) => { const k = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * k), H = Math.round(innerHeight * k), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; const u = Math.min(W / 393, H / 780); x.shadowColor = 'rgba(10,3,4,.9)'; x.shadowBlur = 14 * u; peindre(x, W, H, u); return { t: t.texture(c), x: 0, y, l: 1, h: 1, o: 0, dy: 0 }; };
  const oter = L => L.forEach(q => t.g.deleteTexture(q.t));
  async function aller(n) {
    if (!vivant || n < 0) return; const moi = ++tour; clearTimeout(minuteur); const vieux = t.calques || [], fin = n >= T.length; i = Math.min(n, T.length); fils.innerHTML = Array.from({ length: T.length + 1 }, (_, j) => `<i class="${j < i ? 'fait' : j === i && !fin && auto ? 'va' : j === i ? 'fait' : ''}"></i>`).join(''); fils.style.setProperty('--d', DUREE + 'ms'); $('nav').hidden = !fin;
    let neufs; if (fin) { $('.lu').textContent = `Voici l’image de ton année ${an}, à garder ou à envoyer.`; if (!image) { image = await affiche(b, I, { src: `ambiances/${decor}.webp`, x: a.x }); image.toBlob(f => { fichier = f && new File([f], `mon-annee-${an}.jpg`, { type: 'image/jpeg' }); }, 'image/jpeg', 0.92); } if (moi !== tour) return; neufs = [poser((x, W, H, u) => { const h = Math.min(H - 200 * u, W * 0.86 * 16 / 9), l = h * 9 / 16; x.shadowBlur = 40 * u; x.drawImage(image, (W - l) / 2, 62 * u, l, h); })]; }
    else { const s = T[i]; $('.lu').textContent = s.dit; neufs = [poser(s.haut), poser((x, W, H, u) => s.bas(x, I, W, H, u))]; }
    const lum = t.lum, o0 = vieux.map(q => q.o); t.calques = [...vieux, ...neufs]; t.anime(5200, k => { if (moi === tour) t.x = (a.x ?? 0.5) + Math.sin(i * 1.9 + k) * 0.16; });
    await t.anime(1150, k => { if (moi !== tour) return; t.lum = lum + (0.42 - lum) * k; vieux.forEach((q, j) => { q.o = o0[j] * Math.max(0, 1 - k * 3); }); neufs.forEach((q, j) => { const v = Math.max(0, Math.min(1, (k - 0.22 - j * 0.24) / 0.5)); q.o = v; q.dy = (1 - v) ** 2 * (0.03 + j * 0.05); }); });
    if (moi !== tour) return; oter(vieux); t.calques = neufs; // interrompu : le tableau suivant s'occupe de tout effacer
    if (!fin && auto) attendreSuite(DUREE - 1150);
  }
  const attendreSuite = ms => { clearTimeout(minuteur); reste = ms; debut = performance.now(); minuteur = setTimeout(() => aller(i + 1), ms); };
  let p = null; const toile = $('canvas'); toile.onpointerdown = e => { p = { x: e.clientX, t: performance.now() }; if (minuteur) { clearTimeout(minuteur); reste -= performance.now() - debut; } fils.classList.add('pause'); };
  toile.onpointerup = toile.onpointercancel = e => { if (!p) return; fils.classList.remove('pause'); const court = e.type === 'pointerup' && performance.now() - p.t < 350, g = p.x < innerWidth * 0.3; p = null; if (court) { if (g) aller(Math.max(0, i - 1)); else if (i < T.length) aller(i + 1); } else if (i < T.length && auto) attendreSuite(Math.max(600, reste)); };
  D.onkeydown = e => { if (e.key === 'ArrowRight' && i < T.length) aller(i + 1); if (e.key === 'ArrowLeft') aller(Math.max(0, i - 1)); };
  $('nav').onclick = async e => {
    const q = e.target.closest('button')?.dataset.q; if (q === 'revoir') return aller(0); if (q !== 'envoyer' || !fichier) return;
    try { if (navigator.canShare?.({ files: [fichier] })) return await navigator.share({ files: [fichier] }); } catch (x) { if (x.name === 'AbortError') return; }
    const l = document.createElement('a'); l.href = URL.createObjectURL(fichier); l.download = fichier.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 20000); e.target.textContent = 'Image enregistrée';
  };
  t.heure = 19; window.conte = { aller, t, T, get image() { return image; } }; if (vivant) { t.lum = 0; t.jouer(); aller(0); }
  await fini; clearTimeout(minuteur); t.arreter(); await attendre(50); t.g.getExtension('WEBGL_lose_context')?.loseContext(); D.remove(); delete window.conte; suivre();
}
