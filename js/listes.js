// Les petits plus de la pile : « Que lire ce soir ? », la liste d'envies, les livres prêtés et l'objectif de l'année.
const ech = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), jour = () => new Date().toLocaleDateString('sv');
const enClair = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
export const couvrir = l => `<i style="--c:${ech(l.fond || '#8a6a5a')};${l.image ? `background-image:url(${ech(l.image)})` : ''}"></i>`;

// ---- un livre au hasard dans la pile, sans revoir le même avant d'avoir fait le tour
let sac = [], dernier = null;
export function tirer(livres) {
  const pile = livres.filter(l => l.statut === 'envie' && !l.prete); if (!pile.length) return null;
  sac = sac.filter(id => pile.some(l => l.id === id)); if (!sac.length) sac = pile.map(l => l.id).filter(id => id !== dernier || pile.length === 1);
  dernier = sac.splice(Math.floor(Math.random() * sac.length), 1)[0]; return dernier;
}

// ---- prêts : la date se note toute seule
export const preter = (l, a) => { a = (a || '').trim(); return a === (l.prete || '') ? {} : { prete: a, preteLe: a ? jour() : '' }; };
export const prets = (livres) => livres.filter(l => l.prete).sort((a, b) => (a.preteLe || '').localeCompare(b.preteLe || ''));
export const htmlPrets = L => `<h2>Mes livres prêtés</h2>${L.length ? `<ul class="liste avec">${L.map(l => `<li>${couvrir(l)}<span><b>${ech(l.titre)}</b><small>chez ${ech(l.prete)}${l.preteLe ? `, depuis le ${enClair(l.preteLe)}` : ''}</small></span><button data-rendu="${ech(l.id)}">Rendu</button></li>`).join('')}</ul>` : '<p>Tous tes livres sont à la maison.</p>'}<p class="note">Pour noter un prêt, ouvre le livre, touche « Écrire » et remplis « Prêté à ».</p>`;

// ---- envies : une page à part, qui ne contient que des titres. Elle ne donne aucun accès à la bibliothèque.
export const envies = livres => livres.filter(l => l.statut === 'souhait');
export function lienEnvies(L) {
  const t = JSON.stringify(L.map(l => [l.titre, l.auteur || '', l.tome || '', (l.ark || '').replace(/^ark:\/12148\//, '')])), o = new TextEncoder().encode(t);
  return new URL('envies.html', location.href.split('#')[0]).href + '#' + btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export const htmlEnvies = L => `<h2>Ma liste d’envies</h2>${L.length ? `<ul class="liste avec">${L.map(l => `<li>${couvrir(l)}<span><b>${ech(l.titre)}${l.tome ? ' ' + ech(l.tome) : ''}</b><small>${ech(l.auteur)}</small></span><button data-recu="${ech(l.id)}">Je l’ai !</button><button data-oter="${ech(l.id)}" aria-label="Retirer ${ech(l.titre)}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>`).join('')}</ul>` : '<p>Aucune envie pour l’instant. Ajoute ici les livres qui te font rêver, puis envoie la liste à qui voudra te faire plaisir.</p>'}
  <div class="pile">${L.length ? '<button class="vif" id="e-envoyer">Envoyer ma liste</button>' : ''}<button id="e-ajouter"${L.length ? '' : ' class="vif"'}>Ajouter une envie</button></div><p class="note" id="e-etat" role="status">${L.length ? 'La personne verra seulement ces titres, pas ta bibliothèque.' : ''}</p>`;
export async function envoyer(L) {
  const url = lienEnvies(L), texte = 'Voici ma liste d’envies de lecture'; try { if (navigator.share) { await navigator.share({ title: 'Ma liste d’envies', text: texte, url }); return ''; } } catch (e) { if (e.name === 'AbortError') return ''; }
  try { await navigator.clipboard.writeText(url); return 'Lien copié. Colle-le dans un message.'; } catch { return 'Je n’arrive pas à ouvrir le partage ici.'; }
}

// ---- l'objectif : en décembre, on prépare déjà l'année suivante
export const anneeObjectif = (d = new Date()) => d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);
export function htmlObjectif(livres, but, an = anneeObjectif()) {
  const n = livres.filter(l => l.statut === 'lu' && l.lu?.startsWith(String(an))).length, k = but ? Math.min(1, n / but) : 0, commence = new Date().getFullYear() >= an, reste = but - n;
  const mot = !but ? `Combien de livres te feraient plaisir en ${an} ?` : !commence ? `C’est noté ! Rendez-vous le 1er janvier, et sans pression.` : n >= but ? 'Objectif atteint, bravo ! Le reste, c’est du bonus.' : n ? `Encore ${reste} livre${reste > 1 ? 's' : ''}, à ton rythme.` : 'Le premier livre de l’année remplira ton marque-page.';
  return `<h3>Mon objectif ${an}</h3><div class="objectif"><div class="signet" style="--k:${k}" role="img" aria-label="${n} sur ${but || 0}"><i></i></div><div><p class="compte">${but ? commence ? `<b>${n}</b> sur ${but}` : `<b>${but}</b> livre${but > 1 ? 's' : ''}` : '<b>…</b>'}</p><p>${mot}</p><div class="pas"><button data-but="-1" aria-label="Un livre de moins"${but > 1 ? '' : ' disabled'}>−</button><button data-but="1" aria-label="Un livre de plus">${but ? '+' : 'Choisir'}</button></div></div></div>`;
}
