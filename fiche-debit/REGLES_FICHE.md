# Étape 2 : règles de la fiche de débit (à valider)

Ce document décrit comment fonctionne votre XLS, en clair, puis liste les points qui semblent des erreurs, avec la correction proposée. **Rien n'est repris dans l'outil avant votre accord.**

## 1. Ce que fait le XLS

### Saisie (cases à remplir)
| Zone | Contenu |
|---|---|
| En-tête | Société, référence chantier, niveau (R+1…), **finition** (liste), devis ou commande |
| Colonne gauche (E4:E44) | Lisse, montants, parcloses, meneaux, angles carrés, angles départ multiple, départ multiple à couvre-joint, clip de lisse |
| Colonne droite (J4:J40) | Départ, couvre-joint Oméga, angle 90° P2D, montant spécial renforcé, capot, angle libre, angle/plat de doublage, huisseries |
| Options (R7:U15) | Nombre de montants de doublage et leur longueur, largeurs de portes (CA simple, CA double vantail), RAL demandé |
| Recherche libre (S37:S38) | Choix d'un produit hors fiche + RAL, ajouté à la liste des codes |

### Calcul
- **Code produit** : pour chaque ligne, le code est pris dans un tableau caché (colonnes V à AE) selon la finition choisie (9005 MAT, 7016 FT, blanc 9016, anodisé, RAL à définir).
- **Quantités calculées automatiquement** : couvre-joint plat (E11:E15), clips, équerres, mousse de départ, jeux de paumelles (J41, J42).
- **Liste de sortie** (CODE / Désignation / Qts) : remplie par une macro qui ajoute le produit cherché à la première ligne libre, avec une désignation abrégée (« Huisserie » devient « Huis. », « poussant gauche » devient « PG »…).

### Macros reprises dans l'outil
| Macro du XLS | Fonction dans l'outil |
|---|---|
| EFFACER (avec confirmation) | Bouton « Nouvelle fiche » avec confirmation |
| AjouterProduit | Recherche d'un produit + RAL, ajout à la liste, abréviations identiques |
| Enregistrer_sous | « Fiche de Débit [chantier] [niveau] » en PDF, en Excel (.xlsx) et en fichier de sauvegarde |
| enregistrer | Imprimer |
| Cercle rouge | Cercle rouge sur la ligne « avec joint » quand E16, E18, E19 ou E21 est rempli |

## 2. Règles de calcul actuelles, en clair

- **Couvre-joint plat, par longueur** = 2 × (montants + meneaux + angles départ multiple + départ multiple à C. joint + départ + montants spéciaux renforcés de cette longueur)
  − (montants de doublage de cette longueur, option R7) − (couvre-joint Oméga) + (montants spéciaux renforcés, option U9, ×2)
  Pour 2,50 m seulement : + huisseries simples + 2 × huisseries DV + 2.
- **Clips** = couvre-joints plats × (8, 9, 10, 11, 12 selon la longueur 2,5 / 2,7 / 3,05 / 3,25 / 5,75), arrondi à la boîte de 100.
- **Équerres** = 2 × (montants, angles départ multiple, départ multiple C. joint, départ, angles 90° P2D, montants spéciaux renforcés) + 2 × R10 (option « Nb de montants pour traverse / DL ») + 6 × meneaux + 4 × angles carrés + U9, moins 2 × R44 (voir point I).
- **Mousse de départ** = longueur × 2 × quantité de départs, arrondie à 5 m, par longueur.
- **Jeux de paumelles** : huisseries simples moins celles des portes CA simples ; huisseries DV moins celles des CA double vantail.

## 3. Points douteux, et ce que je propose

