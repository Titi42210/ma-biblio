// La bibliothèque en 3D : le meuble, les livres et le geste. Unités : centimètres.
import * as T from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import * as P from './textures.js';
import { coque, matCoque, facade } from './meuble.js';
import { Fond, reflet, ombrePortee, Poussiere } from './effets.js';

const HI = 25.4, EP = 1.7, PAS = HI + EP, PROF = 17, FOV = 28, NICHE = 25.4, COL = NICHE + 2.6;
const doux = k => k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, sortie = k => 1 - (1 - k) ** 3, lisse = k => k * k * k * (k * (k * 6 - 15) + 10), part = (k, a, b) => borne((k - a) / (b - a), 0, 1);
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

export class Etagere {
  constructor(canvas, evenements) {
    this.ev = evenements; this.canvas = canvas; this.etat = 'rayon'; this.tweens = new Set(); this.livres = []; this.reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = T.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(FOV, 1, 1, 400);
    const pm = new T.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.ciel = new T.HemisphereLight(); this.soleil = new T.DirectionalLight(); this.soleil.castShadow = true; this.soleil.shadow.mapSize.set(2048, 2048); this.soleil.shadow.bias = -0.0006; this.soleil.shadow.normalBias = 0.06; this.soleil.shadow.radius = 5;
    this.scene.add(this.ciel, this.soleil, this.soleil.target);
    this.meuble = new T.Group(); this.rayons = new T.Group(); this.scene.add(this.meuble, this.rayons);
    this.fond = new Fond(r); this.voile = this.fond.plan; this.voile.position.z = 9; this.scene.add(this.voile); this.portee = ombrePortee(); this.scene.add(this.portee); this.poussiere = new Poussiere(); this.scene.add(this.poussiere.points);
    this.ressorts = new Set(); this.incl = 0; this.tmain = 0;
    this.cote = P.champs(); this.charge = new T.TextureLoader(); this.y = 0; this.vy = 0; this.rotX = this.rotY = 0;
    this.gestes(); addEventListener('resize', () => this.taille()); this.boucle = this.boucle.bind(this);
  }
  // ---- moteur : on ne dessine que lorsqu'il se passe quelque chose
  bouge(ombres) { if (ombres) this.r.shadowMap.needsUpdate = true; if (!this.prevu) { this.prevu = true; requestAnimationFrame(this.boucle); } }
  boucle(t) {
    this.prevu = false; const dt = Math.min(0.05, (t - (this.t0 || t)) / 1000 || 0.016); const reel = this.t0 ? t - this.t0 : 0; this.t0 = t; let vif = false; if (reel > 0 && reel < 200) this.mesure(reel);
    for (const w of this.tweens) { w.t = (w.t || 0) + dt * 1000 * (this.presse ? 2.6 : 1); const k = borne(w.t / w.ms, 0, 1); w.f(w.e(k), k); if (k >= 1) { this.tweens.delete(w); w.ok(); } vif = true; this.r.shadowMap.needsUpdate = true; }
    for (const q of this.ressorts) { q.v += (q.k * (q.a - q.x) - q.c * q.v) * dt; q.x += q.v * dt; if (Math.abs(q.a - q.x) < q.eps && Math.abs(q.v) < q.eps * 8) { q.x = q.a; q.v = 0; this.ressorts.delete(q); } q.f(q.x); vif = true; this.r.shadowMap.needsUpdate = true; }
    if (this.etat === 'rayon' && !this.doigt && Math.abs(this.vy) > 0.4) { this.y += this.vy * dt; this.vy *= Math.exp(-dt * 2.7); vif = true; }
    if (this.etat === 'rayon' && !this.doigt) { const b = borne(this.y, this.yBas, this.yHaut); if (Math.abs(b - this.y) > 0.02) { this.y = mix(this.y, b, 1 - Math.exp(-dt * 9)); this.vy *= 0.7; vif = true; } }
    // la vue s'incline un peu dans le sens du défilement : c'est ce qui donne la profondeur
    const inc = this.etat === 'rayon' && t - (this.tBouge || 0) < 90 || (this.etat === 'rayon' && !this.doigt) ? borne(this.vy * 0.055, -7, 7) : 0; if (Math.abs(inc - this.incl) > 0.01) { this.incl = mix(this.incl, inc, 1 - Math.exp(-dt * 6)); vif = true; } else this.incl = inc;
    if (this.main && (this.etat === 'main' || this.etat === 'ouvert')) vif = this.vivre(dt, t) || vif;
    if (this.poussiere.avance(dt)) vif = true;
    this.cadre(); this.r.render(this.scene, this.cam);
    // les lumières vivent doucement, sans fatiguer le téléphone : quinze images par seconde, puis repos
    if (vif) { this.tVif = t; this.bouge(); } else { this.t0 = 0; if (this.etat === 'rayon' && !this.reduit && !document.hidden && t - (this.tVif || 0) < 40000) { clearTimeout(this.veille); this.veille = setTimeout(() => this.bouge(), 66); } }
  }
  // si le téléphone peine, on allège un peu la finesse plutôt que de saccader
  mesure(ms) { const m = this.cadence ??= { s: 0, n: 0 }; m.s += ms; if (++m.n < 24) return; const moy = m.s / m.n; m.s = m.n = 0; if (moy > 25 && this.finesse > 1.3) { this.finesse = Math.max(1.25, this.finesse - 0.3); this.r.setPixelRatio(this.finesse); this.r.shadowMap.needsUpdate = true; } }
  // le livre tenu en main respire, et la lumière glisse sur sa couverture
  vivre(dt, t) {
    const o = this.main, d = o.userData; this.tmain += dt; if (this.etat === 'ouvert') return false;
    if (!this.doigt) { this.vrX = (this.vrX || 0) + (-46 * this.rotX - 8.5 * (this.vrX || 0)) * dt; this.vrY = (this.vrY || 0) + (-46 * this.rotY - 8.5 * (this.vrY || 0)) * dt; this.rotX += this.vrX * dt; this.rotY += this.vrY * dt; }
    const f = this.reduit ? 0 : Math.min(1, this.tmain / 1.2) * borne((16 - this.tmain) / 3, 0, 1), s = this.tmain; o.rotation.set(this.rotX + Math.sin(s * 0.9) * 0.018 * f, this.rotY + Math.sin(s * 0.7) * 0.05 * f, Math.sin(s * 0.5) * 0.006 * f); o.position.copy(d.repos); o.position.y += Math.sin(s * 1.15) * 0.16 * f;
    if (d.reflet) d.reflet.uniforms.p.value = this.tmain < 1.5 ? mix(-0.6, 1.7, this.tmain / 1.5) : 0.5 + o.rotation.y * 2.2 + 1.25; this.ombre(o); return f > 0 || Math.abs(this.rotX) + Math.abs(this.rotY) + Math.abs(this.vrX || 0) + Math.abs(this.vrY || 0) > 0.003;
  }
  ombre(o, k = 1) { const d = o.userData, p = this.portee; p.visible = k > 0.01; p.material.opacity = 0.6 * k; p.position.set(o.position.x + (d.dx || 0) + 1.2, o.position.y - 2.2, o.position.z - 5); p.scale.set((d.large || d.w) * 1.42, d.h * 1.28, 1); }
  ressort(f, a, { k = 170, c = 15, eps = 0.0008, x = 0 } = {}) { const q = { f, a, x, v: 0, k, c, eps }; this.ressorts.add(q); this.bouge(); return q; }
  vise(q, a) { q.a = a; this.ressorts.add(q); this.bouge(); }
  anime(ms, f, e = doux) { return new Promise(ok => { this.tweens.add({ ms: this.reduit ? 1 : ms, f, e, ok }); this.bouge(); }); }
  cadre() {
    this.cam.position.set(0, this.y + this.incl, this.dist); this.cam.lookAt(0, this.y, 0); if (this.derniereY !== undefined && Math.abs(this.derniereY - this.y) > 8) { this.derniereY = undefined; }
    if (this.derniereY === undefined) { this.derniereY = this.y; const [a, b, c] = this.theme.direction, s = this.soleil.shadow, lg = Math.hypot(a, b, c + 6), pas = (s.camera.top - s.camera.bottom) / s.mapSize.y / (Math.hypot(a, c + 6) / lg), y = Math.round(this.y / pas) * pas; this.soleil.position.set(a, y + b, c); this.soleil.target.position.set(0, y, -6); this.r.shadowMap.needsUpdate = true; }
    if (this.mur) { const l = this.lVue * 1.16; this.mur.scale.set(l, l * 1.46, 1); this.mur.position.set(0, this.y + (this.y - this.yHaut) * -0.02, -18); }
    this.fond.place(this.cam, this.y, this.dist); for (const g of this.groupes || []) g.visible = !this.cache && Math.abs(g.position.y + 12 - this.y) < this.hVue / 2 + 22; this.meuble.visible = !this.cache;
  }
  taille() {
    if (document.querySelector('dialog[open]')) { this.aTailler = true; return; } this.aTailler = false; // le clavier du téléphone ne doit pas refaire l'étagère
    const l = innerWidth, h = innerHeight, a = l / h; this.finesse = Math.min(devicePixelRatio, 2, this.finesse || 2); this.r.setPixelRatio(this.finesse); this.r.setSize(l, h, false); this.cam.aspect = a;
    const n = a > 0.8 ? 2 : 1, W = n * COL - 2.6, vue = Math.max(W + 3.4, 60 * a); this.cols = n; this.dist = vue / (2 * Math.tan(FOV * Math.PI / 360) * a); this.hVue = vue / a; this.lVue = vue; this.cam.updateProjectionMatrix();
    const d = this.hVue / 2 + 14, s = this.soleil.shadow.camera; Object.assign(s, { left: -W / 2 - 12, right: W / 2 + 12, top: d, bottom: -d, near: 5, far: 190 }); s.updateProjectionMatrix();
    if (W !== this.W && this.theme) { this.W = W; if (this.etat === 'rayon') this.construire(); else this.aRefaire = true; } else { this.W = W; this.bornes(); } this.bouge(true);
  }
  bornes() { if (!this.n) return; this.yHaut = HI + 12 - this.hVue / 2; this.yBas = Math.min(this.yHaut, -(this.n - 1) * PAS - 13 + this.hVue / 2); }

