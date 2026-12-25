// La pièce au fil des heures. Pour chaque moment : teinte générale, et teinte de la fenêtre.
// Les bougies, le feu et les guirlandes gardent leur éclat : c'est le reste qui s'assombrit la nuit.
const M = [[0, 'nuit'], [5.5, 'nuit'], [7.5, 'matin'], [10, 'matin'], [12, 'jour'], [16, 'jour'], [18, 'soir'], [21, 'soir'], [22.5, 'nuit'], [24, 'nuit']];
const T = { matin: [1.1, 1.06, 1.02, 1.08, 1.0, 0.95], jour: [1.1, 1.1, 1.1, 1.1, 1.1, 1.1], soir: [1, 0.96, 0.9, 0.62, 0.6, 0.78], nuit: [0.66, 0.68, 0.84, 0.2, 0.27, 0.46] };
export function lumiere(h) { const i = M.findIndex(([x]) => x > h), [a, ka] = M[i - 1], [b, kb] = M[i], k = (h - a) / (b - a); return T[ka].map((v, j) => v + (T[kb][j] - v) * k); }
export const maintenant = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
