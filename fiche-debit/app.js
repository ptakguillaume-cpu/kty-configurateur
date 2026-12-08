import { FICHE as FICHE_CLASSIC } from './donnees.js';
import { FICHE_RDB1 } from './donnees-rdb1.js';
import { CATALOGUE } from './catalogue.js';
import {
  etatInitial, calculer, ajoutAuto, ROLES_CLASSIC, ROLES_RDB1, abreger, couleurJonc, libelleFinition,
  LG_COUVRE_JOINT, definirRefsGoulotte, nbGoulottes, LARGEURS_CA_SIMPLE, LARGEURS_CA_DOUBLE, FINITIONS, TYPES_CLOISON, traversesCloison,
} from './calcul.js';
import { creerXlsx } from './xlsx.js';
import { creerBibliotheque } from './bibliotheque.js';
import { instantane, comparer, clePdt, libelleType } from './revision.js';

const CLE_GAMME = 'kty_fiche_gamme';
const GAMMES = {
  classic: {
    id: 'classic', nom: 'Classic', fiche: FICHE_CLASSIC, cleBrouillon: 'kty_fiche_debit_brouillon', cleBib: 'kty_fiche_bibliotheque', calcul: true, roles: ROLES_CLASSIC, prefixeFichier: 'Fiche de Débit',
    images: {                                         // dessins de profils de la fiche (repris du XLS), par première ligne de famille
      G4: 'lisse', G6: 'montant', G11: 'couvre-joint', G18: 'parclose-simple', G21: 'parclose-double', G22: 'meneau', G27: 'angle-carre',
      G32: 'angle-depart-multiple', G37: 'depart-multiple-cj',
      D4: 'depart', D9: 'omega', D12: 'jonc', D17: 'montant-special', D22: 'capot', D29: 'angle-libre', D32: 'angle-doublage', D34: 'huisserie', D37: 'huisserie',
    },
    finsApres: ['D33', 'D42', 'D54', 'D55', 'D56', 'D58', 'D59', 'D60', 'D61', 'G17', 'G18', 'G20', 'G21'],              // lignes qui suivent une ligne du même ensemble (Angle / Plat de doublage, jeux de paumelles) : trait fin au-dessus
    rectangles: { G16: 'pc1', G17: 'pc2', G18: 'pc3', G19: 'pc1', G20: 'pc2', G21: 'pc3' },   // blocs parclose : un seul rectangle (comme l'Excel d'origine)
    imageSpan: { D32: 2 },                            // un même dessin pour « Angle de doublage » et « Plat de doublage »
    sansImagePropre: ['D33'],
    libelleLarge: ['D41', 'D42', 'D45', 'D53', 'D54', 'D55', 'D56', 'D57', 'D58', 'D59', 'D60', 'D61', 'G45'],       // jeux de paumelles, portes bois, béquilles, vantaux SV, clip de lisse : libellé sur les 2 colonnes, sans dessin (comme le XLS)
    imgAcc: { A36: { lignes: 9, img: 'accessoires' }, A45: { lignes: 2, img: 'clip-lisse' } },
    cercle: ['G16', 'G18', 'G19', 'G21'],             // macro « cercle rouge » du XLS
    portes: ['D34', 'D35', 'D36', 'D37', 'D38', 'D39', 'D40', 'D41', 'D42', 'D45', 'D53', 'D54', 'D55', 'D56', 'D57', 'D58', 'D59', 'D60', 'D61'],      // tout ce qui concerne les portes : écrit en gras
  },
  rdb1: {
    id: 'rdb1', nom: 'RDB1', fiche: FICHE_RDB1, cleBrouillon: 'kty_fiche_debit_brouillon_rdb1', cleBib: 'kty_fiche_bibliotheque_rdb1', calcul: true, roles: ROLES_RDB1, prefixeFichier: 'Fiche de Débit RDB1',
    images: {
      G2: 'rdb1-lisse', G5: 'rdb1-montant', G10: 'rdb1-couvre-joint', G15: 'rdb1-parclose', G18: 'rdb1-meneau', G23: 'rdb1-angle90', G27: 'rdb1-angle-multiple',
      G31: 'depart-multiple-cj', G37: 'rdb1-capot-rdb1', G43: 'rdb1-clip-lisse',
      D2: 'rdb1-depart', D7: 'rdb1-omega', D12: 'rdb1-jonc', D17: 'rdb1-montant-special', D21: 'rdb1-capot-classic', D26: 'rdb1-angle-libre',
      D31: 'rdb1-doublage', D33: 'rdb1-huisserie-simple', D36: 'rdb1-huisserie-double',
    },
    imageSpan: { D31: 2 }, finsApres: ['D32', 'D41'], rectangles: {}, sansImagePropre: ['D32'], libelleLarge: ['D40', 'D41'], cercle: [],
    portes: ['D33', 'D34', 'D35', 'D36', 'D37', 'D38', 'D39', 'D40', 'D41'],
    imgAcc: { A36: { lignes: 9, img: 'accessoires' }, A45: { lignes: 2, img: 'clip-lisse' }, A48: { lignes: 1, img: 'rdb1-mousse' } },
  },
};
let gammeId = 'classic';
try { const h0 = (location.hash || '').replace('#', ''), s = GAMMES[h0] ? h0 : localStorage.getItem(CLE_GAMME); if (GAMMES[s]) gammeId = s; } catch { /* stockage indisponible : gamme Classic */ }
const GAMME = GAMMES[gammeId], FICHE = GAMME.fiche;
const CLE = GAMME.cleBrouillon, IMAGES = GAMME.images, IMAGE_SPAN = GAMME.imageSpan;
const FINS = new Set(GAMME.finsApres), RECTANGLES = GAMME.rectangles, SANS_IMAGE_PROPRE = new Set(GAMME.sansImagePropre), LIBELLE_LARGE = new Set(GAMME.libelleLarge), AVEC_CERCLE = new Set(GAMME.cercle), PORTES = new Set(GAMME.portes);
const NOM_FINITION = { '9005 MAT': '9005 MAT', '7016 FT': '7016 FT', 'BLANC 9016': 'BLANC 9016', 'ANODISÉ': 'ANODISÉ', RAL: 'RAL (à définir ou demandé)' };
const FINITION_CATALOGUE = { '9005 MAT': '9005 MAT', '7016 FT': 'RAL7016FT', 'BLANC 9016': 'BLANC 9016', 'ANODISÉ': 'ANODISÉ', RAL: 'RAL À DÉFINIR' };
let DESIGNATION = new Map();                          // référence -> désignation (reconstruit depuis la bibliothèque)
const PRODUITS_VIDES_MIN = gammeId === 'classic' ? 15 : 14;   // lignes vides affichées pour garder l'aspect de la feuille (RDB1 : 3 lignes d'accessoires de plus depuis novembre 2026)

// Affichage des codes comme sur les fiches Excel d'origine (sans zéros devant quand l'Excel les affichait sans ; « aff » est ajouté aux données par outils/affichage_codes.py).
// Les codes enregistrés restent complets ; un code modifié dans la bibliothèque s'affiche tel quel.
const sans0 = t => String(t).replace(/^0+/, '') || '0';
const affCode = (x, fin, code) => { const a = fin ? x.aff && x.aff[fin] : x.aff; return code && a && sans0(a) === sans0(code) ? a : code; };

// ---------- utilitaires ----------
function h(tag, props = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of enfants.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const $ = id => document.getElementById(id);
const nombre = v => { const x = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const fmt = x => String(Math.round(x * 100) / 100).replace('.', ',');
const fmtLg = lg => lg.toFixed(2).replace('.', ',') + ' m';
const sansAccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let INDEX = [];                                       // index de recherche des produits
let GROUPES_FIN = null;                              // familles de produits qui existent en plusieurs finitions (construit à la demande)
function reconstruireCatalogue(liste) {
  GROUPES_FIN = null;
  DESIGNATION = new Map(liste.map(c => [c[0], c[1]]));
  definirRefsGoulotte(liste.filter(c => c[2] === '05GOU').map(c => c[0]));
  INDEX = liste.map(c => ({ ref: c[0], des: c[1], edi: c[2], fin: c[3], hors: c[4], texte: sansAccent(`${c[0]} ${c[1]} ${c[2]}`), mots: sansAccent(`${c[0]} ${c[1]} ${c[2]}`).split(/[^a-z0-9]+/).filter(Boolean), des0: sansAccent(c[1]).split(/[^a-z0-9]+/).filter(Boolean).join(' ') }));
}
let pret = false;
const bibliotheque = creerBibliotheque({
  FICHE, CATALOGUE, h, telecharger, cle: GAMME.cleBib,
  surChangement: bib => { reconstruireCatalogue(bib.catalogue); if (pret) { maj(); chercher(); } },
});
reconstruireCatalogue(bibliotheque.catalogue());

// ---------- état et brouillon ----------
function cloisonLue(c) {                          // accepte aussi l'ancien format (un seul type)
  if (!c || typeof c !== 'object') return { modules: {}, h2500: false };
  const modules = c.modules && typeof c.modules === 'object' ? { ...c.modules } : (c.type ? { [c.type]: c.modules } : {});
  return { modules, h2500: !!c.h2500 };
}
// Fiches Classic enregistrées avant le déplacement des clips de lisse (vers les accessoires) et le remplacement des paumelles clarit / serrure (vers la liste des produits)
const ANCIENNES_LIGNES = {
  D15: { designation: 'Angle 90° lg 3250', codes: { '9005 MAT': '8003', '7016 FT': '007346', 'BLANC 9016': '000078', 'ANODISÉ': '000073', 'RAL': '000083' } },
  D23: { designation: 'Capot de finition lg 2700', codes: { 'ANODISÉ': '000212' } },
  D25: { designation: 'Capot de finition lg 3250', codes: { 'ANODISÉ': '000214' } },
  D27: { designation: 'Angle libre lg 2550', codes: { 'ANODISÉ': '000693' } },
  D28: { designation: 'Angle libre lg 2700', codes: { 'ANODISÉ': '000422' } },
  D30: { designation: 'Angle libre lg 3250', codes: { 'ANODISÉ': '000695' } },
  D43: { designation: 'Jeu 2 paumelles clarit', codes: { '9005 MAT': '8156', '7016 FT': '007604', 'BLANC 9016': '000138', 'ANODISÉ': '000136', 'RAL': '000354' } },
  D44: { designation: 'Serrure clarit avec cylindre', codes: { '9005 MAT': '8282', 'BLANC 9016': '000771' } },
  // bons de commande de novembre 2026 : lignes retirées de la grille Classic (les produits restent dans la liste CODE / Désignation)
  D14: { designation: 'Angle 90° lg 3050', codes: { '9005 MAT': '8002', '7016 FT': '007345', 'BLANC 9016': '000077', 'ANODISÉ': '000072', 'RAL': '000082' } },
  D16: { designation: 'Angle 90° lg 5800', codes: { '9005 MAT': '8004', '7016 FT': '007347', 'BLANC 9016': '000079', 'ANODISÉ': '000074', 'RAL': '000084' } },
  D46: { designation: 'Jeu 4 pau. alu toute hauteur', codes: { '9005 MAT': '8163', '7016 FT': '007612', 'BLANC 9016': '000743', 'ANODISÉ': '000970', 'RAL': '000916' } },
  D47: { designation: 'Huis. carré AB type B fdf 2050x1270', codes: { '9005 MAT': '8122', '7016 FT': '007566', 'BLANC 9016': '007266', 'ANODISÉ': '007267', 'RAL': '007268' } },
  D48: { designation: 'Huis. carré AB type B fdf 2050x1470', codes: { '9005 MAT': '8123', '7016 FT': '007567', 'BLANC 9016': '007269', 'ANODISÉ': '007270', 'RAL': '007271' } },
  D49: { designation: 'Huis. carré AB type B fdf 2050x1670', codes: { '9005 MAT': '8124', '7016 FT': '007568', 'BLANC 9016': '007272', 'ANODISÉ': '007273', 'RAL': '007274' } },
  D50: { designation: 'Huis. carré AB type B fdf 2050x1870', codes: { '9005 MAT': '8125', '7016 FT': '007561', 'BLANC 9016': '007275', 'ANODISÉ': '007276', 'RAL': '007277' } },
  D51: { designation: 'Jeu 6 pau. alu huis. fdf 2050mm', codes: { '9005 MAT': '8167', '7016 FT': '007616', 'BLANC 9016': '000790', 'ANODISÉ': '000431', 'RAL': '000791' } },
  D52: { designation: 'Jeu 8 pau. alu huis. fdf 2050mm', codes: { '9005 MAT': '8171', '7016 FT': '007620', 'BLANC 9016': '001134', 'ANODISÉ': '001133', 'RAL': '001135' } },
};
const ANCIENNES_RDB1 = {
  D42: { designation: 'Jeu 2 paumelles clarit', codes: { '9005 MAT': '8156', '7016 FT': '007604', 'BLANC 9016': '000138', 'ANODISÉ': '000136', 'RAL': '000354' } },
  D43: { designation: 'Serrure clarit avec cylindre', codes: { '9005 MAT': '8282', 'BLANC 9016': '000771' } },
};
function versProduits(res, anciennes) {
  for (const [id, x] of Object.entries(anciennes)) {
    if (res.qte[id] !== undefined) { if (nombre(res.qte[id])) res.produits.push({ ref: x.codes[res.entete.finition] || '', designation: x.designation, qte: res.qte[id] }); delete res.qte[id]; }
  }
}
function migrerClassic(res) {
  for (const [g, a] of [['G42', 'A45'], ['G43', 'A46']]) {
    if (res.qte[g] !== undefined) { if (nombre(res.qte[g]) && res.accessoires[a] === undefined) res.accessoires[a] = res.qte[g]; delete res.qte[g]; }
  }
  if (res.qte.G44 !== undefined) { if (nombre(res.qte.G44) && res.qte.G45 === undefined) res.qte.G45 = res.qte.G44; delete res.qte.G44; }              // clip de lisse 2360 : de nouveau dans la colonne de gauche
  if (res.accessoires.A47 !== undefined) { if (nombre(res.accessoires.A47) && res.qte.G45 === undefined) res.qte.G45 = res.accessoires.A47; delete res.accessoires.A47; }
  const o = res.options;                                                // huisseries double alu type B : les jeux 6 / 8 qui se remplissaient tout seuls deviennent des lignes de la liste
  const auto = ['D47', 'D48', 'D49', 'D50'].reduce((t, i) => t + nombre(res.qte[i]), 0);
  if (auto && (o.paumellesAlu === 'sv' || o.paumellesAlu === 'iso')) { const x = ANCIENNES_LIGNES[o.paumellesAlu === 'sv' ? 'D51' : 'D52']; res.qte[o.paumellesAlu === 'sv' ? 'D51' : 'D52'] = String(nombre(res.qte[o.paumellesAlu === 'sv' ? 'D51' : 'D52']) + auto); }
  o.paumellesAlu = '';
  versProduits(res, ANCIENNES_LIGNES);
  return res;
}
function migrerRdb1(res) {                                              // novembre 2026 : clips de lisse 100 / 25 et mousse intérieure passent dans les accessoires, clarit / serrure dans la liste
  for (const [g, a] of [['G41', 'A45'], ['G42', 'A46'], ['D15', 'A48']]) {
    if (res.qte[g] !== undefined) { if (nombre(res.qte[g]) && res.accessoires[a] === undefined) res.accessoires[a] = res.qte[g]; delete res.qte[g]; }
  }
  versProduits(res, ANCIENNES_RDB1);
  return res;
}
function fusion(brut) { const r = fusionBrute(brut); return gammeId === 'classic' ? migrerClassic(r) : migrerRdb1(r); }
function fusionBrute(brut) {
  const b = etatInitial(), o = brut.options || {};
  const deux = (base, src) => [0, 1].map(i => ({ ...base[i], ...((src || [])[i] || {}) }));
  return {
    ...b,
    entete: { ...b.entete, ...(brut.entete || {}) },
    qte: { ...(brut.qte || {}) },
    ajust: Object.fromEntries(Object.entries(brut.ajust || {}).map(([k, v]) => [k, nombre(v)]).filter(([, v]) => v)),
    manuel: Array.isArray(brut.manuel) ? b.manuel.map((_, i) => nombre(brut.manuel[i])) : b.manuel,
    options: {
      ...b.options, ...o,
      doublage: deux(b.options.doublage, o.doublage), renfort: deux(b.options.renfort, o.renfort),
      caSimple: { ...b.options.caSimple, ...(o.caSimple || {}) }, caDouble: { ...b.options.caDouble, ...(o.caDouble || {}) },
    },
    cloison: cloisonLue(brut.cloison),
    accessoires: { ...(brut.accessoires || {}) },
    produits: Array.isArray(brut.produits) ? brut.produits.map(p => ({ ref: String(p.ref ?? ''), designation: String(p.designation ?? ''), qte: p.qte ?? '' })) : [],
    revision: brut.revision && typeof brut.revision === 'object' ? { numero: Number(brut.revision.numero) || 0, base: brut.revision.base || null, date: brut.revision.date || null } : b.revision,
  };
}
let etat;
try { const s = localStorage.getItem(CLE); etat = s ? fusion(JSON.parse(s)) : etatInitial(); } catch { etat = etatInitial(); }
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage indisponible : on continue */ } };