  // ---- décor
  async decor(theme) {
    this.theme = theme; const t = theme, img = n => this.charge.loadAsync(`meubles/${t.cle}_${n}.webp`).then(async x => { x.colorSpace = T.SRGBColorSpace; x.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); this.r.initTexture(x); return x; }), [ni, fa] = await Promise.all([img('niche'), img('facade')]); if (this.theme !== t) return;
    this.ciel.color.set(t.ciel); this.ciel.groundColor.set(t.sol); this.ciel.intensity = t.ambiance; this.soleil.color.set(t.soleil); this.soleil.intensity = t.force; this.scene.environmentIntensity = t.env; this.fond.teinte(t.voile, t.voileFort); this.derniereY = undefined;
    this.matNiche?.uniforms.map.value.dispose(); this.matNiche?.dispose(); this.matNiche = matCoque(ni, t.lueur || [1.05, 0.66, 0.3]);
    // la niche du livre en cours est la même, un peu plus éclairée
    this.matVitrine?.dispose(); this.matVitrine = matCoque(ni, (t.lueur || [1.05, 0.66, 0.3]).map(v => v * (t.penombre ? 1 : 1.7))); this.matJour?.map.dispose(); this.matJour?.dispose(); this.matJour = null; this.matFacade?.map.dispose(); this.matFacade?.dispose(); this.matFacade = new T.MeshBasicMaterial({ map: fa, toneMapped: false });
    this.scene.background = new T.Color(t.mur); if (this.W) this.construire(); else this.taille();
  }
  vider(g) { g.traverse(o => { if (o.geometry && !o.geometry.partage && !o.isSprite) o.geometry.dispose(); }); g.clear(); }
  poser(livres) { this.source = livres; if (this.theme && this.W) this.construire(); }
  ranger() {
    const S = [], tri = (a, b) => (b.lu || '').localeCompare(a.lu || '') || b.id.localeCompare(a.id), reste = [...this.source].sort(tri);
    const vedette = reste.find(l => l.statut === 'cours') || reste.find(l => l.statut !== 'envie'); if (vedette) reste.splice(reste.indexOf(vedette), 1);
    S.push({ nom: vedette?.statut === 'cours' ? 'En ce moment' : 'Ma dernière lecture', vedette, livres: [] });
    const suite = reste.filter(l => l.statut === 'cours'); if (suite.length) S.push({ nom: 'Aussi commencés', livres: suite });
    const pile = { nom: 'Ma pile à lire', livres: reste.filter(l => l.statut === 'envie').sort((p, q) => (p.rang || 0) - (q.rang || 0)), vide: true }; if (pile.livres.length) S.push(pile);
    const lus = reste.filter(l => l.statut === 'lu'), ans = [...new Set(lus.map(l => (l.lu || '').slice(0, 4)))].sort().reverse();
    for (const a of ans) { const q = lus.filter(l => (l.lu || '').slice(0, 4) === a), tot = q.length + (vedette?.lu?.slice(0, 4) === a && vedette.statut !== 'cours' ? 1 : 0); S.push({ nom: a ? `${a} · ${tot} livre${tot > 1 ? 's' : ''}` : 'Déjà lus', livres: q }); }
    if (!pile.livres.length) S.push(pile);
    const R = [];
    for (const s of S) { let r = { nom: s.nom, vedette: s.vedette, vide: s.vide && !s.livres.length, items: [] }, x = 0; R.push(r); for (const l of s.livres) { const e = l.ep + 0.09; if (x + e > NICHE - 1.2) { r.plein = x; R.push(r = { items: [] }); x = 0; } r.items.push({ l, x }); x += e; r.plein = x; } }
    return R;
  }
  construire() {
    this.vider(this.meuble); this.vider(this.rayons); this.livres = []; this.groupes = []; const t = this.theme, R = this.ranger(), C = this.cols, n = this.n = Math.ceil(R.length / C), cx = c => (c - (C - 1) / 2) * COL, M = this.meuble, W = NICHE; while (R.length < n * C) R.push({ items: [], libre: true }); this.bornes(); if (!this.pret) { this.y = this.yHaut; this.pret = true; } else this.y = borne(this.y, this.yBas, this.yHaut);
    this.coque ??= coque(); this.ombreSol ??= new T.ShadowMaterial({ opacity: 0.36, color: 0x120602 }); const bas = -(n - 1) * PAS;
    // corniche et socle : une façade peinte, posée devant le meuble
    for (let c = 0; c < C; c++) for (const [q, y] of [['haut', HI], ['bas', bas - EP]]) { const m = new T.Mesh(facade(q), this.matFacade); m.position.set(cx(c), y, 0.5); if (C > 1 && c % 2) m.scale.x = -1; m.material.side = T.DoubleSide; M.add(m); }
    const e = P.enseigne(this.nom || 'Ma bibliothèque', t), le = 25.5, en = new T.Mesh(new T.PlaneGeometry(le, le / 6), new T.MeshBasicMaterial({ map: e, transparent: true, toneMapped: false })); en.position.set(0, HI + 6.8, 0.62); M.add(en);
    // sur tablette, on voit la pièce, floue, de part et d'autre du meuble
    if (C > 1) { const p = this.mur = new T.Mesh(new T.PlaneGeometry(1, 1), this.matMur ??= new T.MeshBasicMaterial({ toneMapped: false, depthWrite: false })), cle = t.cle; p.renderOrder = -5; M.add(p); this.charge.loadAsync(`meubles/${cle}_piece.webp`).then(x => { if (this.theme.cle !== cle) return x.dispose(); x.colorSpace = T.SRGBColorSpace; this.matMur.map?.dispose(); this.matMur.map = x; this.matMur.needsUpdate = true; this.bouge(); }).catch(() => { }); const g = new T.Mesh(new T.PlaneGeometry(9, n * PAS + 22), this.matBord ??= new T.MeshBasicMaterial({ map: P.halo('rgba(0,0,0,1)'), transparent: true, opacity: 0.55, depthWrite: false })); g.scale.x = 9.5; g.position.set(0, -(n - 1) * PAS / 2 + HI / 2, -4); g.renderOrder = -4; M.add(g); } else this.mur = null;
    this.matOmbre?.dispose(); this.matOmbre = this.degrade(); this.matJour ??= this.penombre(); this.film ??= { filmT: { value: null }, filmN: { value: 1 } }; this.film.filmT.value = this.matJour.map; this.film.filmN.value = C;
    R.forEach((r, i) => {
      const li = Math.floor(i / C), y = -li * PAS, g = new T.Group(); g.position.set(cx(i % C), y, 0); this.rayons.add(g); this.groupes.push(g);
      const vitrine = r.vedette || r.vide, co = new T.Mesh(this.coque, vitrine ? this.matVitrine : this.matNiche); co.position.y = HI / 2; if ((li + i % C) % 2) co.scale.x = -1; g.add(co);
      const jour = new T.Mesh(new T.PlaneGeometry(W, HI), this.matJour ??= this.penombre()); jour.position.set(0, HI / 2, -0.35); jour.renderOrder = 3; g.add(jour);
      if (r.vedette && !t.penombre) { const f = new T.Mesh(new T.PlaneGeometry(36, 36), this.matLueur ??= this.lueur()); f.position.set(0, HI - 6, -PROF + 1.4); f.renderOrder = 1; g.add(f); }
      const sol = new T.Mesh(new T.PlaneGeometry(W, PROF - 1), this.ombreSol); sol.rotation.x = -Math.PI / 2; sol.position.set(0, 0.03, -PROF / 2 + 0.5); sol.receiveShadow = true; g.add(sol);
      if (r.nom) { const p = P.plaque(r.nom, t), h = 1.7, o = new T.Mesh(new T.PlaneGeometry(h * p.r, h), new T.MeshBasicMaterial({ map: p.t, color: 0xd9cbb6, transparent: true, toneMapped: false })); const om = new T.Mesh(new T.PlaneGeometry(h * p.r * 1.12, h * 1.7), this.matTache ??= new T.MeshBasicMaterial({ map: P.halo('rgba(0,0,0,1)'), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); om.position.set(-W / 2 + 0.7 + h * p.r / 2, -EP / 2 - 0.4, 0.3); g.add(om); o.position.set(-W / 2 + 0.6 + h * p.r / 2, -EP / 2 - 0.05, 0.5); g.add(o); }
      if (r.vedette) { const l = r.vedette, o = this.livre(l); o.position.set(0, o.userData.h / 2 * Math.cos(0.1) + 0.05, -7.2); o.rotation.set(-0.12, 0.2, 0); this.ajoute(o, g, li, true); const pied = new T.Mesh(new T.PlaneGeometry(o.userData.w * 1.5, 11), this.matTache2 ??= new T.MeshBasicMaterial({ map: P.halo('rgba(0,0,0,1)'), transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })); pied.rotation.x = -Math.PI / 2; pied.position.set(0.4, 0.06, -7.4); const dos = new T.Mesh(new T.PlaneGeometry(o.userData.w * 1.7, o.userData.h * 1.45), this.matTache); dos.position.set(0.9, o.userData.h / 2 - 1, -PROF + 1.5); g.add(pied, dos); return; }
      if (r.vide) { const c = this.mot('Une place pour\ntes prochaines envies', t); c.position.set(0, 13.5, -PROF + 1.3); g.add(c); return; }
      if (r.libre) return;
      if (r.items.length) { const o = new T.Mesh(new T.PlaneGeometry(r.plein + 3, 24.5), this.matOmbre); o.position.set(-W / 2 + (r.plein + 1.5) / 2, 12.3, -PROF + 1.12); g.add(o); }
      r.items.forEach(({ l, x }, k) => {
        const o = this.livre(l), d = o.userData, der = k === r.items.length - 1 && k > 1 && W - r.plein > 5.2, h = P.hasard(l.id); let px = -W / 2 + 0.5 + x + l.ep / 2, rz = 0, py = d.h / 2 + 0.02;
        if (der) { rz = 0.15; px += d.h / 2 * Math.sin(rz) + 0.25; py = d.h / 2 * Math.cos(rz) + l.ep / 2 * Math.sin(rz); }
        o.position.set(px, py, -1.3 - h() * 0.9 - l.w / 2); o.rotation.set(0, Math.PI / 2, 0); if (rz) { o.rotation.order = 'ZYX'; o.rotation.z = rz; } d.penche = !!rz; d.rang = r; d.k = k; this.ajoute(o, g, li); (r.objets3d ??= []).push(o);
      });
    });
    this.derniereY = undefined; this.bouge(true);
  }
  // assombrit le fond juste derrière les livres
  degrade() { const [c, x] = P.toile(128, 128); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(10,4,2,.78)'; x.fillRect(12, 16, 104, 130); return new T.MeshBasicMaterial({ map: P.enTexture(c), transparent: true, depthWrite: false }); }
  mot(texte, t) { const [c, x] = P.toile(1024, 300); x.font = '600 92px Caveat'; x.textAlign = 'center'; x.shadowColor = 'rgba(20,8,4,.9)'; x.shadowBlur = 26; x.fillStyle = '#fff3d6'; texte.split('\n').forEach((s, i) => x.fillText(s, 512, 110 + i * 100)); return new T.Mesh(new T.PlaneGeometry(15.6, 4.6), new T.MeshBasicMaterial({ map: P.enTexture(c), transparent: true })); }
  // la pénombre de la niche tombe aussi sur les livres : sombre sous la tablette et dans les coins, chaude au milieu
  penombre() {
    const f = this.theme.penombre || 1, n = 128, [c, x] = P.toile(n, n), d = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1), v = j / (n - 1), b = Math.min(u, 1 - u), haut = 0.42 + 0.58 * lisse(borne(v / 0.36, 0, 1)), cote = 0.6 + 0.4 * lisse(borne(b / 0.13, 0, 1)), sol = 1 - 0.24 * lisse(borne((v - 0.72) / 0.28, 0, 1)), k = haut * cote * sol, q = (j * n + i) * 4; const m = v => 255 * (1 - f + f * v); d.data[q] = m(k); d.data[q + 1] = m(k * (0.9 + 0.05 * k)); d.data[q + 2] = m(k * (0.76 + 0.1 * k)); d.data[q + 3] = 255; } x.putImageData(d, 0, 0);
    return new T.MeshBasicMaterial({ map: P.enTexture(c), transparent: true, depthWrite: false, toneMapped: false, blending: T.MultiplyBlending, premultipliedAlpha: true });
  }
  // un livre qui sort du rayon quitte la pénombre peu à peu, au lieu de la traverser d'un coup
  assombri(m) {
    const f = this.film ??= { filmT: { value: null }, filmN: { value: 1 } }; m.transparent = true;
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, f);
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFilm;').replace('#include <project_vertex>', '#include <project_vertex>\nvFilm = (modelMatrix * vec4(transformed, 1.)).xyz;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFilm; uniform sampler2D filmT; uniform float filmN;')
        .replace('#include <colorspace_fragment>', `{ float x = vFilm.x + filmN * ${(COL / 2).toFixed(3)}, u = (mod(x, ${COL.toFixed(3)}) - ${((COL - NICHE) / 2).toFixed(3)}) / ${NICHE.toFixed(3)}, v = (mod(vFilm.y + .8, ${PAS.toFixed(3)}) - .8) / ${HI.toFixed(3)}; gl_FragColor.rgb *= mix(texture2D(filmT, clamp(vec2(u, v), .004, .996)).rgb, vec3(1.), smoothstep(-.3, 5., vFilm.z)); }\n#include <colorspace_fragment>`);
    }; m.customProgramCacheKey = () => 'livre'; return m;
  }
  lueur() { const m = new T.MeshBasicMaterial({ map: P.halo('rgba(255,150,60,1)'), transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending, opacity: 0.3 }); return m; }

  // ---- un livre : deux plats, un dos arrondi, le bloc de pages
  livre(l) {
    const g = new T.Group(), { w, h, ep: e } = l, cart = 0.16; if (!l.tex) { l.tex = P.tranche(l, e); if (l.dos) this.charge.loadAsync(l.dos).then(t => { P.tranche(l, e, t.image, l.tex); this.bouge(); }).catch(() => { }); }
    const uni = new T.MeshStandardMaterial({ color: l.fond, roughness: 0.55 }), dos = new T.MeshStandardMaterial({ map: l.tex, roughness: 0.5 }), pages = new T.MeshStandardMaterial({ map: this.cote, roughness: 0.95 }); for (const m of [uni, dos, pages]) this.assombri(m);
    const bloc = new T.Mesh(new T.BoxGeometry(w - 0.45, h - 0.5, e - cart * 2), pages); bloc.position.x = -0.12;
    const arr = new T.Mesh(new T.BoxGeometry(w, h, cart), uni); arr.position.z = -e / 2 + cart / 2;
    const av = new T.Group(); av.position.set(-w / 2, 0, e / 2 - cart / 2); const plat = new T.Mesh(new T.BoxGeometry(w, h, cart), uni); plat.position.x = w / 2; av.add(plat);
    const gt = new T.PlaneGeometry(e, h, 10, 1), p = gt.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (e / 2); p.setZ(i, 0.34 * (1 - u * u)); } gt.computeVertexNormals(); const tr = new T.Mesh(gt, dos); tr.rotation.y = -Math.PI / 2; tr.position.x = -w / 2;
    for (const o of [bloc, arr, plat, tr]) o.castShadow = o.receiveShadow = o.userData.ombree = true, o.renderOrder = 4; g.add(bloc, arr, av, tr); g.userData = { l, w, h, e, av, bloc, tr }; return g;
  }
  ajoute(o, g, i, face) { g.add(o); o.userData.rayon = i; o.userData.face = face; this.livres.push(o); if (face) this.habille(o); }
  // les images ne sont chargées qu'au moment où l'on voit la couverture
  habille(o) {
    const d = o.userData, l = d.l; if (d.habille) return d.habille; const m = this.assombri(new T.MeshStandardMaterial({ color: l.fond, roughness: 0.42 })), p = new T.Mesh(new T.PlaneGeometry(d.w, d.h), m); p.position.set(d.w / 2, 0, 0.085); p.receiveShadow = !(this.main === o && this.cache); p.userData.ombree = true; p.renderOrder = 4; d.av.add(p); d.reflet = reflet(); const rf = new T.Mesh(p.geometry, d.reflet); rf.position.copy(p.position); rf.position.z += 0.02; rf.renderOrder = 4.5; d.av.add(rf);
    const pret = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; this.r.initTexture(t); this.bouge(); };
    return d.habille = l.image ? this.charge.loadAsync(l.image).then(async t => { await t.image.decode?.().catch(() => { }); pret(t); }).catch(() => pret(P.enTexture(P.couvertureDessinee(l)))) : Promise.resolve(pret(P.enTexture(P.couvertureDessinee(l))));
  }

  // ---- le geste
  // les voisins s'appuient l'un sur l'autre quand la place se libère
  voisins(d, vide) {
    if (!d.rang) return; const L = d.rang.objets3d; for (const s of [-1, 1]) {
      const o = L[d.k + s]; if (!o || o.userData.penche) continue; const u = o.userData; u.base ??= o.position.clone(); u.appui ??= { x: 0 }; if (!u.appui.f) u.appui = Object.assign(this.ressort(() => { }, 0, { k: 120, c: 11 }), { f: a => { const m = Math.abs(a), g = Math.sign(a) || 1, ex = u.e / 2, ey = u.h / 2; o.rotation.order = 'ZYX'; o.rotation.set(0, Math.PI / 2, a); o.position.set(u.base.x + g * -1 * ex + g * (ex * Math.cos(m) - ey * Math.sin(m)), u.base.y - ey + ex * Math.sin(m) + ey * Math.cos(m), u.base.z); } });
      this.vise(u.appui, vide ? s * Math.min(0.075, 0.42 * d.e / u.h) : 0);
    }
  }
  // sous le doigt, le livre s'avance un peu : on sent qu'il est choisi
  effleure(o) { const a = this.vise0; if (a && a.o !== o) { this.vise(a.q, 0); this.vise0 = null; } if (o && !this.vise0 && !o.userData.face) { const u = o.userData; u.z0 ??= o.position.z; u.avance ??= this.ressort(v => { o.position.z = u.z0 + v; }, 0, { k: 260, c: 22, eps: 0.004 }); this.vise0 = { o, q: u.avance }; this.vise(u.avance, 1.5); this.habille(o); } }
  // en main, le livre ne reçoit plus d'ombre : la sienne, calculée un instant plus tôt, retombait sur la couverture comme un voile gris
  montrerRayons(oui) { this.main?.traverse(m => { if (m.userData.ombree) m.receiveShadow = oui; }); this.cache = !oui; this.r.shadowMap.needsUpdate = true; }
  async prendre(o) {
    if (this.etat !== 'rayon') return; this.etat = 'vole'; this.vy = 0; const d = o.userData; this.main = o; this.habille(o); this.ev.etat?.('vole', d.l); navigator.vibrate?.(8);
    if (d.avance) { this.ressorts.delete(d.avance); d.avance.x = d.avance.v = d.avance.a = 0; } this.vise0 = null; if (d.appui) { this.ressorts.delete(d.appui); d.appui.x = d.appui.v = d.appui.a = 0; }
    d.p0 = o.position.clone(); if (d.z0 !== undefined) d.p0.z = d.z0; if (d.base) d.p0.copy(d.base); d.q0 = d.base ? new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0)) : o.quaternion.clone(); d.g0 = o.parent; this.scene.attach(o);
    o.visible = false; this.incl = 0; this.cadre(); this.fond.capture(this.scene, this.cam); o.visible = true; this.voisins(d, true);
    const p0 = o.position.clone(), q0 = o.quaternion.clone(), p2 = d.repos = this.lieu(d, false), sens = p0.x > 1 ? -1 : 1, tire = d.face ? new T.Vector3(0, 1.4, 9) : new T.Vector3(0, 0.9, d.w * 1.02), axe = new T.Vector3(1, 0, 0), bascule = new T.Quaternion(), qa = new T.Quaternion(), q2 = new T.Quaternion(), pa = new T.Vector3();
    this.tmain = 0; this.rotX = this.rotY = this.vrX = this.vrY = 0;
    // un seul mouvement : le haut bascule, le livre glisse, puis il pivote en venant vers elle
    await this.anime(980, (_, k) => {
      const a = lisse(part(k, 0, 0.46)), b = lisse(part(k, 0.2, 1)), c = lisse(part(k, 0.24, 0.94)); pa.copy(p0).addScaledVector(tire, a); o.position.lerpVectors(pa, p2, b); o.position.x += Math.sin(b * Math.PI) * 2.4 * sens; o.position.y += Math.sin(b * Math.PI) * 1.1;
      bascule.setFromAxisAngle(axe, Math.sin(part(k, 0, 0.5) * Math.PI) * (d.face ? 0 : 0.13)); qa.copy(bascule).multiply(q0); q2.setFromEuler(new T.Euler(0, -0.16 * Math.sin(part(k, 0.62, 1) * Math.PI), 0)); o.quaternion.slerpQuaternions(qa, q2, c);
      const v = lisse(part(k, 0.14, 0.72)); this.fond.dose(v); if (v >= 1 && !this.cache) this.montrerRayons(false); this.ombre(o, part(k, 0.45, 1));
    });
    this.etat = 'main'; this.ev.etat?.('main', d.l); this.presse = false; if (this.suite) { this.suite = null; this.ouvrir(); } else setTimeout(() => this.etat === 'main' && this.main === o && this.feuilles(o), 260);
  }
  lieu(d, ouvert) { // où placer le livre pour qu'il remplisse bien l'écran
    const a = this.cam.aspect, tan = 2 * Math.tan(FOV * Math.PI / 360), etroit = a < 0.95; let lg, ht, x = 0;
    if (!ouvert) { lg = d.w / 0.64; ht = d.h / 0.62; } else if (etroit) { lg = d.w / 0.93; ht = d.h / 0.76; x = 0; } else { lg = d.w * 2 / 0.86; ht = d.h / 0.76; x = d.w / 2; }
    const dist = Math.max(lg / (tan * a), ht / tan); return new T.Vector3(x, this.y + ht * (ouvert ? 0.045 : 0.05), this.dist - dist);
  }
  tourne() { const o = this.main; if (o) o.rotation.set(this.rotX, this.rotY, 0); }
  async reposer() {
    if (this.etat === 'ouvert') await this.fermer(); if (this.etat !== 'main') return; this.etat = 'vole'; this.ev.etat?.('vole'); const o = this.main, d = o.userData; d.g0.updateWorldMatrix(true, false); this.montrerRayons(true);
    const fin = d.p0.clone().applyMatrix4(d.g0.matrixWorld), a = o.position.clone(), qa = o.quaternion.clone(), av = fin.clone().add(d.face ? new T.Vector3(0, 1.4, 9) : new T.Vector3(0, 0.5, d.w * 1.02)), pa = new T.Vector3(), sens = fin.x > 1 ? -1 : 1;
    await this.anime(860, (_, k) => { const b = lisse(part(k, 0, 0.72)), g = part(k, 0.52, 1), c = lisse(part(k, 0.04, 0.68)); pa.lerpVectors(av, fin, 1 - (1 - g) ** 3); o.position.lerpVectors(a, pa, b); o.position.x += Math.sin(b * Math.PI) * 1.8 * sens; o.quaternion.slerpQuaternions(qa, d.q0, c); this.fond.dose(1 - lisse(part(k, 0.12, 0.8))); this.ombre(o, 1 - part(k, 0, 0.45)); if (k > 0.6 && !d.serre) { d.serre = true; this.voisins(d, false); } });
    d.serre = false; navigator.vibrate?.(6); this.fond.dose(0); this.portee.visible = false; this.jeter(o); d.g0.attach(o); o.position.copy(d.p0); o.quaternion.copy(d.q0); this.main = null; this.presse = false; this.suite = null; this.etat = 'rayon'; this.ev.etat?.('rayon'); if (this.aRefaire) { this.aRefaire = false; this.construire(); } this.bouge(true);
  }
  papier(c) { return new T.MeshBasicMaterial({ map: P.enTexture(c), toneMapped: false }); }
  jeter(o) { const d = o.userData; if (!d.ajouts) return; for (const x of d.ajouts) { x.parent?.remove(x); x.traverse(q => { q.geometry?.dispose(); if (q.material && q.material !== this.blanc) { q.material.map?.dispose(); q.material.dispose(); } }); } d.ajouts = d.droite = d.cle = null; }
  // les pages sont peintes pendant qu'elle regarde la couverture : l'ouverture part ensuite sans attendre
  feuilles(o) {
    const d = o.userData, l = d.l, { w, h, e } = d, cle = JSON.stringify([l, this.theme.cle], (k, v) => k === 'tex' ? undefined : v); if (d.ajouts && d.cle === cle) return; this.jeter(o); d.cle = cle; const lg = w - 0.5, ht = h - 0.55, z = e / 2 - 0.15, N = 28, NF = 6;
    const carnet = P.pageCarnet(l, this.theme); d.zones = carnet.zones; d.toile = carnet.c; const droite = d.droite = new T.Mesh(new T.PlaneGeometry(lg, ht), this.papier(carnet.c)); droite.position.set(-0.12, 0, z); o.add(droite);
    const pli = new T.Mesh(new T.PlaneGeometry(lg, ht), new T.MeshBasicMaterial({ map: P.enTexture(this.gouttiere()), transparent: true, depthWrite: false })); pli.position.set(-0.12, 0, z + 0.012); o.add(pli);
    const garde = new T.Mesh(new T.PlaneGeometry(w - 0.1, h - 0.1), new T.MeshStandardMaterial({ color: P.melange(l.accent, '#fff3e2', 0.45), roughness: 0.9 })); garde.rotation.y = Math.PI; garde.position.set(w / 2, 0, -0.09); d.av.add(garde);
    this.blanc ??= new T.MeshBasicMaterial({ map: P.enTexture(this.pageImprimee()), toneMapped: false, vertexColors: true, side: T.DoubleSide });
    const mt = this.papier(P.pageTitre(l)), mf = this.papier(P.pageFiche(l)); mf.map.wrapS = T.RepeatWrapping; mf.map.repeat.x = -1; mf.side = T.BackSide; mt.vertexColors = mf.vertexColors = true; const F = [], pile = new T.Group(); pile.position.set(-w / 2 + 0.13, 0, z + 0.02);
    for (let n = 0; n < NF; n++) { const g = new T.PlaneGeometry(lg, ht, N, 1); g.setAttribute('color', new T.BufferAttribute(new Float32Array((N + 1) * 6).fill(1), 3)); if (n === 0) { mt.side = T.FrontSide; pile.add(new T.Mesh(g, mt)); const dos = this.blanc.clone(); dos.side = T.BackSide; const q = new T.Mesh(g, dos); q.material.map = this.blanc.map.clone(); pile.add(q); } else if (n === NF - 1) { const av = this.blanc.clone(); av.side = T.FrontSide; av.map = this.blanc.map.clone(); pile.add(new T.Mesh(g, av), new T.Mesh(g, mf)); } else pile.add(new T.Mesh(g, this.blanc)); F.push(g); }
    o.add(pile); d.ajouts = [droite, pli, pile, garde]; d.garde = garde; d.pile = pile; d.pli = pli;
    // chaque feuille traîne derrière son bord relié, puis retombe : k va de 0 (à droite) à 1 (à gauche)
    // une fois à gauche, elles restent au-dessus de la garde : sinon celle-ci mord sur le texte près de la reliure
    d.plie = k => { F.forEach((g, n) => { const kn = part(k, n * 0.085, 0.575 + n * 0.085), pos = g.attributes.position, tons = g.attributes.color, air = Math.sin(kn * Math.PI); let x = 0, zz = 0; for (let i = 0; i <= N; i++) { const u = i / N, a = Math.PI * 0.995 * lisse(borne(kn * 1.42 - 0.42 * Math.pow(u, 0.8), 0, 1)); if (i) { x += Math.cos(a) * lg / N; zz += Math.sin(a) * lg / N; } const ton = 1 - 0.36 * air * Math.pow(Math.sin(a), 1.4) - 0.12 * air * (1 - u), et = mix((NF - n) * 0.014, 0.24 + n * 0.014, kn); for (const j of [0, 1]) { const q = i + j * (N + 1); pos.setX(q, x); pos.setZ(q, Math.max(zz, 0) + et); tons.setXYZ(q, ton, ton * 0.995, ton * (1 - 0.03 * air)); } } pos.needsUpdate = tons.needsUpdate = true; g.boundingSphere ??= new T.Sphere(new T.Vector3(), 60); }); };
    d.plie(0); d.av.rotation.y = 0; pile.visible = droite.visible = pli.visible = garde.visible = false; o.traverse(q => { const m = q.material; if (m?.map?.image) this.r.initTexture(m.map); });
  }
  gouttiere() { const [c, x] = P.toile(256, 8), g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(60,34,18,.5)'); g.addColorStop(0.06, 'rgba(70,42,22,.24)'); g.addColorStop(0.2, 'rgba(80,50,30,.06)'); g.addColorStop(0.45, 'rgba(80,50,30,0)'); g.addColorStop(1, 'rgba(80,50,30,.05)'); x.fillStyle = g; x.fillRect(0, 0, 256, 8); return c; }
  pageImprimee() { const [c, x] = P.toile(512, 760), h = P.hasard('page'); x.fillStyle = '#fbf3e2'; x.fillRect(0, 0, 512, 760); x.fillStyle = 'rgba(66,46,34,.5)'; for (let y = 82; y < 690; y += 15) { let a = 62; const f = h() < 0.16 ? 180 + h() * 160 : 450; if (h() < 0.14) a += 22; while (a < f) { const m = 12 + h() * 38; x.fillRect(a, y, Math.min(m, f - a), 3.2); a += m + 6; } } return c; }
  async ouvrir() {
    if (this.etat !== 'main') return; this.etat = 'vole'; const o = this.main, d = o.userData, l = d.l; this.feuilles(o); d.pile.visible = d.droite.visible = d.pli.visible = d.garde.visible = true; this.ev.etat?.('vole', l); navigator.vibrate?.(6);
    const p0 = o.position.clone(), q0 = o.quaternion.clone(), p1 = this.lieu(d, true), recul = p0.clone().lerp(p1, 0.35), qi = new T.Quaternion(), qp = new T.Quaternion().setFromEuler(new T.Euler(-0.34, 0, 0.012)), m = new T.Vector3(), etroit = this.cam.aspect < 0.95; recul.z = p0.z - (etroit ? 21 : 8); recul.x = d.w / 2 * 0.92; recul.y -= 0.6;
    if (!this.reduit) this.poussiere.souffle(o, d, this.theme.soleil);
    // on recule pour voir le livre s'ouvrir en grand, puis on plonge vers sa page
    await this.anime(1450, (_, k) => {
      const a = lisse(part(k, 0, 0.5)), b = lisse(part(k, 0.4, 1)); m.lerpVectors(p0, recul, a); o.position.lerpVectors(m, p1, b); o.quaternion.slerpQuaternions(q0, qp, lisse(part(k, 0, 0.45))); o.quaternion.slerp(qi, lisse(part(k, 0.45, 0.98)));
      d.av.rotation.y = -Math.PI * 1.004 * lisse(part(k, 0.02, 0.5)); d.plie(part(k, 0.2, 0.94)); d.dx = -d.w / 2 * a; d.large = d.w * (1 + a); this.ombre(o, 1);
    });
    this.etat = 'ouvert'; this.presse = false; this.ev.etat?.('ouvert', l, 'page'); if (this.suite) { const e = this.suite; this.suite = null; this.clic(e); }
  }
  async montrer(cote) { // sur téléphone : glisser de la fiche à la page
    if (this.etat !== 'ouvert') return; const o = this.main, d = o.userData, p = this.lieu(d, true); if (this.cam.aspect < 0.95) p.x = cote === 'fiche' ? d.w : 0; const a = o.position.clone(); d.cote = cote; this.ev.etat?.('ouvert', d.l, cote); await this.anime(460, (_, k) => { const b = lisse(k); o.position.lerpVectors(a, p, b); o.position.z -= Math.sin(b * Math.PI) * 5; this.ombre(o, 1); });
  }
  async fermer() {
    if (this.etat !== 'ouvert') return; this.etat = 'vole'; const o = this.main, d = o.userData, a = o.position.clone(), b = this.lieu(d, false); this.ev.etat?.('vole', d.l);
    await this.anime(880, (_, k) => { const b2 = lisse(k); o.position.lerpVectors(a, b, b2); o.position.z -= Math.sin(b2 * Math.PI) * 9; o.position.x += Math.sin(b2 * Math.PI) * d.w * 0.3; o.rotation.set(-0.2 * Math.sin(b2 * Math.PI), 0, 0); d.plie(1 - part(k, 0, 0.72)); d.av.rotation.y = -Math.PI * 1.004 * (1 - lisse(part(k, 0.36, 0.98))); d.dx = -d.w / 2 * (1 - b2); d.large = d.w * (2 - b2); this.ombre(o, 1); });
    d.av.rotation.y = 0; d.dx = 0; d.large = d.w; d.pile.visible = d.droite.visible = d.pli.visible = d.garde.visible = false; d.cote = null; this.rotX = this.rotY = this.vrX = this.vrY = 0; this.tmain = 2; this.etat = 'main'; this.ev.etat?.('main', d.l);
  }
  repeindre() { const d = this.main?.userData; if (!d?.droite || this.etat !== 'ouvert') return; const c = P.pageCarnet(d.l, this.theme); d.zones = c.zones; d.toile = c.c; d.cle = null; const m = d.droite.material; m.map.dispose(); m.map = P.enTexture(c.c); m.needsUpdate = true; this.bouge(); }
  async aller(id) { const o = this.livres.find(b => b.userData.l.id === id); if (!o) return; if (this.etat !== 'rayon') await this.reposer(); this.vy = 0; const a = this.y, b = borne(-o.userData.rayon * PAS + 11, this.yBas, this.yHaut); if (Math.abs(a - b) > 1) await this.anime(Math.min(900, 300 + Math.abs(a - b) * 6), k => { this.y = mix(a, b, k); }); return this.prendre(o); }

  // ---- doigts
  touche(e, objets) { const r = this.rayon ??= new T.Raycaster(), v = new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); r.setFromCamera(v, this.cam); return r.intersectObjects(objets, true)[0]; }
  gestes() {
    const c = this.canvas; let p = null;
    c.addEventListener('pointerdown', e => { if (p) return; c.setPointerCapture(e.pointerId); p = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), lt: performance.now(), n: 0 }; this.doigt = true; const file = Math.abs(this.vy) > 25; this.vy = 0; if (this.etat === 'rayon' && !file) this.effleure(this.sous(e)); });
    c.addEventListener('pointermove', e => {
      if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.lx, dy = e.clientY - p.ly, t = performance.now(), k = this.hVue / innerHeight; p.lx = e.clientX; p.ly = e.clientY; p.n = Math.max(p.n, Math.hypot(e.clientX - p.x, e.clientY - p.y));
      if (this.etat === 'rayon') { let d = dy * k; if (this.y > this.yHaut || this.y < this.yBas) d *= 0.35; this.y += d; const v = dy * k / Math.max(0.004, (t - p.lt) / 1000); this.vy = mix(this.vy, v, 0.5); this.tBouge = t; if (p.n > 9) this.effleure(null); this.bouge(); }
      else if (this.etat === 'main') { this.rotY = borne(this.rotY + dx * 0.009, -2.6, 2.6); this.rotX = borne(this.rotX + dy * 0.004, -0.6, 0.6); this.vrY = dx * 0.25; this.vrX = dy * 0.1; this.tmain = Math.max(1.5, Math.min(this.tmain, 4)); this.bouge(true); }
      p.lt = t;
    });
    const fin = e => {
      if (!p || e.pointerId !== p.id) return; const q = p; p = null; this.doigt = false; if (e.type === 'pointercancel' || q.n >= 9) this.effleure(null); if (performance.now() - q.lt > 90) this.vy = 0; this.vy = borne(this.vy, -260, 260); this.bouge(); const dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (e.type === 'pointercancel') return;
      if (q.n < 9) { this.tape = performance.now(); return; } if (this.etat === 'ouvert' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { const f = this.main.userData.cote === 'fiche'; dx > 0 ? (f ? 0 : this.montrer('fiche')) : (f ? this.montrer('page') : 0); }
      else if (this.etat !== 'rayon' && dy > 130 && Math.abs(dy) > Math.abs(dx) * 1.6) this.reposer();
    };
    // On agit au « click », pas avant : sinon la fin du toucher tombe sur le panneau qui vient de s'ouvrir, et le referme.
    c.addEventListener('click', e => { if (performance.now() - (this.tape || -1e9) < 700) { this.tape = 0; this.clic(e); } });
    c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('wheel', e => { if (this.etat === 'rayon') { this.vy = borne(this.vy - e.deltaY * 0.9, -260, 260); this.bouge(); } }, { passive: true });
  }
  sous(e) { const i = this.touche(e, this.livres); let o = i?.object; while (o && !o.userData.l) o = o.parent; return o; }
  clic(e) {
    if (this.etat === 'vole') { if (this.main && !this.cloture) { this.suite = e; this.presse = true; } return; } // un toucher pendant le geste l'accélère, il n'est jamais perdu
    if (this.etat === 'rayon') { const o = this.sous(e); o ? this.prendre(o) : this.effleure(null); }
    else if (this.etat === 'main') { this.touche(e, [this.main]) ? this.ouvrir() : this.reposer(); }
    else if (this.etat === 'ouvert') { const d = this.main.userData, i = this.touche(e, [d.droite]); if (i) { const x = i.uv.x * d.toile.width, y = (1 - i.uv.y) * d.toile.height, z = d.zones.find(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1); if (z) this.ev.zone?.(z, d.l); } else if (!this.touche(e, [this.main])) this.reposer(); }
  }
}
