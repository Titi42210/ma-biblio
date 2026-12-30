// Garde l'appli utilisable sans réseau. À chaque nouvelle version, changer CACHE.
const CACHE = 'biblio-10';
const FICHIERS = ["./", "decors/automne.jpg", "decors/chalet.jpg", "decors/cottage.jpg", "decors/flocons.jpg", "decors/hygge.jpg", "decors/jardin.jpg", "decors/mansarde.jpg", "decors/noyer.jpg", "decors/reveillon.jpg", "decors/rose.jpg", "envies.html", "icones/icone-180.png", "icones/icone-192.png", "js/RoomEnvironment.js", "js/ajout.js", "js/ambiances.js", "js/app.js", "js/appareils.js", "js/effets.js", "js/etagere.js", "js/heures.js", "js/histoire.js", "js/lectures.js", "js/listes.js", "js/meuble.js", "js/ouverture.js", "js/retour.js", "js/sons.js", "js/synchro.js", "js/tableau.js", "js/textures.js", "js/themes.js", "js/three.module.min.js", "manifest.webmanifest", "ouverture/lit.webp", "ouverture/sourit.webp", "polices/barlow-condensed-latin-500-normal.woff2", "polices/barlow-condensed-latin-700-normal.woff2", "polices/caveat-latin-600-normal.woff2", "polices/cormorant-garamond-latin-500-normal.woff2", "polices/cormorant-garamond-latin-600-normal.woff2", "polices/fraunces-latin-wght-normal.woff2", "style.css", "sw.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('biblio-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  const garde = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : undefined));
  const reseau = () => fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; });
  // Images et polices : la copie gardée d'abord. Le reste : le réseau d'abord, et la copie au bout de 3 secondes.
  if (/\.(webp|jpg|png|woff2)$/.test(u.pathname)) return e.respondWith(garde().then(r => r || reseau()));
  const r = reseau(); e.respondWith(Promise.race([r, new Promise(ok => setTimeout(ok, 3000)).then(garde).then(x => x || r)]).catch(() => garde().then(x => x || Response.error())));
});