// ---------- liaison champ <-> état ----------
const synchros = [];
function lier(champ, lire, ecrire) {
  synchros.push(() => { champ.value = lire() ?? ''; });
  const numerique = /^(decimal|numeric)$/.test(champ.getAttribute('inputmode') || '');
  champ.addEventListener('input', () => {
    if (numerique && /[^0-9.,+\-]/.test(champ.value)) { champ.value = champ.value.replace(/[^0-9.,+\-]/g, ''); annoncer('Cette case n\'accepte que des chiffres.'); }   // pas de lettres dans une quantité
    ecrire(champ.value); maj();
  });
  return champ;
}
const remplir = () => synchros.forEach(f => f());

// ---------- tableaux de profils ----------
let champMontant = null;
const montantsAuto = () => nombre(etat.options.montantsTraverses);   // montants de 2500 des traverses, ajoutés automatiquement à la ligne Montant 2500
const autoLigne = id => ajoutAuto(etat, GAMME.roles, id);            // idem pour toutes les lignes à ajout automatique (traverses, jeux de paumelles des huisseries double alu type B)
const CLE_AJUST = { clip: 'clips', equerre: 'equerres', mousse: 'mousse' };
const ajuster = (cle, v) => { const n = nombre(v); if (n) etat.ajust[cle] = n; else delete etat.ajust[cle]; };
const LIGNES_AUTO = new Set([GAMME.roles.montants[0], GAMME.roles.jeu6Alu, GAMME.roles.jeu8Alu].filter(Boolean));
const lignes = {};                                // id -> { item, tr, codeTd, calc }
function groupes(items) {
  const g = [];
  for (const it of items) {
    const dernier = g[g.length - 1];
    if (dernier && dernier.famille === it.famille && dernier.codeFamille === it.codeFamille && it.ligne === dernier.items[dernier.items.length - 1].ligne + 1) dernier.items.push(it);
    else g.push({ famille: it.famille, codeFamille: it.codeFamille, items: [it] });
  }
  return g;
}

const groupesCond = [], tbodies = {};              // groupes dont des lignes ne s'affichent que pour certaines finitions
function construireProfils(cote, titre) {
  const tbody = h('tbody'); tbodies[cote] = tbody;
  for (const g of groupes(FICHE[cote])) {
    const lignesG = [];
    g.items.forEach((it, i) => {
      if (it.remplissage) return;                                       // (anciennes lignes de remplissage : les tableaux s'étirent maintenant pour remplir la page)
      const tr = h('tr', { 'data-id': it.id, class: ((i === 0 && !FINS.has(it.id) ? 'groupe ' : '') + (RECTANGLES[it.id] || '') + (PORTES.has(it.id) ? ' porte' : '') + (/joints?$|vitrage$|pare ?close/i.test(g.famille) ? ' parclose' : '')).trim() });
      if (i === 0 && LIBELLE_LARGE.has(it.id)) {
        tr.append(h('td', { class: 'fam large' + (g.famille.length > 22 ? ' long' : ''), colspan: 2, rowspan: g.items.length, text: g.famille }));
      } else if (i === 0 && it.vide && it.titre) {
        if (it.titreLarge) { tr.append(h('td', { class: 'titre', colspan: 5, text: it.titre })); tbody.append(tr); return; }   // ex. « GAMME CLASSIC » sur toute la largeur
        tr.append(h('td', { class: 'titre', colspan: 2, text: it.titre }));          // ex. « Simple vitrage » (ligne 17 du XLS)
      } else if (i === 0) {
        if (!SANS_IMAGE_PROPRE.has(it.id)) {
          const img = h('td', { class: 'img', rowspan: IMAGE_SPAN[it.id] || g.items.length });
          if (IMAGES[it.id]) img.append(h('img', { src: `images/${IMAGES[it.id]}.png`, alt: '' }));
          if (it.imgTexte) img.append(h('span', { class: 'img-texte', text: it.imgTexte }));
          tr.append(img);
        }
        const fam = h('td', { class: 'fam', rowspan: g.items.length }, h('span', { class: AVEC_CERCLE.has(it.id) ? 'cercle' : '', text: g.famille }));
        if (g.codeFamille) fam.append(h('small', { text: g.codeFamille }));
        if (g.famille === 'Jonc') fam.append(h('small', { id: 'couleurJonc' }));
        tr.append(fam);
      }
      lignesG.push(tr);
      if (it.vide) { tr.append(h('td', { class: 'code', text: it.texteCode || '' }), h('td', { class: 'lg' }), h('td', { class: 'q' })); tbody.append(tr); return; }
      const codeTd = h('td', { class: 'code' });
      const lg = it.longueur ? String(it.longueur) : it.largeur ? String(it.largeur) : (it.texteLong || it.edi || '');
      const qTd = h('td', { class: 'q' });
      let calc = null;
      if (it.calcule) {
        calc = h('span', { class: 'calc' });
        qTd.append(calc);
        const pk = GAMME.roles.paumelles.indexOf(it.id);          // jeux de paumelles bois : ajustement manuel (+ ou −)
        if (pk >= 0) qTd.append(lier(h('input', { class: 'manuel', type: 'text', inputmode: 'numeric', title: 'Ajustement manuel (+ ou −)', 'aria-label': 'Ajustement ' + (it.libelle || it.famille || lg), autocomplete: 'off', placeholder: '±' }),
          () => (etat.ajust['p' + pk] || ''), v => { ajuster('p' + pk, v); }));
        if (it.id.startsWith('G')) {      // ajout manuel (point D) sur chaque longueur de couvre-joint plat
          const k = GAMME.roles.couvreJoint.indexOf(it.id);
          if (k >= 0) qTd.append(lier(h('input', { class: 'manuel', type: 'text', inputmode: 'numeric', title: 'Ajout manuel (+ ou −)', 'aria-label': 'Ajout manuel ' + lg, autocomplete: 'off', placeholder: '±' }),
            () => (etat.manuel[k] || ''), v => { etat.manuel[k] = nombre(v); }));
        }
      } else {
        const montant = LIGNES_AUTO.has(it.id);                       // lignes à ajout automatique (Montant 2500, Jeu 6 / Jeu 8 alu) : la case affiche le total
        const saisie = lier(h('input', { type: 'text', inputmode: 'decimal', 'aria-label': `${it.libelle || it.famille} ${lg}`, autocomplete: 'off' }),
          () => { const a = montant ? autoLigne(it.id) : 0; return a ? fmt(nombre(etat.qte[it.id]) + a) : etat.qte[it.id]; },
          v => {
            const a = montant ? autoLigne(it.id) : 0;
            if (a) { const x = Math.max(0, nombre(v) - a); if (x) etat.qte[it.id] = String(x); else delete etat.qte[it.id]; }
            else if (v === '') delete etat.qte[it.id]; else etat.qte[it.id] = v;
          });
        qTd.append(saisie); if (montant) champMontant = saisie;
      }
      const lgTd = h('td', { class: lg.length > 5 ? 'lg long' : 'lg', text: lg });
      tr.append(codeTd, lgTd, qTd);
      tbody.append(tr);
      lignes[it.id] = { item: it, tr, codeTd, lgTd, calc, qTd, saisie: LIGNES_AUTO.has(it.id) ? champMontant : null };
    });
    if (g.items.some(x => x.seulement)) groupesCond.push({ rows: lignesG, items: g.items, cells: [...lignesG[0].querySelectorAll(':scope > td.img, :scope > td.fam')] });
  }
  return h('table', { class: 'profils' },
    h('colgroup', {}, ['21%', '22%', '16%', '16%', '25%'].map(w => h('col', { style: `width:${w}` }))),
    h('thead', {}, h('tr', {}, h('th', { colspan: 2, text: titre }), h('th', { text: 'code KTY' }), h('th', { text: 'Longueur' }), h('th', { text: 'Quantité' }))), tbody);
}

// ---------- panneau de droite : en-tête, liste des produits, accessoires ----------
let lignesProduits = [];
const lignesAcc = {};
let rowLaquage;

function champEntete(libelle, champ) { return [h('label', { text: libelle }), champ]; }
function construirePanneau() {
  const e = () => etat.entete;
  const selectFin = lier(h('select', { class: 'ecran-seulement', 'aria-label': 'Finition' }, FINITIONS.map(f => h('option', { value: f, text: NOM_FINITION[f] }))),
    () => e().finition, v => { const avant = e().finition; e().finition = v; if (avant && avant !== v) changerCodesProduits(v); });
  const ral = lier(h('input', { type: 'text', class: 'ecran-seulement', placeholder: 'RAL demandé (ex. RAL 5003)', 'aria-label': 'RAL demandé', autocomplete: 'off', id: 'champRal' }), () => e().ral, v => { e().ral = v; });
  const bouton = mode => h('button', { type: 'button', 'aria-pressed': 'false', 'data-mode': mode, text: mode, onclick: () => { e().mode = mode; maj(); } });
  const devis = h('div', { class: 'devis' }, bouton('DEVIS'), h('span', { text: 'OU' }), bouton('COMMANDE'));
  const tete = h('div', { class: 'entete-panneau' },
    h('div', { class: 'gamme' }, h('b', { text: 'KTY' }), h('span', { class: 'titre-gamme' }, h('span', { class: 'gamme-nom' }, 'GAMME ', h('span', { class: 'rouge', text: GAMME.nom.toUpperCase() })), h('span', { class: 'fax', text: 'mail :  kty.chassieu@kty.fr' })), lier(h('input', { type: 'text', 'aria-label': 'Page', placeholder: 'Page', style: 'width:60px' }), () => e().page, v => { e().page = v; })),
    champEntete('Société :', lier(h('input', { type: 'text', autocomplete: 'off' }), () => e().societe, v => { e().societe = v; })),
    champEntete('Réf chantier :', lier(h('input', { type: 'text', autocomplete: 'off' }), () => e().chantier, v => { e().chantier = v; })),
    champEntete('Niveau :', lier(h('input', { type: 'text', autocomplete: 'off', placeholder: 'ex. R+1' }), () => e().niveau, v => { e().niveau = v; })),
    champEntete('FINITION :', h('div', {}, selectFin, ral, h('div', { class: 'print-seulement', id: 'finTxt' }))),
    devis,
  );

  const corpsProduits = h('tbody', { id: 'produits' });
  const corpsFantomes = h('tbody', { id: 'fantomes' });            // produits retirés depuis la version figée
  const produits = h('table', { class: 'liste' },
    h('colgroup', {}, h('col', { class: 'c1' }), h('col', { class: 'c2' }), h('col', { class: 'c3' }), h('col', { class: 'c4' }), h('col', { style: 'width:112px', class: 'sup' })),
    h('thead', {}, h('tr', {}, h('th', { text: 'CODE' }), h('th', { colspan: 2, text: 'Désignation' }), h('th', { text: 'Qts' }), h('th', { class: 'sup' }))),
    corpsProduits, corpsFantomes);

  // Accessoires : dessins à gauche (clip / éclisse / équerre, joints), comme dans le XLS
  const IMG_ACC = GAMME.imgAcc;      // éclisse, clip, équerre, joints, cale, mousse : un seul dessin comme dans le XLS
  const SANS_IMAGE = new Set(['A34', 'A35']);
  const corpsAcc = h('tbody');
  rowLaquage = h('tr', { class: 'acc', hidden: true },
    h('td', { colspan: 2, text: 'Forfait laquage' }), h('td', { class: 'code-p', text: '500', title: 'Code interne du forfait laquage' }), h('td', { text: 'OUI' }), h('td', { class: 'n' }, h('div', { class: 'auto', text: '1' })), h('td', { class: 'sup' }));
  corpsAcc.append(rowLaquage);
  for (const a of FICHE.accessoires) {
    const cellule = a.auto
      ? h('div', { class: 'auto' })
      : lier(h('input', { type: 'text', inputmode: 'decimal', 'aria-label': a.libelle, autocomplete: 'off' }), () => etat.accessoires[a.id], v => { if (v === '') delete etat.accessoires[a.id]; else etat.accessoires[a.id] = v; });
    const bloc = IMG_ACC[a.id];
    const cellules = [];
    if (bloc) cellules.push(h('td', { class: 'img', rowspan: bloc.lignes }, bloc.img ? h('img', { src: `images/${bloc.img}.png`, alt: '' }) : null));
    const repere = /^Joint 6 mm/.test(a.libelle) ? 'orange' : /^Joint 8 mm/.test(a.libelle) ? 'vert' : '';      // repères de couleur des joints (10 et 12 mm : aucun)
    cellules.push(h('td', { colspan: SANS_IMAGE.has(a.id) ? 2 : 1, class: repere ? 'repere-' + repere : '', text: a.libelle, title: DESIGNATION.get(a.code) || '' }));
    const codeTd = h('td', { class: 'code-p', text: affCode(a, null, a.code) });
    const nTd = h('td', { class: 'n' }, cellule);
    if (a.auto) nTd.append(lier(h('input', { class: 'manuel', type: 'text', inputmode: 'numeric', title: 'Ajustement manuel (+ ou −) : par exemple − le nombre d\'équerres déjà chez le client', 'aria-label': 'Ajustement ' + a.libelle, autocomplete: 'off', placeholder: '±' }),
      () => (etat.ajust[CLE_AJUST[a.auto]] || ''), v => { ajuster(CLE_AJUST[a.auto], v); }));
    cellules.push(codeTd, h('td', { text: a.edi }), nTd, h('td', { class: 'sup' }));
    const tr = h('tr', { class: 'acc' }, cellules);
    corpsAcc.append(tr);
    lignesAcc[a.id] = { a, tr, cellule, codeTd, nTd };
  }
  const accessoires = h('table', { class: 'liste acc-table' },
    h('colgroup', {}, h('col', { class: 'a1' }), h('col', { class: 'a2' }), h('col', { class: 'a3' }), h('col', { class: 'a4' }), h('col', { class: 'a5' }), h('col', { style: 'width:28px', class: 'sup' })),
    corpsAcc);
  return h('div', { class: 'panneau' }, tete, produits, accessoires);
}

