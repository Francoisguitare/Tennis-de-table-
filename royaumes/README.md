# Royaumes

Jeu de stratégie médiévale en temps réel, pensé d'abord pour le smartphone : solo contre l'ordinateur, ou entre amis par simple lien, avec chat vocal.

## Jouer

- **Solo** : ouvrir `index.html` (même en local) → « Jouer contre l'ordinateur ».
- **En ligne** : la page doit être servie en HTTPS (GitHub Pages par exemple). L'hôte clique « Créer une partie en ligne » et partage le lien ; les amis l'ouvrent sur leur téléphone et arrivent directement dans le salon. L'hôte doit garder la page ouverte pendant la partie.
- **Micro** : bouton 🎙️ (activer / couper), 🔊 coupe le son des autres joueurs. Fonctionne dans le salon et en jeu.
- **Partager** : bouton WhatsApp direct (message et lien déjà écrits), « Autres applis » (SMS, Messenger…) ou copier. On peut aller dans WhatsApp puis revenir : le salon garde son code, se reconnecte tout seul et se rouvre même si le téléphone a fermé l'onglet. Pendant ce temps, les amis qui ouvrent le lien patientent automatiquement au lieu de voir « partie introuvable ».
- **Discussion** : dans le salon et en partie (💬), avec historique, messages rapides en un toucher (« Attaque ! », « À l'aide ! », « J'arrive »…) et pastille de messages non lus.
- Quitter l'appli en pleine partie (appel, WhatsApp…) met la partie en pause pour tout le monde ; un joueur coupé se reconnecte seul pendant 5 minutes.

### Mise en ligne avec GitHub Pages

Dans le dépôt : Settings → Pages → « Deploy from a branch », choisir la branche qui contient ce dossier et le répertoire `/ (root)`. Le jeu sera alors à l'adresse `https://<compte>.github.io/<dépôt>/royaumes/`.

## Contenu

