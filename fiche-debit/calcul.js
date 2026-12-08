// Moteur de calcul de la fiche de débit (aucune dépendance, utilisable dans le navigateur et dans node).
// Reprend les formules du XLS « Fiche de Débit Classic » avec les corrections validées (A, B, C, D, E, F, G, H, I).
// `legacy: true` rejoue les formules d'origine à l'identique (sert uniquement aux tests de comparaison).

export const LG_COUVRE_JOINT = [2.5, 2.7, 3.05, 3.25, 5.75, 3.7];    // m, lignes couvre-joint plat ; le 3,7 m (Classic) est ajouté en dernier pour ne pas décaler les fiches enregistrées
export const CLIPS_PAR_COUVRE_JOINT = [8, 9, 10, 11, 12, 12];           // point G : validé tel quel
export const LARGEURS_CA_SIMPLE = [730, 830, 930];
export const LARGEURS_CA_DOUBLE = [1256, 1456, 1656, 1856];
export const FINITIONS = ['9005 MAT', '7016 FT', 'BLANC 9016', 'ANODISÉ', 'RAL'];

export function etatInitial() {
  return {
    version: 1,
    entete: { societe: '', chantier: '', niveau: '', finition: 'BLANC 9016', ral: '', mode: 'DEVIS', page: '', remarque: '' },
    qte: {},                                    // quantités saisies, clé = id de ligne (G6, D4…)
    ajust: {},                                    // ajustements manuels (+ ou −) des quantités calculées : clips, equerres, mousse, p0 / p1 (jeux de paumelles bois)
    manuel: [0, 0, 0, 0, 0, 0],                   // point D : ajout manuel sur chaque couvre-joint plat
    options: {
      doublage: [{ nb: '', lg: 2.5 }, { nb: '', lg: 2.5 }],   // « D et M et MS de doublage »
      renfort: [{ nb: '', lg: 2.7 }, { nb: '', lg: 5.75 }],   // « M et MS renforcer »
      paumellesAlu: '',                                       // huisseries double alu type B : '' (saisie à la main), 'sv' (Jeu 6 paumelles) ou 'iso' (Jeu 8 paumelles)
      montantsTraverses: '',                                  // montants de 2500 des traverses, ajoutés à la ligne Montant 2500 (fenêtre « type de cloison », modifiable)
      traverses: '',                                          // « Nb de montants pour traverse / DL » (vide, comme après « effacer »)
      caSimple: { nb: '', largeur: 930 },
      caDouble: { nb: '', largeur: 1856 },
      departsLisse: '',                                       // point I (R44)
    },
    accessoires: {},                            // quantités saisies des accessoires (A34, A35, A36, A39…A43)
    produits: [],                               // lignes ajoutées : { ref, designation, qte }
    cloison: { modules: {}, h2500: false },   // types de cloison et nombre de modules de chacun (fenêtre « Nouvelle fiche ») : sert à calculer les traverses
    revision: { numero: 0, base: null, date: null },   // suivi des modifications : version figée (voir revision.js)
  };
}

