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
let lecteur;
export async function scanner(video, trouve) {
  if (!window.ZXing) await new Promise((ok, non) => { const s = document.createElement('script'); s.src = 'lib/zxing.min.js'; s.onload = ok; s.onerror = non; document.head.append(s); });
  const h = new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13]], [ZXing.DecodeHintType.TRY_HARDER, true]]); lecteur = new ZXing.BrowserMultiFormatReader(h);
  await lecteur.decodeFromConstraints({ video: { facingMode: 'environment', width: { ideal: 1280 } } }, video, r => { if (r && /^97[89]/.test(r.getText())) { arreter(); trouve(r.getText()); } });
}
export function arreter() { lecteur?.reset(); lecteur = null; }
