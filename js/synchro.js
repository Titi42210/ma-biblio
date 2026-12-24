// La mémoire de la bibliothèque : gardée sur l'appareil, et la même sur tous les appareils
// grâce à Firebase Realtime Database (API REST et flux temps réel, sans bibliothèque).
const CLE = 'biblio-etat', CLE_FILE = 'biblio-file', CLE_LIEN = 'biblio-lien';
export const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn(e); return false; } };
const copie = o => JSON.parse(JSON.stringify(o ?? null)), CODE = /^[a-z0-9]{20,40}$/;
let etat = lire(CLE, {}) || {}, file = lire(CLE_FILE, []), lien = lire(CLE_LIEN, null), source = null, envoi = false, statut = lien ? 'attente' : 'seul', dernier = 0, minuteur = 0, essai = 0;
const abonnes = [], prevenir = quoi => abonnes.forEach(f => f(quoi)), changer = s => { if (s !== statut) { statut = s; prevenir('statut'); } };
const url = (f, plus) => `${f.u}/foyers/${f.c}/${plus}.json`;
const poser = (racine, chemin, v) => {
  const c = chemin.split('/').filter(Boolean); if (!c.length) return copie(v) || {};
  let o = racine; for (const k of c.slice(0, -1)) { if (typeof o[k] !== 'object' || !o[k]) o[k] = {}; o = o[k]; }
  const fin = c.at(-1); if (v === null || v === undefined) delete o[fin]; else o[fin] = copie(v); return racine;
};

// ---- les couvertures : à part, car elles sont lourdes. Chaque appareil ne les télécharge qu'une fois.
const base = new Promise((ok, non) => { const r = indexedDB.open('ma-biblio-images', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); }); base.catch(() => { });
const acte = async (mode, f) => { const t = (await base).transaction('c', mode), r = f(t.objectStore('c')); return new Promise((ok, non) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => non(t.error); }); };
export const couvertures = new Map(); // id → { v, image, dos }
export const pretes = Promise.all([acte('readonly', s => s.getAllKeys()), acte('readonly', s => s.getAll())]).then(([k, v]) => k.forEach((c, i) => couvertures.set(c, v[i]))).catch(() => { });
const garderImage = async (id, c) => { couvertures.set(id, c); await acte('readwrite', s => s.put(c, id)); };
let charge = false;
async function chercherImages(avance) {
  if (charge || !lien) return; charge = true; await pretes; const f = lien;
  const manque = Object.entries(etat.fiches || {}).filter(([id, l]) => l.image && couvertures.get(id)?.v !== l.image), total = manque.length; let faits = 0;
  const un = async () => { for (let m; (m = manque.shift()) && lien === f;) { try { const r = await fetch(url(f, 'images/' + m[0])), c = r.ok ? await r.json() : null; if (c?.image) await garderImage(m[0], c); } catch { } avance?.(++faits, total); if (!avance && faits % 12 === 0) prevenir('images'); } };
  await Promise.all([un(), un(), un(), un()]); charge = false; if (faits) prevenir('images');
}

