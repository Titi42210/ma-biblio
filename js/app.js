import { Etagere } from './etagere.js';
import { THEMES } from './themes.js';
import { enMois } from './textures.js';
import { AMBIANCES } from './ambiances.js';
import { lectures } from './lectures.js';
import * as A from './ajout.js';
import { Piece } from './ouverture.js';
import * as S from './synchro.js';
import { brancher } from './appareils.js';
import { suivreRetour } from './retour.js';
import * as X from './listes.js';
import * as Son from './sons.js';
import { raconter, lusEn } from './histoire.js';

const $ = s => document.querySelector(s), ech = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
// « donnees.json » n'existe que dans la version d'essai : l'appli installée garde ses livres dans la mémoire de l'appareil.
const essai = window.ESSAI ? await (await fetch('donnees.json')).json() : null, M = S.M;
const nomDe = n => !n || n === 'moi' ? ['Ma bibliothèque', ''] : ['La bibliothèque', (/^[aeiouyhàâéèêëîïôûœ]/i.test(n) ? 'd’' : 'de ') + n], NOM = nomDe(essai ? essai.nom : M.etat.nom);
const CLE = 'biblio-notes', notes = lire(CLE, {}), feuille = $('#feuille');
// tant qu'elle n'a rien choisi, décembre s'ouvre sur le réveillon
let theme = THEMES[lire('biblio-decor', new Date().getMonth() === 11 ? 'reveillon' : 'chalet')] || THEMES.chalet, finPret; const chezElle = new Piece(NOM);
chezElle.ouvrir(theme.cle, new Promise(r => finPret = r)).then(() => { $('#seuil').hidden = false; });

const mettre = l => { const w = l.format === 'BD' ? 17 : 13.4, h = Math.min(23.4, w * l.ratio * (l.format === 'BD' ? 0.88 : 1)), p = l.pages || 350; return { statut: 'lu', image: l.couv ? `couv/${l.id}.jpg` : null, dos: null, ...l, w, h, ep: Math.max(1.7, Math.min(4.3, 1.15 + p * 0.0041)), pages: p, pagesSures: l.pagesSures ?? p !== 350, ...notes[l.id] }; };
const deMemoire = () => Object.entries(M.etat.fiches || {}).filter(([, l]) => l?.titre).map(([id, l]) => { const c = S.couvertures.get(id); return mettre({ ...l, id, ratio: l.ratio || 1.52, fond: l.fond || '#8a3b52', accent: l.accent || '#f0d9a8', auteur: l.auteur || '', image: c?.image || null, dos: c?.dos || null }); });
await S.pretes; const livres = essai ? [...essai.livres, ...await A.ajoutes()].map(mettre) : deMemoire();
await Promise.all(['600 20px "Cormorant Garamond"', '500 20px "Cormorant Garamond"', '700 20px "Barlow Condensed"', '500 20px "Barlow Condensed"', '640 20px Fraunces', '600 20px Caveat'].map(f => document.fonts.load(f, 'aé')));

let soir = false, conte = false, dedans = false, trajet = Promise.resolve(), recul = null, sousEcran = false, suivre = () => { };
const noter = (l, n) => { Object.assign(l, n); if (!essai) return S.modifier(Object.fromEntries(Object.entries(n).map(([k, v]) => [`fiches/${l.id}/${k}`, v]))); notes[l.id] = { ...notes[l.id], ...n }; garder(CLE, notes); };
const libelle = l => soir && l?.statut === 'envie' ? 'Je le lis !' : l?.statut === 'cours' ? 'Je l’ai fini !' : 'Écrire', ceMois = () => new Date().toLocaleDateString('sv').slice(0, 7);
const bib = window.bib = new Etagere($('#scene'), {
  etat(e, l, cote) {
    suivre();
    $('#barre').hidden = e !== 'rayon' || !dedans; $('#actions').hidden = e !== 'main' && e !== 'ouvert'; const etroit = innerWidth / innerHeight < 0.95;
    if (e === 'rayon') soir = false; $('#b-autre').hidden = !soir || e !== 'main'; $('#b-tourner').hidden = e !== 'ouvert' || !etroit; $('#b-tourner').textContent = cote === 'fiche' ? 'Mon avis' : 'Le livre'; $('#b-ouvrir').textContent = e === 'main' ? 'Ouvrir' : libelle(l);
  },
  zone(z, l) { if (z.quoi === 'coeur') { noter(l, { coeurs: l.coeurs === z.n ? z.n - 1 : z.n }); bib.repeindre(); } else ecrire(l); }
});
const etageres = () => livres.filter(l => l.statut !== 'souhait'); // les envies ne sont pas encore à la maison
bib.nom = NOM.join(' ').trim(); bib.poser(etageres());