// Types de cloison et nombre de traverses par module (PTH et VTH sans imposte : aucune traverse ; VSA avec imposte : 1 d'allège + 1 d'imposte)
export const TYPES_CLOISON = [
  { id: 'PTH', nom: 'PTH', par: 0 }, { id: 'PTH imposte', nom: 'PTH avec imposte', par: 1 },
  { id: 'VTH', nom: 'VTH', par: 0 }, { id: 'VTH imposte', nom: 'VTH avec imposte', par: 1 },
  { id: 'VSA', nom: 'VSA', par: 1 }, { id: 'VSA imposte', nom: 'VSA avec imposte', par: 2 },
];
// Traverses : 2 équerres par traverse. Elles sont coupées dans des montants de 2500 (2 traverses par montant) déjà saisis dans la ligne
// Montant 2500, qui comptent déjà 2 équerres chacun : l'outil ajoute la différence (option « traverses » = nombre de montants × 2 équerres).
// Cloison de 2500 de haut : les montants de traverses sont comptés à part, donc toutes les équerres des traverses sont ajoutées.
export function traversesCloison(c) {
  const nb = v => Math.max(0, Math.floor(Number(String(v ?? '').replace(',', '.')) || 0));
  const m = c?.modules && typeof c.modules === 'object' ? c.modules : {};
  const lignes = TYPES_CLOISON.map(t => ({ type: t, modules: nb(m[t.id]), traverses: nb(m[t.id]) * t.par })).filter(l => l.modules);
  const traverses = lignes.reduce((s, l) => s + l.traverses, 0), montants = Math.ceil(traverses / 2);
  const option = c?.h2500 ? traverses : Math.floor(traverses / 2);          // plusieurs types : les traverses sont additionnées
  return { lignes, traverses, montants, option, equerres: option * 2 };
}

const num = v => {
  if (v === '' || v === null || v === undefined) return 0;
  const x = Number(String(v).replace(',', '.'));
  return Number.isFinite(x) ? x : 0;
};
const arrondi = x => Math.round(x * 1e6) / 1e6;
const plafond = (x, pas) => (x <= 0 ? 0 : Math.ceil(arrondi(x) / pas) * pas);
const egal = (a, b) => Math.abs(num(a) - b) < 1e-9;

const plage = (p, a, b) => Array.from({ length: b - a + 1 }, (_, i) => p + (a + i));

// Rôle de chaque ligne de la fiche dans les calculs. Les listes à 5 emplacements correspondent aux longueurs
// 2,5 / 2,7 / 3,05 / 3,25 / 5,75 m (null = pas de ligne pour cette longueur sur la fiche).
export const ROLES_CLASSIC = {
  montants: [...plage('G', 6, 10), 'G9b'], meneaux: plage('G', 22, 26), angleDepartMultiple: plage('G', 32, 36), departMultipleCJ: plage('G', 37, 41),
  departs: plage('D', 4, 8), montantsSpeciaux: plage('D', 17, 21), omega: ['D9', null, 'D10', null, 'D11'], omegaOrigine: ['D9', 'D10', 'D10', 'D10', 'D11'],
  huisSimples: plage('D', 34, 36), huisDV: plage('D', 37, 40), huisDVAlu: plage('D', 47, 50), jeu6Alu: 'D51', jeu8Alu: 'D52', angle90: plage('D', 14, 16), angleCarre: plage('G', 27, 31),
  couvreJoint: [...plage('G', 11, 15), 'G14b'], paumelles: ['D41', 'D42'], jeuxAlu: ['D45', 'D46'],
};
// RDB1 : mêmes règles que la Classic, chaque ligne étant rattachée à son équivalent selon sa place sur la fiche
// (montant 15MON = montant, angle 90° 15P2D = angle carré, angle multiple 00PVA = angle départ multiple, départ multiple RDB1 = départ multiple à couvre-joint…).
export const ROLES_RDB1 = {
  montants: ['G5', 'G6', 'G7', null, 'G9'], meneaux: [null, null, 'G18', null, 'G20'], angleDepartMultiple: [null, null, null, null, null],
  departMultipleCJ: [null, null, 'G31', null, 'G33'], departs: ['D2', 'D3', 'D4', null, 'D6'], montantsSpeciaux: [null, null, 'D17', null, 'D19'],
  omega: ['D7', null, 'D9', null, 'D11'], omegaOrigine: ['D7', null, 'D9', null, 'D11'], huisSimples: ['D33', 'D34', 'D35'], huisDV: ['D36', 'D37', 'D38', 'D39'],
  angle90: [], angleCarre: ['G23', 'G25'], couvreJoint: plage('G', 10, 14), paumelles: ['D40', 'D41'], jeuxAlu: [], huisDVAlu: [],
};

