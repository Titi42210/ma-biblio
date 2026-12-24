// Ajouter un livre : code-barres, recherche à la Bibliothèque nationale de France, ou à la main avec une photo.
const SRU = 'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcXchange&maximumRecords=30&query=', IMG = 'https://openapi.bnf.fr/couverture/image/image/recupererImage?taille=originale&couverture=1&idArk=';
const plat = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f\u0098\u009c]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), net = s => (s || '').replace(/[\u0098\u009c]/g, '').trim();
export const GENRES = ['Romance', 'Thriller et policier', 'Fantasy et magie', 'Roman contemporain', 'Roman historique', 'Science-fiction', 'Jeunesse et ados', 'BD', 'Théâtre et classique', 'Développement personnel', 'Autre'];
const INDICES = [['BD', /bande dessinee|manga|comics/], ['Thriller et policier', /thriller|suspense|policier|meurtre|enquete|disparition|tueur|crime/], ['Fantasy et magie', /fantasy|magie|sorcier|royaume|dragon|fae|vampire/], ['Romance', /romance|amour|amoureu|seduct|coup de foudre|desir/], ['Science-fiction', /science fiction|dystopie|galax/], ['Roman historique', /historique|xixe|guerre mondiale/], ['Jeunesse et ados', /jeunesse|adolescent/]];
export const deviner = t => { const p = plat(t); return INDICES.find(([, r]) => r.test(p))?.[0] || 'Roman contemporain'; };

// une réserve pour les livres ajoutés et leurs couvertures
const base = new Promise((ok, non) => { const r = indexedDB.open('ma-biblio', 1); r.onupgradeneeded = () => r.result.createObjectStore('livres', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); }); base.catch(() => { });
const acte = async (mode, f) => { const s = (await base).transaction('livres', mode).objectStore('livres'); return new Promise((ok, non) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); }); };
export const ajoutes = () => acte('readonly', s => s.getAll()).catch(() => []), garderLivre = l => acte('readwrite', s => s.put(l)), oterLivre = id => acte('readwrite', s => s.delete(id));

