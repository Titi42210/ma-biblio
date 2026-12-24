// La bibliothèque en 3D : le meuble, les livres et le geste. Unités : centimètres.
import * as T from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import * as P from './textures.js';
import { objet } from './objets.js';

const HI = 25.4, EP = 1.7, PAS = HI + EP, PROF = 17, FOV = 28;
const doux = k => k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, sortie = k => 1 - (1 - k) ** 3;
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
    this.voile = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); this.voile.position.z = 9; this.voile.visible = false; this.scene.add(this.voile);
    this.cote = P.champs(); this.charge = new T.TextureLoader(); this.y = 0; this.vy = 0; this.rotX = this.rotY = 0;
    this.gestes(); addEventListener('resize', () => this.taille()); this.boucle = this.boucle.bind(this);
  }
  // ---- moteur : on ne dessine que lorsqu'il se passe quelque chose
  bouge(ombres) { if (ombres) this.r.shadowMap.needsUpdate = true; if (!this.prevu) { this.prevu = true; requestAnimationFrame(this.boucle); } }
  boucle(t) {
    this.prevu = false; const dt = Math.min(0.05, (t - (this.t0 || t)) / 1000 || 0.016); this.t0 = t; let vif = false;
    for (const w of this.tweens) { w.d ??= t; const k = borne((t - w.d) / w.ms, 0, 1); w.f(w.e(k), k); if (k >= 1) { this.tweens.delete(w); w.ok(); } vif = true; if (k >= 1 || (this.pair = !this.pair)) this.r.shadowMap.needsUpdate = true; }
    if (this.etat === 'rayon' && !this.doigt && Math.abs(this.vy) > 0.4) { this.y += this.vy * dt; this.vy *= Math.exp(-dt * 3.2); vif = true; }
    if (this.etat === 'rayon' && !this.doigt) { const b = borne(this.y, this.yBas, this.yHaut); if (Math.abs(b - this.y) > 0.02) { this.y = mix(this.y, b, 1 - Math.exp(-dt * 11)); this.vy *= 0.7; vif = true; } }
    if (this.etat === 'main' && !this.doigt && (Math.abs(this.rotX) + Math.abs(this.rotY) > 0.002)) { const k = Math.exp(-dt * 6); this.rotX *= k; this.rotY *= k; this.tourne(); vif = true; }
    this.cadre(); this.r.render(this.scene, this.cam); if (vif) this.bouge(); else this.t0 = 0;
  }
  anime(ms, f, e = doux) { return new Promise(ok => { this.tweens.add({ ms: this.reduit ? 1 : ms, f, e, ok }); this.bouge(); }); }
  cadre() {
    this.cam.position.set(0, this.y, this.dist); if (this.derniereY !== undefined && Math.abs(this.derniereY - this.y) > 8) { this.derniereY = undefined; }
    if (this.derniereY === undefined) { this.derniereY = this.y; const [a, b, c] = this.theme.direction; this.soleil.position.set(a, this.y + b, c); this.soleil.target.position.set(0, this.y, -6); this.r.shadowMap.needsUpdate = true; }
    this.voile.position.y = this.y; for (const g of this.groupes || []) g.visible = Math.abs(g.position.y + 12 - this.y) < this.hVue / 2 + 22;
  }
  taille() {
    if (document.querySelector('dialog[open]')) { this.aTailler = true; return; } this.aTailler = false; // le clavier du téléphone ne doit pas refaire l'étagère
    const l = innerWidth, h = innerHeight, a = l / h; this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(l, h, false); this.cam.aspect = a;
    const W = a > 0.8 ? 62 : 25.4, vue = Math.max(W + 3.4, 60 * a); this.dist = vue / (2 * Math.tan(FOV * Math.PI / 360) * a); this.hVue = vue / a; this.lVue = vue; this.cam.updateProjectionMatrix();
    const d = this.hVue / 2 + 14, s = this.soleil.shadow.camera; Object.assign(s, { left: -W / 2 - 12, right: W / 2 + 12, top: d, bottom: -d, near: 5, far: 190 }); s.updateProjectionMatrix();
    if (W !== this.W && this.theme) { this.W = W; if (this.etat === 'rayon') this.construire(); else this.aRefaire = true; } else { this.W = W; this.bornes(); } this.bouge(true);
  }
  bornes() { if (!this.n) return; this.yHaut = HI + 12.5 - this.hVue / 2; this.yBas = Math.min(this.yHaut, -(this.n - 1) * PAS - 13 + this.hVue / 2); }

  // ---- décor
  async decor(theme) {
    this.theme = theme; const t = theme, img = n => this.charge.loadAsync(`matieres/${t.cle}_${n}.webp`), [bo, fo] = await Promise.all([img('bois'), img('fond')]); if (this.theme !== t) return;
    this.ciel.color.set(t.ciel); this.ciel.groundColor.set(t.sol); this.ciel.intensity = t.ambiance; this.soleil.color.set(t.soleil); this.soleil.intensity = t.force; this.scene.environmentIntensity = t.env; this.voile.material.color.set(t.voile); this.derniereY = undefined;
    for (const x of [bo, fo]) { x.colorSpace = T.SRGBColorSpace; x.wrapS = x.wrapT = T.MirroredRepeatWrapping; x.anisotropy = 8; } this.matBois?.map.dispose(); this.matFond?.map.dispose();
    this.matBois = new T.MeshStandardMaterial({ map: bo, bumpMap: bo, bumpScale: 0.6, roughness: t.brillance }); const s = bo.clone(); s.rotation = Math.PI / 2; this.matMontant = new T.MeshStandardMaterial({ map: s, bumpMap: s, bumpScale: 0.6, roughness: t.brillance });
    this.matFond = new T.MeshStandardMaterial({ map: fo, bumpMap: fo, bumpScale: 0.8, roughness: 0.95 }); this.matOr = new T.MeshStandardMaterial({ color: t.or, metalness: 0.85, roughness: 0.32 });
    this.scene.background = new T.Color(t.ombreTitre); if (this.W) this.construire(); else this.taille();
  }
  // moulure : un profil (profondeur, hauteur) étiré sur toute la longueur
  moulure(points, lg, m, vertical) {
    const c = new T.CatmullRomCurve3(points.map(([a, b]) => new T.Vector3(a, b, 0)), false, 'catmullrom', 0.35).getPoints(points.length * 5), n = c.length, pos = [], uv = [], idx = []; let d = 0; const r = Math.abs(Math.sin(lg * 7 + points[0][1]));
    for (let i = 0; i < n; i++) { if (i) d += c[i].distanceTo(c[i - 1]); for (const k of [-0.5, 0.5]) { vertical ? pos.push(c[i].y, k * lg, c[i].x) : pos.push(k * lg, c[i].y, c[i].x); vertical ? uv.push(d / 22 + r, k * lg / 44) : uv.push(k * lg / 44 + r, d / 22 + r); } }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; vertical ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const o = new T.Mesh(g, m.clone()); o.material.side = T.DoubleSide; o.castShadow = o.receiveShadow = true; return o;
  }
  // boîte dont le bois garde la même échelle partout
  planche(l, h, p, m, x, y, z) {
    const g = new T.BoxGeometry(l, h, p), u = g.attributes.uv, n = g.attributes.normal, q = g.attributes.position, d = Math.abs(x * 0.37 + y * 0.113) % 1;
    for (let i = 0; i < u.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); const a = nx > 0.5 ? q.getZ(i) : q.getX(i), b = ny > 0.5 ? q.getZ(i) : q.getY(i); m === this.matMontant ? u.setXY(i, a / 22 + d, b / 44 + d) : u.setXY(i, a / 44 + d, b / 22 + d); }
    const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
  }
  vider(g) { g.traverse(o => { if (o.geometry && o.geometry !== this.voile.geometry) o.geometry.dispose(); }); g.clear(); }
  poser(livres) { this.source = livres; if (this.theme && this.W) this.construire(); }
  ranger() {
    const S = [], tri = (a, b) => (b.lu || '').localeCompare(a.lu || '') || b.id.localeCompare(a.id), reste = [...this.source].sort(tri);
    const vedette = reste.find(l => l.statut === 'cours') || reste.find(l => l.statut !== 'envie'); if (vedette) reste.splice(reste.indexOf(vedette), 1);
    S.push({ nom: vedette?.statut === 'cours' ? 'En ce moment' : 'Ma dernière lecture', vedette, livres: [] });
    const pile = { nom: 'Ma pile à lire', livres: reste.filter(l => l.statut === 'envie').sort((p, q) => (p.rang || 0) - (q.rang || 0)), vide: true }; if (pile.livres.length) S.push(pile);
    const lus = reste.filter(l => l.statut !== 'envie'), ans = [...new Set(lus.map(l => (l.lu || '').slice(0, 4)))].sort().reverse();
    for (const a of ans) { const q = lus.filter(l => (l.lu || '').slice(0, 4) === a), tot = q.length + (vedette?.lu?.slice(0, 4) === a && vedette.statut !== 'cours' ? 1 : 0); S.push({ nom: a ? `${a} · ${tot} livre${tot > 1 ? 's' : ''}` : 'Déjà lus', livres: q }); }
    if (!pile.livres.length) S.push(pile);
    const R = [];
    for (const s of S) { let r = { nom: s.nom, vedette: s.vedette, vide: s.vide && !s.livres.length, items: [] }, x = 0; R.push(r); for (const l of s.livres) { const e = l.ep + 0.09; if (x + e > this.W - 1.2) { r.plein = x; R.push(r = { items: [] }); x = 0; } r.items.push({ l, x }); x += e; r.plein = x; } }
    return R;
  }
  construire() {
    this.vider(this.meuble); this.vider(this.rayons); this.livres = []; this.groupes = []; const W = this.W, t = this.theme, R = this.ranger(), n = this.n = R.length; this.bornes(); if (!this.pret) { this.y = this.yHaut; this.pret = true; } else this.y = borne(this.y, this.yBas, this.yHaut);
    const bas = -(n - 1) * PAS, mid = (HI + bas) / 2, ht = HI - bas, M = this.meuble;
    const LM = 420, HM = ht + 260, fg = (l, h) => { const g = new T.PlaneGeometry(l, h), u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / t.echelle + 0.5, q.getY(i) / t.echelle); return g; };
    const mur = new T.Mesh(fg(LM, HM), this.matFond.clone()); mur.material.color.setScalar(0.55); mur.position.set(0, mid, -PROF - 1); mur.receiveShadow = true; M.add(mur);
    const dos = new T.Mesh(fg(W + 2, ht + 2), this.matFond); dos.position.set(0, mid, -PROF + 0.8); dos.receiveShadow = false; M.add(dos);
    const CAN = [[-2, -1.05], [0.1, -1.05], [0.42, -0.95], [0.42, -0.72], [0.12, -0.6], [0.12, -0.5], [0.34, -0.36], [0.1, -0.2], [0.34, 0], [0.1, 0.2], [0.34, 0.36], [0.12, 0.5], [0.12, 0.6], [0.42, 0.72], [0.42, 0.95], [0.1, 1.05], [-2, 1.05]];
    for (const s of [-1, 1]) { const q = this.planche(1.7, ht + EP * 2, PROF - 0.6, this.matMontant, s * (W / 2 + 0.85), mid, -PROF / 2 - 0.3); q.receiveShadow = false; M.add(q); const p = this.moulure(CAN, ht + EP * 2, this.matMontant, true); p.position.set(s * (W / 2 + 1), mid, 0); M.add(p); }
    const NEZ = [[-1.5, 0.85], [0, 0.85], [0.28, 0.74], [0.36, 0.5], [0.22, 0.3], [0.04, 0.24], [0.02, 0], [0.1, -0.25], [-0.05, -0.55], [-0.22, -0.7], [-0.25, -0.85], [-1.5, -0.85]];
    for (let i = 0; i <= n; i++) { const y = i ? -(i - 1) * PAS - EP / 2 : HI + EP / 2; M.add(this.planche(W, EP, PROF - 1.4, this.matBois, 0, y, -PROF / 2 - 0.6)); const z = this.moulure(NEZ, W, this.matBois); z.position.set(0, y, -0.1); M.add(z); const f = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, W, 8), this.matOr); f.rotation.z = Math.PI / 2; f.position.set(0, y + 0.12, 0); M.add(f); }
    // corniche moulurée, frise et socle
    const COR = [[-4, 4.4], [2.6, 4.4], [3, 4.1], [3, 3.5], [2.5, 3.2], [2.3, 2.7], [1.6, 2.1], [1.2, 1.7], [1.1, 1.2], [0.6, 1], [0.5, 0.4], [0.2, 0], [-4, 0]], BAS = [[-2, 1.6], [1.1, 1.6], [1.5, 1.3], [1.4, 0.9], [0.9, 0.7], [0.8, 0.3], [0.3, 0], [-2, 0]], yc = HI + EP;
    const m1 = this.moulure(BAS, W + 6, this.matBois), m2 = this.moulure(COR, W + 9, this.matBois), m3 = this.moulure(BAS, W + 6, this.matBois); m1.position.set(0, yc, 0); m2.position.set(0, yc + 7, 0); m3.position.set(0, bas - EP - 1.6, 0); M.add(m1, m2, m3, this.planche(W + 4.4, 7, PROF, this.matBois, 0, yc + 4.6, -PROF / 2 + 0.3), this.planche(W + 5, 9, PROF + 0.8, this.matBois, 0, bas - EP - 6, -PROF / 2 + 0.4));
    for (const y of [yc + 1.75, yc + 6.9]) { const f = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, W + 5.4, 10), this.matOr); f.rotation.z = Math.PI / 2; f.position.set(0, y, 0.42); M.add(f); }
    const e = P.enseigne(this.nom || 'Ma bibliothèque', t), le = Math.min(W + 1.5, 32), en = new T.Mesh(new T.PlaneGeometry(le, le / 6), new T.MeshStandardMaterial({ map: e, transparent: true, roughness: 0.35, metalness: 0.15 })); en.position.set(0, yc + 4.35, 0.36); M.add(en);
    let io = 0; this.matOmbre?.dispose(); this.matOmbre = this.degrade(t.ombre); this.matCote ??= this.degrade('0,0,0', true); this.matSous ??= this.degrade('0,0,0');
    R.forEach((r, i) => {
      const y = -i * PAS, g = new T.Group(); g.position.y = y; this.rayons.add(g); this.groupes.push(g);
      const ombre = new T.Mesh(new T.PlaneGeometry(W, HI), this.matOmbre); ombre.position.set(0, HI / 2, -PROF + 0.95); g.add(ombre); for (const c of [-1, 1]) { const a = new T.Mesh(new T.PlaneGeometry(9, HI), this.matCote); a.position.set(c * (W / 2 - 4.5), HI / 2, -PROF + 1); a.scale.x = c; a.material.side = T.DoubleSide; const b = new T.Mesh(new T.PlaneGeometry(PROF - 1, HI), this.matCote); b.rotation.y = -c * Math.PI / 2; b.position.set(c * (W / 2 - 0.03), HI / 2, -PROF / 2 - 0.5); g.add(a, b); }
      if (r.nom) { const p = P.plaque(r.nom, t), h = 1.62, o = new T.Mesh(new T.PlaneGeometry(h * p.r, h), new T.MeshStandardMaterial({ map: p.t, transparent: true, roughness: 0.35, metalness: t.ui.mode === 'dark' ? 0.35 : 0 })); o.position.set(-W / 2 + 0.8 + h * p.r / 2, -EP / 2 - 0.08, 0.44); g.add(o); }
      if (r.vedette) { const l = r.vedette, o = this.livre(l), u = W > 40 ? -9 : -3.4; o.position.set(u, o.userData.h / 2 * Math.cos(0.1) + 0.05, -8.2); o.rotation.set(-0.12, 0.2, 0); this.ajoute(o, g, i, true); this.pose(t.objets[0], g, u + 12.6 > W / 2 - 3.5 ? W / 2 - 4.4 : u + 13, t, -7); if (W > 40) { this.pose(t.objets[1], g, 20, t, -8); this.pose(t.objets[2], g, -24, t, -8); } return; }
      if (r.vide) { this.pose(t.objets[0], g, W / 2 - 5.6, t, -6); const c = this.mot('Une place pour\ntes prochaines envies', t); c.position.set(-W * 0.12, 15.5, -PROF + 1.3); g.add(c); return; }
      r.items.forEach(({ l, x }, k) => {
        const o = this.livre(l), d = o.userData, der = k === r.items.length - 1 && k > 1 && W - r.plein > 5.2, h = P.hasard(l.id); let px = -W / 2 + 0.5 + x + l.ep / 2, rz = 0, py = d.h / 2 + 0.02;
        if (der) { rz = 0.15; px += d.h / 2 * Math.sin(rz) + 0.25; py = d.h / 2 * Math.cos(rz) + l.ep / 2 * Math.sin(rz); }
        o.position.set(px, py, -1.3 - h() * 0.9 - l.w / 2); o.rotation.set(0, Math.PI / 2, 0); if (rz) { o.rotation.order = 'ZYX'; o.rotation.z = rz; } this.ajoute(o, g, i);
      });
      const libre = W - r.plein; if (libre > 13) { this.pose(t.objets[(io++ + 2) % 5], g, W / 2 - 5.6, t, -7.5); if (libre > 34) this.pose(t.objets[(io++ + 2) % 5], g, W / 2 - 20, t, -8); }
    });
    this.derniereY = undefined; this.bouge(true);
  }
  degrade(o, cote) { const [c, x] = P.toile(128, 128), g = cote ? x.createLinearGradient(0, 0, 128, 0) : x.createLinearGradient(0, 0, 0, 128); if (cote) { g.addColorStop(0, `rgba(${o},0)`); g.addColorStop(0.6, `rgba(${o},.1)`); g.addColorStop(1, `rgba(${o},.45)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.MeshBasicMaterial({ map: P.enTexture(c), transparent: true, depthWrite: false }); } g.addColorStop(0, `rgba(${o},.75)`); g.addColorStop(0.4, `rgba(${o},.22)`); g.addColorStop(0.85, `rgba(${o},.12)`); g.addColorStop(1, `rgba(${o},.5)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.MeshBasicMaterial({ map: P.enTexture(c), transparent: true, depthWrite: false }); }
  mot(texte, t) { const [c, x] = P.toile(1024, 300); x.font = '600 92px Caveat'; x.textAlign = 'center'; x.shadowColor = 'rgba(20,8,4,.9)'; x.shadowBlur = 26; x.fillStyle = '#fff3d6'; texte.split('\n').forEach((s, i) => x.fillText(s, 512, 110 + i * 100)); return new T.Mesh(new T.PlaneGeometry(15.6, 4.6), new T.MeshBasicMaterial({ map: P.enTexture(c), transparent: true })); }
  pose(nom, g, x, t, z) { const o = new T.Group(); o.position.set(x, 0, z); g.add(o); objet(nom, o, () => { const m = this.W / 2 - o.userData.l / 2 - 0.4; o.position.x = borne(x, -m, m); this.bouge(true); }); }

  // ---- un livre : deux plats, un dos arrondi, le bloc de pages
  livre(l) {
    const g = new T.Group(), { w, h, ep: e } = l, cart = 0.16; if (!l.tex) { l.tex = P.tranche(l, e); if (l.dos) this.charge.loadAsync(l.dos).then(t => { P.tranche(l, e, t.image, l.tex); this.bouge(); }).catch(() => { }); }
    const uni = new T.MeshStandardMaterial({ color: l.fond, roughness: 0.55 }), dos = new T.MeshStandardMaterial({ map: l.tex, roughness: 0.5 }), pages = new T.MeshStandardMaterial({ map: this.cote, roughness: 0.95 });
    const bloc = new T.Mesh(new T.BoxGeometry(w - 0.45, h - 0.5, e - cart * 2), pages); bloc.position.x = -0.12;
    const arr = new T.Mesh(new T.BoxGeometry(w, h, cart), uni); arr.position.z = -e / 2 + cart / 2;
    const av = new T.Group(); av.position.set(-w / 2, 0, e / 2 - cart / 2); const plat = new T.Mesh(new T.BoxGeometry(w, h, cart), uni); plat.position.x = w / 2; av.add(plat);
    const gt = new T.PlaneGeometry(e, h, 10, 1), p = gt.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (e / 2); p.setZ(i, 0.34 * (1 - u * u)); } gt.computeVertexNormals(); const tr = new T.Mesh(gt, dos); tr.rotation.y = -Math.PI / 2; tr.position.x = -w / 2;
    for (const o of [bloc, arr, plat, tr]) o.castShadow = o.receiveShadow = true; g.add(bloc, arr, av, tr); g.userData = { l, w, h, e, av, bloc, tr }; return g;
  }
  ajoute(o, g, i, face) { g.add(o); o.userData.rayon = i; o.userData.face = face; this.livres.push(o); if (face) this.habille(o); }
  // les images ne sont chargées qu'au moment où l'on voit la couverture
  habille(o) {
    const d = o.userData, l = d.l; if (d.habille) return d.habille; const m = new T.MeshStandardMaterial({ color: l.fond, roughness: 0.42 }), p = new T.Mesh(new T.PlaneGeometry(d.w, d.h), m); p.position.set(d.w / 2, 0, 0.085); p.receiveShadow = true; d.av.add(p);
    const pret = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; this.bouge(); };
    return d.habille = l.image ? this.charge.loadAsync(l.image).then(pret).catch(() => pret(P.enTexture(P.couvertureDessinee(l)))) : Promise.resolve(pret(P.enTexture(P.couvertureDessinee(l))));
  }

  // ---- le geste
  async prendre(o) {
    if (this.etat !== 'rayon') return; this.etat = 'vole'; this.vy = 0; const d = o.userData; this.main = o; this.habille(o); this.ev.etat?.('vole', d.l);
    d.p0 = o.position.clone(); d.q0 = o.quaternion.clone(); d.g0 = o.parent; this.scene.attach(o); const p0 = o.position.clone(), q0 = o.quaternion.clone(), v = this.voile; v.visible = true;
    const p1 = d.face ? p0.clone().add(new T.Vector3(0, 1.2, 9)) : p0.clone().add(new T.Vector3(0, 0.8, d.w * 0.9)), q1 = new T.Quaternion().setFromEuler(d.face ? new T.Euler(0, 0, 0) : new T.Euler(0.05, Math.PI / 2 - 0.16, 0));
    await this.anime(230, k => { o.position.lerpVectors(p0, p1, k); o.quaternion.slerpQuaternions(q0, q1, k); }, sortie);
    const p2 = this.lieu(d, false), q2 = new T.Quaternion(); d.repos = p2;
    await this.anime(560, k => { o.position.lerpVectors(p1, p2, k); o.position.x += Math.sin(k * Math.PI) * 2.2; o.quaternion.slerpQuaternions(q1, q2, k); v.material.opacity = k * this.theme.voileFort; });
    this.etat = 'main'; this.rotX = this.rotY = 0; this.ev.etat?.('main', d.l);
  }
  lieu(d, ouvert) { // où placer le livre pour qu'il remplisse bien l'écran
    const a = this.cam.aspect, tan = 2 * Math.tan(FOV * Math.PI / 360), etroit = a < 0.95; let lg, ht, x = 0;
    if (!ouvert) { lg = d.w / 0.64; ht = d.h / 0.62; } else if (etroit) { lg = d.w / 0.93; ht = d.h / 0.76; x = 0; } else { lg = d.w * 2 / 0.86; ht = d.h / 0.76; x = d.w / 2; }
    const dist = Math.max(lg / (tan * a), ht / tan); return new T.Vector3(x, this.y + ht * (ouvert ? 0.045 : 0.05), this.dist - dist);
  }
  tourne() { const o = this.main; if (o) o.rotation.set(this.rotX, this.rotY, 0); }
  async reposer() {
    if (this.etat === 'ouvert') await this.fermer(); if (this.etat !== 'main') return; this.etat = 'vole'; this.ev.etat?.('vole'); const o = this.main, d = o.userData, v = this.voile; d.g0.updateWorldMatrix(true, false);
    const fin = d.p0.clone().applyMatrix4(d.g0.matrixWorld), a = o.position.clone(), qa = o.quaternion.clone(), av = d.face ? fin.clone().add(new T.Vector3(0, 1.2, 9)) : fin.clone().add(new T.Vector3(0, 0.6, d.w * 0.9)), qv = d.q0.clone();
    await this.anime(480, k => { o.position.lerpVectors(a, av, k); o.quaternion.slerpQuaternions(qa, qv, k); v.material.opacity = (1 - k) * this.theme.voileFort; });
    await this.anime(240, k => o.position.lerpVectors(av, fin, k), sortie); v.visible = false; d.g0.attach(o); o.position.copy(d.p0); o.quaternion.copy(d.q0); this.main = null; this.etat = 'rayon'; this.ev.etat?.('rayon'); if (this.aRefaire) { this.aRefaire = false; this.construire(); } this.bouge(true);
  }
  papier(c) { return new T.MeshBasicMaterial({ map: P.enTexture(c), toneMapped: false }); }
  async ouvrir() {
    if (this.etat !== 'main') return; this.etat = 'vole'; const o = this.main, d = o.userData, l = d.l, { w, h, e } = d; this.rotX = this.rotY = 0; const lg = w - 0.5, ht = h - 0.55, z = e / 2 - 0.15;
    const carnet = P.pageCarnet(l, this.theme); d.zones = carnet.zones; d.toile = carnet.c;
    const droite = d.droite = new T.Mesh(new T.PlaneGeometry(lg, ht), this.papier(carnet.c)); droite.position.set(-0.12, 0, z); droite.receiveShadow = true;
    const garde = new T.Mesh(new T.PlaneGeometry(w - 0.1, h - 0.1), new T.MeshStandardMaterial({ color: P.melange(l.accent, '#fff3e2', 0.45), roughness: 0.9 })); garde.rotation.y = Math.PI; garde.position.set(w / 2, 0, -0.09); d.av.add(garde);
    // une vraie feuille souple, recalculée pendant qu'elle tourne
    const N = 24, geo = new T.PlaneGeometry(lg, ht, N, 1), tons = new T.BufferAttribute(new Float32Array((N + 1) * 6), 3); geo.setAttribute('color', tons); const f1 = new T.Mesh(geo, this.papier(P.pageTitre(l))), m2 = this.papier(P.pageFiche(l)); m2.map.wrapS = T.RepeatWrapping; m2.map.repeat.x = -1; m2.side = T.BackSide; f1.material.vertexColors = m2.vertexColors = true; const f2 = new T.Mesh(geo, m2), feuille = new T.Group(); feuille.add(f1, f2); feuille.position.set(-w / 2 + 0.13, 0, z + 0.03); f1.castShadow = true;
    o.add(droite, feuille); d.ajouts = [droite, feuille]; d.garde = garde; const pos = geo.attributes.position;
    d.plie = k => { const T0 = k * Math.PI * 0.99, c = Math.sin(k * Math.PI) * 1.15; let x = 0, zz = 0, ton = 1; for (let i = 0; i <= N; i++) { if (i) { const a = T0 - c * ((i - 0.5) / N - 0.35); x += Math.cos(a) * lg / N; zz += Math.sin(a) * lg / N; ton = 0.62 + 0.38 * Math.abs(Math.cos(a)); } for (const j of [0, 1]) { const q = i + j * (N + 1); pos.setX(q, x); pos.setZ(q, Math.max(zz, -0.02) + k * 0.05); tons.setXYZ(q, ton, ton, ton); } } pos.needsUpdate = tons.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); }; d.plie(0);
    const p0 = o.position.clone(), q0 = o.quaternion.clone(), p1 = this.lieu(d, true), qi = new T.Quaternion(); d.pos = 1; this.ev.etat?.('vole', l);
    await this.anime(850, (_, k) => { const a = doux(k); o.position.lerpVectors(p0, p1, a); o.quaternion.slerpQuaternions(q0, qi, a); d.av.rotation.y = -Math.PI * 1.012 * doux(borne(k / 0.72, 0, 1)); d.plie(doux(borne((k - 0.3) / 0.7, 0, 1))); });
    this.etat = 'ouvert'; this.ev.etat?.('ouvert', l, 'page');
  }
  async montrer(cote) { // sur téléphone : glisser de la fiche à la page
    if (this.etat !== 'ouvert') return; const o = this.main, d = o.userData, p = this.lieu(d, true); if (this.cam.aspect < 0.95) p.x = cote === 'fiche' ? d.w : 0; const a = o.position.clone(); d.cote = cote; this.ev.etat?.('ouvert', d.l, cote); await this.anime(380, k => o.position.lerpVectors(a, p, k));
  }
  async fermer() {
    if (this.etat !== 'ouvert') return; this.etat = 'vole'; const o = this.main, d = o.userData, a = o.position.clone(), b = this.lieu(d, false); this.ev.etat?.('vole', d.l);
    await this.anime(620, (_, k) => { o.position.lerpVectors(a, b, doux(k)); d.plie(1 - doux(borne(k / 0.72, 0, 1))); d.av.rotation.y = -Math.PI * 1.012 * (1 - doux(borne((k - 0.2) / 0.8, 0, 1))); });
    d.av.rotation.y = 0; for (const x of d.ajouts) { o.remove(x); x.traverse(q => { q.geometry?.dispose(); q.material?.map?.dispose(); q.material?.dispose(); }); } d.av.remove(d.garde); this.etat = 'main'; this.ev.etat?.('main', d.l);
  }
  repeindre() { const d = this.main?.userData; if (!d?.droite || this.etat !== 'ouvert') return; const c = P.pageCarnet(d.l, this.theme); d.zones = c.zones; const m = d.droite.material; m.map.dispose(); m.map = P.enTexture(c.c); m.needsUpdate = true; this.bouge(); }
  async aller(id) { const o = this.livres.find(b => b.userData.l.id === id); if (!o) return; if (this.etat !== 'rayon') await this.reposer(); this.vy = 0; const a = this.y, b = borne(-o.userData.rayon * PAS + 11, this.yBas, this.yHaut); if (Math.abs(a - b) > 1) await this.anime(Math.min(900, 300 + Math.abs(a - b) * 6), k => { this.y = mix(a, b, k); }); return this.prendre(o); }

  // ---- doigts
  touche(e, objets) { const r = this.rayon ??= new T.Raycaster(), v = new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); r.setFromCamera(v, this.cam); return r.intersectObjects(objets, true)[0]; }
  gestes() {
    const c = this.canvas; let p = null;
    c.addEventListener('pointerdown', e => { if (p) return; c.setPointerCapture(e.pointerId); p = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), lt: performance.now(), n: 0 }; this.doigt = true; this.vy = 0; });
    c.addEventListener('pointermove', e => {
      if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.lx, dy = e.clientY - p.ly, t = performance.now(), k = this.hVue / innerHeight; p.lx = e.clientX; p.ly = e.clientY; p.n = Math.max(p.n, Math.hypot(e.clientX - p.x, e.clientY - p.y));
      if (this.etat === 'rayon') { let d = dy * k; if (this.y > this.yHaut || this.y < this.yBas) d *= 0.35; this.y += d; const v = dy * k / Math.max(0.004, (t - p.lt) / 1000); this.vy = mix(this.vy, v, 0.5); this.bouge(); }
      else if (this.etat === 'main') { this.rotY = borne(this.rotY + dx * 0.009, -2.6, 2.6); this.rotX = borne(this.rotX + dy * 0.004, -0.6, 0.6); this.tourne(); this.bouge(true); }
      p.lt = t;
    });
    const fin = e => {
      if (!p || e.pointerId !== p.id) return; const q = p; p = null; this.doigt = false; if (performance.now() - q.lt > 90) this.vy = 0; this.vy = borne(this.vy, -260, 260); this.bouge(); const dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (e.type === 'pointercancel') return;
      if (q.n < 9) { this.tape = performance.now(); return; } if (this.etat === 'ouvert' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { const f = this.main.userData.cote === 'fiche'; dx > 0 ? (f ? 0 : this.montrer('fiche')) : (f ? this.montrer('page') : 0); }
      else if (this.etat !== 'rayon' && dy > 130 && Math.abs(dy) > Math.abs(dx) * 1.6) this.reposer();
    };
    // On agit au « click », pas avant : sinon la fin du toucher tombe sur le panneau qui vient de s'ouvrir, et le referme.
    c.addEventListener('click', e => { if (performance.now() - (this.tape || -1e9) < 700) { this.tape = 0; this.clic(e); } });
    c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('wheel', e => { if (this.etat === 'rayon') { this.vy = borne(this.vy - e.deltaY * 0.9, -260, 260); this.bouge(); } }, { passive: true });
  }
  clic(e) {
    if (this.etat === 'rayon') { const i = this.touche(e, this.livres); if (!i) return; let o = i.object; while (o && !o.userData.l) o = o.parent; if (o) this.prendre(o); }
    else if (this.etat === 'main') { this.touche(e, [this.main]) ? this.ouvrir() : this.reposer(); }
    else if (this.etat === 'ouvert') { const d = this.main.userData, i = this.touche(e, [d.droite]); if (i) { const x = i.uv.x * d.toile.width, y = (1 - i.uv.y) * d.toile.height, z = d.zones.find(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1); if (z) this.ev.zone?.(z, d.l); } else if (!this.touche(e, [this.main])) this.reposer(); }
  }
}
