# Veilleurs

Jeu d'aventure coopératif à deux, en vue subjective, dans le navigateur. Cinq histoires indépendantes, une vingtaine de lieux, plusieurs fins.

| | Histoire | Lieu |
|---|---|---|
| 1 | Trois heures sept | un pensionnat arrêté sur la même minute |
| 2 | Hôtel Belle-Nuit | un hôtel qui garde les souvenirs |
| 3 | La Dernière Lumière | un phare éteint exprès |
| 4 | Puits n° 9 | une mine murée en 1906 |
| 5 | Le Théâtre Corbin | l'un des deux joueurs est une marionnette, tirée au sort |

L'un voit les signes cachés, l'autre entend les sons cachés. Chacun peut dissoudre une créature en la touchant. Si l'un est retenu, l'autre vient le libérer. On ne perd jamais.

## Jouer

Le dossier est un site statique : il faut le servir par un serveur web (`npx serve`, GitHub Pages…), pas l'ouvrir en double-cliquant.

- **Chacun son écran** : un code à cinq signes ou un lien. Liaison directe par PeerJS, dont le serveur public ne sert qu'à la mise en relation.
- **Même écran** : clavier et souris à gauche, manette ou flèches + Entrée + Maj droite à droite.
- **Seul·e** : le jeu tient l'autre personnage, Tab pour changer.

ZQSD ou flèches : marcher. Souris : regarder. Clic : pouvoir. E : agir. H : indice. Sur téléphone : pouce gauche pour marcher, pouce droit pour regarder.

## Fabrication

- `js/a1.js` … `a5.js` : les histoires (décor, objets, étapes, textes).
- `js/logic.js` : règles et créatures. `js/net.js` : liaison. `js/render.js` : image. `js/ui.js` : énigmes à l'écran.
- `node tools/test.mjs` : deux robots jouent chaque aventure en entier (`FIN=b`, `LENT=1`, `SOLO=1`, voir l'en-tête).
- `node tools/bake.mjs a1-1 … --q=0.6` : recalcule la lumière d'un lieu, à relancer après tout changement de décor (`NODE_DEPS` : dossier contenant three, three-mesh-bvh et sharp).
- `python3 tools/sons.py` : bruitages et ambiances, puis `node tools/paquets.mjs` pour les regrouper. `tools/textures.py` : matières. Voix : ElevenLabs.