function habiller(t) { theme = t; const u = t.ui, s = document.documentElement.style; for (const [k, v] of Object.entries({ fond: u.fond, encre: u.encre, vif: u.vif, 'sur-vif': u.surVif, papier: u.papier, texte: u.texte, trait: u.trait || '#a8506b' })) s.setProperty('--' + k, v); s.colorScheme = u.mode; return bib.decor(t); }
await habiller(theme); finPret();
async function entrer() { if (dedans) return trajet; dedans = true; suivre(); $('#seuil').hidden = true; await (trajet = chezElle.approcher()); $('#barre').hidden = false; }
async function sortir() { if (!dedans) return; await trajet; dedans = false; suivre(); $('#barre').hidden = true; await (trajet = chezElle.reculer()); $('#seuil').hidden = false; }
$('#s-entrer').onclick = entrer; $('#b-piece').onclick = sortir;

// recul : ce que fait la flèche retour dans ce panneau, si ce n'est pas simplement le fermer
const montrer = (html, r = null, sous = false) => { recul = r; sousEcran = sous; feuille.innerHTML = html; if (!feuille.open) feuille.showModal(); feuille.scrollTop = 0; suivre(); };
const reculer = () => recul ? recul() : feuille.close();
feuille.addEventListener('cancel', e => { if (e.target !== feuille) return; e.preventDefault(); reculer(); });
let appui = null; feuille.addEventListener('pointerdown', e => { appui = e.target; });
feuille.addEventListener('click', e => { if (e.target === feuille && appui === feuille) feuille.close(); appui = null; });
feuille.addEventListener('close', () => { suivre(); if (bib.aTailler) setTimeout(() => bib.taille(), 350); });
$('#b-reposer').onclick = () => bib.reposer();
$('#b-ouvrir').onclick = () => { if (bib.etat === 'main') return bib.ouvrir(); const l = bib.main.userData.l; soir && l.statut === 'envie' ? commencer(l) : l.statut === 'cours' ? finir(l) : ecrire(l); };
$('#b-tourner').onclick = () => bib.montrer(bib.main.userData.cote === 'fiche' ? 'page' : 'fiche');

