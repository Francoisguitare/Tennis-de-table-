# Sirocco · Kasbah

Jeu de tir tactique en équipe, à la première personne, jouable sur téléphone et sur ordinateur, dans un navigateur. Deux équipes (Rebelles qui attaquent, Unité qui défend), une bombe, deux sites (A et B) sur une carte de ville du désert, des manches avec boutique entre chaque, des bots pour compléter les équipes.

## Jouer
- **Contre les bots** : ouvrir `index.html` → « Jouer contre les bots ».
- **À plusieurs (jusqu'à 8 humains)** : « Créer une partie et inviter » → envoyer le lien (`…/sirocco/?room=CODE`) avec « Partager » ou « Copier le lien ». Les bots complètent les équipes (réglable). La partie tourne sur l'appareil de l'hôte : il doit garder la page ouverte.
- **Micro** : maintenir le bouton micro pour parler, touche rapide pour le laisser ouvert. Par défaut on n'entend que son équipe (réglable).

Le multijoueur passe en pair-à-pair (WebRTC) via le serveur public gratuit de PeerJS pour la mise en relation ; il faut que la page soit servie en HTTPS (GitHub Pages convient) pour le micro.

## Commandes
- Téléphone : pouce gauche n'importe où à gauche pour se déplacer, glisser à droite pour viser, gros bouton pour tirer (on peut viser en le gardant appuyé), boutons saut, accroupi, recharger, lunette, poser/désamorcer, boutique ($), scores, micro.
- Ordinateur : ZQSD/WASD, souris, clic droit lunette, Espace, Ctrl, Maj marcher, R, E (maintenir), B, G, 1 à 5, Tab, V pour parler.

## Fichiers
`sim.js` (carte, armes, physique, partie, bots) · `net.js` (réseau et voix) · `render.js` (3D) · `audio.js` (sons synthétisés) · `main.js` (commandes, interface) · `lib/` (Three.js r160, PeerJS 1.5.4).
