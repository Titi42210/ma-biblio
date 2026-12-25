// Les dix pièces. x : cadrage de départ ; biblio : où se trouve l'étagère ; fen : la fenêtre ; feu : le foyer (milieu, pied des flammes, demi-largeur, hauteur).
export const AMBIANCES = {
  reveillon: { nom: 'Réveillon', mot: 'Sapin, velours rouge et feu de bois', x: 0.45, biblio: [0.63, 0.36], feu: [0.3438, 0.6776, 0.0409, 0.0514] },
  flocons: { nom: 'Noël blanc', mot: 'Neige du soir et mille lumières', x: 0.35, biblio: [0.36, 0.4], fen: [0.585, 0.16, 1, 0.69], genre: 'nuit' },
  chalet: { nom: 'Chalet', mot: 'Cheminée, plaids et neige', x: 0.3, biblio: [0.36, 0.34], fen: [0.57, 0.02, 1, 0.56], genre: 'neige', feu: [0.0240, 0.7586, 0.0553, 0.0761] },
  mansarde: { nom: 'Mansarde', mot: 'Guirlandes, coussins et pluie', x: 0.25, biblio: [0.27, 0.5], fen: [0.61, 0.32, 0.89, 0.61], genre: 'pluie' },
  hygge: { nom: 'Hygge', mot: 'Bougies et grosse maille', x: 0.3, biblio: [0.25, 0.35] },
  cottage: { nom: 'Cottage', mot: 'Roses, sauge et tissus fleuris', x: 0.4, biblio: [0.4, 0.5], force: 0.55 },
  automne: { nom: 'Automne', mot: 'Tartan, citrouilles et feuilles d’or', x: 0.35, biblio: [0.33, 0.3], fen: [0.58, 0.04, 1, 0.57], genre: 'feuilles' },
  rose: { nom: 'Boudoir rose', mot: 'Boiseries, dorures et pivoines', x: 0.5, biblio: [0.5, 0.45], force: 0.55 },
  noyer: { nom: 'Veillée de noyer', mot: 'Bois sculpté, laiton et sapin', x: 0.5, biblio: [0.5, 0.45], fen: [0.89, 0.15, 1, 0.69], genre: 'neige' },
  jardin: { nom: 'Jardin d’hiver', mot: 'Laque émeraude et fougères', x: 0.5, biblio: [0.49, 0.5], force: 0.7 }
};