// Quantités ajoutées automatiquement à certaines lignes (en plus de la saisie) : montants de 2500 des traverses, jeux de paumelles des huisseries double alu type B
export function ajoutAuto(etat, roles, id) {
  const o = etat.options;
  if (!id) return 0;
  if (id === roles.montants[0]) return num(o.montantsTraverses);
  if ((o.paumellesAlu === 'sv' && id === roles.jeu6Alu) || (o.paumellesAlu === 'iso' && id === roles.jeu8Alu)) return (roles.huisDVAlu || []).reduce((s, i) => s + num(etat.qte[i]), 0);
  return 0;
}

// Produits de la liste CODE / Désignation qui comptent dans le calcul (bons de commande de novembre 2026 : ces lignes ne sont plus dans la grille Classic)
const REFS_HUIS_DV_ALU = new Set(['8122', '007566', '007266', '007267', '007268', '8123', '007567', '007269', '007270', '007271', '8124', '007568', '007272', '007273', '007274', '8125', '007561', '007275', '007276', '007277']);   // huisseries double alu carré type B
const REFS_JEU4_ALU = new Set(['8163', '007612', '000743', '000970', '000916']);                                            // jeu 4 paumelles alu toute hauteur
const nbRefs = (etat, refs) => (etat.produits || []).filter(p => refs.has(String(p.ref || '').trim())).reduce((s, p) => s + num(p.qte), 0);

// Goulottes électriques de la liste des produits : 2 équerres chacune (goulottes de 3000 ou 5000 ; couvercles, embouts et cloisons de séparation exclus).
// L'application fournit les références du catalogue (famille 05GOU) ; à défaut, on reconnaît la désignation (« Goul. élec. … », « Goulotte électrique … »).
let REFS_GOULOTTE = new Set();
export const definirRefsGoulotte = refs => { REFS_GOULOTTE = new Set(refs); };
export const estGoulotte = p => REFS_GOULOTTE.has(String(p.ref || '').trim()) || (/^goul/i.test(p.designation || '') && !/couv|embout|cloison|tresse|\b38\b/i.test(p.designation || ''));
export const nbGoulottes = etat => (etat.produits || []).filter(estGoulotte).reduce((s, p) => s + num(p.qte), 0);

