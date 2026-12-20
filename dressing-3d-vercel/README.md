# Maquettes 3D : dressing et bureau

Deux pages reliées par des onglets : `/` (dressing) et `/bureau`.

## Dressing

Vue 3D interactive de l'habillage d'un dressing IKEA PAX (2 caissons de 75 cm,
4 portes battantes jusqu'au plafond, cadres d'alcôve en arche, poignées en
bois massif). Modèle construit d'après `Dressing_portes_plans_et_debit.pdf`
(à la racine du dépôt) — c'est la référence pour toute cote.

## Bureau (`/bureau`)

Bureau en renfoncement, avec un caisson qui cache la base d'un robot Dreame L40s
Pro Ultra. Plan de départ : `Plan bureau caisson robot v5.pdf`.
Plan à jour pour le menuisier, sans base ni robot : `Plan bureau caisson v6.pdf`.

Site statique : aucune étape de build.

- Test local : `npx serve .` (les onglets et la page bureau utilisent des
  chemins absolus : ils ne marchent pas en ouvrant le fichier directement)
- Vercel : `vercel` dans ce dossier, ou import du dépôt avec le preset
  « Other » (dossier racine = ce dossier, pas de commande de build).

## Fichiers

- `index.html`, `app.js` — page du dressing (structure, scène three.js,
  cinématique des portes)
- `bureau/index.html`, `bureau/app.js` — page du bureau
- `style.css` — mise en page, onglets et thème clair/sombre, communs aux deux
- `vendor/` — three.js r128 et OrbitControls (licence MIT), cache HTTP long
  (1 an, immutable) via `vercel.json`
- `vercel.json` — en-têtes de cache. Ne pas y remettre `cleanUrls` : il casse la
  racine du site, et `/bureau` n'en a pas besoin (`bureau/index.html`)

## Points notables du dressing

- **Rendu à la demande** : la scène ne se redessine que si quelque chose
  bouge (caméra, animation, survol). `requestAnimationFrame` est coupé quand
  l'onglet passe en arrière-plan (`visibilitychange`).
- **Qualité adaptative** : réglage Bas / Auto / Haut dans le panneau. En
  Auto, la résolution (pixel ratio) baisse automatiquement si le rendu
  devient lent, et ne remonte pas toute seule (évite les oscillations).
- **Cinématique des charnières** : chaque porte pivote autour de l'axe réel
  de sa charnière à cuvette Ø35 (décalé de 22 mm du chant, cf. plan p.2),
  pas autour du bord du panneau. Les butées d'ouverture (mur, portes
  voisines, poignées) sont calculées par un test de collision 2D (SAT) vu de
  dessus, au chargement.
- **Ouverture des portes** : le bouton/curseur globaux ouvrent les 4 portes
  en même temps (chacune jusqu'à sa propre butée) ; cliquer directement sur
  une porte dans la scène l'ouvre/la ferme individuellement.
- **Mobile** : sous 860px, le panneau de réglages est masqué par défaut et
  s'ouvre via le bouton « Réglages » flottant au-dessus de la scène.

## Points notables du bureau

- **Ombres** : la carte n'est recalculée que si une pièce bouge ou change de
  visibilité, pas quand la caméra tourne.
- **Qualité adaptative** : en Auto, la définition passe de 1,5 à 1 si
  l'affichage reste sous 25 images/s pendant 12 images.
- **Écart avec le plan v5** : le capot de la base pivote tout au fond et monte
  plus haut que le bureau. La trappe (420 × 315) est donc découpée jusqu'au mur
  et alignée sur le retour de mur ; la traverse arrière disparaît. Porte et
  trappe s'ouvrent à droite. La charnière de la trappe est portée par une bande
  fixe de 20 mm vissée sur le flanc droit, qui couvre le jour de 10 mm dû à la
  plinthe. Relevée à 92°, la trappe ne tient pas seule : prévoir un compas.
- **Hypothèses** : retour de mur (31,5 cm), platine de la base (1 cm), planche
  du banc (3 cm), panneaux des meubles verts (1,8 cm) et dessous de la tour
  (12 cm), à corriger en tête de
  `bureau/app.js`. La hauteur du capot ouvert est estimée sur photo. Le boîtier
  fibre n'est pas modélisé, sa hauteur étant inconnue.

- **Meubles verts** : les deux meubles bas sont à 5 cm du mur du fond et
  s'arrêtent avant la prise, cachée dans le meuble fermé (15 cm plats +
  arrondi R20). Le meuble du dessus n'a pas bougé, il est à cheval.

## Ce qui reste ouvert

- La distance axe de cuvette / chant (22 mm) est une estimation médiane
  (plage documentée 21,5–23 mm selon le modèle de charnière, non fixé sur le
  plan). À ajuster si le modèle exact de charnière est connu.
- Pas de fusion de géométries / instanciation des charnières : la scène est
  petite (43 meshes) et le gain mesuré serait marginal par rapport au
  poids réseau, qui est le vrai goulot d'étranglement identifié.