- 4 ressources (nourriture, bois, or, pierre), villageois, dépôts, maisons, fermes qui se ressèment.
- Pêche : des bancs de poissons dans les lacs et rivières, pêchés depuis la rive (canne à pêche, plus rapide que la cueillette).
- 4 âges, 20 bâtiments, 12 unités (plus leurs améliorations jusqu'au dernier âge), 37 technologies, marché et tributs entre alliés, palissades, murs et portes, garnison et cloche d'alarme (les villageois sans place attendent à l'abri puis reprennent leur travail).
- Gibier : moutons, cerfs et sangliers (qui chargent : à chasser à plusieurs).
- Combat à contres (lanciers > cavalerie > archers > infanterie, tirailleurs > archers), précision des tirs (on peut esquiver une flèche en bougeant), dégâts de zone du mangonneau (y compris sur ses propres troupes), siège (bélier, mangonneau, trébuchet à déployer), moines (soin, conversion).
- Déplacements de groupe en formation (bouton « Rangs / Libre »), postures (agressif, défensif, position, passif), riposte automatique.
- Victoire par conquête ou par merveille ; équipes et alliances ; IA facile / normale / difficile ; jusqu'à 6 joueurs.
- Sons : musique d'ambiance générée (nappes douces qui ne bouclent jamais, petites phrases de luth ou de flûte), bruits de nature selon ce qu'on regarde (vent, feuillages, eau, plusieurs oiseaux, grillons), un son propre à chaque bâtiment, chantiers et récolte audibles, cloche d'alarme, cor d'attaque. Volumes musique / nature / effets dans le menu ☰.
- Chaque ordre se voit : la cible clignote avec l'icône de l'action (🪓 ⛏️ 🎣 🌾 🔨 ⚔️…), un trait part de chaque unité, un repère se pose au sol pour un déplacement, et le téléphone vibre légèrement. Une unité sélectionnée montre un trait discret vers ce qu'elle fait.
- Villageois inactifs : bandeau « un villageois ne fait plus rien — toucher pour y aller », bouton 🧑‍🌾 qui pulse ; la caméra glisse jusqu'au villageois, et après lui avoir donné un ordre on passe tout seul au suivant.
- Toucher précis : seul ce qui est vraiment dessiné compte (pas l'ombre ni le sol autour d'un bâtiment) ; avec une sélection en cours, toucher à côté de ses unités les déplace.
- Brouillard de guerre, minicarte, sélection tactile (appui long, double touche, pincer pour zoomer), souris et clavier sur ordinateur (raccourcis selon la position des boutons, groupes Alt+1…9).

## Graphismes et fluidité

- Tout ce qu'on voit sur la carte (bâtiments, arbres, unités, animaux, gisements, champs, murs, ruines, feu, fumée, sols, eau) vient de **modèles 3D originaux**, créés pour ce jeu et rendus à l'avance avec leurs matières, leur lumière et leurs ombres. Le téléphone n'a plus qu'à copier des images : le détail ne coûte presque rien en fluidité.
- Sol fait de plusieurs matières (herbe, herbe sèche, sous-bois, terre, sable) aux bords irréguliers, avec touffes, fleurs, cailloux, fougères et roseaux ; eau animée, transparente près du rivage, avec écume.
- Unités animées (marche, travail, attaque) sous 8 directions, aux couleurs du joueur ; bâtiments qui montent derrière leur échafaudage, incendies et ruines.
- Premier lancement : environ 5,7 Mo d'images à télécharger, gardées ensuite par le navigateur. Une barre « Préparation du décor… » s'affiche si besoin ; « Jouer sans attendre » démarre avec les dessins simples, remplacés dès que les images arrivent. Même repli si une image manque ou si le réseau coupe.
- Le terrain est découpé en tuiles mises en cache et les images sont mises à l'échelle une seule fois par niveau de zoom.
- Aucune image n'est relue depuis la puce graphique : icônes des panneaux et silhouettes de toucher sont préparées à l'avance. Toucher une unité ou ouvrir un panneau ne fige donc pas le jeu.
- Menu ☰ → « Qualité graphique » : **Auto** (la résolution baisse si le jeu ralentit), **Élevée** (pleine résolution), **Économie** (résolution réduite, sans particules ni petits décors du sol : pour les téléphones modestes ou pour économiser la batterie).
- Ajouter `?vector` à l'adresse force l'ancien dessin (comparaison, dépannage).

### Refaire les images (facultatif)

Le jeu n'en a pas besoin : les images sont déjà dans `art/`. Les modèles sont écrits en Python dans `tools/art/` et rendus avec Blender :

```
cd tools/art && pip install bpy numpy scipy pillow openexr   # Blender 5 en module Python
export ROY_WORK=/tmp/royaumes-art                       # dossier de travail (images intermédiaires)
python bake.py sets                                     # liste des décors et bâtiments
python bake.py set house tc oak                         # bâtiments, arbres, ressources…
python bake.py units villager                           # une unité
python bake.py ground grass water                       # sols et eau
python fx.py                                            # feu, fumée, poissons
python pack.py ../../art                                # planches WebP, icônes, silhouettes et manifeste lus par le jeu
```

## Technique

- HTML / JavaScript sans dépendance ni compilation ; sons générés par le code, images précalculées à partir de modèles 3D eux aussi écrits en code.
- Multijoueur pair-à-pair WebRTC (bibliothèque PeerJS incluse dans `vendor/`, serveur public de mise en relation PeerJS). L'hôte fait tourner la simulation et envoie les changements ; les invités envoient leurs ordres.
- `js/sim.js` moteur, `js/ai.js` IA, `js/render.js` rendu isométrique, `js/terrain.js` composition du sol, `js/art.js` chargement et teinture des images, icônes et silhouettes de toucher, `js/ui.js` interface, `js/net.js` réseau et voix, `js/main.js` menus.

## Tests

```
node tests/scenarios.js        # 96 vérifications du moteur + fuzz de commandes réseau (QUICK=1 : sans les longues parties IA)
node tests/sim-test.js 1,2,3 30 2   # parties IA contre IA (graines, minutes, joueurs)
```