| N° | Où | Constat | Proposition | Votre avis |
|---|---|---|---|---|
| A | E12 (2,7 m) | soustrait **J10** (Oméga 3050) alors qu'il n'y a pas d'Oméga 2700 | ne rien soustraire | **Validé** |
| B | E14 (3,25 m) | soustrait **J10** (Oméga 3050) alors qu'il n'y a pas d'Oméga 3250 | ne rien soustraire | **Validé** |
| C | E15 (5,75 m) | ajoute les montants spéciaux si U7 = **3,25** (au lieu de 5,75) | tester 5,75 | **Validé** |
| D | E11 seulement | « huisseries simples + 2 × huisseries DV » : **gardé tel quel** (écrit dans le tableau). Le « +2 » est un ajout manuel (il en manquait 2) | pas de constante : une **case « ajout manuel »** par longueur de couvre-joint | **Validé** |
| E | D21 | `=SI(C18=0;"";3000)` teste **C18** au lieu de **C21** (copier-coller) | tester C21 | **Validé** |
| F | Options S8 / U8 | la 2e ligne de longueur (2,5 et 5,75) existe mais **aucune formule ne la lit** | prendre en compte les 2 lignes (R7+R8, T7+T8) | **Validé** |
| G | Clips V28 | 5,75 m = ×12 clips, 3,25 m = ×11 | **normal, gardé** (8, 9, 10, 11, 12) | **Validé** |
| H | Clip de lisse, ligne 43 | code **008001** = « Clip 25 » (confirmé) ; ne pas le confondre avec **8001** (angle 90° 2700 – 9005 MAT) | gardé, ajouté au catalogue comme « hors catalogue » (absent du PDF) | **Validé** |
| I | R44 | = **nombre de départs en lisse** : retire 2 équerres et 5 m de mousse par départ en lisse | gardé, case nommée « Départs en lisse » | **Validé** |
| J | Formule G12 (jonc) | si RAL à définir : affiche un **code** au lieu d'un nom de couleur | afficher « RAL à définir » | **à confirmer** |

## 4. Contrôle des codes cachés (V à AE)
Tous les codes des tableaux de finition ont été comparés au PDF : **tous existent** et la finition correspond à la colonne (blanc, anodisé, 7016, 9005, RAL).
Les produits « brut » (montants spéciaux renforcés 6600 à 6605, départ, montant) ont volontairement le même code dans toutes les colonnes.
Le jonc anodisé donne « Jonc gris RAL 7035 » (134) : voulu, la fiche l'affiche aussi (« GRIS 7035 »).

