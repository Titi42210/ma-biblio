// La flèche retour du téléphone remonte d'un écran au lieu de quitter l'appli.
// Chaque niveau ouvert (étagère, livre, panneau) ajoute une étape à l'historique ; en fermer un la retire.
export function suivreRetour({ niveau, descendre }) {
  let n = 0, saute = false, descend = false;
  const suivre = () => {
    if (saute || descend) return; const v = niveau();
    if (v > n) while (n < v) history.pushState({ n: ++n }, ''); else if (v < n) { saute = true; const d = v - n; n = v; history.go(d); }
  };
  addEventListener('popstate', async e => {
    if (saute) { saute = false; return suivre(); } if (descend) { n = e.state?.n ?? 0; return; }
    n = e.state?.n ?? 0; descend = true; try { while (niveau() > n) { const avant = niveau(); await descendre(); if (niveau() >= avant) break; } } finally { descend = false; suivre(); }
  });
  // après un rechargement, l'historique garde les étapes d'avant : on revient à la première
  if (history.state?.n) { saute = true; history.go(-history.state.n); } else history.replaceState({ n: 0 }, '');
  return suivre;
}
