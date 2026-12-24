// Les huit décors : matières photographiées, lumière et objets. Les pièces peintes sont décrites dans ambiances.js.
const sombre = { fond: '#241812', encre: '#fdf1dc', vif: '#e6b563', surVif: '#2a1a14', papier: '#fbf4e6', texte: '#3a2a24', mode: 'dark' }, clair = { fond: '#fffaf4', encre: '#5a3a3a', vif: '#a8506b', surVif: '#ffffff', papier: '#fffaf5', texte: '#46302f', mode: 'light' };
const base = { teinte: '#ffffff', or: '#c99a4b', brillance: 0.5, echelle: 24, titre: ['#fbe6a8', '#c99642', '#f3d489'], ombreTitre: '#1d0d05', eclatTitre: '#fff3cf', plaque: ['#8f6a2c', '#f2d489', '#b98a3e', '#e6c274'], bordPlaque: '#5d4116', textePlaque: '#3a260c', ciel: 0xffe0bd, sol: 0x3a2418, ambiance: 1.2, soleil: 0xffcf96, force: 2.6, direction: [-26, 34, 62], voile: 0x0d0705, voileFort: 0.72, env: 0.4, ombre: '18,8,4', encre: '#9a4a2c', ui: sombre };
const jour = { titre: ['#a9803c', '#8a6226'], ombreTitre: '#fff3dc', eclatTitre: '#ffffff', ciel: 0xfffaf2, sol: 0xc9a893, ambiance: 1.55, soleil: 0xfff0d8, force: 2.5, direction: [-34, 40, 60], voile: 0x2e1c18, voileFort: 0.66, env: 0.5, ombre: '92,58,44', ui: clair };
const T = {
  chalet: { titre: ['#5a2f12', '#3f1e0a'], ombreTitre: '#e9b578', eclatTitre: '#e9b578', objets: ['bougie', 'lanterne', 'tasse', 'pile', 'globe'] },
  mansarde: { ambiance: 1.05, objets: ['bougie', 'lierre', 'tasse', 'lanterne', 'pile'] },
  hygge: { ...jour, titre: ['#6e4522', '#533014'], ombreTitre: '#f7dcb4', eclatTitre: '#f7dcb4', objets: ['bougie', 'pampa', 'tasse', 'pile', 'pampa'], ui: { ...clair, vif: '#8d6243' }, encre: '#8d5a3a' },
  cottage: { ...jour, titre: ['#fff3d6', '#e8c98a'], ombreTitre: '#26382d', eclatTitre: '#fff', sol: 0x5f7a66, ombre: '30,44,34', objets: ['theiere', 'pivoines', 'lierre', 'pile', 'bougie'], ui: { ...clair, encre: '#2f4a3b', vif: '#4d7560' }, encre: '#b04a5e' },
  automne: { titre: ['#ffe9b8', '#f0bb62'], ombreTitre: '#2a0f04', eclatTitre: '#2a0f04', objets: ['bougie', 'citrouilles', 'tasse', 'pile', 'lanterne'], ui: { ...sombre, vif: '#e59a4a' } },
  rose: { ...jour, sol: 0xd9a3a6, ombre: '120,62,66', objets: ['bougie', 'pivoines', 'theiere', 'pile', 'pivoines'], encre: '#a94d6b' },
  noyer: { ambiance: 1.3, objets: ['bougie', 'globe', 'pile', 'lanterne', 'tasse'] },
  jardin: { ciel: 0xf4ffe9, sol: 0x17402f, ambiance: 1.35, soleil: 0xfff0cf, brillance: 0.32, env: 0.55, objets: ['lanterne', 'fougere', 'lierre', 'pile', 'bougie'], ui: { ...sombre, fond: '#0f2c23', vif: '#dcb464', surVif: '#10291f' }, encre: '#2f7a5a' }
};
export const THEMES = Object.fromEntries(Object.entries(T).map(([k, t]) => [k, { ...base, ...t, cle: k }]));