export function calculer(etat, { legacy = false, roles = ROLES_CLASSIC } = {}) {
  const o = etat.options;
  const q = id => (id ? num(etat.qte[id]) + ajoutAuto(etat, roles, id) : 0);   // + ajouts automatiques (traverses, paumelles des huisseries double alu)
  const somme = ids => ids.reduce((s, id) => s + q(id), 0);

  // --- Couvre-joint plat ---
  const huisSimples = somme(roles.huisSimples);
  const huisDV = somme(roles.huisDV);
  const huisDVAlu = somme(roles.huisDVAlu || []) + (legacy ? 0 : nbRefs(etat, REFS_HUIS_DV_ALU));                 // huisseries double alu carré type B : +2 couvre-joints plats comme les type A, sans effet sur les jeux de paumelles bois
  const omega = roles.omega.map(q);                              // lignes 2,5 / 3,05 / 5,75 uniquement (points A, B)
  const omegaOrigine = roles.omegaOrigine.map(q);                // XLS : E12 et E14 retirent J10 à tort
  const doublage = legacy ? o.doublage.slice(0, 1) : o.doublage;
  const renfort = legacy ? o.renfort.slice(0, 1) : o.renfort;
  const nbRenfort = renfort.reduce((s, l) => s + num(l.nb), 0);
  const U9 = nbRenfort * 2;

  const cj = LG_COUVRE_JOINT.map((lg, k) => {
    let t = 2 * (q(roles.montants[k]) + q(roles.meneaux[k]) + q(roles.angleDepartMultiple[k]) + q(roles.departMultipleCJ[k]) + q(roles.departs[k]) + q(roles.montantsSpeciaux[k]));
    for (const l of doublage) if (egal(l.lg, lg)) t -= num(l.nb);
    for (const l of renfort) {
      // XLS : la ligne 5,75 testait « 3,25 » (point C)
      const cible = legacy && k === 4 ? 3.25 : lg;
      if (egal(l.lg, cible)) t += num(l.nb) * 2;
    }
    if (legacy || k !== 2) t -= (legacy ? omegaOrigine[k] : omega[k]) || 0;   // Oméga 3050 : traité plus bas (ne retire que des plats déjà saisis)
    if (k === 0) t += huisSimples + huisDV * 2 + huisDVAlu * 2 + (legacy ? 2 : 0);
    return t;
  });
  if (!legacy) {
    // Oméga 3050 : retire d'abord des plats 3,05 déjà saisis, le reste des plats les plus proches qui ont une quantité ; jamais de négatif créé par l'oméga.
    let reste = omega[2] || 0;
    const ordre = [2, ...cj.map((_, k) => k).filter(k => k !== 2).sort((a, b) => Math.abs(LG_COUVRE_JOINT[a] - 3.05) - Math.abs(LG_COUVRE_JOINT[b] - 3.05))];
    for (const k of ordre) { const pris = Math.min(reste, Math.max(cj[k], 0)); cj[k] -= pris; reste -= pris; }
    cj.forEach((_, k) => { cj[k] += num(etat.manuel[k]); });
  }

  // --- Clips : boîtes de 100 ---
  const clipsBruts = cj.reduce((s, v, k) => s + v * CLIPS_PAR_COUVRE_JOINT[k], 0);
  const aj = k => legacy ? 0 : num((etat.ajust || {})[k]);       // ajustements manuels (hors mode XLS)
  const clips = Math.max(plafond(clipsBruts, 100) + aj('clips'), 0);

  // --- Équerres ---
  const departsLisse = num(o.departsLisse);
  const baseEquerres = somme(roles.montants) + somme(roles.angleDepartMultiple) + somme(roles.departMultipleCJ) + somme(roles.departs) + somme(roles.angle90) + somme(roles.montantsSpeciaux);
  const equerres = baseEquerres * 2 + num(o.traverses) * 2 + somme(roles.meneaux) * 6 + somme(roles.angleCarre) * 4 + U9 - departsLisse * 2 + (legacy ? 0 : 2 * nbGoulottes(etat)) + aj('equerres');

  // --- Mousse de départ (mètres, arrondis à 5 m par longueur) ---
  const mousseParLg = LG_COUVRE_JOINT.map((lg, k) => plafond(lg * 2 * q(roles.departs[k]), 5));
  const mousse = mousseParLg.reduce((s, v) => s + v, 0) - 5 * departsLisse + aj('mousse');

  // --- Jeux de paumelles ---
  const retraitSimple = LARGEURS_CA_SIMPLE.includes(num(o.caSimple.largeur)) ? num(o.caSimple.nb) : 0;
  const retraitDouble = LARGEURS_CA_DOUBLE.includes(num(o.caDouble.largeur)) ? num(o.caDouble.nb) : 0;
  const jeuxAlu = somme(roles.jeuxAlu || []) + (legacy ? 0 : nbRefs(etat, REFS_JEU4_ALU));                    // portes alu (jeux 3 et 4) : retirées du Jeu 3 paumelles bois
  // Sans aucune huisserie simple dans la grille (huisseries TH ajoutées à la liste), le Jeu 3 bois ne compte rien : les jeux 4 bois TH le remplacent
  const J41 = (!legacy && huisSimples === 0 ? 0 : huisSimples - retraitSimple - jeuxAlu) + aj('p0');
  const J42 = huisDV - retraitDouble + aj('p1');

  // --- Quantités finales par ligne ---
  const qte = {};
  for (const id of Object.keys(etat.qte)) if (num(etat.qte[id])) qte[id] = num(etat.qte[id]);
  for (const id of [roles.montants[0], roles.jeu6Alu, roles.jeu8Alu]) if (id && q(id)) qte[id] = q(id);
  roles.couvreJoint.forEach((id, k) => { qte[id] = cj[k]; });
  qte[roles.paumelles[0]] = J41; qte[roles.paumelles[1]] = J42;

  const alertes = [];
  cj.forEach((v, k) => { if (v < 0) alertes.push(`Couvre-joint plat ${LG_COUVRE_JOINT[k]} m : quantité négative (${v}). Vérifiez les options de doublage et les Oméga.`); });
  if (J41 < 0) alertes.push(`Jeux de paumelles bois (3) : quantité négative (${J41}).`);
  if (J42 < 0) alertes.push(`Jeux de paumelles bois (6) : quantité négative (${J42}).`);
  if (equerres < 0) alertes.push(`Équerres : quantité négative (${equerres}).`);
  if (mousse < 0) alertes.push(`Mousse départ : quantité négative (${mousse}).`);

  return {
    qte, cj, clips, clipsBruts, equerres: Math.max(equerres, 0), mousse: Math.max(mousse, 0),
    mousseParLg, U9, J41, J42, alertes,
  };
}