// Début des blocs de porte : une huisserie, ou la ligne qui suit une béquille.
const debutBloc = (L, i) => i === 0 || rangProduit(L[i].designation) === 0 && !ESTBEQUILLE.test(L[i - 1].designation) || ESTBEQUILLE.test(L[i - 1].designation);
function dupliquerBloc(i) {
  const L = etat.produits; let fin = i + 1;
  while (fin < L.length && !debutBloc(L, fin)) fin++;
  L.splice(fin, 0, ...L.slice(i, fin).map(x => ({ ref: x.ref, designation: x.designation, qte: x.qte })));
  rendreProduits(); maj(); annoncer(`Porte copiée (${fin - i} ligne${fin - i > 1 ? 's' : ''}) : changez la taille ou la quantité.`);
}
// Déplacer une ligne de la liste CODE / Désignation (flèches ▲ ▼ ou Alt + ↑ / ↓ dans une case) : les lignes ne sont plus à retaper pour les remettre au bon endroit.
function deplacerProduit(i, d, col = -1, bouton = '') {
  const L = etat.produits, j = i + d;
  if (j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]];
  rendreProduits(); maj();
  const tr = lignesProduits[j]?.tr; if (!tr) return;
  (col >= 0 ? tr.querySelectorAll('input')[col] : tr.querySelector(bouton))?.focus();
}
function rendreProduits() {
  const corps = $('produits'); corps.replaceChildren(); lignesProduits = [];
  etat.produits.forEach((p, i) => {
    const copier = debutBloc(etat.produits, i) ? h('button', { type: 'button', class: 'retirer copier', title: 'Copier cette porte (toutes les lignes du bloc)', 'aria-label': 'Copier la porte', text: '⧉', onclick: () => dupliquerBloc(i) }) : null;
    const tr = h('tr', { onkeydown: ev => { if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { ev.preventDefault(); deplacerProduit(i, ev.key === 'ArrowUp' ? -1 : 1, [...tr.querySelectorAll('input')].indexOf(ev.target)); } } },
      h('td', {}, h('input', { type: 'text', class: 'code-p', value: p.ref, 'aria-label': 'Code', autocomplete: 'off', oninput: ev => { p.ref = ev.target.value; SANS_EQUIVALENT.delete(p); tr.classList.remove('sans-code'); maj(); } })),
      h('td', { colspan: 2 }, h('input', { type: 'text', value: p.designation, 'aria-label': 'Désignation', autocomplete: 'off', oninput: ev => { p.designation = ev.target.value; maj(); } })),
      h('td', { class: 'n' }, h('input', { type: 'text', inputmode: 'decimal', value: p.qte, 'aria-label': 'Quantité', autocomplete: 'off', oninput: ev => { suivreCouvercles(p, ev.target.value); p.qte = ev.target.value; maj(); } })),
      h('td', { class: 'sup' }, h('button', { type: 'button', class: 'retirer monter', title: 'Monter cette ligne (Alt + ↑)', 'aria-label': 'Monter la ligne', text: '▲', disabled: i === 0, onclick: () => deplacerProduit(i, -1, -1, '.monter') }),
        h('button', { type: 'button', class: 'retirer descendre', title: 'Descendre cette ligne (Alt + ↓)', 'aria-label': 'Descendre la ligne', text: '▼', disabled: i === etat.produits.length - 1, onclick: () => deplacerProduit(i, 1, -1, '.descendre') }),
        copier, h('button', { type: 'button', class: 'retirer', title: 'Retirer cette ligne', 'aria-label': 'Retirer', text: '×', onclick: () => { etat.produits.splice(i, 1); rendreProduits(); maj(); } })));
    if (SANS_EQUIVALENT.has(p)) tr.classList.add('sans-code');
    corps.append(tr); lignesProduits.push({ p, tr });
  });
  // Lignes vides : on peut y écrire directement ; la première frappe crée la ligne de produit (quantité 1 si on commence par le code ou la désignation)
  const creer = (champ, col) => ev => {
    const p = { ref: '', designation: '', qte: champ === 'qte' ? ev.target.value : '1' }; if (champ !== 'qte') p[champ] = ev.target.value;
    etat.produits.push(p); rendreProduits(); maj();
    const i = lignesProduits[lignesProduits.length - 1]?.tr.querySelectorAll('input')[col]; if (i) { i.focus(); i.setSelectionRange?.(i.value.length, i.value.length); }
  };
  for (let i = etat.produits.length; i < PRODUITS_VIDES_MIN; i++) corps.append(h('tr', { class: 'vide-produit' },
    h('td', {}, h('input', { type: 'text', class: 'code-p', 'aria-label': 'Code (ligne libre)', autocomplete: 'off', oninput: creer('ref', 0) })),
    h('td', { colspan: 2 }, h('input', { type: 'text', 'aria-label': 'Désignation (ligne libre)', autocomplete: 'off', oninput: creer('designation', 1) })),
    h('td', { class: 'n' }, h('input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Quantité (ligne libre)', autocomplete: 'off', oninput: creer('qte', 2) })),
    h('td', { class: 'sup' })));
}

// ---------- mise à jour ----------
let message = '', minuteur;
function annoncer(texte) { message = texte; clearTimeout(minuteur); minuteur = setTimeout(() => { message = ''; maj(); }, 3500); maj(); }

const calculerFiche = () => calculer(etat, { roles: GAMME.roles });      // mêmes règles de calcul pour toutes les gammes
function valeursAccessoires(r) {
  return Object.fromEntries(FICHE.accessoires.map(a => [a.id, a.auto === 'clip' ? r.clips : a.auto === 'equerre' ? r.equerres : a.auto === 'mousse' ? r.mousse : nombre(etat.accessoires[a.id])]));
}
const instantaneCourant = r => instantane(r.qte, valeursAccessoires(r), etat.produits);

// ---------- suivi des modifications (version figée) ----------
const dateFr = iso => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '');
function marquer(td, ch) {                                // colore une case selon son changement : ajouté / modifié / retiré
  if (!td) return;
  td.classList.remove('chg-ajout', 'chg-modif', 'chg-retrait');
  td.querySelectorAll(':scope > .avant').forEach(x => x.remove());
  td.title = '';
  if (!ch) return;
  td.classList.add('chg-' + ch.type);
  td.append(h('span', { class: 'avant', text: ch.type === 'ajout' ? 'ajouté' : `avant ${fmt(ch.avant)}` }));
  td.title = ch.type === 'ajout' ? 'Ajouté depuis la version figée' : `${libelleType[ch.type]} : avant ${fmt(ch.avant)}, maintenant ${fmt(ch.apres)}`;
}
function majRevision(r) {
  const rev = etat.revision, diff = rev.base ? comparer(rev.base, instantaneCourant(r)) : null;
  for (const L of Object.values(lignes)) marquer(L.qTd, diff?.lignes[L.item.id]);
  for (const { a, nTd } of Object.values(lignesAcc)) marquer(nTd, diff?.acc[a.id]);
  for (const { p, tr } of lignesProduits) marquer(tr.querySelector('td.n'), diff?.produits[clePdt(p)]);
  $('fantomes').replaceChildren(...(diff ? diff.retires.map(x => h('tr', { class: 'fantome' },
    h('td', { text: x.ref }), h('td', { colspan: 2, text: `${x.designation || ''} (retiré)` }),
    h('td', { class: 'n chg-retrait' }, h('span', { class: 'avant', text: `avant ${fmt(x.avant)}` })), h('td', { class: 'sup' }))) : []));
  const b = $('revision'); b.hidden = !rev.base;
  $('btnFiger').textContent = rev.base ? 'Valider les modifications' : 'Figer cette version';
  $('btnSuivi').hidden = !rev.base;
  if (!rev.base) return;
  const modif = diff.nb > 0;
  b.classList.toggle('hors-impression', !modif); b.classList.toggle('modifiee', modif);
  document.body.classList.toggle('avec-suivi', modif);
  b.querySelector('strong').textContent = modif
    ? `MODIFICATION n°${rev.numero + 1} — par rapport à la version n°${rev.numero} du ${dateFr(rev.date)} (${diff.nb} changement${diff.nb > 1 ? 's' : ''})`
    : `Version n°${rev.numero} figée le ${dateFr(rev.date)}. Toute modification apparaîtra en couleur.`;
  b.querySelector('.legende').hidden = !modif;
}
function figer() {
  const rev = etat.revision, courant = instantaneCourant(calculerFiche());
  if (rev.base) {
    const d = comparer(rev.base, courant);
    if (!d.nb) { annoncer('Aucune modification depuis la version figée.'); return; }
    if (!confirm(`Valider les ${d.nb} modification(s) et figer la version n°${rev.numero + 1} ?\nLes couleurs repartiront de cette nouvelle version.`)) return;
    rev.numero++;
  }
  rev.base = courant; rev.date = new Date().toISOString(); maj();
  annoncer(rev.numero ? `Version n°${rev.numero} figée.` : 'Version figée : les prochaines modifications apparaîtront en couleur.');
}
function arreterSuivi() {
  if (!confirm('Arrêter le suivi des modifications ? Les couleurs disparaissent et la version figée est oubliée.')) return;
  etat.revision = { numero: 0, base: null, date: null }; maj();
}
function construireRevision() {                           // bandeau imprimé en haut de la fiche quand elle a été modifiée
  return h('div', { class: 'revision', id: 'revision', hidden: true }, h('strong'),
    h('span', { class: 'legende' }, h('i', { class: 'chg-ajout', text: 'ajouté' }), h('i', { class: 'chg-modif', text: 'modifié (avant X)' }), h('i', { class: 'chg-retrait', text: 'retiré (avant X)' })));
}

