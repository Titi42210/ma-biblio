// « Mes lectures » : toutes les statistiques, calculées à partir des livres de l'étagère.
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], SAISONS = { Hiver: [12, 1, 2], Printemps: [3, 4, 5], Été: [6, 7, 8], Automne: [9, 10, 11] };
const ech = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), nb = n => Math.round(n).toLocaleString('fr-FR'), s = (n, m) => `${nb(n)} ${m}${n > 1 ? 's' : ''}`;
const compter = (L, f) => { const m = new Map(); for (const l of L) for (const k of [f(l)].flat()) if (k) m.set(k, (m.get(k) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0], 'fr')); };
const barres = (R, unite) => { const mx = Math.max(...R.map(r => r[1]), 1); return `<ul class="barres">${R.map(([k, v]) => `<li><span>${ech(k)}</span><i style="--l:${v / mx * 100}%"></i><b aria-label="${s(v, unite)}">${nb(v)}</b></li>`).join('')}</ul>`; };
const couv = l => `<span class="mini" style="--c:${ech(l.fond)};${l.image ? `background-image:url(${ech(l.image)})` : ''}"></span>`;

export function lectures(livres, an, objectif = '') {
  const tous = livres.filter(l => l.statut === 'lu' && l.lu), ans = [...new Set(tous.map(l => l.lu.slice(0, 4)))].sort().reverse(); if (an === undefined) an = ans[0];
  const L = an ? tous.filter(l => l.lu.startsWith(an)) : tous, P = L.filter(l => l.pagesSures && l.format !== 'audio'), pages = P.reduce((a, l) => a + l.pages, 0), mois = compter(L, l => l.lu).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));
  const parMois = MOIS.map((m, i) => [m, L.filter(l => +l.lu.slice(5) === i + 1).length]), mx = Math.max(...parMois.map(m => m[1]), 1), auteurs = compter(L, l => (l.auteur || '').split(', ')).slice(0, 6), genres = compter(L, l => l.genre || 'À classer');
  const saisons = Object.entries(SAISONS).map(([k, v]) => [k, L.filter(l => v.includes(+l.lu.slice(5))).length]), tri = [...P].sort((a, b) => b.pages - a.pages), notes = L.filter(l => l.coeurs), coups = [...notes].sort((a, b) => b.coeurs - a.coeurs).slice(0, 5);
  const chrono = L.filter(l => l.temps).sort((a, b) => b.temps - a.temps), attend = livres.filter(l => l.statut === 'envie').length;
  const un = L.length ? L.length / mois.length : 0;
  const nm = m => `${MOIS[+m.slice(5) - 1]}${an ? '' : ' ' + m.slice(0, 4)}`;
  return `<h2>Mes lectures</h2><div class="annees" role="group" aria-label="Période">${[...ans, ''].map(a => `<button data-an="${a}" aria-pressed="${a === an}">${a || 'Tout'}</button>`).join('')}</div>${an && L.length > 2 ? `<button class="conte" data-conte="${an}"><b>Mon année ${an} en histoire</b><small>Un petit film, et une image à envoyer</small></button>` : ''}
  <div class="tuiles"><p class="grande"><b>${nb(L.length)}</b> livre${L.length > 1 ? 's' : ''} lu${L.length > 1 ? 's' : ''}</p><p><b>${nb(pages)}</b> pages tournées</p><p><b>${nb(pages / 45)}</b> heures de lecture, environ</p><p><b>${nb(P.length ? pages / P.length : 0)}</b> pages par livre</p><p><b>${un.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</b> livres par mois de lecture</p>${attend ? `<p><b>${nb(attend)}</b> livres m’attendent</p>` : ''}</div>
  ${P.length < L.length ? `<p class="note">Pages comptées sur ${nb(P.length)} livres, les autres n’ont pas de nombre de pages connu. Les heures supposent 45 pages à l’heure.</p>` : '<p class="note">Les heures supposent 45 pages à l’heure.</p>'}
  ${objectif}<h3>Mois après mois</h3><ol class="mois">${parMois.map(([m, v]) => `<li aria-label="${m} : ${s(v, 'livre')}"><b>${v || ''}</b><i style="--h:${v / mx * 100}%"></i><span>${m[0].toUpperCase()}</span></li>`).join('')}</ol>${mois[0] ? `<p class="note">Son record : ${nm(mois[0][0])}, avec ${s(mois[0][1], 'livre')}.</p>`.replace('Son', 'Ton') : ''}
  <h3>Mes genres</h3>${barres(genres, 'livre')}
  <h3>Mes auteurs et autrices</h3>${barres(auteurs, 'livre')}
  <h3>Au fil des saisons</h3>${barres(saisons, 'livre')}
  <h3>Mes records</h3><div class="records">${tri.length ? `<button data-id="${ech(tri[0].id)}">${couv(tri[0])}<span><small>Le plus épais, ${nb(tri[0].pages)} pages</small>${ech(tri[0].titre)}</span></button><button data-id="${ech(tri.at(-1).id)}">${couv(tri.at(-1))}<span><small>Le plus fin, ${nb(tri.at(-1).pages)} pages</small>${ech(tri.at(-1).titre)}</span></button>` : ''}</div>
  ${chrono.length ? `<h3>Chronométré par ma liseuse, en heures</h3>${barres(chrono.map(l => [l.titre, l.temps]), 'heure')}` : ''}
  <h3>Mes coups de cœur</h3>${coups.length ? `<div class="records">${coups.map(l => `<button data-id="${ech(l.id)}">${couv(l)}<span><small>${'♥'.repeat(l.coeurs)}</small>${ech(l.titre)}</span></button>`).join('')}</div>` : '<p class="note">Donne des cœurs à tes livres et tes préférés apparaîtront ici.</p>'}`;
}
