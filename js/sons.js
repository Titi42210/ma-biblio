// L'ambiance sonore de chaque décor, fabriquée par l'appareil : aucun fichier à télécharger.
// Éteinte au départ. Le choix est gardé sur l'appareil.
export const GENRES = { reveillon: 'feu', chalet: 'feu', hygge: 'feu', rose: 'feu', mansarde: 'pluie', cottage: 'pluie', jardin: 'pluie', flocons: 'vent', noyer: 'vent', automne: 'vent' };
export const NOMS = { feu: 'le feu qui crépite', pluie: 'la pluie au carreau', vent: 'le vent dehors' };

// bruit coloré, bouclé sans raccord audible
function bruit(ctx, brun) {
  const n = ctx.sampleRate * 9, f = ctx.sampleRate, b = ctx.createBuffer(2, n - f, f);
  for (let c = 0; c < 2; c++) {
    const t = new Float32Array(n), d = b.getChannelData(c); let a = 0, r = [0, 0, 0];
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brun) { a = (a + 0.02 * w) / 1.02; t[i] = a * 3.5; } else { r[0] = 0.99765 * r[0] + w * 0.099046; r[1] = 0.963 * r[1] + w * 0.2965164; r[2] = 0.57 * r[2] + w * 1.0526913; t[i] = (r[0] + r[1] + r[2] + w * 0.1848) * 0.12; } }
    for (let i = 0; i < n - f; i++) d[i] = i < f ? t[i] * Math.sqrt(i / f) + t[n - f + i] * Math.sqrt(1 - i / f) : t[i];
  }
  return b;
}
// Une ambiance : un fond continu, et de petits sons posés au hasard, secondes après secondes.
export function ambiance(ctx, genre, sortie) {
  const g = ctx.createGain(); g.connect(sortie); const rose = bruit(ctx, false), brun = bruit(ctx, true), sources = [];
  const fond = (b, type, freq, q, vol) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = b; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; v.gain.value = vol; s.connect(f).connect(v).connect(g); s.start(); sources.push(s); return { f: f.frequency, v: v.gain }; };
  const eclat = (t, freq, q, duree, vol) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = rose; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.0015); v.gain.exponentialRampToValueAtTime(0.0001, t + duree); p.pan.value = Math.random() * 1.2 - 0.6; s.connect(f).connect(v).connect(p).connect(g); s.start(t, Math.random() * 7, duree + 0.02); };
  let poser;
  if (genre === 'feu') {
    const souffle = fond(brun, 'lowpass', 260, 0.4, 0.5), braises = fond(rose, 'bandpass', 900, 0.5, 0.1);
    poser = (t, d) => {
      souffle.v.linearRampToValueAtTime(0.38 + Math.random() * 0.3, t + d); braises.v.linearRampToValueAtTime(0.07 + Math.random() * 0.08, t + d);
      for (let i = 0; i < d * 5; i++) eclat(t + Math.random() * d, 1200 + Math.random() * 3800, 1.5, 0.008 + Math.random() * 0.02, 0.25 + Math.random() ** 3 * 1.4);
      if (Math.random() < d * 0.35) { let u = t + Math.random() * d * 0.7; for (let i = 0; i < 3 + Math.random() * 6; i++) { eclat(u, 700 + Math.random() * 1800, 1.2, 0.02 + Math.random() * 0.04, 0.9 + Math.random() * 1.6); u += 0.015 + Math.random() * 0.09; } }
    };
  } else if (genre === 'pluie') {
    const nappe = fond(rose, 'lowpass', 5200, 0.2, 0.3); fond(brun, 'lowpass', 420, 0.3, 0.22);
    poser = (t, d) => { nappe.v.linearRampToValueAtTime(0.24 + Math.random() * 0.13, t + d); for (let i = 0; i < d * 9; i++) eclat(t + Math.random() * d, 1500 + Math.random() * 3000, 5, 0.012 + Math.random() * 0.03, 0.2 + Math.random() ** 2 * 0.7); };
  } else {
    const grave = fond(rose, 'bandpass', 320, 0.8, 0.5), sifflet = fond(rose, 'bandpass', 720, 5, 0.12); fond(brun, 'lowpass', 180, 0.3, 0.3);
    poser = (t, d) => { const f = Math.random(); grave.f.linearRampToValueAtTime(240 + f * 260, t + d); grave.v.linearRampToValueAtTime(0.3 + f * 0.5, t + d); sifflet.f.linearRampToValueAtTime(560 + f * 420, t + d); sifflet.v.linearRampToValueAtTime(0.03 + f * 0.17, t + d); };
  }
  return { g, poser, arreter() { sources.forEach(s => s.stop()); g.disconnect(); } };
}

let ctx = null, sortie, joue = null, cle = 'chalet', allume = false, minuteur = 0, jusque = 0;
function suivre() { if (!joue || !ctx) return; const t = ctx.currentTime; if (jusque < t) jusque = t + 0.05; while (jusque < t + 3) { joue.poser(jusque, 2); jusque += 2; } }
function lancer() {
  const genre = GENRES[cle] || 'feu'; if (!allume) return;
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); sortie = ctx.createDynamicsCompressor(); sortie.threshold.value = -14; sortie.connect(ctx.destination); }
  if (!document.hidden) ctx.resume(); if (joue?.genre === genre) return; const vieux = joue, t = ctx.currentTime;
  if (vieux) { vieux.g.gain.cancelScheduledValues(t); vieux.g.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => vieux.arreter(), 2500); }
  joue = ambiance(ctx, genre, sortie); joue.genre = genre; joue.g.gain.setValueAtTime(0, t); joue.g.gain.setTargetAtTime(0.75, t, 0.9); jusque = 0; suivre(); clearInterval(minuteur); minuteur = setInterval(suivre, 900);
}
export const actif = () => allume;
export function decor(k) { cle = k; lancer(); }
export function regler(on) {
  allume = on; if (on) return lancer(); if (!joue) return; const v = joue, t = ctx.currentTime; joue = null; clearInterval(minuteur); v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.25);
  setTimeout(() => { v.arreter(); if (!allume) ctx.suspend(); }, 1300);
}
// silence quand l'appli n'est plus à l'écran
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (allume) ctx.resume(); });