// Lignes « anodisé seulement » (n'existent plus dans les autres finitions) et lignes de remplissage : les deux tableaux gardent la même hauteur
function majLignesConditionnelles() {
  const fin = etat.entete.finition, dep = GAMME.deplacementAnodise;
  if (dep && lignes[dep.avant]) {                                           // déplace les lignes (avec leurs cases de saisie) d'un tableau à l'autre
    const rows = dep.ids.map(id => lignes[id].tr);
    if (fin === 'ANODISÉ') { const ancre = tbodies.gauche.querySelector('tr.remplissage'); rows.forEach(tr => tbodies.gauche.insertBefore(tr, ancre)); }
    else rows.forEach(tr => tbodies.droite.insertBefore(tr, lignes[dep.avant].tr));
  }
  for (const L of Object.values(lignes)) if (L.item.seulement) L.tr.hidden = !L.item.seulement.includes(fin);
  for (const G of groupesCond) {
    const visibles = G.rows.filter(tr => !tr.hidden);
    G.rows.forEach(tr => tr.classList.remove('groupe'));
    if (!visibles.length) continue;
    visibles[0].prepend(...G.cells); G.cells.forEach(c => { c.rowSpan = visibles.length; }); visibles[0].classList.add('groupe');
  }
  const reel = cote => tbodies[cote] ? [...tbodies[cote].children].filter(tr => !tr.classList.contains('remplissage') && !tr.hidden).length : 0;
  const L = reel('gauche'), M = reel('droite'), T = Math.max(GAMME.id === 'classic' ? 41 : 0, L, M);
  for (const [cote, n] of [['gauche', T - L], ['droite', T - M]]) [...(tbodies[cote]?.querySelectorAll('tr.remplissage') || [])].forEach((tr, i) => { tr.hidden = i >= n; });
  document.body.classList.toggle('grille-dense', GAMME.id === 'classic' && T > 41);          // plus de lignes : un peu plus serrées pour tenir sur une page
}
function maj() {
  majLignesConditionnelles();
  const r = calculerFiche();
  const e = etat.entete, fin = e.finition, alertes = [...r.alertes.map(t => ({ t }))];
  const nomFin = libelleFinition(e);
  for (const [id, L] of Object.entries(lignes)) {
    const code = L.item.codes[fin];
    L.codeTd.textContent = affCode(L.item, fin, code) ?? '—';
    L.codeTd.classList.toggle('absent', !code);
    const rouge = code ? L.item.rouge?.[fin] : null;                       // codes nouveaux de l'édition : en rouge comme sur le bon de commande de novembre 2026
    L.codeTd.classList.toggle('nouveau', !!rouge); L.lgTd.classList.toggle('nouveau', rouge === 'cl');
    L.codeTd.title = code ? (DESIGNATION.get(code) || '') : `Pas de code en ${nomFin} pour cette ligne`;
    const q = r.qte[id] || 0;
    if (L.saisie) {                                          // ligne Montant 2500 : info « dont N pour traverses » au survol
      const a = autoLigne(id);
      L.saisie.title = a ? (id === GAMME.roles.montants[0] ? `dont ${a} pour les traverses (ajoutés automatiquement)` : `dont ${a} d'après les huisseries double alu type B (ajoutés automatiquement)`) : '';
      if (document.activeElement !== L.saisie) L.saisie.value = a ? fmt(nombre(etat.qte[id]) + a) : (etat.qte[id] ?? '');
    }
    if (L.calc) { L.calc.textContent = fmt(q); L.calc.classList.toggle('zero', !q); }
    L.tr.classList.toggle('rempli', q !== 0);
    if (q > 0 && !code) {
      const dispo = Object.keys(L.item.codes).map(f => NOM_FINITION[f] === 'RAL (à définir ou demandé)' ? 'RAL' : f);
      const nom = `« ${L.item.libelle || L.item.famille} ${L.item.longueur || L.item.largeur || ''} »`;
      alertes.push({ t: dispo.length ? `${nom} n'existe plus qu'en ${dispo.join(', ')} : pas de code en ${nomFin}.` : `Pas de code pour ${nom} : ajoutez-le avec « + Ligne libre ».` });
    }
  }
  $('couleurJonc').textContent = couleurJonc(fin, e.ral);
  $('finTxt').textContent = nomFin;
  $('champRal').hidden = fin !== 'RAL';
  document.querySelectorAll('.devis button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === e.mode)));
  rowLaquage.hidden = fin !== 'RAL';
  const accVals = valeursAccessoires(r);
  for (const { a, tr, cellule, codeTd } of Object.values(lignesAcc)) {
    codeTd.textContent = affCode(a, null, a.code);
    codeTd.classList.toggle('nouveau', !!a.rouge?.[etat.entete.finition]);
    const q = accVals[a.id];
    if (a.auto) { cellule.textContent = q ? fmt(q) : '0'; cellule.classList.toggle('zero', !q); }
    tr.classList.toggle('rempli', q > 0);
  }
  for (const { p, tr } of lignesProduits) tr.classList.toggle('rempli', nombre(p.qte) !== 0);
  document.querySelectorAll('.entete-panneau input[type=text]').forEach(i => {      // à l'impression, un texte long (société, chantier) rétrécit pour tenir dans la case
    const n = i.value.length; i.classList.toggle('txt-long1', n > 27 && n <= 33); i.classList.toggle('txt-long2', n > 33 && n <= 40); i.classList.toggle('txt-long3', n > 40);
  });
  majRevision(r); majTraverses();
  // Lignes vides de la liste : la ligne « Forfait laquage » (RAL, 2 lignes) et les produits retirés affichés par le suivi (1 ligne chacun, plus 1 pour le bandeau de modification) prennent leur place, pour que la fiche reste sur une page
  const vides = [...document.querySelectorAll('tr.vide-produit')], pris = (fin === 'RAL' ? 2 : 0) + $('fantomes').children.length + (document.body.classList.contains('avec-suivi') ? 1 : 0);
  vides.forEach((tr, i) => { tr.hidden = i >= vides.length - pris; });
  {                                                                // lisses et clips de lisse doivent aller ensemble (rappel, pas bloquant)
    const somme = (src, ids) => ids.reduce((t, i) => t + nombre(src[i]), 0);
    const lisses = somme(r.qte, gammeId === 'classic' ? ['G4', 'G5'] : ['G2', 'G3', 'G4']);
    const clips = somme(etat.accessoires, ['A45', 'A46']) + somme(r.qte, [gammeId === 'classic' ? 'G45' : 'G43']);
    if (lisses > 0 && clips === 0) alertes.push({ t: 'Des lisses sont saisies mais aucun clip de lisse : pensez à en ajouter.', info: true });
    if (clips > 0 && lisses === 0) alertes.push({ t: 'Des clips de lisse sont saisis mais aucune lisse : vérifiez.', info: true });
  }
  if (fin === 'RAL' && !e.ral) alertes.push({ t: 'Finition RAL : indiquez le RAL demandé dans l\'en-tête (sinon « RAL À DÉFINIR » est imprimé).', info: true });
  if (message) alertes.push({ t: message, info: true });
  const zone = $('alertes');
  zone.replaceChildren();
  if (alertes.length) zone.append(h('ul', {}, alertes.map(a => h('li', { class: a.info ? 'info' : '', text: a.t }))));
  sauver();
}

// ---------- options de calcul ----------
function optNbLg(titre, aide, tableau, i) {
  const nb = lier(h('input', { type: 'text', inputmode: 'numeric', 'aria-label': titre + ' : nombre', autocomplete: 'off' }), () => etat.options[tableau][i].nb, v => { etat.options[tableau][i].nb = v; });
  const lg = lier(h('select', { 'aria-label': titre + ' : longueur' }, LG_COUVRE_JOINT.slice(0, GAMME.roles.couvreJoint.length).map(x => h('option', { value: String(x), text: fmtLg(x) }))), () => String(etat.options[tableau][i].lg), v => { etat.options[tableau][i].lg = parseFloat(v); });
  return h('div', { class: 'option' }, h('span', { class: 'titre', text: titre }), h('div', { class: 'ligne' }, nb, lg), h('p', { class: 'aide', text: aide }));
}
function optNbLarg(titre, aide, cle, largeurs) {
  const nb = lier(h('input', { type: 'text', inputmode: 'numeric', 'aria-label': titre + ' : nombre', autocomplete: 'off' }), () => etat.options[cle].nb, v => { etat.options[cle].nb = v; });
  const lg = lier(h('select', { 'aria-label': titre + ' : largeur' }, largeurs.map(x => h('option', { value: String(x), text: x + ' mm' }))), () => String(etat.options[cle].largeur), v => { etat.options[cle].largeur = parseInt(v, 10); });
  return h('div', { class: 'option' }, h('span', { class: 'titre', text: titre }), h('div', { class: 'ligne' }, nb, lg), h('p', { class: 'aide', text: aide }));
}
function optSimple(titre, aide, cle) {
  const c = lier(h('input', { type: 'text', inputmode: 'numeric', 'aria-label': titre, autocomplete: 'off' }), () => etat.options[cle], v => { etat.options[cle] = v; });
  return h('div', { class: 'option' }, h('span', { class: 'titre', text: titre }), h('div', { class: 'ligne' }, c), h('p', { class: 'aide', text: aide }));
}
// Traverses : le type de cloison (fenêtre ci-dessous) remplit cette case ; on peut toujours la corriger à la main
function optTraverses() {
  const o = optSimple('Traverses : montants de 2500 à compléter en équerres', 'Ajoute 2 équerres par montant. Rempli automatiquement par le type de cloison, corrigeable à la main.', 'traverses');
  o.append(h('p', { class: 'aide', id: 'resumeTraverses' }), h('button', { type: 'button', class: 'bouton', text: 'Type de cloison…', onclick: () => ouvrirCloison() }));
  return o;
}
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const detailCloison = c => c.lignes.map(l => `${l.type.nom} × ${l.modules}`).join(', ');
function majTraverses() {
  const el = $('resumeTraverses'); if (!el) return;
  const c = traversesCloison(etat.cloison);
  el.textContent = !c.lignes.length ? 'Type de cloison non renseigné.'
    : !c.traverses ? `${detailCloison(c)} : pas de traverse.`
    : `${detailCloison(c)} : ${pluriel(c.traverses, 'traverse')} (${pluriel(c.montants, 'montant')} de 2500${etat.cloison.h2500 ? ', comptés à part' : ', ajoutés à la ligne Montant 2500'}) → +${c.equerres} équerres.`;
}
// Petit formulaire « type de cloison » : proposé à chaque nouvelle fiche, ou depuis les options
// Portes (Classic) : nombre de jeux de paumelles tapé dans le formulaire ; ils remplissent les lignes Jeu 3 alu / Jeu 4 alu, et le Jeu 4 bois TH (absent du tableau) va dans la liste des produits
const CODES_BOIS_TH = { '9005 MAT': '8164', '7016 FT': '007613', 'BLANC 9016': '000481', 'ANODISÉ': '000901', 'RAL': '000486' };
const produitBoisTH = () => etat.produits.find(p => Object.values(CODES_BOIS_TH).includes(p.ref));
const CODES_ALU4 = { '9005 MAT': '8163', '7016 FT': '007612', 'BLANC 9016': '000743', 'ANODISÉ': '000970', 'RAL': '000916' };       // Jeu 4 paumelles alu : plus de ligne dans la grille (bon de commande de novembre 2026), il va dans la liste
const produitAlu4 = () => etat.produits.find(p => Object.values(CODES_ALU4).includes(p.ref));
function ouvrirCloison() {
  const c0 = etat.cloison;
  const avecPortes = GAMME.id === 'classic';
  const PORTES = [
    { id: 'D45', nom: 'Portes alu SV (simple vitrage)', aide: 'Jeu 3 paumelles alu', lire: () => etat.qte.D45 },
    { id: 'alu4', nom: 'Portes alu isolant (et CA toute hauteur)', aide: 'Jeu 4 paumelles alu, ajouté à la liste des produits', lire: () => produitAlu4()?.qte },
    { id: 'boisTH', nom: 'Portes bois toute hauteur', aide: 'Jeu 4 paumelles bois TH, ajouté à la liste des produits', lire: () => produitBoisTH()?.qte },
  ];
  const champsPortes = Object.fromEntries(PORTES.map(p => [p.id, h('input', { type: 'text', inputmode: 'numeric', 'aria-label': `Jeux de paumelles : ${p.nom}`, autocomplete: 'off', placeholder: '0', value: p.lire() || '' })]));
  const lignesPortes = PORTES.map(p => h('label', { class: 'ligne-cloison' }, h('span', { class: 'nom', text: p.nom }), champsPortes[p.id], h('span', { class: 'aide', text: p.aide })));
  const champs = Object.fromEntries(TYPES_CLOISON.map(t => [t.id, h('input', { type: 'text', inputmode: 'numeric', 'aria-label': `Nombre de modules ${t.nom}`, autocomplete: 'off', placeholder: '0', value: c0.modules[t.id] || '' })]));
  const h2500 = h('input', { type: 'checkbox', id: 'cloison2500' }); h2500.checked = !!c0.h2500;
  const lignes = TYPES_CLOISON.map(t => h('label', { class: 'ligne-cloison' }, h('span', { class: 'nom', text: t.nom }), champs[t.id], h('span', { class: 'aide', text: t.par ? (t.par === 1 ? '1 traverse par module' : '2 traverses par module (allège + imposte)') : 'pas de traverse' })));
  const resume = h('p', { class: 'bib-message' });
  const fermer = () => { f.remove(); document.body.style.overflow = ''; };
  const lire = () => ({ modules: Object.fromEntries(TYPES_CLOISON.map(t => [t.id, champs[t.id].value.replace(/[^0-9]/g, '')]).filter(([, v]) => v)), h2500: h2500.checked });
  const rafraichir = () => {
    for (const i of [...Object.values(champs), ...Object.values(champsPortes)]) i.value = i.value.replace(/[^0-9]/g, '');
    const c = lire(), r = traversesCloison(c);
    resume.textContent = !r.lignes.length ? 'Indiquez le nombre de modules de chaque type de cloison de la fiche.' : !r.traverses ? 'Pas de traverse : rien à ajouter.'
      : `${pluriel(r.traverses, 'traverse')}, ${pluriel(r.montants, 'montant')} de 2500 : l'outil ajoute ${r.equerres} équerres.`;
  };
  const valider = () => {
    const avant = Object.values(c0.modules || {}).some(v => nombre(v) > 0);
    etat.cloison = lire();
    const r = traversesCloison(etat.cloison);
    if (!r.lignes.length && avant) { etat.options.traverses = ''; etat.options.montantsTraverses = ''; }      // tout remis à 0 : on retire aussi ce que le formulaire avait ajouté
    if (r.lignes.length) { etat.options.traverses = String(r.option || ''); etat.options.montantsTraverses = etat.cloison.h2500 ? '' : String(r.montants || ''); }
    if (avecPortes) {                                                  // case vidée ou à 0 = on retire la valeur
      { const v = champsPortes.D45.value.replace(/[^0-9]/g, ''); if (nombre(v) > 0) etat.qte.D45 = v; else delete etat.qte.D45; }
      { const v = champsPortes.alu4.value.replace(/[^0-9]/g, ''), p4 = produitAlu4();
        if (nombre(v) > 0) { const ref = CODES_ALU4[etat.entete.finition] || ''; if (p4) { p4.qte = v; p4.ref = ref || p4.ref; } else ajouterProduit({ ref, designation: 'Jeu 4 pau. alu toute hauteur', qte: v }); rendreProduits(); }
        else if (p4) { etat.produits.splice(etat.produits.indexOf(p4), 1); rendreProduits(); } }
      const v = champsPortes.boisTH.value.replace(/[^0-9]/g, ''), p = produitBoisTH();
      if (nombre(v) > 0) { const ref = CODES_BOIS_TH[etat.entete.finition] || ''; if (p) { p.qte = v; p.ref = ref || p.ref; } else ajouterProduit({ ref, designation: 'Jeu 4 pau. bois toute hauteur', qte: v }); rendreProduits(); }
      else if (p) { etat.produits.splice(etat.produits.indexOf(p), 1); rendreProduits(); }
    }
    fermer(); remplir(); maj();
  };
  [...Object.values(champs), ...Object.values(champsPortes), h2500].forEach(e => e.addEventListener('input', rafraichir));
  Object.values(champs).forEach(i => i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); valider(); } }));
  const f = h('div', { class: 'fenetre cloison hors-impression', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Type de cloison', onkeydown: ev => { if (ev.key === 'Escape') fermer(); } },
    h('div', { class: 'fenetre-contenu', style: 'max-width:560px' },
      h('div', { class: 'fenetre-tete' }, h('h2', { text: 'Types de cloison et portes' })),
      h('p', { class: 'aide', text: 'Indiquez le nombre de modules de chaque type présent sur la fiche (plusieurs types possibles). Les équerres des traverses sont calculées pour vous. Vous pouvez passer cette étape.' }),
      lignes,
      h('label', { class: 'case' }, h2500, ' Cloison de 2500 de haut'),
      h('p', { class: 'aide', text: 'Sinon, les montants de 2500 des traverses sont ajoutés automatiquement à la ligne Montant 2500 : ne les saisissez plus vous-même. Si la cloison fait 2500 de haut, ils sont comptés à part : cochez la case, l\'outil ajoute alors toutes les équerres des traverses.' }),
      avecPortes ? [h('h3', { text: 'Portes : nombre de jeux de paumelles' }),
        h('p', { class: 'aide', text: 'Les jeux de paumelles alu sont retirés du Jeu 3 paumelles bois (calculé avec les huisseries). Remplace l\'option « Portes CA » : remplissez bien cette partie en début de fiche.' }), ...lignesPortes,
        h('p', { class: 'aide', text: 'Les huisseries double alu type B et leurs jeux de 6 ou 8 paumelles s\'ajoutent avec le bouton « + Huisseries… » ou « + Porte complète… ».' })] : null,
      resume,
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { type: 'button', class: 'bouton principal', text: 'Valider', onclick: valider }), h('button', { type: 'button', class: 'bouton', text: 'Passer', onclick: fermer }))));
  document.body.append(f); document.body.style.overflow = 'hidden'; rafraichir(); Object.values(champs)[1].focus();
}
function construireOptions() {
  $('options').append(
    optNbLg('Montants D, M, MS de doublage — ligne 1', 'Retire 1 couvre-joint plat par montant, sur la longueur choisie.', 'doublage', 0),
    optNbLg('Montants D, M, MS de doublage — ligne 2', 'Même règle, pour une 2e longueur.', 'doublage', 1),
    optNbLg('Montants M et MS renforcés — ligne 1', 'Ajoute 2 couvre-joints plats par montant, et 2 équerres.', 'renfort', 0),
    optNbLg('Montants M et MS renforcés — ligne 2', 'Même règle, pour une 2e longueur.', 'renfort', 1),
    optTraverses(),
    optSimple('Montants de 2500 pour les traverses', 'Ajoutés automatiquement à la ligne Montant 2500 : ne les saisissez plus vous-même. Modifiable.', 'montantsTraverses'),
    optSimple('Départs en lisse', 'Retire 2 équerres et 5 m de mousse départ par départ en lisse.', 'departsLisse'),
    optNbLarg('Portes CA simples', 'Retire ces portes des jeux de paumelles bois (3) quand la largeur correspond à l\'huisserie simple. Inutile si les portes alu sont indiquées dans le formulaire « Types de cloison et portes ».', 'caSimple', LARGEURS_CA_SIMPLE),
    optNbLarg('Portes CA double vantail', 'Retire ces portes des jeux de paumelles bois (6) quand la largeur correspond à l\'huisserie double.', 'caDouble', LARGEURS_CA_DOUBLE),
  );
}