function ecrire(l) {
  montrer(`<h2>${ech(l.titre)}</h2><form><label>Ce que j’en ai pensé<textarea name="avis" rows="4">${ech(l.avis)}</textarea></label><label>Une phrase à garder<input name="citation" value="${ech(l.citation)}"></label>
  <div class="deux"><label>Ce livre est<select name="statut">${[['envie', 'à lire'], ['cours', 'en cours'], ['lu', 'lu']].map(([v, t]) => `<option value="${v}"${l.statut === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label>Fini en<input type="month" name="lu" value="${ech(l.lu)}"></label></div><label>Genre<select name="genre">${[...new Set([l.genre || 'À classer', ...A.GENRES])].map(g => `<option>${ech(g)}</option>`).join('')}</select></label>
  <label>Prêté à<input name="prete" autocomplete="off" placeholder="Il est à la maison" value="${ech(l.prete)}"></label><div class="pied">${essai ? '' : '<button type="button" id="oter">Retirer</button>'}<button type="button" id="annuler">Annuler</button><button class="vif">Garder</button></div></form>`, () => { const f = feuille.querySelector('form'); new URLSearchParams(new FormData(f)).toString() === depart ? feuille.close() : f.requestSubmit(); }); // la flèche retour garde ce qu'elle vient d'écrire
  const depart = new URLSearchParams(new FormData(feuille.querySelector('form'))).toString();
  // un livre lu se range dans l'année de sa fin : le mois se remplit tout seul, et reste modifiable
  const F = feuille.querySelector('form'); F.statut.onchange = () => { F.lu.value = F.statut.value === 'lu' ? F.lu.value || l.lu || ceMois() : ''; }; F.lu.onchange = () => { if (F.lu.value) F.statut.value = 'lu'; };
  $('#annuler').onclick = () => feuille.close(); let sur = false; if (!essai) $('#oter').onclick = async e => { if (!sur) { sur = true; e.target.textContent = 'Retirer ce livre ?'; return; } feuille.close(); await bib.reposer(); S.oter(l.id); };
  feuille.querySelector('form').onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), range = f.statut !== l.statut || f.lu !== l.lu, p = X.preter(l, f.prete); delete f.prete; noter(l, { ...f, ...p }); feuille.close(); bib.repeindre(); if (bib.etat === 'ouvert') $('#b-ouvrir').textContent = libelle(l); if (range) bib.aRefaire = true; };
}
// ---- ajouter un livre
let trouves = [], voulu = 'envie';
function ajouter(choix) {
  if (typeof choix === 'string') voulu = choix; // le statut proposé, gardé d'une page à l'autre du panneau

  montrer(`<h2>Ajouter un livre</h2><div class="modes"><button id="a-scan" class="vif"><svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M12 8v8M16 8v8"/></svg>Scanner</button><button id="a-main">À la main</button></div><div id="a-video" hidden><div class="viseur"><video playsinline muted></video><i></i></div><div class="reglages" id="a-reglages"></div><p class="note" id="a-aide" role="status"></p><label class="fichier">Prendre plutôt une photo du code<input type="file" id="a-photo" accept="image/*" capture="environment"></label></div>
  <form id="a-form" role="search"><label>Titre, autrice ou ISBN<input id="a-q" type="search" enterkeyhint="search" autocomplete="off"></label></form><p id="a-etat" class="note" role="status"></p><ul class="liste"></ul>`);
  const etat = t => $('#a-etat').textContent = t, video = $('#a-video');
  const lancer = async q => { if (q.trim().length < 2) return; etat('Je cherche…'); feuille.querySelector('ul').innerHTML = ''; try { trouves = await A.chercher(q); if (!$('#a-etat')) return; etat(trouves.length ? `${trouves.length} édition${trouves.length > 1 ? 's' : ''}. Choisis ta couverture.` : 'Je ne trouve pas ce livre. Essaie avec moins de mots, ou ajoute-le à la main.'); feuille.querySelector('ul').innerHTML = trouves.map((l, i) => `<li><button data-i="${i}"><i class="g" style="--c:#8a6a5a"><img src="${ech(l.couverture)}" alt="" loading="lazy" onerror="this.remove()"></i><span><b>${ech(l.titre)}${l.tome ? ' ' + ech(l.tome) : ''}</b><small>${ech([l.auteur, l.editeur, l.annee].filter(Boolean).join(' · '))}</small></span></button></li>`).join(''); } catch { etat('La recherche ne répond pas. Vérifie ta connexion, ou ajoute le livre à la main.'); } };
  $('#a-form').onsubmit = e => { e.preventDefault(); $('#a-q').blur(); lancer($('#a-q').value); };
  $('#a-main').onclick = () => { A.arreter(); fiche({ titre: $('#a-q').value, auteur: '' }); };
  const lu = c => { clearTimeout(attente); A.arreter(); video.hidden = true; $('#a-q').value = c; navigator.vibrate?.(50); lancer(c); }, aide = t => { const e = $('#a-aide'); if (e) e.textContent = t; }; let attente = 0;
  $('#a-scan').onclick = async () => {
    video.hidden = false; etat(''); aide('Tiens le livre à 20 cm environ, le code dans le cadre.'); clearTimeout(attente);
    try {
      const v = video.querySelector('video'), s = await A.scanner(v, lu, () => aide('Ce code n’est pas celui d’un livre. Vise celui qui commence par 978 ou 979.')); if (!s || !$('#a-reglages')) return;
      const zs = s.zooms, regl = $('#a-reglages'); regl.innerHTML = (zs.length > 1 ? zs.map(z => `<button type="button" data-z="${z}" aria-pressed="${z === 2}">Zoom ${z}</button>`).join('') : '') + (s.lampe ? '<button type="button" id="a-lampe" aria-pressed="false">Lumière</button>' : '');
      regl.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.z) { s.zoom(+b.dataset.z); regl.querySelectorAll('[data-z]').forEach(x => x.setAttribute('aria-pressed', x === b)); } else { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); s.lampe(on); } };
      v.onclick = () => { s.viser(); aide('Je refais la mise au point…'); }; attente = setTimeout(() => aide('Encore flou ? Éloigne un peu le livre, touche l’image, ou prends une photo du code.'), 7000);
    } catch { $('#a-reglages')?.replaceChildren(); if ($('#a-aide')) aide('La caméra ne s’ouvre pas ici. Prends une photo du code, ou tape son numéro plus bas.'); }
  };
  $('#a-photo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; clearTimeout(attente); aide('Je lis la photo…'); let c = null; try { c = await A.lirePhoto(f); } catch { } if (!$('#a-aide')) return; if (c) lu(c); else aide('Je ne lis pas le code sur cette photo. Reprends-la bien nette, ou tape le numéro plus bas.'); };
  feuille.querySelector('ul').onclick = e => { const b = e.target.closest('[data-i]'); if (b) fiche(trouves[b.dataset.i]); };
}
function fiche(l) {
  const mois = new Date().toLocaleDateString('sv').slice(0, 7), g = A.deviner(`${l.titre} ${l.resume || ''}`); let photo = null;
  montrer(`<h2>${l.ark ? ech(l.titre) : 'Ajouter à la main'}</h2><form><div class="haut"><label class="photo"><i>${l.couverture ? `<img src="${ech(l.couverture)}" alt="" onerror="this.remove()">` : ''}</i><span>${l.couverture ? 'Changer la photo' : 'Photo de la couverture'}</span><input type="file" accept="image/*" name="photo"></label><div>${l.ark ? `<p>${ech(l.auteur)}</p><p class="note">${ech([l.editeur, l.annee, l.pages ? l.pages + ' pages' : ''].filter(Boolean).join(', '))}</p>` : `<label>Titre<input name="titre" required value="${ech(l.titre)}"></label><label>Autrice ou auteur<input name="auteur"></label>`}</div></div>
  <fieldset class="choix"><legend>Ce livre est</legend>${[['envie', 'À lire'], ['cours', 'En cours'], ['lu', 'Lu'], ['souhait', 'À m’offrir']].map(([v, t]) => `<label><input type="radio" name="statut" value="${v}"${v === voulu ? ' checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
  <div class="deux"><label>Genre<select name="genre">${A.GENRES.map(x => `<option${x === g ? ' selected' : ''}>${x}</option>`).join('')}</select></label><label id="f-mois" hidden>Fini en<input type="month" name="lu" value="${mois}"></label></div><div class="pied"><button type="button" id="annuler">Retour</button><button class="vif">${voulu === 'souhait' ? 'Ajouter à mes envies' : 'Ranger sur l’étagère'}</button></div></form>`, () => ajouter(), true);
  const f = feuille.querySelector('form'); $('#annuler').onclick = () => ajouter(); f.onchange = e => { $('#f-mois').hidden = f.statut.value !== 'lu'; if (e.target.name === 'statut') { voulu = f.statut.value; f.querySelector('.vif').textContent = voulu === 'souhait' ? 'Ajouter à mes envies' : 'Ranger sur l’étagère'; } if (e.target.name === 'photo' && e.target.files[0]) { photo = e.target.files[0]; f.querySelector('.photo i').innerHTML = `<img src="${URL.createObjectURL(photo)}" alt="">`; } };
  f.onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)), teintes = ['#8a3b52', '#35546e', '#6a5a8c', '#a8552f', '#2f6358'], n = { id: 'a' + Date.now().toString(36), titre: d.titre ?? l.titre, auteur: d.auteur ?? l.auteur, tome: l.tome || '', pages: l.pages || 0, pagesSures: !!l.pages, editeur: l.editeur || '', annee: l.annee || '', resume: l.resume || '', ark: l.ark || '', format: '', genre: d.genre, statut: d.statut, lu: d.statut === 'lu' ? d.lu : '', couv: 0, ratio: 1.52, fond: teintes[livres.length % 5], accent: '#f0d9a8', image: null, dos: null };
    f.querySelector('.vif').disabled = true; try { if (photo || l.couverture) Object.assign(n, await A.preparer(photo || l.couverture)); } catch { }
    if (essai) { try { await A.garderLivre(n); } catch { } livres.push(mettre(n)); bib.poser(etageres()); } else { const { id, image, dos, couv, ...fiche } = n; await S.ranger(id, fiche, image && { v: Date.now().toString(36), image, dos }); } if (n.statut === 'souhait') { if (!essai) await new Promise(r => setTimeout(r, 150)); return mesEnvies(); } feuille.close(); await entrer(); if (!essai) await new Promise(r => setTimeout(r, 150)); bib.aller(n.id);
  };
}
$('#b-ajouter').onclick = () => ajouter('envie'); feuille.addEventListener('close', () => A.arreter());
$('#b-chercher').onclick = trouver; function trouver() {
  const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  montrer('<h2>Trouver un livre</h2><div class="raccourcis"><button id="r-soir">Que lire ce soir ?</button><button id="r-envies">Mes envies</button><button id="r-prets">Prêtés</button></div><label>Titre ou auteur<input id="q" type="search" autocomplete="off"></label><ul class="liste"></ul>');
  $('#r-soir').onclick = ceSoir; $('#r-envies').onclick = mesEnvies; $('#r-prets').onclick = mesPrets; const ul = feuille.querySelector('ul'), q = $('#q'), maj = () => { const m = plat(q.value).split(/\s+/); ul.innerHTML = etageres().filter(l => m.every(x => plat(l.titre + ' ' + l.auteur).includes(x))).sort((a, b) => (b.lu || '').localeCompare(a.lu || '')).map(l => `<li><button data-id="${ech(l.id)}"><i style="--c:${ech(l.fond)};${l.image ? `background-image:url(${ech(l.image)})` : ''}"></i><span><b>${ech(l.titre)}${l.tome ? ' ' + ech(l.tome) : ''}</b><small>${ech(l.auteur)}${l.lu ? ' · ' + enMois(l.lu) : ''}</small></span></button></li>`).join('') || '<li>Aucun livre ne correspond.</li>'; };
  if (matchMedia('(pointer:fine)').matches) q.focus(); q.oninput = maj; maj(); ul.onclick = e => { const b = e.target.closest('button'); if (b) { feuille.close(); bib.aller(b.dataset.id); } };
};
$('#s-decor').onclick = () => {
  montrer(`<h2>Changer de décor</h2><div class="decors">${Object.entries(AMBIANCES).map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === theme.cle}"><img src="decors/${k}.jpg" alt=""><b>${t.nom}</b><small>${t.mot}</small></button>`).join('')}</div>`);
  feuille.querySelector('.decors').onclick = e => { const b = e.target.closest('button'); if (b) { garder('biblio-decor', b.dataset.k); feuille.close(); const t = THEMES[b.dataset.k]; Son.decor(t.cle); if (dedans) habiller(t); else { $('#seuil').hidden = true; chezElle.entrer(t.cle, 1100).then(() => { $('#seuil').hidden = false; }); habiller(t); } } };
};
$('#s-stats').onclick = $('#b-stats').onclick = () => {
  let an; const but = () => +(essai ? lire('biblio-objectif', 0) : M.etat.objectif?.[X.anneeObjectif()]) || 0, tout = () => lectures(livres, an, X.htmlObjectif(livres, but()));
  montrer(tout()); feuille.onclick = async e => { const b = e.target.closest('[data-an]'), c = e.target.closest('.records [data-id]'), h = e.target.closest('[data-conte]'), o = e.target.closest('[data-but]');
    if (h) return conter(h.dataset.conte); if (o) { const v = Math.max(1, but() ? but() + +o.dataset.but : Math.max(12, lusEn(livres, String(X.anneeObjectif() - 1)).length)), y = feuille.scrollTop; if (essai) garder('biblio-objectif', v); else S.modifier({ [`objectif/${X.anneeObjectif()}`]: v }); feuille.innerHTML = tout(); feuille.scrollTop = y; feuille.querySelector(`[data-but="${o.dataset.but}"]`)?.focus(); return; }
    if (b) { const y = feuille.scrollTop; an = b.dataset.an; feuille.innerHTML = tout(); feuille.scrollTop = y; } if (c) { const id = c.dataset.id; feuille.close(); await entrer(); bib.aller(id); } };
};
feuille.addEventListener('close', () => { feuille.onclick = null; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !feuille.open) bib.reposer(); });
// ---- que lire ce soir, les envies, les prêts
async function ceSoir() {
  feuille.close(); const id = X.tirer(livres); if (!id) return montrer('<h2>Ta pile est vide</h2><p>Ajoute des livres à lire, et je t’en proposerai un chaque soir.</p>'); await entrer(); if (bib.main) await bib.reposer(); await new Promise(r => setTimeout(r, 120)); soir = true; await bib.aller(id);
}
$('#s-soir').onclick = ceSoir;
let change = false; $('#b-autre').onclick = async () => { if (change || bib.etat !== 'main') return; change = true; try { const id = X.tirer(livres); if (id && id !== bib.main.userData.l.id) { await bib.reposer(); soir = true; await bib.aller(id); } } finally { change = false; } };
function passer(l, n) { noter(l, n); bib.aRefaire = true; soir = false; bib.repeindre(); $('#b-ouvrir').textContent = libelle(l); navigator.vibrate?.(20); if (bib.main.userData.cote === 'fiche') bib.montrer('page'); }
const commencer = l => passer(l, { statut: 'cours', lu: '' }), finir = l => passer(l, { statut: 'lu', lu: ceMois() });
function mesEnvies() {
  montrer(X.htmlEnvies(X.envies(livres)), trouver, true); $('#e-ajouter').onclick = () => ajouter('souhait'); if ($('#e-envoyer')) $('#e-envoyer').onclick = async () => { const m = await X.envoyer(X.envies(livres)); if (m && $('#e-etat')) $('#e-etat').textContent = m; };
  let sur = null; feuille.querySelector('ul')?.addEventListener('click', async e => {
    const r = e.target.closest('[data-recu]'), o = e.target.closest('[data-oter]'), l = livres.find(x => x.id === (r?.dataset.recu ?? o?.dataset.oter)); if (!l) return;
    if (r) { noter(l, { statut: 'envie' }); bib.poser(etageres()); feuille.close(); await entrer(); return bib.aller(l.id); }
    if (sur !== o) { sur = o; o.classList.add('vif'); o.textContent = 'Retirer ?'; return; } if (essai) { livres.splice(livres.indexOf(l), 1); await A.oterLivre(l.id).catch(() => { }); } else { S.oter(l.id); livres.splice(livres.indexOf(l), 1); } mesEnvies();
  });
}
function mesPrets() { montrer(X.htmlPrets(X.prets(livres)), trouver, true); feuille.querySelector('ul')?.addEventListener('click', e => { const b = e.target.closest('[data-rendu]'), l = b && livres.find(x => x.id === b.dataset.rendu); if (l) { noter(l, X.preter(l, '')); mesPrets(); } }); }
// ---- l'année en histoire, et son raccourci autour du Nouvel An
async function conter(an) { feuille.close(); if (conte) return; conte = true; chezElle.t.arreter(); try { await raconter({ livres, an, nom: NOM.join(' ').trim(), decor: theme.cle, suivre }); } finally { conte = false; suivre(); if (!dedans) chezElle.t.jouer(); } }
{ const d = new Date(), an = d.getMonth() === 11 && d.getDate() > 14 ? d.getFullYear() : d.getMonth() === 0 ? d.getFullYear() - 1 : 0, b = $('#s-conte'); b.textContent = `Mon année ${an}`; b.onclick = () => conter(String(an)); const voir = () => { b.hidden = !an || lusEn(livres, String(an)).length < 3; $('#s-soir').hidden = !livres.some(l => l.statut === 'envie'); }; voir(); S.abonner(() => setTimeout(voir, 200)); }
// ---- le son du décor, éteint tant qu'elle ne l'a pas allumé
{ const b = $('#s-son'), dire = on => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Couper le son' : `Écouter ${Son.NOMS[Son.GENRES[theme.cle]]}`); }; Son.decor(theme.cle); dire(false);
  b.onclick = () => { const on = !Son.actif(); Son.regler(on); garder('biblio-son', on); dire(on); };
  if (lire('biblio-son', false)) { dire(true); const go = e => { removeEventListener('pointerup', go, true); if (!e.target.closest?.('#s-son')) Son.regler(true); else { garder('biblio-son', true); } }; addEventListener('pointerup', go, true); } }
suivre = suivreRetour({
  niveau: () => (conte ? 1 : 0) + (feuille.open ? 1 + sousEcran : 0) + (bib.main ? 1 : 0) + (dedans ? 1 : 0),
  async descendre() { if (conte) { $('#histoire')?.close(); await new Promise(r => setTimeout(r, 90)); return; } if (feuille.open) return reculer(); if (bib.main) { while (bib.etat === 'vole') await new Promise(r => setTimeout(r, 40)); return bib.reposer(); } return sortir(); }
});
document.documentElement.dataset.pret = 1;
// dans la pièce : glisser pour regarder autour de soi, toucher pour s'approcher
{ const o = $('#ouverture'); let p = null; o.addEventListener('pointerdown', e => { p = { x: e.clientX, d: chezElle.t.x, n: 0 }; }); o.addEventListener('pointermove', e => { if (!p || $('#seuil').hidden) return; const dx = e.clientX - p.x, v = chezElle.t.vue(); p.n = Math.max(p.n, Math.abs(dx)); chezElle.t.x = Math.max(0, Math.min(1, p.d - dx / innerWidth * v[2] / Math.max(0.05, 1 - v[2]))); }); o.addEventListener('pointerup', () => { if (p && p.n < 9 && !$('#seuil').hidden) entrer(); p = null; }); o.addEventListener('pointercancel', () => p = null); }
window.piece = chezElle;
// ---- la même bibliothèque sur tous les appareils
if (!essai) {
  $('#s-appareils').hidden = false; const appareils = brancher({ montrer, fermer: () => feuille.close() }); $('#s-appareils').onclick = appareils.accueil;
  const forme = L => JSON.stringify(L.map(l => [l.id, l.titre, l.tome, l.statut, l.lu, l.rang, !!l.image]));
  let avant = forme(livres), attend = 0;
  S.abonner(q => { if (q === 'statut') return; clearTimeout(attend); attend = setTimeout(() => {
    const la = new Map(livres.map(l => [l.id, l])), neufs = deMemoire().map(l => { const v = la.get(l.id); if (!v) return l; for (const k of Object.keys(v)) if (!(k in l) && k !== 'tex') delete v[k]; return Object.assign(v, l); }); livres.splice(0, livres.length, ...neufs);
    const f = forme(livres); bib.source = etageres(); if (f !== avant) { avant = f; if (bib.etat === 'rayon') bib.poser(etageres()); else bib.aRefaire = true; } bib.repeindre();
  }, 60); });
  S.ouvrir(); $('#seuil').hidden ? new MutationObserver((_, o) => { if (!$('#seuil').hidden) { o.disconnect(); appareils.debut(); } }).observe($('#seuil'), { attributes: true }) : appareils.debut();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}