// Abréviation des désignations pour la liste CODE / Désignation / Qts (reprend la macro AjouterProduit).
// Différence voulue : la finition est retirée seulement en fin de texte (le XLS coupait au premier « - »,
// ce qui tronquait « Couvre-joint » en « Couvre »), et les virgules deviennent des espaces (texte net, dimensions conservées).
const FINITION_FIN = /\s*[-,]\s*(?:-\s*)?(?:9005\s*MAT|RAL\s*7016\s*FT|7016\s*FT|blanc(?:\s*9016)?|anodis[ée]e?|brut|laqu[ée]e?\s*RAL|RAL(?:\s*à\s*définir)?)\s*$/i;
const ABREVIATIONS = [
  ['sans traverse', 'ss trav'], ['avec traverse', 'av trav'],
  ['Couvercle', 'Couv.'], ['Goulotte', 'Goul.'], ['électrique', 'élec.'], ['huisserie', 'Huis.'], ['paumelles', 'pau.'],
  ['aluminium', 'alu'], ['toute hauteur', 'TH'], ['Classic', 'Clas.'], ['Traverse', 'Trav.'],
  ['Aluminium', 'alu'], ['poussant gauche', 'PG'], ['poussant droit', 'PD'], ['traverse', 'Trav.'],
  ['Panneau platre', 'Px.'], ['Huisserie', 'Huis.'], ['largeur', 'lg'], ['hauteur', 'ht'], ['maxi', 'max'],
];
export function abreger(texte) {
  let t = String(texte || '').trim();
  for (let i = 0; i < 3; i++) t = t.replace(FINITION_FIN, '');
  for (const [a, b] of ABREVIATIONS) t = t.split(a).join(b);
  t = t.replace(/\bpanneau\b/g, 'Px.');                              // « panneaux » (pluriel) reste écrit en entier
  t = t.replace(/\bdim\b\.?/g, '').replace(/\bAB\b/g, '').replace(/\bfdf\s*[x×]\s*mm\b/gi, 'x mm');
  return t.replace(/\s*,\s*/g, ' ').replace(/\s+/g, ' ').trim();   // virgules remplacées par des espaces : texte net
}

// Libellé du jonc selon la finition (cellule G12 du XLS). Point J : « RAL à définir » au lieu d'un code.
export function couleurJonc(finition, ral) {
  return { '7016 FT': '7016FT', 'BLANC 9016': 'BLANC 9016', 'ANODISÉ': 'GRIS 7035', '9005 MAT': 'NOIR' }[finition] || (ral || 'RAL à définir');
}

// Libellé de finition affiché sur la fiche (M10).
export function libelleFinition(entete) {
  return entete.finition === 'RAL' ? (entete.ral || 'RAL À DÉFINIR') : entete.finition;
}