// ---- les changements : { 'chemin/vers/valeur': valeur } ; null efface. « image:id » envoie une couverture.
export function modifier(changements) {
  for (const k in changements) etat = poser(etat, k, changements[k]);
  ecrire(CLE, etat); if (lien) { file.push(changements); ecrire(CLE_FILE, file); vider(); } prevenir('donnees');
}
export async function ranger(id, fiche, image) { // un nouveau livre, avec sa couverture
  if (image) { await garderImage(id, image).catch(() => { }); if (lien) { file.push('image:' + id); ecrire(CLE_FILE, file); } }
  modifier({ ['fiches/' + id]: { ...fiche, image: image?.v || null } });
}
export function oter(id) { modifier({ ['fiches/' + id]: null }); couvertures.delete(id); acte('readwrite', s => s.delete(id)).catch(() => { }); if (lien) { file.push('sans:' + id); ecrire(CLE_FILE, file); vider(); } }
async function vider() {
  if (envoi || !lien || !file.length) return; envoi = true; const f = lien; await pretes;
  try {
    while (file.length && lien === f) {
      const lot = file[0], [quoi, id] = typeof lot === 'string' ? lot.split(':') : []; let r;
      if (quoi === 'image') { const c = couvertures.get(id); r = c ? await fetch(url(f, 'images/' + id), { method: 'PUT', body: JSON.stringify(c) }) : { ok: true }; }
      else if (quoi) r = await fetch(url(f, 'images/' + id), { method: 'DELETE' });
      else { const p = {}; for (const k in lot) p[k] = lot[k]; r = await fetch(url(f, 'livres'), { method: 'PATCH', body: JSON.stringify(p) }); }
      if (lien !== f) break; if (r.status === 401 || r.status === 403) { changer('refus'); break; }
      if (!r.ok && r.status !== 400) throw new Error('HTTP ' + r.status);
      file.shift(); ecrire(CLE_FILE, file); if (file.length % 5 === 0) prevenir('statut');
    }
  } catch { if (statut !== 'refus') changer('horsligne'); clearTimeout(minuteur); minuteur = setTimeout(ouvrir, 5000); }
  envoi = false; prevenir('statut');
}
function recu(type, brut) {
  dernier = Date.now(); if (type === 'keep-alive') return; const m = JSON.parse(brut); if (!m) return;
  if (type === 'put') etat = poser(etat, m.path, m.data); else for (const k in m.data) etat = poser(etat, m.path + '/' + k, m.data[k]);
  file.forEach(lot => { if (typeof lot === 'object') for (const k in lot) etat = poser(etat, k, lot[k]); }); // nos changements en attente restent visibles
  ecrire(CLE, etat); prevenir('donnees'); chercherImages();
}
function fermer() { source?.close(); source = null; clearTimeout(minuteur); }
export function ouvrir() {
  fermer(); if (!lien) return changer('seul'); const s = source = new EventSource(url(lien, 'livres'));
  for (const t of ['put', 'patch', 'keep-alive']) s.addEventListener(t, e => { if (s !== source) return; essai = 0; changer('ok'); recu(t, e.data); vider(); });
  for (const t of ['cancel', 'auth_revoked']) s.addEventListener(t, () => { if (s === source) { fermer(); changer('refus'); } });
  s.onerror = () => { if (s !== source) return; if (statut !== 'refus') changer('horsligne'); fermer(); minuteur = setTimeout(ouvrir, Math.min(60000, 2000 * 2 ** essai++)); };
}
const nettoyer = u => { u = u.trim().replace(/\/+$/, ''); if (!/^https?:/.test(u)) u = 'https://' + u; const x = new URL(u), local = ['localhost', '127.0.0.1'].includes(x.hostname) && location.hostname === x.hostname; if (!local && (x.protocol !== 'https:' || !/\.(firebasedatabase\.app|firebaseio\.com)$/.test(x.hostname))) throw new Error('adresse'); return x.origin; };
// Relie cet appareil. Une bibliothèque vide reçoit nos livres ; sinon, la sienne arrive ici.
export async function connecter(f, avance) {
  try { f = { u: nettoyer(f.u), c: f.c }; } catch { throw new Error('adresse'); } if (!CODE.test(f.c)) throw new Error('adresse');
  let r; try { r = await fetch(url(f, 'livres')); } catch { throw new Error('reseau'); }
  if (r.status === 401 || r.status === 403) throw new Error('refus'); if (!r.ok) throw new Error('reseau');
  const la = await r.json(); file = [];
  if (la) etat = la; else { const p = await fetch(url(f, 'livres'), { method: 'PUT', body: JSON.stringify({ ...etat, cree: Date.now() }) }); if (!p.ok) throw new Error('refus'); await pretes; file = Object.keys(etat.fiches || {}).filter(id => couvertures.has(id)).map(id => 'image:' + id); }
  lien = f; ecrire(CLE_FILE, file); ecrire(CLE_LIEN, f); ecrire(CLE, etat); essai = 0;
  if (la) await chercherImages(avance); ouvrir(); vider();
}
export function quitter() { fermer(); lien = null; file = []; localStorage.removeItem(CLE_LIEN); ecrire(CLE_FILE, file); changer('seul'); }
// Un fichier préparé d'avance : { nom, fiches, images }
export async function importer(d) {
  if (!d || typeof d.fiches !== 'object') throw new Error('fichier'); const ids = Object.keys(d.fiches);
  for (const id of ids) if (d.images?.[id]) await garderImage(id, d.images[id]);
  if (lien) { file.push(...ids.filter(id => d.images?.[id]).map(id => 'image:' + id)); }
  const c = d.nom ? { nom: d.nom } : {}; for (const id of ids) c['fiches/' + id] = d.fiches[id]; modifier(c); return ids.length;
}
export const versLien = () => location.origin + location.pathname + '#biblio=' + btoa(JSON.stringify(lien)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const depuisLien = t => { try { const o = JSON.parse(atob(t.match(/biblio=([\w-]+)/)[1].replace(/-/g, '+').replace(/_/g, '/'))); return o.u && o.c ? { u: String(o.u), c: String(o.c) } : null; } catch { return null; } };
export const nouveauCode = () => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(24))].map(n => a[n % 32]).join(''); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && lien && (!source || Date.now() - dernier > 40000)) { essai = 0; ouvrir(); } });
addEventListener('online', () => { if (lien) { essai = 0; ouvrir(); } }); addEventListener('offline', () => { if (lien) changer('horsligne'); });
export const abonner = f => abonnes.push(f);
export const M = { get etat() { return etat; }, get lien() { return lien; }, get statut() { return statut; }, get attente() { return file.length; } };
