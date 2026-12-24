// L'écran « Mes appareils » : créer la sauvegarde, relier une tablette, importer.
import * as S from './synchro.js';
const { M } = S, ech = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), $ = s => document.querySelector(s);
const ERREURS = { adresse: 'Cette adresse n’est pas complète. Celle d’une base Firebase finit par firebasedatabase.app.', refus: 'La base refuse l’accès. Vérifie que la règle copiée est bien publiée.', reseau: 'La base ne répond pas. Vérifie ta connexion.', fichier: 'Ce fichier n’est pas une bibliothèque.' };
const etatDit = () => ({ ok: M.attente ? `Envoi en cours, encore ${M.attente}…` : 'Tout est à jour sur tes appareils.', attente: 'Connexion…', horsligne: 'Hors ligne. Tes changements partiront dès le retour du réseau.', refus: 'La sauvegarde refuse l’accès. Vérifie la règle dans Firebase.' })[M.statut] || '';
const charger = src => new Promise((ok, non) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = non; document.head.append(s); });
const copier = async (t, b) => { try { await navigator.clipboard.writeText(t); b.textContent = 'Copié'; } catch { b.textContent = 'Appuie longtemps sur le texte'; } };

export function brancher({ montrer, fermer }) {
  let invit = S.depuisLien(location.hash); if (invit) history.replaceState(null, '', location.pathname + location.search);
  const dire = t => { const e = $('#s-etat'); if (e) e.textContent = t; }, rate = e => dire(ERREURS[e.message] || ERREURS.reseau);
  const relier = async (f, b) => { b.disabled = true; dire('Je relie cet appareil…'); try { await S.connecter(f, (n, t) => dire(`Je range tes livres, ${n} sur ${t}…`)); localStorage.removeItem('biblio-code'); location.reload(); } catch (e) { b.disabled = false; rate(e); } };
  const fichier = async e => { const f = e.target.files[0]; if (!f) return; dire('Je range les livres…'); try { let d; try { d = JSON.parse(await f.text()); } catch { throw new Error('fichier'); } await S.importer(d); if (M.lien) { dire('C’est rangé. L’envoi continue…'); setTimeout(() => location.reload(), 800); } else location.reload(); } catch (x) { rate(x); } };
  const bloc = `<label class="fichier">Importer une bibliothèque<input type="file" id="s-fichier" accept=".json,application/json"></label>`, etat = '<p id="s-etat" class="note" role="status"></p>';

  function rejoindre() {
    montrer(invit ? `<h2>Relier cet appareil</h2><p>Ta bibliothèque va apparaître ici, avec tous tes livres et tes notes.</p>${etat}<div class="pied"><button id="s-ok" class="vif">Ouvrir ma bibliothèque</button></div>`
      : `<h2>Relier cet appareil</h2><form><label>Colle ici le lien reçu<input id="s-lien" required autocomplete="off" autocapitalize="off" spellcheck="false"></label>${etat}<div class="pied"><button type="button" id="s-retour">Retour</button><button class="vif">Relier</button></div></form>`);
    if (invit) $('#s-ok').onclick = e => relier(invit, e.target);
    else { $('#s-retour').onclick = accueil; $('#feuille form').onsubmit = e => { e.preventDefault(); const f = S.depuisLien($('#s-lien').value); f ? relier(f, e.submitter) : dire('Ce lien n’est pas complet. Copie-le en entier.'); }; }
  }
  function creer() {
    const code = localStorage.getItem('biblio-code') || S.nouveauCode(); localStorage.setItem('biblio-code', code); const ligne = `"${code}": { ".read": true, ".write": true },`;
    montrer(`<h2>Créer la sauvegarde</h2><ol class="etapes"><li>Ouvre <a href="https://console.firebase.google.com/" target="_blank" rel="noopener">la console Firebase</a>, puis ton projet, « Realtime Database » et l’onglet « Règles ».</li><li>Juste après <code>"foyers": {</code>, colle cette ligne, puis publie.<pre>${ech(ligne)}</pre><button id="s-copier">Copier la ligne</button></li><li>Copie l’adresse de la base, dans l’onglet « Données », et colle-la ici.</li></ol>
    <form><label>Adresse de la base<input id="s-url" required placeholder="https://….firebasedatabase.app" autocomplete="off" autocapitalize="off" spellcheck="false"></label>${etat}<div class="pied"><button type="button" id="s-retour">Retour</button><button class="vif">Créer</button></div></form>`);
    $('#s-copier').onclick = e => copier(ligne, e.target); $('#s-retour').onclick = accueil; $('#feuille form').onsubmit = e => { e.preventDefault(); relier({ u: $('#s-url').value, c: code }, e.submitter); };
  }
  async function inviter() {
    const l = S.versLien(); montrer(`<h2>Ajouter un appareil</h2><p>Scanne ce code avec la tablette ou l’autre téléphone, ou envoie-toi le lien.</p><img id="s-qr" alt="Code à scanner pour relier un appareil"><p class="note">Garde ce lien pour toi : il ouvre ta bibliothèque.</p><div class="pied"><button id="s-retour">Retour</button><button id="s-envoyer" class="vif">Envoyer le lien</button></div>`);
    $('#s-retour').onclick = accueil; $('#s-envoyer').onclick = e => navigator.share ? navigator.share({ title: 'Ma bibliothèque', url: l }).catch(() => { }) : copier(l, e.target);
    try { if (!window.qrcode) await charger('lib/qrcode.js'); const q = window.qrcode(0, 'L'); q.addData(l); q.make(); const n = q.getModuleCount(), k = Math.ceil(640 / (n + 8)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = (n + 8) * k; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.width); x.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((j + 4) * k, (i + 4) * k, k, k); const i = $('#s-qr'); if (i) i.src = c.toDataURL(); } catch { $('#s-qr')?.remove(); }
  }
  function accueil() {
    if (M.lien) { montrer(`<h2>Mes appareils</h2><p>Tes livres et tes notes sont sauvegardés, et les mêmes sur ton téléphone et ta tablette.</p><p id="s-etat" class="note" role="status">${etatDit()}</p><div class="pile"><button id="s-inviter" class="vif">Ajouter un appareil</button>${bloc}<button id="s-quitter">Détacher cet appareil</button></div>`);
      $('#s-inviter').onclick = inviter; $('#s-fichier').onchange = fichier; let sur = false; $('#s-quitter').onclick = e => { if (!sur) { sur = true; e.target.textContent = 'Toucher encore pour détacher'; return; } S.quitter(); accueil(); }; return; }
    montrer(`<h2>Mes appareils</h2><p>Pour retrouver tes livres sur ton téléphone et ta tablette.</p>${etat}<div class="pile"><button id="s-rejoindre" class="vif">J’ai reçu un lien</button><button id="s-creer">Créer la sauvegarde</button>${bloc}</div>`);
    $('#s-rejoindre').onclick = rejoindre; $('#s-creer').onclick = creer; $('#s-fichier').onchange = fichier;
  }
  function bienvenue() {
    montrer(`<h2>Bienvenue</h2><p>Une bibliothèque rien qu’à toi, pour garder le souvenir de tous tes livres.</p><form><label>À qui est cette bibliothèque ?<input id="s-nom" autocomplete="given-name" maxlength="24"></label>${etat}<div class="pile"><button class="vif">Commencer</button><button type="button" id="s-rejoindre">J’ai reçu un lien</button>${bloc}</div></form>`);
    $('#s-rejoindre').onclick = rejoindre; $('#s-fichier').onchange = fichier; $('#feuille form').onsubmit = e => { e.preventDefault(); const n = $('#s-nom').value.trim(); S.modifier({ nom: n || 'moi' }); location.reload(); };
  }
  S.abonner(q => { if (q === 'statut' && M.lien && $('#s-inviter')) dire(etatDit()); });
  return { accueil, debut: () => invit && M.lien?.c !== invit.c ? (rejoindre(), true) : !M.etat.nom && !Object.keys(M.etat.fiches || {}).length ? (bienvenue(), true) : false };
}