// ---------- recherche de produit ----------
function chercher() {
  const q = sansAccent($('recherche').value).trim(), zone = $('resultats');
  zone.replaceChildren();
  if (q.length < 2) return;
  const mots = q.split(/[^a-z0-9]+/).filter(Boolean);
  if (!mots.length) return;
  // « jeu 4 » : chaque mot cherché doit commencer un mot de la désignation (un petit nombre = nombre exact, pas « 2400 » ni « 2050 »)
  const correspond = (c, m) => /^\d+$/.test(m) ? (m.length <= 2 ? c.mots.includes(m) : c.mots.some(x => x.startsWith(m)) || c.texte.includes(m)) : c.mots.some(x => x.startsWith(m));
  const phrase = mots.join(' ');
  const finOk = !$('rechercheFinition').checked ? null : FINITION_CATALOGUE[etat.entete.finition];
  const trouves = INDEX.filter(c => mots.every(m => correspond(c, m)) && (!finOk || c.fin === finOk || c.fin === '' || c.fin === 'BRUT'))
    .map(c => [c.des0.startsWith(phrase) ? 0 : c.des0.includes(phrase) ? 1 : 2, c]).sort((a, b) => a[0] - b[0] || a[1].des.length - b[1].des.length).map(x => x[1]);   // les désignations qui commencent par la recherche d'abord
  if (!trouves.length) { zone.append(h('li', { text: 'Aucun produit trouvé.' })); return; }
  for (const c of trouves.slice(0, 40)) {
    zone.append(h('li', {}, h('b', { text: c.ref }), h('span', { text: c.des + (c.hors ? ' (hors catalogue)' : '') }), h('span', { class: 'edi', text: c.edi }),
      h('button', { type: 'button', class: 'bouton', text: 'Ajouter', onclick: () => { const kit = KITS[c.ref], ajoute = { ref: c.ref, designation: abreger(c.des), qte: kit?.qte || '1' }; ajouterProduit(ajoute); const cv = c.edi === '05GOU' ? ajouterCouvercles(c, ajoute) : kit ? ajouterKit(kit, ajoute) : ''; rendreProduits(); annoncer(`Ajouté : ${c.ref}${cv}`); } })));
  }
  if (trouves.length > 40) zone.append(h('li', { class: 'edi', text: `… ${trouves.length - 40} autres résultats : précisez la recherche.` }));
}

// Liste CODE / Désignation organisée par blocs de porte : huisserie, puis paumelles, puis vantail, puis le reste (béquille…).
// Une béquille ferme le bloc (les lignes au-dessus se figent, la suite repart en dessous). Une huisserie ouvre un nouveau bloc (la toute première se place en tête de liste) ; les autres produits rejoignent le dernier bloc, à leur place. Les lignes déjà là ne bougent pas.
const rangProduit = d => /paum|^jeu\b/i.test(d) ? 1 : /^huis/i.test(d) ? 0 : /^vantail/i.test(d) ? 2 : 3;      // d'après le début de la désignation (« Jeu 3 pau. … sur Huis. bois » est bien une paumelle)
const ESTBEQUILLE = /^b[ée]quille/i;                                // une béquille termine la porte : les vantaux saisis ensuite forment un nouveau bloc, en dessous
// Goulotte ajoutée : on ajoute aussi ses 2 couvercles plats (même longueur, même finition). Ils suivent la quantité de la goulotte tant qu'on n'a pas changé la leur (lien gardé en mémoire seulement).
function ajouterCouvercles(g, ligneG) {
  const lg = /5000|5m00/.test(g.des) ? '5' : '3';
  const cv = INDEX.find(c => c.edi === '05CGP' && c.fin === g.fin && (lg === '5' ? /5000|5m00/ : /3000|3m00/).test(c.des));
  if (!cv) return ' (pas de couvercle plat dans le catalogue pour cette finition : à ajouter à la main)';
  const q = { ref: cv.ref, designation: abreger(cv.des), qte: '2' };
  Object.defineProperty(q, '_suit', { value: { ligne: ligneG, ratio: 2 } });   // non énumérable : jamais enregistré
  ajouterProduit(q);
  return ` + 2 × ${cv.ref} (couvercle plat)`;
}
// Kits : un produit en entraîne d'autres (quantités liées, ou à saisir quand elles sont trop variables). Ex. accroche sur montant spécial renforcé → accroche panneaux ×2 + vis à bois (quantité à saisir).
const KITS = {
  '001706': { qte: '10', lignes: [{ ref: '006666', ratio: 2 }, { ref: '000934', ratio: 0 }] },      // ratio 0 = quantité à saisir
};
function ajouterKit(kit, ligne) {
  const noms = [];
  for (const k of kit.lignes) {
    const c = INDEX.find(x => x.ref === k.ref);
    const q = { ref: k.ref, designation: c ? abreger(c.des) : '', qte: k.ratio ? String(k.ratio * nombre(ligne.qte)) : '' };
    if (k.ratio) Object.defineProperty(q, '_suit', { value: { ligne, ratio: k.ratio } });
    ajouterProduit(q); noms.push(k.ratio ? `${q.qte} × ${k.ref}` : `${k.ref} (quantité à saisir)`);
  }
  return ' + ' + noms.join(' + ');
}
function suivreCouvercles(g, nouvelle) {
  const ancien = nombre(g.qte);
  for (const { p: q, tr } of lignesProduits) {
    if (!q._suit || q._suit.ligne !== g || nombre(q.qte) !== q._suit.ratio * ancien) continue;
    q.qte = String(q._suit.ratio * nombre(nouvelle)); const i = tr.querySelector('td.n input'); if (i) i.value = q.qte;
  }
}
function ajouterProduit(p) {
  const r = rangProduit(p.designation), L = etat.produits;
  if (r === 0) { if (L.some(x => rangProduit(x.designation) === 0)) L.push(p); else L.unshift(p); return; }
  let debut = -1;                                                  // début du bloc en cours : dernière huisserie ou dernière béquille (la béquille ferme le bloc de porte)
  L.forEach((x, i) => { if (rangProduit(x.designation) === 0 || ESTBEQUILLE.test(x.designation)) debut = i; });
  let pos = debut + 1;
  for (let i = debut + 1; i < L.length; i++) if (rangProduit(L[i].designation) <= r) pos = i + 1;
  L.splice(pos, 0, p);
}

// Changement de finition : les codes des lignes de la liste CODE / Désignation suivent (même produit, nouvelle finition d'après le catalogue).
// Une ligne sans équivalent garde son code et passe en orange ; une ligne dont le code n'est pas au catalogue (écrite à la main) n'est jamais touchée.
const SANS_EQUIVALENT = new WeakSet();
const cleProduit = (des, edi) => sansAccent(des).replace(/×/g, 'x').replace(/carree/g, 'carre').replace(/longueur/g, 'lg').replace(/p0ussant/g, 'poussant').replace(/(\d)m(\d\d)\b/g, (m, a, b) => a + b + '0').replace(/(\d)\s*mm\b/g, '$1').replace(/\blg\b\.?|\bmm\b/g, '').replace(/\s*[-,]?\s*(9005\s*mat|ral\s*7016\s*ft|7016\s*ft|blanc(\s*9016)?|anodis\w*|brut|ral(\s*a\s*definir)?)\s*$/, '').replace(/\bdim\b\.?/g, '').replace(/[^a-z0-9]+/g, '') + '|' + String(edi).toUpperCase().replace(/O/g, '0');
function changerCodesProduits(nouvelle) {
  const cible = FINITION_CATALOGUE[nouvelle], fins = new Set(Object.values(FINITION_CATALOGUE));
  if (!GROUPES_FIN) {
    GROUPES_FIN = new Map();
    for (const c of INDEX) if (fins.has(c.fin) && c.des) { const k = cleProduit(c.des, c.edi), g = GROUPES_FIN.get(k) || {}; if (!g[c.fin]) g[c.fin] = c.ref; GROUPES_FIN.set(k, g); }
  }
  let change = 0, sans = 0;
  for (const p of etat.produits) {
    SANS_EQUIVALENT.delete(p);
    const ref = String(p.ref || '').trim(), c = ref ? INDEX.find(x => x.ref === ref) : null;
    if (!c || !fins.has(c.fin) || c.fin === cible) continue;
    const eq = GROUPES_FIN.get(cleProduit(c.des, c.edi))?.[cible];
    if (eq) { p.ref = eq; change++; } else { SANS_EQUIVALENT.add(p); sans++; }
  }
  if (!change && !sans) return;
  rendreProduits();
  annoncer(`${change} code${change > 1 ? 's' : ''} de la liste mis à jour pour ${NOM_FINITION[nouvelle]}` + (sans ? ` ; ${sans} ligne${sans > 1 ? 's' : ''} sans équivalent dans cette finition (en orange) : à vérifier.` : '.'));
}

// ---------- huisseries à ajouter à la liste (Classic) : double alu carré type B (4 largeurs) et TH carré SV sans traverse (sur mesure) ----------
const FIN5 = ['9005 MAT', '7016 FT', 'BLANC 9016', 'ANODISÉ', 'RAL'];
const codes5 = c => Object.fromEntries(FIN5.map((f, i) => [f, c[i]]));
const PAUMELLES_DOUBLES = {                                          // jeux de 6 ou 8 paumelles ajoutés avec une huisserie double
  alu6: { des: 'Jeu 6 pau. alu huis. fdf 2050mm', codes: codes5(['8167', '007616', '000790', '000431', '000791']) },
  aluIso: { nom: 'Alu isolant', des: 'Jeu 8 pau. alu huis. fdf 2050mm', codes: codes5(['8171', '007620', '001134', '001133', '001135']) },
  aluTH: { nom: 'Alu toute hauteur', des: 'Jeu 8 pau. alu toute hauteur', codes: codes5(['8172', '007621', '000713', '000698', '000724']) },
  boisTH: { nom: 'Bois toute hauteur', des: 'Jeu 8 pau. bois toute hauteur', codes: codes5(['', '007622', '000121', '000620', '000629']) },
};
const HUISSERIES_RAPIDES = [
  ...[['1270', ['8122', '007566', '007266', '007267', '007268']], ['1470', ['8123', '007567', '007269', '007270', '007271']], ['1670', ['8124', '007568', '007272', '007273', '007274']], ['1870', ['8125', '007561', '007275', '007276', '007277']]]
    .map(([l, c]) => ({ paum: 'alu6', nom: `Huisserie double alu carré type B, fdf 2050 x ${l}`, des: `Huis. carré AB type B fdf 2050x${l}`, codes: Object.fromEntries(FIN5.map((f, i) => [f, c[i]])) })),
  { nom: 'Huisserie TH carré, SV avec traverse (sur mesure)', des: 'Huis. carré AB SV av trav TH x mm', codes: Object.fromEntries(FIN5.map((f, i) => [f, ['8126', '007569', '005284', '007285', '007286'][i]])) },
  { nom: 'Huisserie TH carré, SV sans traverse (sur mesure)', des: 'Huis. carré AB SV ss trav TH x mm', codes: Object.fromEntries(FIN5.map((f, i) => [f, ['8127', '007570', '007278', '007279', '007280'][i]])) },
  { paum: 'choix', nom: 'Huisserie double TH carré, DV avec traverse (sur mesure)', des: 'Huis. carré AB DV av trav TH x mm', codes: Object.fromEntries(FIN5.map((f, i) => [f, ['8128', '007571', '007287', '007288', '007289'][i]])) },
  { paum: 'choix', nom: 'Huisserie double TH carré, DV sans traverse (sur mesure)', des: 'Huis. carré AB DV ss trav TH x mm', codes: Object.fromEntries(FIN5.map((f, i) => [f, ['8129', '007572', '007281', '007282', '005283'][i]])) },
];
function ouvrirHuisseries() {
  const info = h('p', { class: 'bib-message', text: `Cliquez sur une huisserie pour l'ajouter à la liste (finition de la fiche : ${libelleFinition(etat.entete)}).` });
  const portes = h('select', { 'aria-label': 'Portes des huisseries doubles TH' }, h('option', { value: '', text: '— choisir —' }),
    ['aluIso', 'aluTH', 'boisTH'].map(k => h('option', { value: k, text: PAUMELLES_DOUBLES[k].nom })));
  const fermer = () => { f.remove(); document.body.style.overflow = ''; };
  const boutons = HUISSERIES_RAPIDES.map(x => h('button', { type: 'button', class: 'bouton', style: 'display:block;width:100%;text-align:left;margin:6px 0', text: x.nom, onclick: () => {
    const fin = etat.entete.finition, ref = x.codes[fin] || '';
    const pk = x.paum === 'choix' ? portes.value : x.paum;
    if (x.paum === 'choix' && !pk) { info.textContent = 'Choisissez d\'abord le type de portes (liste « Portes des huisseries doubles TH »).'; portes.focus(); return; }
    ajouterProduit({ ref, designation: x.des, qte: '1' });
    let txt = ref ? `Ajouté : ${ref} — ${x.des}.` : `Ajouté sans code (pas de référence pour cette finition) : ${x.des}.`;
    if (pk) { const pa = PAUMELLES_DOUBLES[pk], pr = pa.codes[fin] || ''; ajouterProduit({ ref: pr, designation: pa.des, qte: '1' }); txt += pr ? ` + ${pr} — ${pa.des}.` : ` + ${pa.des} (pas de code pour cette finition).`; }
    rendreProduits(); info.textContent = txt + ' Vous pouvez en ajouter d\'autres.';
  } }));
  const f = h('div', { class: 'fenetre cloison hors-impression', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Huisseries', onkeydown: ev => { if (ev.key === 'Escape') fermer(); } },
    h('div', { class: 'fenetre-contenu', style: 'max-width:600px' },
      h('div', { class: 'fenetre-tete' }, h('h2', { text: 'Huisseries à ajouter' })),
      h('p', { class: 'aide', text: 'Chaque huisserie ouvre un nouveau bloc dans la liste CODE / Désignation / Qts. Les huisseries doubles ajoutent aussi leur jeu de paumelles (6 ou 8). Pour les huisseries sur mesure (« x mm »), écrivez la dimension dans la désignation.' }),
      h('label', {}, 'Portes des huisseries doubles TH ', portes),
      boutons, info,
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { type: 'button', class: 'bouton principal', text: 'Terminé', onclick: fermer }))));
  document.body.append(f); document.body.style.overflow = 'hidden'; portes.focus();
}