(Comparaison faite en tenant compte des zéros de tête : voir le rapport de l'étape 1, section 5.)

Donc les codes faux viennent surtout de **l'onglet CODE incomplet** (508 codes sur 1 925), pas de ces tableaux.


## Règles ajoutées après la mise en service (voir PASSATION.md pour l'utilisation)
- **Traverses** : 2 équerres par traverse ; 2 traverses par montant de 2500 ; équerres ajoutées = 2 × (traverses − montants des traverses) ; cloison de 2500 de haut : 2 équerres × traverses. Traverses par module : PTH / VTH 0 ; PTH imposte, VTH imposte, VSA 1 ; VSA imposte 2.
- **Montants de 2500 des traverses** ajoutés à la ligne Montant 2500 (comptent donc 2 couvre-joints plats et 2 équerres chacun).
- **Couvre-joint plat 3700** : 6e longueur du calcul (en dernier pour ne pas décaler les fiches enregistrées), 12 clips ; montant 3700 compté comme un montant.
- **Huisseries double alu type B** : +2 couvre-joints plats en 2,5 m chacune (comme les type A), sans effet sur les jeux de paumelles bois.
- **Jeux de paumelles** : Jeu 3 bois = huisseries simples − portes CA − jeux alu (Jeu 3 et Jeu 4 alu), et 0 s'il n'y a aucune huisserie simple dans la grille ; Jeu 6 bois = huisseries doubles de type A − portes CA double. Jeu 6 alu (SV) ou Jeu 8 alu (isolant) = somme des huisseries double alu type B (+ saisie).
- Ces règles ne s'appliquent pas au mode « formules d'origine du XLS » (les 25 cas de comparaison avec l'Excel restent identiques).

## Règles ajoutées (MARRONIERS BOURGOIN V4)
- **Goulottes** (famille 05GOU, 3000 ou 5000) : +2 équerres par goulotte de la liste des produits. Couvercles et embouts exclus. Mode « formules XLS » inchangé.
- **Oméga 3050** : retire d'abord des couvre-joint plats 3,05 m déjà saisis, le reste des plats les plus proches ayant une quantité ; jamais de quantité négative créée par l'oméga. Oméga 2500 / 5750 inchangés.
- **Liste des produits** : une béquille ferme le bloc de porte. Les vantaux/paumelles ajoutés ensuite forment un nouveau bloc en dessous (ils ne se mélangent plus aux précédents).
- Impression : finition / RAL en 14 pt.
- **Goulotte → 2 couvercles plats** : à l'ajout d'une goulotte (famille 05GOU), 2 couvercles plats de même longueur et même finition sont ajoutés juste dessous (ex. 007428 → 2 × 007395). Ils suivent la quantité de la goulotte (×2) tant que leur quantité n'a pas été modifiée à la main (lien en mémoire, non enregistré). Sans couvercle plat au catalogue pour cette finition/longueur, rien n'est ajouté et un message le dit. Les couvercles ne comptent pas dans les équerres.
- **Copier une porte** : bouton ⧉ sur la première ligne de chaque bloc (huisserie, ou ligne qui suit une béquille). Il recopie toutes les lignes du bloc juste en dessous ; non imprimé.
- **Porte complète** (Classic, bouton « + Porte complète… ») : n'ajoute PAS l'huisserie (choisie dans le tableau) ; sa largeur sert à trouver le vantail (SV : largeur − 9). Lignes ajoutées à la suite, dans l'ordre : [jeu de 8 paumelles alu si DV] + vantail (SV ou DV, PD/PG) + [semi-fixe DV de sens inverse = huisserie − 14 − vantail ; cote standard 428/528/728/828/928, sinon dimension spéciale avec la cote dans la désignation] + [SV vitrage isolant : 005505 + 000379 × nombre de portes] + béquille (choix mémorisé). Pas de vitrage isolant sur le DV. Codes cherchés dans le catalogue d'après la finition ; rien n'est ajouté s'il en manque un.
- **Alerte lisses / clips de lisse** (les deux gammes) : message d'information à l'écran si des lisses sont saisies sans clip, ou l'inverse. Non bloquant, non imprimé.
- **Formulaire « Types de cloison et portes »** : une case vidée ou mise à 0 retire la valeur (jeux alu D45/D46, jeu 4 bois TH de la liste, traverses et montants ajoutés par le formulaire). Avant, seules les cases remplies étaient écrites : les anciennes valeurs restaient.
- **Lignes vides de la liste CODE / Désignation / Qts** : on peut écrire directement dedans ; la première frappe crée la ligne (quantité 1 si on commence par le code ou la désignation).
- **Ajustements manuels « ± »** (hors mode XLS) : sur équerres, clips, mousse départ et jeux de paumelles bois (3) et (6) ; ajoutés au calcul (négatifs permis : « le client en a déjà »), jamais en dessous de 0 pour équerres/clips/mousse. Enregistrés dans la fiche (`ajust`), non imprimés.
- **Z-DIV en plusieurs lignes** : dans la bibliothèque (onglet Catalogue), la référence Z-DIV peut être ajoutée plusieurs fois, chacune avec sa désignation (cote). Les autres références restent uniques.

## Bons de commande de novembre 2026 (validés par le directeur) — la fiche reproduit leur contenu
- **En-tête** : « mail : kty.chassieu@kty.fr » à la place de « FAX : 04 78 67 02 73 ».
- **Classic** : plus dans la grille : angle 90° 00P2D (milieu), huisseries double type B, jeux de paumelles alu 4 / 6 / 8. Ajoutés sous les huisseries : Jeu 3 bois, Porte bois 830 / 930 Blanc Polaire (001341 / 001342), Béquille Inox Eco Ronde (005728), Cylindre 30x30 (001232), Jeu 6 bois, vantaux SV 828 / 928 G et D (35VAS, codes par finition), Jeu 3 alu, Béquille Inox Eco Ovale (001122). Clips de lisse : « Boîte de 100 » et « Boîte de 25 » en tête des accessoires, « Clip de lisse 2360 » (ligne G45) en bas de la colonne de gauche. Couvre-joint plat 3700 en 7016 FT : 007412 (ajouté au catalogue, « hors catalogue »).
- **RDB1** : plus de jeu 2 clarit ni de serrure clarit ; « Mousse intérieure de lisse » (001221) et clips de lisse 100 / 25 dans les accessoires (A48, A45, A46) ; le meneau 5800 revient (7457 en 7016 FT, 8203 en 9005 MAT…). Le clip 2360 reste à gauche (G43).
- **Les produits retirés de la grille restent utilisables** : huisseries type B et leurs jeux 6 / 8 par « + Huisseries… » ou « + Porte complète… », jeu 4 alu par le formulaire « Types de cloison et portes » (ajouté à la liste). Ils comptent toujours dans le calcul : chaque huisserie type B de la liste = +2 couvre-joint plats 2,5 m ; le jeu 4 alu de la liste est retiré du Jeu 3 bois (comme avant). L'option « portes alu des huisseries double alu type B » (jeux 6 / 8 automatiques) n'existe plus.
- **Anciennes fiches** : les quantités des lignes retirées passent dans la liste CODE / Désignation (angle 90°, type B, jeux alu, clarit / serrure) ; les clips de lisse de Classic passent à G45, ceux de RDB1 aux accessoires. Les jeux 6 / 8 qui se remplissaient tout seuls sont ajoutés à la liste avec leur quantité.
- Outil : `python3 fiche-debit/outils/ajustements_nov2026.py` (après les autres ajustements ; recalcule aussi l'affichage des codes « aff » d'après les bons de commande de novembre convertis en .xlsx, dossier en argument). Ne plus relancer `affichage_codes.py` (positions de mai 2026).
- **Impression, tailles (choix « A » partout)** : codes et longueurs de la grille 9,2 pt, quantités 10,4 pt, libellés de famille 7,2 pt, liste CODE / Désignation et accessoires 8,6 pt (quantités des accessoires 10,4 pt). **Tout ce qui concerne les portes est en gras** (huisseries, jeux de paumelles, portes bois, béquilles, cylindre, vantaux SV ; liste `portes` de chaque gamme dans `app.js`).
- **Impression, mise en page comme le bon de novembre** : trois colonnes presque égales (32,5 % / 32,5 % / reste) au lieu de 27 % / 27 % ; colonnes des accessoires réajustées (image 14 %, libellé 36 %, code 17 %, EDI 16 %, quantité 17 %) ; libellés de famille 8 pt, libellés larges (jeux de paumelles, portes, béquilles, vantaux) 9 pt.
- Écart connu avec le bon Classic 7016 FT : l'Oméga 7411 y est écrit « 5800 » ; le catalogue dit 5750 (comme les autres finitions) : on garde 5750.
- **Codes nouveaux en rouge gras** (écran et impression), comme sur les bons de novembre 2026 : champ `rouge` des lignes et accessoires (`{finition: 'c' | 'cl'}` ; `cl` = code et longueur, ex. montant et couvre-joint plat 3700). Généré par `python3 fiche-debit/outils/codes_rouges_nov2026.py` d'après le texte rouge des .xls. RDB1 base / anodisé / RAL : mêmes lignes que le 7016 FT.
- **En-tête** : « GAMME CLASSIC mail : kty.chassieu@kty.fr » sur une seule ligne ; zone client (Société, Réf chantier, Niveau, Finition, Devis / Commande) un peu moins haute, la place gagnée donne 2 lignes de plus à la liste CODE / Désignation.
- Oméga 7411 : 5750 gardé (le bon 7016 FT écrit 5800 : faute probable).
- **Désignations abrégées (impression)** : huisseries TH sur mesure « Huis. carré AB SV ss trav TH x mm » (SV / DV, ss trav = sans traverse, av trav = avec traverse) ; l'abréviation des produits du catalogue connaît aussi « sans traverse » → « ss trav », « avec traverse » → « av trav », « fdf x mm » → « x mm ». Jeux de paumelles ajoutés par les boutons : « Jeu 6 pau. alu huis. fdf 2050mm », « Jeu 4 pau. alu toute hauteur », etc. (plus courts pour tenir dans la colonne Désignation).
- **Impression, colonnes de la grille** : image 23 %, famille 20 %, code 17,5 %, longueur 17,5 %, quantité 22 % (images plus larges, cases de quantité moins larges) ; lignes « parclose » (Sans joint, Avec joint, Simple / Double vitrage, Pare close) en 9,2 pt.
- **Impression, en-tête** : Société, Réf chantier et Niveau écrits en 12,5 pt gras ; un texte long rétrécit tout seul (plus de 27 caractères : 10,5 pt ; 34 : 9 pt ; 41 : 8 pt) pour tenir dans la case.
- **Changement de finition : la liste CODE / Désignation suit** : à chaque changement de finition (ou de RAL), le code de chaque ligne est remplacé par celui du même produit dans la nouvelle finition (même désignation sans la finition, même code EDI, d'après le catalogue ; « 3m00 » = « lg 3000mm », « × » = « x », « carrée » = « carré », EDI « O0P2D » = « 00P2D »). Désignation et quantité ne bougent pas. Une ligne sans équivalent garde son code et passe en orange à l'écran (jamais à l'impression) ; une ligne dont le code n'est pas au catalogue (écrite à la main) n'est jamais touchée. Un message résume (« 3 codes mis à jour ; 1 ligne sans équivalent »). Fonction `changerCodesProduits` dans `app.js`.
- **Déplacer une ligne de la liste CODE / Désignation** : flèches ▲ ▼ à droite de chaque ligne (grisées en haut / en bas de la liste), ou Alt + ↑ / Alt + ↓ dans une case de la ligne. La ligne garde son code, sa désignation et sa quantité ; l'ordre est enregistré avec la fiche. Non imprimé.
- **« + Porte complète… » : sélection de plusieurs portes** : bouton « + Mettre dans la sélection » (type, taille, sens, béquille, nombre peuvent changer d'une porte à l'autre), liste de la sélection avec × pour en retirer une, puis « Ajouter les N portes à la fiche » les ajoute toutes d'un coup, dans l'ordre. Sans sélection, « Ajouter à la fiche » ajoute la porte du formulaire comme avant.
- **Liste CODE / Désignation** : colonne CODE plus étroite (écran 20 %, impression 17 % ; avant 24 %), colonne Désignation plus large (50 % / 55 %).
- **« + Porte complète… » : portes CA toute hauteur (TH)** (d'après la fiche BUREAU SPINEART) : 3 types. **Porte CA TH** = huisserie carrée AB SV sans traverse TH sur mesure (« Huis. carré AB SV ss trav TH 3000x837 » : hauteur saisie × largeur du vantail + 9) + Jeu 4 pau. alu toute hauteur + vantail SV sur mesure (« Vantail serrure SV 25??x828 PD », hauteur à préciser, par défaut « 25?? ») + béquille. **+ vitrage isolant** : en plus 005505 et 000379. **Porte CA TH double** = huisserie DV TH (largeur = vantail + semi-fixe + 14) + Jeu 8 pau. alu toute hauteur + vantail SV + semi-fixe SV de sens inverse + battée supplémentaire avec joint sur mesure (8036 / 007380 / 000733 / 000732 / 000731 selon la finition) + béquille. Les codes suivent la finition de la fiche.
- **« + Porte complète… » en RDB1 et huisseries double type A** : le bouton existe aussi en RDB1 (vantail SV, SV isolant, DV ; pas de portes toute hauteur). Porte DV : huisseries type A 1256 / 1456 / 1656 / 1856 (semi-fixe = huisserie − vantail) et, en Classic, type B 1270 / 1470 / 1670 / 1870 (semi-fixe = huisserie − 14 − vantail). Type A : pas de ligne de jeu de paumelles (le Jeu 6 bois est calculé par la grille) ; type B : Jeu 8 alu comme avant.
- **Mes modèles de portes** : dans « + Porte complète… », « Enregistrer comme modèle » garde le réglage du formulaire (type, huisserie, vantail, sens, béquille, dimensions TH, nombre) sous un nom ; la liste « Mes modèles » le recharge ; « Supprimer » l'enlève. Gardés sur l'appareil (clé `kty_portes_modeles`).
- **Dossier des fiches** (Chrome / Edge sur PC) : bouton « Dossier des fiches… » : on choisit une fois le dossier de rangement (mémorisé sur l'appareil, IndexedDB `kty_dossier_fiches`). Ensuite « Enregistrer sous… » et « Excel » ouvrent la fenêtre d'enregistrement dans `Dossier / Société / Réf chantier` (sous-dossiers créés au besoin) ; « Ouvrir… » s'ouvre dans le dossier du chantier s'il existe. Autres navigateurs, tablette : enregistrement habituel dans Téléchargements. Le PDF passe par la fenêtre d'impression du navigateur : le dossier ne peut pas être imposé, mais le nom du fichier proposé est le bon.
- **Autre niveau…** : crée la fiche d'un autre niveau du même chantier (même société, chantier, finition) ; niveau proposé = suivant (R+1 → R+2, RDC → R+1) ; case « Garder les quantités et les produits » ; le suivi des modifications repart de zéro ; bouton pour enregistrer d'abord la fiche en cours.
- **Contrôle avant impression** : « PDF / Imprimer » affiche d'abord les points anormaux (société / chantier vides, RAL non indiqué, ligne sans code ou sans quantité, ligne en orange, quantité sans code dans la finition, alertes de calcul, fiche vide) ; « Imprimer quand même » ne bloque rien.
- **Fiches récentes** : bouton « Récentes… » : les 12 dernières fiches enregistrées ou ouvertes (une par gamme / société / chantier / niveau) sont gardées sur l'appareil (clé `kty_fiches_recentes`) et rouvertes en un clic.
- **Kits** (table `KITS` dans `app.js`) : un produit ajouté depuis la recherche en entraîne d'autres. **001706 « Accroche sur montant spécial renforcé »** (ajouté avec la quantité 10) → **006666 « Accroche panneaux sur montant spécial renforcé »** en quantité ×2 (20, suit la quantité du 001706 tant qu'on ne l'a pas changée à la main) + **000934 « Vis à bois TCL 4x12 pozzi boîte de 500 »** avec la quantité vide, à saisir (trop variable ; le contrôle avant impression le rappelle). Pour une goulotte : 2 couvercles plats (×2). L'abréviation « panneau » → « Px. » ne touche plus « panneaux ».
- **Dossier des fiches : on réutilise les dossiers existants** : la recherche d'un dossier Société ou Réf chantier ignore majuscules, accents, espaces et tirets ; un dossier qui contient le nom (ou que le nom contient) est retrouvé (« SPINEART » pour « BUREAU SPINEART V3 », « PIQUES - Paris » pour « PIQUES »). Un dossier n'est créé que si aucun ne ressemble ; si plusieurs ressemblent, rien n'est créé et la fenêtre s'ouvre dans le dossier du dessus.
- **Dossier des fiches : rangement Société / Année / Chantier** (ex. `PIQUES / 2026 / BUREAU SPINEART V3`) : le chantier est cherché d'abord sous la société, puis dans tous ses dossiers d'année (2026, 2025…, récents d'abord) ; s'il n'existe pas, il est créé dans l'année en cours (dossier de l'année créé au besoin, y compris pour une nouvelle société). « Ouvrir… » : même recherche sans rien créer ; chantier inconnu → dossier de l'année en cours s'il existe.
- **Impression sur 1 page, avec marge de sécurité** : la colonne de droite (en-tête + liste + accessoires) est la plus haute ; avec une autre police d'ordinateur (Windows : Noto / Segoe) elle dépassait d'une ligne en RDB1 (fiche GREBE : 2 pages). La liste CODE / Désignation a maintenant 15 lignes vides en Classic et 14 en RDB1 (avant 17 / 16) : environ 9 mm de marge. Test de non-régression : impression en DejaVu Sans, Liberation Sans et Noto Sans, Classic et RDB1, 7016 FT / RAL / anodisé : 1 page.