export async function chercher(texte) {
  const code = texte.replace(/[\s-]/g, ''), isbn = /^(97[89])?\d{9}[\dXx]$/.test(code), mots = plat(texte); if (!isbn && mots.length < 2) return [];
  const q = isbn ? `bib.isbn adj "${code}"` : `bib.anywhere all "${mots}" and bib.doctype any "a"`, r = await fetch(SRU + encodeURIComponent(q), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status);
  const x = new DOMParser().parseFromString(await r.text(), 'text/xml'), vus = new Set(), L = [];
  for (const n of x.getElementsByTagNameNS('*', 'record')) {
    if (!n.getAttribute('id')?.startsWith('ark:')) continue;
    const c = (tag, code) => [...n.getElementsByTagNameNS('*', 'datafield')].filter(d => d.getAttribute('tag') === tag).flatMap(d => [...d.children].filter(s => s.getAttribute('code') === code).map(s => net(s.textContent))), u = (t, k) => c(t, k)[0] || '';
    const titre = u('200', 'a'), auteurs = [...c('700', 'b').map((p, i) => `${p} ${c('700', 'a')[i] || ''}`), ...c('701', 'b').map((p, i) => `${p} ${c('701', 'a')[i] || ''}`)].map(s => s.trim()), forme = c('215', 'a').join(' '); if (!titre || /disque|audio|partition/i.test(forme + c('200', 'b').join(' '))) continue;
    const pages = +(/(\d{2,4}) ?p/.exec(forme)?.[1] || 0), tome = (u('200', 'h') || u('461', 'v') || '').replace(/\D+/g, ''), partie = u('200', 'i'), editeur = u('210', 'c') || u('214', 'c'), annee = /\d{4}/.exec(u('210', 'd') + u('214', 'd'))?.[0] || '', cle = plat(titre + partie + editeur + annee); if (vus.has(cle)) continue; vus.add(cle);
    L.push({ ark: n.getAttribute('id'), titre: partie && !plat(titre).includes(plat(partie)) ? `${titre} : ${partie}` : titre, auteur: auteurs.slice(0, 2).join(', '), tome, pages, editeur: editeur.slice(0, 28), annee, resume: u('330', 'a'), couverture: IMG + n.getAttribute('id') });
  }
  return L.sort((a, b) => b.annee - a.annee);
}
// réduit la couverture, relève ses couleurs
export async function preparer(source) {
  const b = typeof source === 'string' ? await fetch(source, { signal: AbortSignal.timeout(15000) }).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }) : source, i = await createImageBitmap(b); if (i.width < 60) throw new Error('image trop petite');
  const ratio = Math.min(1.66, Math.max(1.3, i.height / i.width)), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 420; c.height = Math.round(420 * ratio); const e = Math.max(420 / i.width, c.height / i.height); x.drawImage(i, (420 - i.width * e) / 2, (c.height - i.height * e) / 2, i.width * e, i.height * e);
  const moy = (a, l) => { const d = x.getImageData(a, 0, l, c.height).data, s = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) s[j] += d[k + j]; return s.map(v => v / (d.length / 4)); }, hex = v => '#' + v.map(n => Math.round(n).toString(16).padStart(2, '0')).join(''), f = moy(4, 26), sombre = f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11 < 140;
  const dos = document.createElement('canvas'), y = dos.getContext('2d'); dos.width = 192; dos.height = 1024; y.filter = 'blur(44px)'; y.translate(192, 0); y.scale(-1, 1); y.drawImage(c, 8, 0, 120, c.height, -60, -60, 312, 1144);
  return { ratio, fond: hex(f), accent: sombre ? '#f4dfae' : '#6b2d3c', image: c.toDataURL('image/jpeg', 0.84), dos: dos.toDataURL('image/jpeg', 0.8), couv: 1 };
}
// ---- lire un code-barres : le lecteur du téléphone s'il existe, plus tolérant au flou, et ZXing sinon
let flux = null, tour = 0, natif;
const ISBN = /^97[89]\d{10}$/;
async function outils() {
  if (natif === undefined) { try { natif = 'BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13') ? new BarcodeDetector({ formats: ['ean_13'] }) : null; } catch { natif = null; } }
  if (!window.ZXing) await new Promise((ok, non) => { const s = document.createElement('script'); s.src = 'lib/zxing.min.js'; s.onload = ok; s.onerror = non; document.head.append(s); }).catch(e => { if (!natif) throw e; });
}
const toile = document.createElement('canvas'), pinceau = toile.getContext('2d', { willReadFrequently: true });
// peint une partie de l'image, réduite, tournée ou plus contrastée
function peindre(src, x, y, l, h, large, quart, filtre) { const e = Math.min(1, large / l), a = Math.round(l * e), b = Math.round(h * e); toile.width = quart ? b : a; toile.height = quart ? a : b; pinceau.filter = filtre || 'none'; if (quart) { pinceau.translate(b, 0); pinceau.rotate(Math.PI / 2); } pinceau.drawImage(src, x, y, l, h, 0, 0, a, b); pinceau.resetTransform(); }
function zxing(image = toile) {
  if (!window.ZXing) return null; const Z = ZXing, src = new Z.HTMLCanvasElementLuminanceSource(image), h = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13]], [Z.DecodeHintType.TRY_HARDER, true]]);
  for (const B of [Z.HybridBinarizer, Z.GlobalHistogramBinarizer]) try { return new Z.MultiFormatReader().decode(new Z.BinaryBitmap(new B(src)), h).getText(); } catch { } return null;
}
// code flou : on moyenne quelques lignes de la toile, puis on retire le flou par approches successives (Van Cittert)
const nette = document.createElement('canvas'), LIGNES = 9;
function defloute(s) {
  const w = toile.width, h = toile.height, d = pinceau.getImageData(0, 0, w, h).data, r = Math.ceil(s * 3), noyau = [], im = new ImageData(w, LIGNES * 8); let total = 0;
  for (let i = -r; i <= r; i++) { const k = Math.exp(-i * i / 2 / s / s); noyau.push(k); total += k; }
  for (let n = 0; n < LIGNES; n++) {
    const y0 = Math.round(h * (n + 1) / (LIGNES + 1)), a = new Float32Array(w);
    for (let x = 0; x < w; x++) { let v = 0; for (let y = -3; y <= 3; y++) { const k = (Math.min(h - 1, Math.max(0, y0 + y)) * w + x) * 4; v += d[k] * 0.3 + d[k + 1] * 0.6 + d[k + 2] * 0.1; } a[x] = v / 7; }
    const g = a.slice(), q = new Float32Array(w);
    for (let tour = 0; tour < 25; tour++) { for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += noyau[i + r] * g[Math.min(w - 1, Math.max(0, x + i))]; q[x] = v / total; } for (let x = 0; x < w; x++) g[x] = Math.min(255, Math.max(0, g[x] + (a[x] - q[x]) * 1.2)); }
    for (let y = 0; y < 8; y++) for (let x = 0; x < w; x++) { const k = ((n * 8 + y) * w + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = g[x]; im.data[k + 3] = 255; }
  }
  nette.width = w; nette.height = LIGNES * 8; nette.getContext('2d').putImageData(im, 0, 0); return nette;
}
const lireNatif = async src => { try { const r = await natif?.detect(src); return r?.map(c => c.rawValue).sort((a, b) => ISBN.test(b) - ISBN.test(a))[0] || null; } catch { return null; } };