// ---------- porte complète (Classic) : huisserie + vantail (+ vitrage isolant + plinthe) + béquille en un clic ----------
// Vantail = largeur de l'huisserie − 9 mm (737 → 728, 837 → 828, 937 → 928). Codes cherchés dans le catalogue, d'après la finition de la fiche.
const VITRAGE_ISO = [['005505', 'Vitrage isolant 33/2silence-8-44/2silence plus value'], ['000379', 'Plinthe automatique']];
const PORTES_TYPES = [
  { id: 'sv', nom: 'Vantail SV', court: 'Vantail SV', extra: [] },
  { id: 'svIso', nom: 'Vantail SV + vitrage isolant (005505) + plinthe automatique (000379)', court: 'Vantail SV isolant', extra: VITRAGE_ISO },
  { id: 'dv', nom: 'Huisserie double : vantail DV + semi-fixe (jeu de 8 paumelles)', court: 'Porte DV', dv: true, paum: 'aluIso', extra: [] },
];
const SEMI_FIXES_STD = [428, 528, 728, 828, 928];
const HUIS_DV_A = [1256, 1456, 1656, 1856], HUIS_DV_B = [1270, 1470, 1670, 1870];          // huisseries double : type A (largeur = vantail + semi-fixe) et type B (+ 14 mm)
const decalageDV = l => HUIS_DV_A.includes(l) ? 0 : 14;
// Portes CA toute hauteur (cadre alu) : huisserie TH carrée sur mesure + vantail SV sur mesure (+ semi-fixe SV pour la double) + jeu de paumelles TH + béquille (+ vitrage isolant / plinthe, battée)
PORTES_TYPES.push(
  { id: 'caTH', nom: 'Porte CA toute hauteur (TH) : huisserie, vantail SV, jeu 4 alu', court: 'Porte CA TH', th: true, extra: [] },
  { id: 'caTHiso', nom: 'Porte CA toute hauteur + vitrage isolant + plinthe', court: 'Porte CA TH isolant', th: true, extra: VITRAGE_ISO },
  { id: 'caTHdv', nom: 'Porte CA toute hauteur double : vantail + semi-fixe, jeu 8, battée', court: 'Porte CA TH double', th: true, dv: true, extra: [] },
);
const BATTEE_SP = { '9005 MAT': '8036', '7016 FT': '007380', 'BLANC 9016': '000733', 'ANODISÉ': '000732', 'RAL': '000731' };      // battée supplémentaire avec joint, longueur sur mesure                 // semi-fixes au catalogue ; sinon dimension spéciale (sur mesure)
const CLE_BEQUILLE = 'kty_porte_bequille';
function trouverCatalogue(test) { const fin = FINITION_CATALOGUE[etat.entete.finition]; return INDEX.find(c => (c.fin === fin) && test(c.des)); }
function ouvrirPorteComplete() {
  const larg = h('select', { 'aria-label': 'Largeur de l\'huisserie' });
  const vantailDV = h('select', { 'aria-label': 'Largeur du vantail' }, [728, 828, 928].map(l => h('option', { value: l, text: `Vantail ${l}` })));
  const infoDV = h('span', { class: 'aide' });
  const champ = (v, titre, w = '70px') => h('input', { type: 'text', value: v, 'aria-label': titre, title: titre, autocomplete: 'off', style: `width:${w}` });
  const hHuis = champ('3000', 'Hauteur de l\'huisserie TH'), hVant = champ('25??', 'Hauteur du vantail (à préciser)'), wVant = champ('828', 'Largeur du vantail'), wSemi = champ('828', 'Largeur du semi-fixe');
  const zoneTH = h('div', { class: 'zone-th' }, h('label', {}, 'Huisserie TH : hauteur ', hHuis, ' mm'), h('label', {}, 'Vantail : hauteur ', hVant, ' × largeur ', wVant, ' mm'), h('label', { class: 'th-dv' }, 'Semi-fixe : largeur ', wSemi, ' mm'));
  const TYPES = PORTES_TYPES.filter(t => !(t.th && GAMME.id !== 'classic'));              // portes toute hauteur : Classic seulement
  const type = h('select', { 'aria-label': 'Type de porte' }, TYPES.map(t => h('option', { value: t.id, text: t.nom })));
  const typeCourant = () => TYPES.find(x => x.id === type.value);
  const majLarg = () => {
    const dv = typeCourant().dv, ids = dv ? [...HUIS_DV_A, ...(GAMME.id === 'classic' ? HUIS_DV_B : [])] : [737, 837, 937];
    larg.replaceChildren(...ids.map(l => h('option', { value: l, text: dv ? `Huisserie ${l} (type ${HUIS_DV_A.includes(l) ? 'A' : 'B'})` : `Huisserie ${l} (vantail ${l - 9})` })));
    const th = !!typeCourant().th; zoneTH.hidden = !th; zoneTH.querySelector('.th-dv').hidden = !dv;
    larg.parentElement && (larg.parentElement.hidden = th);                       // les portes TH se mesurent dans les cases ci-dessous
    vantailDV.hidden = infoDV.hidden = !dv || th; majSemi();
  };
  const majSemi = () => { if (typeCourant().th) { infoDV.textContent = ''; return; } const w = nombre(larg.value) - decalageDV(nombre(larg.value)) - nombre(vantailDV.value); infoDV.textContent = typeCourant().dv ? ` Semi-fixe : ${w} mm${SEMI_FIXES_STD.includes(w) ? '' : ' (sur mesure)'}` : ''; };
  type.addEventListener('change', majLarg); larg.addEventListener('change', majSemi); vantailDV.addEventListener('change', majSemi);
  const sens = h('select', { 'aria-label': 'Sens' }, h('option', { value: 'droit', text: 'Poussant droit (PD)' }), h('option', { value: 'gauche', text: 'Poussant gauche (PG)' }));
  const beqs = INDEX.filter(c => /^b[ée]quille double/i.test(c.des) && !/rosace\b.*\bpaire|^rosace/i.test(c.des)).filter((c, i, a) => a.findIndex(x => x.ref === c.ref) === i);
  const beq = h('select', { 'aria-label': 'Béquille' }, h('option', { value: '', text: '— sans béquille —' }), beqs.map(c => h('option', { value: c.ref, text: `${c.ref} — ${abreger(c.des)}` })));
  try { const m = localStorage.getItem(CLE_BEQUILLE); if (m && beqs.some(c => c.ref === m)) beq.value = m; } catch { /* stockage indisponible */ }
  const qte = h('input', { type: 'text', inputmode: 'numeric', value: '1', 'aria-label': 'Nombre de portes', style: 'width:60px' });
  const info = h('p', { class: 'bib-message', text: `Finition de la fiche : ${libelleFinition(etat.entete)}. Choisissez la porte puis « Ajouter ».` });
  majLarg();
  const fermer = () => { f.remove(); document.body.style.overflow = ''; };
  const preparer = () => {                                                  // construit les lignes de la porte choisie (sans les ajouter) ; null si un code manque
    const t = typeCourant(), l = larg.value, n = String(Math.max(1, Math.round(nombre(qte.value)) || 1));
    if (t.th) return preparerTH(t, n);
    const sensRe = new RegExp(`p[o0]ussant ${sens.value}`, 'i'), sensInverseRe = new RegExp(`p[o0]ussant ${sens.value === 'droit' ? 'gauche' : 'droit'}`, 'i');   // le semi-fixe est de sens inverse du vantail
    const lignes = [], manque = [], dimV = t.dv ? nombre(vantailDV.value) : nombre(l) - 9;
    const va = trouverCatalogue(d => new RegExp(`^vantail serrure ${t.dv ? 'dv' : 'sv\\b'}`, 'i').test(d) && new RegExp(`2036\\s?[x×]+\\s?${dimV}`).test(d) && sensRe.test(d));
    if (!va) manque.push(`vantail ${dimV}`);
    let sf = null, dimSF = 0;
    if (t.dv) {
      dimSF = nombre(l) - decalageDV(nombre(l)) - dimV;
      sf = trouverCatalogue(d => /^semi-fixe dv/i.test(d) && sensInverseRe.test(d) && (SEMI_FIXES_STD.includes(dimSF) ? new RegExp(`2036\\s?[x×]+\\s?${dimSF}`) : /dim\.?\s?sp|dim sp/i).test(d));
      if (!sf) manque.push(`semi-fixe ${dimSF}`);
    }
    const pa = t.paum && !HUIS_DV_A.includes(nombre(l)) ? PAUMELLES_DOUBLES[t.paum] : null, codePa = pa ? pa.codes[etat.entete.finition] || '' : '';
    if (pa && !codePa) manque.push('jeu de paumelles');
    if (manque.length) { info.textContent = `Pas de code au catalogue pour cette finition : ${manque.join(', ')}. Rien n'a été ajouté (choisissez une autre finition ou ajoutez à la main).`; return null; }
    if (pa) lignes.push({ ref: codePa, designation: pa.des, qte: n });
    lignes.push({ ref: va.ref, designation: abreger(va.des), qte: n });
    if (sf) lignes.push({ ref: sf.ref, designation: abreger(sf.des) + (SEMI_FIXES_STD.includes(dimSF) ? '' : ` (2036x${dimSF})`), qte: n });
    for (const [ref, des] of t.extra) lignes.push({ ref, designation: abreger(INDEX.find(c => c.ref === ref)?.des || des), qte: String(nombre(n) * (t.extraQte || 1)) });
    const b = beqs.find(c => c.ref === beq.value);
    if (b) { lignes.push({ ref: b.ref, designation: abreger(b.des), qte: n }); try { localStorage.setItem(CLE_BEQUILLE, b.ref); } catch { /* stockage indisponible */ } }
    return { lignes, n, titre: `${n} × ${t.court} — ${t.dv ? `huis. ${l}, vantail ${dimV} + semi-fixe ${dimSF}` : `huis. ${l}, vantail ${dimV}`}, ${sens.value === 'droit' ? 'PD' : 'PG'}` };
  };
  const preparerTH = (t, n) => {
    const fin = etat.entete.finition, sensRe = new RegExp(`p[o0]ussant ${sens.value}`, 'i'), sensInvRe = new RegExp(`p[o0]ussant ${sens.value === 'droit' ? 'gauche' : 'droit'}`, 'i'), PG = s => (s === 'droit' ? 'PD' : 'PG');
    const H = hHuis.value.trim() || 'x', hV = hVant.value.trim() || '25??', wV = nombre(wVant.value), wS = nombre(wSemi.value), manque = [];
    if (!wV || (t.dv && !wS)) { info.textContent = 'Indiquez la largeur du vantail' + (t.dv ? ' et celle du semi-fixe' : '') + '.'; return null; }
    const largHuis = t.dv ? wV + wS + 14 : wV + 9;
    const hu = HUISSERIES_RAPIDES.find(x => new RegExp(`${t.dv ? 'DV' : 'SV'} ss trav`).test(x.des)), codeHu = hu?.codes[fin] || '';
    if (!codeHu) manque.push('huisserie TH');
    const va = trouverCatalogue(d => /^vantail serrure sv\b/i.test(d) && /dim\.?\s?sp/i.test(d) && sensRe.test(d)); if (!va) manque.push('vantail SV sur mesure');
    const sf = t.dv ? trouverCatalogue(d => /^semi-fixe sv\b/i.test(d) && /dim\.?\s?sp/i.test(d) && sensInvRe.test(d)) : null; if (t.dv && !sf) manque.push('semi-fixe SV sur mesure');
    const code4 = CODES_ALU4[fin] || '', pa8 = PAUMELLES_DOUBLES.aluTH, code8 = pa8.codes[fin] || '';
    if (!(t.dv ? code8 : code4)) manque.push(t.dv ? 'jeu 8 paumelles alu TH' : 'jeu 4 paumelles alu TH');
    if (t.dv && !BATTEE_SP[fin]) manque.push('battée');
    if (manque.length) { info.textContent = `Pas de code au catalogue pour cette finition : ${manque.join(', ')}. Rien n'a été ajouté (choisissez une autre finition ou ajoutez à la main).`; return null; }
    const lignes = [{ ref: codeHu, designation: `Huis. carré AB ${t.dv ? 'DV' : 'SV'} ss trav TH ${H}x${largHuis}`, qte: n }];
    lignes.push(t.dv ? { ref: code8, designation: pa8.des, qte: n } : { ref: code4, designation: 'Jeu 4 pau. alu toute hauteur', qte: n });
    lignes.push({ ref: va.ref, designation: `Vantail serrure SV ${hV}x${wV} ${PG(sens.value)}`, qte: n });
    if (sf) lignes.push({ ref: sf.ref, designation: `Semi-fixe SV ${hV}x${wS} ${PG(sens.value === 'droit' ? 'gauche' : 'droit')}`, qte: n });
    if (t.dv) lignes.push({ ref: BATTEE_SP[fin], designation: 'Battee supplementaire avec joint lg SP mm', qte: n });
    for (const [ref, des] of t.extra) lignes.push({ ref, designation: abreger(INDEX.find(c => c.ref === ref)?.des || des), qte: n });
    const b = beqs.find(c => c.ref === beq.value);
    if (b) { lignes.push({ ref: b.ref, designation: abreger(b.des), qte: n }); try { localStorage.setItem(CLE_BEQUILLE, b.ref); } catch { /* stockage indisponible */ } }
    return { lignes, n, titre: `${n} × ${t.court} — huis. ${H}x${largHuis}, vantail ${hV}x${wV}${t.dv ? ` + semi-fixe ${wS}` : ''}, ${PG(sens.value)}` };
  };
  // Sélection : on prépare plusieurs portes (types, tailles, sens différents) puis on les ajoute toutes d'un coup, dans l'ordre.
  const selection = [], liste = h('ul', { class: 'selection-portes' });
  const btnAjouter = h('button', { type: 'button', class: 'bouton principal' });
  const majSelection = () => {
    liste.replaceChildren(...selection.map((x, k) => h('li', {}, h('span', { text: x.titre }), h('button', { type: 'button', class: 'retirer', title: 'Retirer de la sélection', 'aria-label': 'Retirer de la sélection', text: '×', onclick: () => { selection.splice(k, 1); majSelection(); } }))));
    btnAjouter.textContent = selection.length ? `Ajouter les ${selection.length} porte${selection.length > 1 ? 's' : ''} à la fiche` : 'Ajouter à la fiche';
  };
  const dansSelection = () => { const r = preparer(); if (!r) return; selection.push(r); majSelection(); info.textContent = `Dans la sélection : ${selection.length} porte${selection.length > 1 ? 's' : ''}. Changez de type ou de taille pour en ajouter une autre, puis « Ajouter à la fiche ».`; };
  const ajouter = () => {
    const lot = selection.length ? selection.slice() : [preparer()];
    if (lot.some(x => !x)) return;
    const lignes = lot.flatMap(x => x.lignes), nb = lot.reduce((t, x) => t + nombre(x.n), 0);
    etat.produits.push(...lignes); rendreProduits(); maj();                        // à la suite, dans l'ordre de chaque porte (l'huisserie est dans le tableau)
    selection.length = 0; majSelection();
    info.textContent = `Ajouté (${nb} porte${nb > 1 ? 's' : ''}) : ${lignes.map(x => x.ref).join(' + ')}. Vous pouvez en ajouter d'autres.`;
  };
  btnAjouter.addEventListener('click', ajouter); majSelection();
  // Mes modèles de portes : on enregistre le réglage du formulaire (type, tailles, sens, béquille, nombre) sous un nom, puis on le retrouve en un clic.
  const CLE_MODELES = 'kty_portes_modeles';
  const lireModeles = () => { try { const m = JSON.parse(localStorage.getItem(CLE_MODELES) || '[]'); return Array.isArray(m) ? m : []; } catch { return []; } };
  const ecrireModeles = m => { try { localStorage.setItem(CLE_MODELES, JSON.stringify(m)); } catch { /* stockage indisponible */ } };
  const selModele = h('select', { 'aria-label': 'Mes modèles de portes' });
  const majModeles = () => selModele.replaceChildren(h('option', { value: '', text: '— mes modèles —' }), ...lireModeles().filter(m => TYPES.some(t => t.id === m.type)).map((m, k) => h('option', { value: m.nom, text: m.nom })));
  const lireReglage = () => ({ type: type.value, larg: larg.value, vantailDV: vantailDV.value, sens: sens.value, beq: beq.value, hHuis: hHuis.value, hVant: hVant.value, wVant: wVant.value, wSemi: wSemi.value, qte: qte.value });
  const appliquerReglage = m => {
    type.value = m.type; majLarg(); larg.value = m.larg; vantailDV.value = m.vantailDV; sens.value = m.sens; if ([...beq.options].some(o => o.value === m.beq)) beq.value = m.beq;
    hHuis.value = m.hHuis; hVant.value = m.hVant; wVant.value = m.wVant; wSemi.value = m.wSemi; qte.value = m.qte; majSemi();
  };
  selModele.addEventListener('change', () => { const m = lireModeles().find(x => x.nom === selModele.value); if (m) { appliquerReglage(m); info.textContent = `Modèle « ${m.nom} » chargé : vous pouvez le modifier, le mettre dans la sélection ou l'ajouter.`; } });
  const enregModele = () => {
    const nom = (prompt('Nom du modèle (ex. « Bureau SV 937 isolant ») :') || '').trim(); if (!nom) return;
    const m = lireModeles().filter(x => x.nom !== nom); m.push({ nom, ...lireReglage() }); ecrireModeles(m); majModeles(); selModele.value = nom; info.textContent = `Modèle « ${nom} » enregistré sur cet appareil.`;
  };
  const supprModele = () => { const nom = selModele.value; if (!nom || !confirm(`Supprimer le modèle « ${nom} » ?`)) return; ecrireModeles(lireModeles().filter(x => x.nom !== nom)); majModeles(); info.textContent = `Modèle « ${nom} » supprimé.`; };
  majModeles();
  const f = h('div', { class: 'fenetre cloison hors-impression', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Porte complète', onkeydown: ev => { if (ev.key === 'Escape') fermer(); } },
    h('div', { class: 'fenetre-contenu', style: 'max-width:600px' },
      h('div', { class: 'fenetre-tete' }, h('h2', { text: 'Porte complète' })),
      h('p', { class: 'aide', text: 'Ajoute d\'un coup le vantail (et le semi-fixe), les options du type choisi et la béquille, dans un bloc de porte. L\'huisserie se choisit dans le tableau ; sa largeur sert ici à trouver la bonne taille de vantail.' }),
      h('div', { class: 'modeles-portes' }, h('label', {}, 'Mes modèles ', selModele), h('button', { type: 'button', class: 'bouton', text: 'Enregistrer comme modèle', onclick: enregModele }), h('button', { type: 'button', class: 'bouton', text: 'Supprimer', onclick: supprModele })),
      h('label', {}, 'Type ', type), h('label', {}, 'Largeur de l\'huisserie (déjà choisie dans le tableau) ', larg, ' ', vantailDV, infoDV), zoneTH, h('label', {}, 'Sens ', sens), h('label', {}, 'Béquille ', beq), h('label', {}, 'Nombre de portes ', qte),
      h('div', {}, h('button', { type: 'button', class: 'bouton', text: '+ Mettre dans la sélection', onclick: dansSelection })), liste,
      info,
      h('div', { class: 'actions', style: 'margin-top:14px' }, btnAjouter, h('button', { type: 'button', class: 'bouton', text: 'Terminé', onclick: fermer }))));
  document.body.append(f); document.body.style.overflow = 'hidden'; type.focus();
}

// ---------- fichiers : enregistrer, ouvrir, Excel, imprimer ----------
const nomFichier = () => `${GAMME.prefixeFichier} ${etat.entete.chantier} ${etat.entete.niveau}`.replace(/\s+/g, ' ').trim().replace(/[\\/:*?"<>|]/g, '-');
const TYPES_FICHIER = { kty: ['Fiche KTY (.kty)', 'application/x-kty-fiche'], json: ['Fiche KTY (.json)', 'application/json'], xlsx: ['Classeur Excel (.xlsx)', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] };
// ---- Dossier de rangement (Chrome / Edge) : on le choisit une fois ; ensuite « Enregistrer sous… », « Excel » et « Ouvrir… » s'ouvrent dans Société / Réf chantier ----
const CLE_IDB = 'kty_dossier_fiches';
const idb = () => new Promise((ok, ko) => { const r = indexedDB.open(CLE_IDB, 1); r.onupgradeneeded = () => r.result.createObjectStore('poignees'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const idbLire = async cle => { try { const d = await idb(); return await new Promise((ok, ko) => { const q = d.transaction('poignees').objectStore('poignees').get(cle); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); }); } catch { return undefined; } };
const idbEcrire = async (cle, v) => { try { const d = await idb(); await new Promise((ok, ko) => { const t = d.transaction('poignees', 'readwrite'); t.objectStore('poignees').put(v, cle); t.oncomplete = ok; t.onerror = () => ko(t.error); }); return true; } catch { return false; } };
const nomDossier = t => String(t || '').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 60);
async function dossierRacine(demander) {
  const r = await idbLire('racine'); if (!r) return null;
  try {
    let p = await r.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && demander) p = await r.requestPermission({ mode: 'readwrite' });
    return p === 'granted' ? r : null;
  } catch { return null; }
}
// Recherche tolérante d'un sous-dossier existant (majuscules, accents, espaces, tirets ignorés ; « SPINEART » retrouve « BUREAU SPINEART V3 » et inversement) pour ne pas en recréer un.
const cleNom = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
async function chercherDossier(parent, nom) {            // { poignee } trouvée ; { ambigu: true } si plusieurs ressemblent ; {} si aucun
  const voulu = cleNom(nom); if (!voulu) return {};
  const noms = []; for await (const [n, x] of parent.entries()) if (x.kind === 'directory') noms.push(n);
  const exact = noms.filter(n => cleNom(n) === voulu);
  const proches = exact.length ? exact : noms.filter(n => { const c = cleNom(n); return c.length >= 3 && voulu.length >= 3 && (c.includes(voulu) || voulu.includes(c)); });
  if (proches.length === 1) return { poignee: await parent.getDirectoryHandle(proches[0]) };
  if (proches.length > 1) return { ambigu: true };
  return {};
}
// Rangement des fiches : Dossier / Société / Année / Réf chantier (ex. « PIQUES / 2026 / BUREAU SPINEART V3 »). Le chantier est d'abord cherché dans toutes les années de la société ;
// s'il n'existe pas, il est créé dans l'année en cours (le dossier de l'année est créé au besoin).
const estAnnee = n => /^\s*(19|20)\d{2}\b/.test(n);
async function sousDossiersAnnees(d) {
  const noms = []; for await (const [n, x] of d.entries()) if (x.kind === 'directory' && estAnnee(n)) noms.push(n);
  return noms.sort().reverse();                                                  // années récentes d'abord
}
async function resoudreChantier(racine, creer) {
  const societe = nomDossier(etat.entete.societe), chantier = nomDossier(etat.entete.chantier);
  let d = racine;
  if (societe) {
    const r = await chercherDossier(d, societe);
    if (r.ambigu) return d;                                                      // plusieurs sociétés se ressemblent : rien n'est créé, la fenêtre s'ouvre ici
    if (r.poignee) d = r.poignee; else if (creer) d = await d.getDirectoryHandle(societe, { create: true }); else return d;
  }
  if (!chantier) return d;
  const annees = await sousDossiersAnnees(d);
  const direct = await chercherDossier(d, chantier);                              // chantier rangé directement sous la société (ancien rangement)
  if (direct.poignee) return direct.poignee;
  for (const a of annees) {
    const parent = await d.getDirectoryHandle(a), r = await chercherDossier(parent, chantier);
    if (r.poignee) return r.poignee;
    if (r.ambigu) return parent;
  }
  const an = String(new Date().getFullYear());
  const dossierAn = annees.find(a => a.trim().startsWith(an));
  if (!creer) return dossierAn ? await d.getDirectoryHandle(dossierAn) : d;     // chantier pas encore rangé : on s'ouvre dans l'année en cours
  const parent = dossierAn ? await d.getDirectoryHandle(dossierAn) : await d.getDirectoryHandle(an, { create: true });
  return await parent.getDirectoryHandle(chantier, { create: true });
}
async function dossierChantier() {                       // Racine / Société / Année / Réf chantier (créés au besoin) ; null si aucun dossier de rangement choisi ou autorisé
  const racine = await dossierRacine(true); if (!racine) return null;
  try { return await resoudreChantier(racine, true); } catch { return racine; }
}
async function dossierExistant() {                      // comme dossierChantier, mais sans rien créer
  const racine = await dossierRacine(true); if (!racine) return null;
  try { return await resoudreChantier(racine, false); } catch { return racine; }
}
async function ouvrirDialogue() {                       // « Ouvrir… » : s'ouvre dans le dossier du chantier si un dossier de rangement est choisi
  if (window.showOpenFilePicker && await idbLire('racine')) {
    try {
      const debut = await dossierExistant().catch(() => null);
      const [poignee] = await window.showOpenFilePicker({ ...(debut ? { startIn: debut } : {}), types: [{ description: 'Fiche KTY (.kty, .json)', accept: { 'application/x-kty-fiche': ['.kty'], 'application/json': ['.json'] } }] });
      ouvrir(await poignee.getFile()); return;
    } catch (err) { if (err && err.name === 'AbortError') return; }
  }
  $('fichierOuvrir').click();
}
async function choisirDossierFiches() {
  if (!window.showDirectoryPicker) { alert('Ce navigateur ne permet pas de choisir un dossier de rangement (utilisez Chrome ou Edge sur PC).'); return; }
  try {
    const d = await window.showDirectoryPicker({ mode: 'readwrite', id: 'kty-fiches' });
    if (await idbEcrire('racine', d)) annoncer(`Dossier de rangement : « ${d.name} ». Les fiches s'enregistreront dans ${d.name} / Société / Année / Réf chantier.`);
    else alert('Impossible de mémoriser ce dossier sur cet appareil.');
    majBoutonDossier();
  } catch (err) { if (!err || err.name !== 'AbortError') alert('Impossible de choisir ce dossier.'); }
}
async function majBoutonDossier() {
  const b = $('btnDossier'); if (!b) return;
  b.hidden = !window.showDirectoryPicker;
  const r = await idbLire('racine'); b.textContent = r ? `Dossier : ${r.name}` : 'Dossier des fiches…';
  b.title = r ? 'Les fiches s\'enregistrent dans ce dossier, rangées par Société, Année puis Réf chantier. Cliquez pour en choisir un autre.' : 'Choisissez une fois le dossier où vous rangez vos fiches : « Enregistrer sous… » et « Excel » s\'ouvriront ensuite dans le bon dossier (Société / Année / Réf chantier).';
}
async function telecharger(blob, nom) {
  const ext = nom.split('.').pop().toLowerCase();
  if (window.showSaveFilePicker && TYPES_FICHIER[ext]) {            // Chrome / Edge : vraie fenêtre « Enregistrer sous » (dossier et nom au choix)
    try {
      const debut = await dossierChantier().catch(() => null);
      const f = await window.showSaveFilePicker({ suggestedName: nom, ...(debut ? { startIn: debut } : {}), types: [{ description: TYPES_FICHIER[ext][0], accept: { [TYPES_FICHIER[ext][1]]: ['.' + ext] } }] });
      const w = await f.createWritable(); await w.write(blob); await w.close();
      annoncer(`Fichier enregistré : ${f.name}`); return true;
    } catch (err) { if (err && err.name === 'AbortError') return false; }  // annulé : rien à faire ; autre erreur : téléchargement classique
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: nom });          // Firefox, Safari : dossier Téléchargements
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return true;
}
function exporterExcel() {
  rappelIdentite();
  const r = calculerFiche(), e = etat.entete, L = [];
  L.push([{ v: `KTY — Fiche de débit gamme ${GAMME.nom}`, gras: true }]);
  [['Société', e.societe], ['Réf chantier', e.chantier], ['Niveau', e.niveau], ['Finition', libelleFinition(e)], ['Types de cloison', detailCloison(traversesCloison(etat.cloison))], ['Devis ou commande', e.mode], ['Page', e.page], ['INFO', e.remarque]]
    .forEach(([k, v]) => L.push([{ v: k, gras: true }, v]));
  L.push([]);
  L.push(['PROFILS', 'Code KTY', 'Longueur', 'Quantité', '', '', 'Code KTY', 'Longueur / largeur', 'Quantité'].map(v => (v ? { v, gras: true } : v)));
  const parLigne = cote => Object.fromEntries(FICHE[cote].map(i => [i.ligne, i]));
  const g = parLigne('gauche'), d = parLigne('droite');
  const cell = (it, id) => {
    if (!it || it.vide || (it.seulement && !it.seulement.includes(e.finition))) return ['', '', '', ''];
    const q = r.qte[it.id] || 0, code = it.codes[e.finition];
    return [`${it.libelle || it.famille} ${it.codeFamille}`.trim(), { v: affCode(it, e.finition, code) || '—', texte: true }, it.longueur || (it.largeur ? 'larg. ' + it.largeur : it.texteLong || it.edi || ''), q || ''];
  };
  for (const n of [...new Set([...FICHE.gauche, ...FICHE.droite].map(i => i.ligne))].sort((p, q) => p - q)) {
    if ((!g[n] || g[n].vide) && (!d[n] || d[n].vide)) continue;
    const a = cell(g[n], 'G'), b = cell(d[n], 'D');
    L.push([a[0], a[1], a[2], a[3], '', b[0], b[1], b[2], b[3]]);
  }
  L.push([]); L.push([{ v: 'CODE', gras: true }, { v: 'Désignation', gras: true }, { v: 'EDI', gras: true }, { v: 'Qts', gras: true }]);
  etat.produits.forEach(p => L.push([{ v: p.ref, texte: true }, p.designation, '', nombre(p.qte) || '']));
  if (e.finition === 'RAL') L.push([{ v: '500', texte: true }, 'Forfait laquage', 'OUI', 1]);
  for (const a of FICHE.accessoires) {
    const q = a.auto === 'clip' ? r.clips : a.auto === 'equerre' ? r.equerres : a.auto === 'mousse' ? r.mousse : nombre(etat.accessoires[a.id]);
    L.push([{ v: affCode(a, null, a.code), texte: true }, a.libelle, a.edi, q || '']);
  }
  if (etat.revision.base) {
    const diff = comparer(etat.revision.base, instantaneCourant(r));
    L.push([]); L.push([{ v: `MODIFICATION n°${etat.revision.numero + 1} par rapport à la version n°${etat.revision.numero} du ${dateFr(etat.revision.date)}`, gras: true }]);
    if (!diff.nb) L.push(['Aucune modification.']);
    else {
      L.push(['Ligne', 'Code', 'Changement', 'Avant', 'Maintenant'].map(v => ({ v, gras: true })));
      const items = Object.fromEntries([...FICHE.gauche, ...FICHE.droite].map(i => [i.id, i]));
      for (const [id, ch] of Object.entries(diff.lignes)) {
        const it = items[id]; L.push([`${it.libelle || it.famille} ${it.longueur || it.largeur || ''}`.trim(), { v: it.codes[e.finition] || '—', texte: true }, libelleType[ch.type], ch.avant, ch.apres]);
      }
      for (const [id, ch] of Object.entries(diff.acc)) { const a = FICHE.accessoires.find(x => x.id === id); L.push([a.libelle, { v: affCode(a, null, a.code), texte: true }, libelleType[ch.type], ch.avant, ch.apres]); }
      for (const [k, ch] of Object.entries(diff.produits)) { const p = etat.produits.find(x => clePdt(x) === k); L.push([p.designation, { v: p.ref, texte: true }, libelleType[ch.type], ch.avant, ch.apres]); }
      for (const x of diff.retires) L.push([x.designation, { v: x.ref, texte: true }, libelleType.retrait, x.avant, 0]);
    }
  }
  telecharger(creerXlsx({ nom: 'Fiche de débit', lignes: L, largeurs: [34, 14, 16, 10, 3, 34, 14, 18, 10] }), nomFichier() + '.xlsx');
}
function rappelIdentite() { if (!etat.entete.societe || !etat.entete.chantier) annoncer('Pensez à renseigner Société et Réf chantier : elles servent au nom du fichier.'); }
async function enregistrer() {
  rappelIdentite();
  const contenu = JSON.stringify({ format: 'kty-fiche-debit', version: 1, gamme: gammeId, enregistre: new Date().toISOString(), etat }, null, 1);
  if (await telecharger(new Blob([contenu], { type: 'application/x-kty-fiche' }), nomFichier() + '.kty')) noterRecente(contenu);          // extension .kty : double-clic ouvre l'application installée (Chrome / Edge)
}
// ---- Fiches récentes : les dernières fiches enregistrées ou ouvertes sont gardées sur l'appareil pour être rouvertes en un clic ----
const CLE_RECENTES = 'kty_fiches_recentes', MAX_RECENTES = 12;
const lireRecentes = () => { try { const r = JSON.parse(localStorage.getItem(CLE_RECENTES) || '[]'); return Array.isArray(r) ? r : []; } catch { return []; } };
function noterRecente(texte) {
  try {
    const d = JSON.parse(texte), e = d.etat?.entete || {}, cle = [d.gamme || 'classic', e.societe, e.chantier, e.niveau].join('|').toLowerCase();
    let liste = lireRecentes().filter(x => x.cle !== cle);
    liste.unshift({ cle, gamme: d.gamme || 'classic', societe: e.societe || '', chantier: e.chantier || '', niveau: e.niveau || '', finition: e.finition || '', date: new Date().toISOString(), texte });
    for (liste = liste.slice(0, MAX_RECENTES); liste.length; liste.pop()) { try { localStorage.setItem(CLE_RECENTES, JSON.stringify(liste)); break; } catch { /* trop gros : on garde moins de fiches */ } }
  } catch { /* fiche illisible : rien à noter */ }
}
function ouvrirRecentes() {
  const fermer = () => { f.remove(); document.body.style.overflow = ''; };
  const liste = h('ul', { class: 'recentes' });
  const rendre = () => {
    const L = lireRecentes();
    liste.replaceChildren(...(L.length ? L.map((x, k) => h('li', {},
      h('button', { type: 'button', class: 'bouton', text: 'Ouvrir', onclick: () => { fermer(); ouvrirTexte(x.texte, `${x.chantier || 'fiche'} ${x.niveau}`.trim()); } }),
      h('span', { class: 'recente-nom' }, h('b', { text: [x.societe, x.chantier].filter(Boolean).join(' — ') || '(sans nom)' }), ` ${x.niveau ? '· ' + x.niveau + ' ' : ''}· ${GAMMES[x.gamme]?.nom || x.gamme} · ${x.finition} · ${new Date(x.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`),
      h('button', { type: 'button', class: 'retirer', title: 'Retirer de la liste', 'aria-label': 'Retirer de la liste', text: '×', onclick: () => { try { localStorage.setItem(CLE_RECENTES, JSON.stringify(lireRecentes().filter((_, i) => i !== k))); } catch { /* stockage indisponible */ } rendre(); } })))
      : [h('li', { class: 'aide', text: 'Aucune fiche pour l\'instant : elles apparaissent ici après « Enregistrer sous… » ou « Ouvrir… ».' })]));
  };
  const f = h('div', { class: 'fenetre cloison hors-impression', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Fiches récentes', onkeydown: ev => { if (ev.key === 'Escape') fermer(); } },
    h('div', { class: 'fenetre-contenu', style: 'max-width:680px' },
      h('div', { class: 'fenetre-tete' }, h('h2', { text: 'Fiches récentes' })),
      h('p', { class: 'aide', text: 'Les dernières fiches enregistrées ou ouvertes sur cet appareil. Ouvrir une fiche remplace la fiche en cours : enregistrez-la d\'abord.' }),
      liste, h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { type: 'button', class: 'bouton principal', text: 'Fermer', onclick: fermer }))));
  rendre(); document.body.append(f); document.body.style.overflow = 'hidden';
}
// Ouvre le contenu d'un fichier de fiche (.kty ou .json). Si la fiche est d'une autre gamme, on change de gamme puis on la rouvre (le contenu passe par sessionStorage).
function ouvrirTexte(texte, nom) {
  try {
    const d = JSON.parse(texte);
    if (d.format !== 'kty-fiche-debit' || !d.etat) throw new Error('format');
    const g = d.gamme || 'classic';
    if (g !== gammeId) {
      if (!GAMMES[g]) throw new Error('gamme');
      sauver(); try { sessionStorage.setItem('kty_a_ouvrir', JSON.stringify({ texte, nom })); localStorage.setItem(CLE_GAMME, g); } catch { alert(`Cette fiche est de la gamme ${GAMMES[g].nom}. Choisissez d'abord cette gamme en haut de la page, puis rouvrez le fichier.`); return; }
      history.replaceState(null, '', location.pathname + location.search); location.reload(); return;
    }
    etat = fusion(d.etat); remplir(); rendreProduits(); chercher(); maj();
    noterRecente(texte);
    annoncer(`Fiche ouverte : ${nom}`);
  } catch { alert('Ce fichier n\'est pas une fiche de débit enregistrée par cet outil.'); }
}
function ouvrir(fichier) {
  const lecteur = new FileReader();
  lecteur.onload = () => ouvrirTexte(String(lecteur.result), fichier.name);
  lecteur.readAsText(fichier);
}
// Double-clic sur un fichier .kty avec l'application installée (Chrome / Edge) : le fichier arrive ici (voir « file_handlers » dans manifest.json)
if ('launchQueue' in window) window.launchQueue.setConsumer(async params => {
  for (const poignee of params.files || []) { try { const f = await poignee.getFile(); ouvrirTexte(await f.text(), f.name); } catch { alert('Impossible d\'ouvrir ce fichier.'); } }
});
// Autre niveau : on repart de la fiche en cours (même société, même chantier, même finition) avec un autre niveau ; les quantités peuvent être gardées pour être corrigées.
function niveauSuivant(n) {
  const t = String(n || '').trim();
  if (!t) return '';
  if (/^rdc$/i.test(t)) return 'R+1';
  const m = t.match(/^(.*?)(\d+)(\D*)$/);
  return m ? `${m[1]}${Number(m[2]) + 1}${m[3]}` : t;
}
function ouvrirAutreNiveau() {
  const niveau = h('input', { type: 'text', value: niveauSuivant(etat.entete.niveau), placeholder: 'ex. R+2', 'aria-label': 'Niveau de la nouvelle fiche', style: 'width:140px' });
  const garder = h('input', { type: 'checkbox', checked: true, id: 'garderQuantites' });
  const fermer = () => { f.remove(); document.body.style.overflow = ''; };
  const creer = () => {
    const copie = JSON.parse(JSON.stringify(etat));
    copie.entete.niveau = niveau.value.trim(); copie.entete.mode = 'DEVIS';
    copie.revision = etatInitial().revision;                                       // le suivi des modifications repart de zéro
    const nouvelle = garder.checked ? copie : { ...etatInitial(), entete: copie.entete, cloison: copie.cloison };
    etat = fusion(nouvelle); remplir(); rendreProduits(); chercher(); maj(); fermer();
    annoncer(`Nouvelle fiche pour le niveau « ${etat.entete.niveau || '—'} » : ${garder.checked ? 'quantités reprises, à corriger.' : 'quantités vides.'} Pensez à l'enregistrer.`);
  };
  const f = h('div', { class: 'fenetre cloison hors-impression', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Autre niveau', onkeydown: ev => { if (ev.key === 'Escape') fermer(); } },
    h('div', { class: 'fenetre-contenu', style: 'max-width:520px' },
      h('div', { class: 'fenetre-tete' }, h('h2', { text: 'Fiche pour un autre niveau' })),
      h('p', { class: 'aide', text: `Même société (${etat.entete.societe || '—'}), même chantier (${etat.entete.chantier || '—'}) et même finition. La fiche actuelle sera remplacée : enregistrez-la d'abord.` }),
      h('label', {}, 'Niveau de la nouvelle fiche ', niveau),
      h('label', { class: 'case' }, garder, ' Garder les quantités et les produits (à corriger ensuite)'),
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { type: 'button', class: 'bouton', text: 'Enregistrer la fiche actuelle…', onclick: enregistrer }), h('button', { type: 'button', class: 'bouton principal', text: 'Créer la fiche', onclick: creer }), h('button', { type: 'button', class: 'bouton', text: 'Annuler', onclick: fermer }))));
  document.body.append(f); document.body.style.overflow = 'hidden'; niveau.focus(); niveau.select();
}
function nouvelle() {
  if (!confirm('Vous allez effacer la fiche.\nVeuillez confirmer cette action.')) return;
  etat = etatInitial(); remplir(); rendreProduits(); chercher(); maj();
  ouvrirCloison();
}
// Contrôle avant impression : liste courte de ce qui semble anormal (ne bloque rien : « Imprimer quand même »).
function controleImpression() {
  const e = etat.entete, r = calculerFiche(), pb = [];
  if (!e.societe) pb.push('Société non renseignée.');
  if (!e.chantier) pb.push('Réf chantier non renseignée.');
  if (e.finition === 'RAL' && !e.ral) pb.push('Finition RAL : le RAL demandé n\'est pas indiqué (« RAL À DÉFINIR » sera imprimé).');
  for (const [id, L] of Object.entries(lignes)) if (nombre(r.qte[id]) > 0 && L.codeTd.classList.contains('absent')) pb.push(`Ligne « ${L.item.libelle || L.item.famille} ${L.item.longueur || L.item.largeur || ''} » : quantité saisie mais pas de code dans cette finition.`.replace('  ', ' '));
  for (const p of etat.produits) {
    const nom = (p.designation || p.ref || '').trim(); if (!nom && !String(p.qte).trim()) continue;
    if (!String(p.ref || '').trim()) pb.push(`Liste : « ${nom} » n'a pas de code.`);
    if (!(nombre(p.qte) > 0)) pb.push(`Liste : « ${nom} » n'a pas de quantité.`);
    if (SANS_EQUIVALENT.has(p)) pb.push(`Liste : « ${nom} » (${p.ref}) n'a pas d'équivalent dans la finition : code à vérifier.`);
  }
  pb.push(...r.alertes);
  const total = Object.values(r.qte).reduce((t, v) => t + nombre(v), 0) + etat.produits.reduce((t, p) => t + nombre(p.qte), 0) + FICHE.accessoires.reduce((t, a) => t + nombre(etat.accessoires[a.id]), 0);
  if (!total) pb.push('Aucune quantité saisie sur la fiche.');
  return [...new Set(pb)];
}
function imprimerVraiment() {
  const titre = document.title; document.title = nomFichier();
  window.print();
  document.title = titre;
}
function imprimer() {
  const pb = controleImpression();
  if (!pb.length) { imprimerVraiment(); return; }
  const fermer = () => { f.remove(); document.body.style.overflow = ''; };
  const f = h('div', { class: 'fenetre cloison hors-impression', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Contrôle avant impression', onkeydown: ev => { if (ev.key === 'Escape') fermer(); } },
    h('div', { class: 'fenetre-contenu', style: 'max-width:560px' },
      h('div', { class: 'fenetre-tete' }, h('h2', { text: 'Avant d\'imprimer' })),
      h('p', { class: 'aide', text: `${pb.length} point${pb.length > 1 ? 's' : ''} à vérifier. Rien n'est bloqué : vous pouvez imprimer quand même.` }),
      h('ul', { class: 'controle-liste' }, pb.map(t => h('li', { text: t }))),
      h('div', { class: 'actions', style: 'margin-top:14px' }, h('button', { type: 'button', class: 'bouton principal', text: 'Corriger', onclick: fermer }), h('button', { type: 'button', class: 'bouton', text: 'Imprimer quand même', onclick: () => { fermer(); imprimerVraiment(); } }))));
  document.body.append(f); document.body.style.overflow = 'hidden'; f.querySelector('button').focus();
}

// ---------- démarrage ----------
const fiche = $('fiche');
function construireInfo() {                       // cadre « INFO : » en haut de la fiche (cellules F1:M2 du XLS)
  return h('div', { class: 'info' }, h('label', { text: 'INFO :' }),
    lier(h('textarea', { rows: 2, 'aria-label': 'Info', placeholder: 'Information libre pour la fabrication…' }), () => etat.entete.remarque, v => { etat.entete.remarque = v; }));
}
fiche.append(construireRevision(), construireInfo(), h('div', { class: 'corps' }, construireProfils('gauche', 'PROFILS'), construireProfils('droite', ''), construirePanneau()));
construireOptions();
rendreProduits();
remplir();
maj();
pret = true;

$('btnNouvelle').addEventListener('click', nouvelle);
const choixGamme = $('gamme');
choixGamme.value = gammeId;
choixGamme.addEventListener('change', () => {
  sauver(); try { localStorage.setItem(CLE_GAMME, choixGamme.value); } catch { /* ignoré */ }
  history.replaceState(null, '', location.pathname + location.search); location.reload();
});
document.querySelector('.barre h1 span').textContent = `gamme ${GAMME.nom}`;
try { const att = sessionStorage.getItem('kty_a_ouvrir'); if (att) { sessionStorage.removeItem('kty_a_ouvrir'); const { texte, nom } = JSON.parse(att); setTimeout(() => ouvrirTexte(texte, nom), 0); } } catch { /* ignoré */ }
document.title = `Fiche de débit ${GAMME.nom}`;
$('btnOuvrir').addEventListener('click', ouvrirDialogue);
$('btnNiveau').addEventListener('click', ouvrirAutreNiveau);
$('btnRecentes').addEventListener('click', ouvrirRecentes);
$('btnDossier').addEventListener('click', choisirDossierFiches); majBoutonDossier();
$('fichierOuvrir').addEventListener('change', ev => { if (ev.target.files[0]) ouvrir(ev.target.files[0]); ev.target.value = ''; });
$('btnEnregistrer').addEventListener('click', enregistrer);
$('btnExcel').addEventListener('click', exporterExcel);
$('btnImprimer').addEventListener('click', imprimer);
$('btnBibliotheque').addEventListener('click', () => bibliotheque.ouvrir());
$('btnFiger').addEventListener('click', figer);
$('btnSuivi').addEventListener('click', arreterSuivi);
$('recherche').addEventListener('input', chercher);
$('rechercheFinition').addEventListener('change', chercher);
$('btnHuisseries').hidden = GAMME.id !== 'classic';
$('btnHuisseries').addEventListener('click', ouvrirHuisseries);
$('btnPorte').hidden = false;
$('btnPorte').addEventListener('click', ouvrirPorteComplete);
$('btnLigneLibre').addEventListener('click', () => {
  etat.produits.push({ ref: '', designation: '', qte: '1' }); rendreProduits(); maj();
  const champs = document.querySelectorAll('#produits input.code-p'); champs[champs.length - 1]?.focus();
});
document.querySelector('.entete-panneau')?.addEventListener('change', chercher);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});

// Entrée = case de quantité suivante (Maj + Entrée = précédente), comme dans un tableau Excel
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.isComposing || !ev.target.matches?.('#fiche input[inputmode="decimal"], #fiche input[inputmode="numeric"]') || ev.target.classList.contains('manuel')) return;
  const cases = [...document.querySelectorAll('#fiche input[inputmode="decimal"], #fiche input[inputmode="numeric"]')].filter(i => !i.classList.contains('manuel') && i.offsetParent);
  const suivante = cases[cases.indexOf(ev.target) + (ev.shiftKey ? -1 : 1)];
  ev.preventDefault();
  if (suivante) { suivante.focus(); suivante.select?.(); suivante.scrollIntoView({ block: 'nearest' }); }
});