// trouve(numéro) quand c'est un livre ; autre() quand le code lu n'est pas un ISBN
export async function scanner(video, trouve, autre) {
  arreter(); const n = ++tour; await outils(); if (n !== tour) return null;
  const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (n !== tour) { f.getTracks().forEach(t => t.stop()); return null; }
  flux = f; video.srcObject = f; await video.play(); const piste = f.getVideoTracks()[0], peut = piste.getCapabilities?.() || {}, regler = o => piste.applyConstraints({ advanced: [o] }).catch(() => { });
  const net = () => peut.focusMode?.includes('continuous') ? regler({ focusMode: 'continuous' }) : null; await net(); const zooms = peut.zoom?.max > 1.4 ? [1, 2, 3].filter(z => z >= peut.zoom.min && z <= peut.zoom.max) : []; if (zooms.includes(2)) await regler({ zoom: 2 });
  let k = 0, vu = null; const boucle = async () => {
    if (n !== tour) return; let c = null; const L = video.videoWidth, H = video.videoHeight;
    if (L && !document.hidden) {
      if (natif) c = await lireNatif(video); if (n !== tour) return;
      if (!c) { const l = Math.min(L, H * 4 / 3) * 0.94, h = l * 0.5, x = (L - l) / 2, y = (H - h) / 2; [() => peindre(video, x, y, l, h, 1280), () => peindre(video, x, y, l, h, 760), () => peindre(video, x + l * 0.2, (H - Math.min(H, l)) / 2, l * 0.6, Math.min(H, l), 1000, true)][k++ % 3](); c = zxing(); if (!c) { const f = zxing(defloute([1.6, 2.5, 3.5][Math.floor(k / 3) % 3])); if (f) { if (f === vu) c = f; vu = f; } } }
    }
    if (n !== tour) return; if (c && ISBN.test(c)) { arreter(); return trouve(c); } if (c) autre?.(); setTimeout(boucle, natif ? 90 : 60);
  }; boucle();
  return { zooms, zoom: z => regler({ zoom: z }), lampe: peut.torch ? on => regler({ torch: on }) : null, viser: async () => { if (peut.focusMode?.includes('single-shot')) { await regler({ focusMode: 'single-shot' }); setTimeout(net, 1200); } else net(); } };
}
// en secours : une photo du code, prise avec l'appareil photo du téléphone
export async function lirePhoto(fichier) {
  await outils(); const i = await createImageBitmap(fichier); let c = await lireNatif(i); if (c && ISBN.test(c)) return c;
  for (const [x, y, l, h] of [[0, 0, 1, 1], [0.1, 0.25, 0.8, 0.5], [0.25, 0.1, 0.5, 0.8], [0.25, 0.3, 0.5, 0.4]]) for (const q of [false, true]) for (const t of [1600, 900]) { peindre(i, x * i.width, y * i.height, l * i.width, h * i.height, t, q); c = zxing(); if (c && ISBN.test(c)) return c; }
  const lus = {}; for (const [x, y, l, h] of [[0, 0, 1, 1], [0.15, 0.15, 0.7, 0.7]]) for (const q of [false, true]) for (const t of [700, 1200]) { peindre(i, x * i.width, y * i.height, l * i.width, h * i.height, t, q); for (const s of [1.6, 2.5, 3.5]) { c = zxing(defloute(s)); if (c && ISBN.test(c) && (lus[c] = (lus[c] || 0) + 1) > 1) return c; } }
  return null;
}
export function arreter() { tour++; flux?.getTracks().forEach(t => t.stop()); flux = null; }
