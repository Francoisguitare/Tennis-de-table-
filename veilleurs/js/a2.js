/* Aventure 2 — Hôtel Belle-Nuit */
import { X } from './props.js';
const { PI } = Math, NIGHT = [.40, .52, .82];
const L = (w, t, v) => ({ w, t, v }), N = t => ({ t });
const bothZ = (B, x, z, w, h, d = .2) => { B.open(x, z, w, h, { dir: 'z' }); B.open(x + d, z, w, h, { dir: 'z' }); };
const lobbySeat = B => { B.box('velours', 0, .18, 0, .8, .26, .78, { bv: .06 }); B.box('velours', 0, .3, -.34, .8, .62, .16, { bv: .06 }); for (const e of [-1, 1]) B.box('velours', e * .38, .3, 0, .14, .32, .74, { bv: .05 }); B.solid(0, 0, .85, .8); };
export default {
  id: 'a2', title: 'Hôtel Belle-Nuit', place: 'Col de la Faux', year: '14 novembre', skin: 'groom', boss: 'directeur', tune: [2, 0, 4, 1, 3],
  pitch: 'Un hôtel qui n’est sur aucune carte. On n’y paie pas avec de l’argent.',
  names: ['Alix', 'Charlie'],
  intro: ['L’orage a noyé le moteur à deux kilomètres du col. Il a fallu finir à pied.', 'Vous partagiez la voiture, c’est tout. Un trajet trouvé sur une application, entre deux inconnus.', 'Au bout du chemin, un hôtel, toutes fenêtres allumées. Il n’est sur aucune carte.', 'Sur le perron, un écriteau : « Ici, on ne paie pas avec de l’argent. »', 'La porte était ouverte. Il y avait déjà vos noms sur le registre.'],
  acts: [
    {
      id: 'a2-1', title: 'La réception', amb: 'hotel', start: [[-.8, -1.4, 0], [.8, -1.4, 0]], fog: [.018, 0x0e0b0a], exp: 1.05,
      build(B) {
        B.sun = { d: [.6, -.55, -.3], c: NIGHT.map(v => v * 1.3), soft: .04 };
        B.open(0, 0, 2, 2.9); bothZ(B, -7.2, -6, 1.9, 2.7); bothZ(B, 7, -4, 1.1, 2.2); B.open(4.8, -12, 1.7, 2.4); B.open(4.8, -12.2, 1.7, 2.4);
        for (const x of [-4.6, 4.6]) B.open(x, 0, 1.4, 2.4, { y: 1, k: 'win', i: .4, c: NIGHT, curt: 'velours' }); for (const z of [-4, -8]) B.open(-14.2, z, 1.3, 2.3, { y: .8, k: 'win', i: .5, c: NIGHT, curt: 'velours' });
        B.room(-7, -12, 7, 0, { h: 4.8, floor: 'dalles', wall: 'papier2', ceil: 'platre', wains: 1.2 });
        B.room(-14.2, -10.5, -7.2, -1.5, { h: 3.8, floor: 'parquet', wall: 'papier', ceil: 'platre', wains: 1.1 });
        B.room(7.2, -6.6, 11, -1.4, { h: 3, floor: 'planches', wall: 'enduit', ceil: 'platre', bare: 1 });
        B.room(3.7, -14.4, 5.9, -12.2, { h: 2.7, floor: 'parquet', wall: 'bois', ceil: 'bois', bare: 1 });
        // comptoir et casier à clés
        B.at(-.4, 0, -9.2, 0, () => { B.box('bois', 0, 0, 0, 4.2, 1.02, .7); B.box('pierre', 0, 1.02, 0, 4.4, .06, .86); for (let i = -3; i <= 3; i++) B.box('bois', i * .56, .12, .36, .46, .74, .03); B.solid(0, 0, 4.4, .86); X.stick(B, -1.7, 1.08, 0, .16); B.light(-1.7, 1.42, .1, X.WARM, 1.6, .03); X.stick(B, 1.7, 1.08, 0, .2); B.light(1.7, 1.46, .1, X.WARM, 1.6, .03); });
        B.at(-.4, 0, -11.85, 0, () => { B.box('bois', 0, 1.1, 0, 3.4, 1.7, .22); for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) { B.T([.07, .045, .03], () => B.box('uni', (c - 4) * .36, 1.18 + r * .4, .1, .29, .32, .03, { bv: 0 })); if ((r * 9 + c) % 4) { B.bar('laiton', [(c - 4) * .36, 1.44 + r * .4, .13], [(c - 4) * .36, 1.32 + r * .4, .14], .008); B.ball('laiton', (c - 4) * .36, 1.29 + r * .4, .14, .022); } } B.decal('texte:BELLE-NUIT', 0, 3.02, .02, 0, 2.6, .4, { alpha: 1 }); });
        B.at(0, 0, -5, 0, () => { X.rug(B, 3.6, 6); X.chandelier(B, 3.3, 5, .8, 10, 4.8); }); for (const [x, z, a] of [[-5.6, -2.2, .7], [-4, -3.4, 2.2], [5.6, -7.4, -1.2]]) B.at(x, 0, z, a, () => lobbySeat(B)); B.at(-5.2, 0, -3.6, 0, () => X.table(B, .6, .6, .5));
        B.at(6.6, 0, -9.6, -PI / 2, () => X.clock(B, 2.5)); for (const z of [-3, -9.4]) B.at(-7, 1.9, z, PI / 2, () => X.sconce(B, 1.7, 1)); B.at(7, 1.9, -7.2, -PI / 2, () => X.sconce(B, 1.7, 1));
        for (const [x, z, a, c] of [[2.4, -9.0, .2, [.5, .2, .16]], [2.9, -9.3, -.1, [.25, .3, .4]], [2.55, -9.5, .3, [.6, .5, .32]]]) B.at(x, 0, z, a, () => X.suitcase(B, .6, .42, .2, c)); B.at(-6.3, 0, -11.2, .4, () => X.trunk(B, 1, .55, .55));
        B.at(4.8, 2.9, -11.88, 0, () => B.decal('laiton:ASCENSEUR', 0, 0, .02, 0, 1.1, .2)); B.at(4.8, 0, -13.3, 0, () => X.bulb(B, 2.4, 2.7, 1.5));
        // salon : cinq tableaux
        B.at(-10.7, 0, -10.35, 0, () => X.fireplace(B, 1)); B.at(-10.7, 0, -6.6, 0, () => { X.rug(B, 3.4, 3); X.table(B, .9, .9, .5, 'bois'); X.candle(B, 0, .5, 0, 1); }); for (const a of [.8, 2.5, 4.3]) B.at(-10.7 + Math.sin(a) * 1.5, 0, -6.6 + Math.cos(a) * 1.5, a + PI, () => lobbySeat(B)); B.at(-8, 0, -10.2, 0, () => X.shelf(B, 1.1, 2.3, .3));
        ['I', 'II', 'III', 'IV', 'V'].forEach((n, i) => B.at(-13 + i * 1.15, 1.35, -1.5, PI, () => { X.frame(B, 'tableau:' + i, .74, .56); B.decal('laiton:' + n, 0, -.17, .02, 0, .18, .09); }));
        // local
        B.at(10.7, 0, -5.4, -PI / 2, () => X.shelf(B, 1.4, 2, .4, 'boxes')); B.at(9, 0, -4, 0, () => X.bulb(B, 2.3, 3, 2.6)); B.at(8, 0, -6.2, 0, () => X.crate(B, .6)); B.at(9.6, 0, -1.75, PI, () => X.radiator(B, 1.2)); B.at(9.2, 0, -6.5, 0, () => { B.box('fer', 0, 1.0, .02, 2.2, 1.1, .12); X.pipes(B, 2.6, 2.4, 3); });
      },
      objs: {
        sA: { k: 'button', p: [-1.4, 1.08, -9.0], t: 'Appuyer sur la sonnette', hold: 1 }, sB: { k: 'button', p: [.6, 1.08, -9.0], t: 'Appuyer sur la sonnette', hold: 1 },
        ...Object.fromEntries(['I', 'II', 'III', 'IV', 'V'].map((n, i) => ['e' + i, { k: 'switch', p: [8.4 + i * .4, 1.5, -6.36], n, t: 'Basculer le disjoncteur ' + n }])),
        ...Object.fromEntries([1, 0, 1, 1, 0].map((v, i) => ['f' + i, { k: 'mark', see: 0, s: v ? 'haut' : 'bas', p: [-13 + i * 1.15, 2.22, -1.56], ry: PI, st: [1, 2] }])),
        lift: { k: 'bars', p: [4.8, 0, -12.1], w: 1.7, h: 2.35, col: [1.8, .3] }, d0: { k: 'door2', p: [0, 0, .06], w: 2, h: 2.9 },
      },
      docs: [
        { p: [-.4, 1.09, -9.1], ry: 0, img: 'cahier', t: 'Registre des arrivées', b: '14 novembre — Alix, Charlie — chambre 13\n14 novembre — Alix, Charlie — chambre 13\n14 novembre — Alix, Charlie — chambre 13\n\nLa même ligne, année après année. Votre écriture, à tous les deux.\n\nTout en haut de la page, la première ligne porte trois prénoms. Le troisième est rayé.' },
        { p: [-10.5, .52, -6.4], ry: .4, img: 'papier', t: 'Tarifs de l’établissement', b: 'Une nuit : un souvenir au choix du client.\nPetit déjeuner : un anniversaire.\nOublier quelque chose de précis : nous consulter.\n\nLes clients qui n’ont plus rien à donner peuvent rester.\nL’uniforme est fourni.' }],
      peeks: [[-13, -9.2, 5], [6.2, -11.2, 4]],
      steps: [
        { k: 'duo', a: 'sA', b: 'sB', time: 1.6, obj: 'Appuyer sur les deux sonnettes du comptoir, en même temps', end: [L('Une voix dans le tuyau', 'Bonsoir Alix. Bonsoir Charlie. Votre chambre est prête. La même que d’habitude.', 'a2_dir1'), N('Vous n’êtes jamais venus ici. Vous n’aviez pas donné vos noms.')] },
        { k: 'switches', ids: ['e0', 'e1', 'e2', 'e3', 'e4'], goal: [1, 0, 1, 1, 0], obj: 'Remettre le courant de l’ascenseur : cinq disjoncteurs, dans le local à droite', hint: ['Dans le salon, à gauche du hall, cinq tableaux numérotés. Tu vois une flèche pâle au-dessus de chacun : vers le haut ou vers le bas.', 'Les disjoncteurs sont dans le local, à droite du hall. {0} peut lire la bonne position de chacun au-dessus des tableaux du salon.'], end: [N('Quelque part dans les étages, un câble se tend.')] },
        { k: 'calm', tip: 1, obj: 'Un groom vient prendre vos bagages. Touchez-le pour l’apaiser', spawn: [{ k: 'petit', n: 'Le groom du hall', p: [-6, -8], t: 'Ne lui donnez pas le nom de votre mère. C’est par là que ça commence.', v: 'a2_g1' }], open: ['lift'], end: [N('Sous la casquette, il n’y avait pas de visage. Juste la place.')] },
        { k: 'exit', p: [4.8, -13.3], r: 1.25, obj: 'Monter dans l’ascenseur, ensemble' },
      ],
    },
    {
      id: 'a2-2', title: 'La chambre 13', amb: 'hotel', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.03, 0x0d0908], exp: 1.05,
      build(B) {
        B.sun = { d: [.1, -.55, .7], c: NIGHT.map(v => v * 2.4), soft: .03 };
        B.open(0, 0, 1.7, 2.3); B.open(0, -20, 1.6, 2.4); B.open(0, -20.2, 1.6, 2.4); B.open(0, -27, 1.1, 2.15); B.open(0, -27.2, 1.1, 2.15); B.open(-3.6, -31, 1.1, 2.1, { dir: 'z' }); B.open(-3.8, -31, 1.1, 2.1, { dir: 'z' }); B.open(1.2, -35.2, 1.5, 2, { y: .8, k: 'win', i: .6, c: NIGHT, curt: 'velours' });
        B.room(-1.7, -20, 1.7, 0, { h: 2.9, floor: 'moquette', wall: 'papier', ceil: 'platre', wains: 1 });
        B.room(-3.8, -27, 3.8, -20.2, { h: 3.2, floor: 'parquet', wall: 'papier2', ceil: 'platre', wains: 1 });
        B.room(-3.6, -35.2, 3.6, -27.2, { h: 3, floor: 'parquet', wall: 'papier2', ceil: 'platre', wains: 1 });
        B.room(-6.2, -32.4, -3.8, -29.6, { h: 2.6, floor: 'planches', wall: 'enduit', ceil: 'platre', bare: 1 });
        for (let i = 0; i < 5; i++) B.at(i % 2 ? -1.7 : 1.7, 1.85, -3.4 - i * 3.6, i % 2 ? PI / 2 : -PI / 2, () => X.sconce(B, 1.35, i !== 3)); B.at(-1.45, 0, -18.6, PI / 2, () => X.table(B, .8, .34, .8)); B.at(1.25, 0, -9.2, -.2, () => X.suitcase(B, .55, .4, .18));
        for (const [x, z] of [[-1.35, -4.4], [1.35, -11.7], [-1.35, -14.4]]) B.at(x, 0, z, x < 0 ? PI / 2 : -PI / 2, () => { for (const e of [-1, 1]) B.T([.05, .03, .02], () => B.ball('uni', e * .07, .045, 0, .045, .045, .13)); });
        // palier
        B.at(0, 0, -23.6, 0, () => { X.rug(B, 2.6, 3.4); X.chandelier(B, 2.35, 3, .5, 6, 3.2); }); B.at(3.4, 0, -21.6, -PI / 2, () => X.dust(B, 1, 1.3, .7)); B.at(-3.4, 0, -25.8, PI / 2, () => X.wardrobe(B, 1.2, 2.1, .5)); B.at(2.9, 0, -26.4, 0, () => X.shelf(B, 1.2, 2, .3, 'boxes'));
        // chambre 13 : trois lits
        for (let i = 0; i < 3; i++) B.at(-2.3 + i * 1.9, 0, -33.9, 0, () => X.bed(B, { tint: i === 2 ? [.95, .93, .88] : [.75, .74, .78] })); B.at(-1.35, 0, -34.8, 0, () => { X.nightstand(B); X.candle(B, 0, .64, 0, 1.5); }); B.at(3.2, 0, -29, -PI / 2, () => { X.table(B, 1.3, .6, .77); X.candle(B, .45, .77, 0, 1.5); }); B.at(2.5, 0, -29, PI / 2, () => X.chair(B)); B.at(0, 0, -30.6, 0, () => X.rug(B, 2.6, 2.6)); B.at(-3, 0, -28.2, .3, () => X.suitcase(B, .6, .42, .2)); B.at(-2.4, 0, -28.0, -.2, () => X.suitcase(B, .5, .36, .18, [.25, .3, .4])); B.at(-5, 0, -31, 0, () => X.bulb(B, 2.1, 2.6, 1.6));
      },
      objs: {
        ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['p' + i, { k: 'hdoor', no: String(301 + i), p: [i % 2 ? 1.64 : -1.64, 0, -2.6 - (i >> 1) * 4.2 - (i % 2) * 1.6], ry: i % 2 ? -PI / 2 : PI / 2, t: 'Frapper au ' + (301 + i), r: 2 }])),
        winch: { k: 'crank', p: [1.62, 1.1, -18.6], ry: -PI / 2, t: 'Tenir la manivelle', hold: 1 }, grille: { k: 'portc', p: [0, 0, -20.1], w: 1.6, h: 2.4, col: [1.7, .3] }, cale: { k: 'lever', p: [3.72, 1.2, -24.2], ry: -PI / 2, t: 'Bloquer le rideau' },
        d13: { k: 'door', p: [0, 0, -27.1], w: 1.1, h: 2.15, no: '13' }, c1: { k: 'nameplate', p: [-2.3, .95, -32.78], n: 0, t: 'Se souvenir', hold: 1, who: 0, r: 2.4 }, c2: { k: 'nameplate', p: [-.4, .95, -32.78], n: 1, t: 'Se souvenir', hold: 1, who: 1, r: 2.4 }, out: { k: 'door', p: [-3.7, 0, -31], ry: PI / 2, w: 1.1, h: 2.1 },
      },
      docs: [
        { p: [3.15, .79, -28.7], ry: -1.4, img: 'papier', t: 'Mot laissé sur la table', b: 'Ne dors pas dans le troisième lit.\nNe demande pas à qui il est.\n\nSi tu lis ceci, c’est que tu as encore payé.\n\nC’est ton écriture. Tu ne te souviens pas de l’avoir écrit.', hand: 1 },
        { p: [1.5, 1.55, -34.98], ry: 0, flat: 0, img: 'visage:3', t: 'Photo au mur', b: 'Trois enfants dans une cabane, au milieu d’un noyer.\n\nVous reconnaissez les deux premiers.\nLe troisième visage a été gratté, avec beaucoup de soin.' }],
      peeks: [[0, -18.4, 7], [-3, -21.4, 4]],
      steps: [
        { k: 'choose', ids: ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'], rounds: [[[1, 4, 6], [2, 4, 7], 4], [[0, 3, 7], [1, 3, 5], 3], [[2, 5, 6], [0, 6, 7], 6]], miss: [{ k: 'suie', p: [0, -18.6] }], obj: 'Frapper à la bonne porte, trois fois de suite', hint: ['Des croix pâles marquent certaines portes. {1} entend respirer derrière d’autres. Il faut les deux : la croix et le souffle.', 'Des cercles bleus : quelqu’un respire derrière ces portes. {0} voit des croix sur d’autres. Il faut les deux.'], end: [L('Derrière la porte 307', 'Vous étiez trois, la première fois. Vous riiez tellement fort dans l’escalier.', 'a2_cliente')] },
        { k: 'winch', hold: 'winch', gate: 'grille', latch: 'cale', obj: 'Lever le rideau du palier : l’un tient la manivelle, l’autre passe', spawnAt: [{ k: 'petit', n: 'Le groom du palier', p: [-2.6, -24.4], t: 'Vous aviez une cabane, dans un noyer. Vous nous l’avez donnée pour une nuit.', v: 'a2_g2' }, { k: 'suie', p: [2.6, -25.6] }], hint: ['La manivelle est au bout du couloir, à droite. Tant que l’un la tient, l’autre peut passer dessous et bloquer le rideau.', 'La manivelle est au bout du couloir, à droite. Tant que l’un la tient, l’autre peut passer dessous et bloquer le rideau.'], open: ['d13'] },
        { k: 'duo', a: 'c1', b: 'c2', time: 2.4, flash: 1, obj: 'Dans la chambre 13, deux lits portent vos noms. Approchez-vous chacun du vôtre', end: [N('Un noyer. Une cabane. Une voix qui crie « Le dernier en haut est une limace ! »'), N('Vous vous connaissez depuis l’école. Vous avez grandi dans la même rue.'), N('Et dans la voiture, tout à l’heure, vous vous êtes demandé vos prénoms.')], open: ['out'] },
        { k: 'calm', obj: 'Le service d’étage', spawn: [{ k: 'petit', n: 'Le groom du troisième', p: [3, -28.2], t: 'Le troisième lit, c’est celui de Dominique. Chut. On n’a pas le droit de le dire.', v: 'a2_g3' }, { k: 'suie', p: [-1, -28] }] },
        { k: 'exit', p: [-5, -31], r: 1.3, obj: 'Prendre l’escalier de service, à gauche de la chambre' },
      ],
    },
    {
      id: 'a2-3', title: 'Le bal des absents', amb: 'hotel', start: [[-.7, -1.3, 0], [.7, -1.3, 0]], fog: [.016, 0x100c09], exp: 1.05,
      build(B) {
        B.sun = { d: [.62, -.5, -.18], c: NIGHT.map(v => v * 2), soft: .03 };
        B.open(0, 0, 1.4, 2.4); B.open(0, -15, 1.8, 2.6); for (const z of [-3, -6.2, -9.4, -12.6]) B.open(-8.5, z, 1.5, 3.8, { y: .6, k: 'win', i: .5, c: NIGHT, dir: 'z', curt: 'velours' }); bothZ(B, 8.5, -7, 1.5, 2.4);
        B.room(-8.5, -15, 8.5, 0, { h: 6, floor: 'parquet', wall: 'papier2', ceil: 'platre', wains: 1.3 });
        B.room(8.7, -12, 15, -3, { h: 3.3, floor: 'damier', wall: 'faience', ceil: 'platre', bare: 1 });
        B.at(0, 0, -7, 0, () => X.rug(B, 5, 6.5)); for (const x of [-3.6, 3.6]) B.at(x, 0, -7.4, 0, () => X.chandelier(B, 4.1, 5, .95, 12, 6));
        // quatre tables dressées
        for (const [x, z] of [[-5.4, -3.8], [5.2, -3.6], [-5.4, -11.2], [2.6, -11.4]]) B.at(x, 0, z, 0, () => { X.table(B, 1.1, 1.1, .75, 'bois', 1); X.candle(B, .3, .77, -.3, 1.1); for (const [a, e] of [[0, -.15], [.1, .25]]) { B.cyl('uni', a, .775, e, .11, .12, .012, 16); } for (const s of [-1, 1]) B.at(s * .95, 0, 0, s < 0 ? PI / 2 : -PI / 2, () => X.chair(B)); });
        B.at(6.6, 0, -12.6, -.6, () => { X.piano(B); X.stick(B, -.6, 1.26, -.05, .12); B.light(-.6, 1.5, .1, X.WARM, 1.6, .03); }); B.at(5.95, 0, -11.65, -.6, () => X.bench(B, .8));
        for (const [z, l] of [[-1.6, 1], [-13.6, 1]]) B.at(8.5, 2.1, z, -PI / 2, () => X.sconce(B, 1.7, l)); B.at(-3, 0, -14.6, 0, () => X.dust(B, 1.6, 1.2, .6)); B.at(4.2, 0, -14.7, 0, () => X.dust(B, .8, 1.7, .5));
        // cuisine
        B.at(11.8, 0, -11.5, 0, () => X.stove(B)); B.at(13.6, 0, -11.6, 0, () => X.counter(B, 1.6)); B.at(9.9, 0, -11.6, 0, () => X.counter(B, 1.6)); B.at(11.8, 0, -7.4, 0, () => { X.table(B, 2.6, 1, .85); X.pans(B, 2, 2.2); X.bulb(B, 2.55, 3.3, 3); }); B.at(14.6, 0, -5, -PI / 2, () => X.shelf(B, 1.8, 2.1, .4, 'jars')); B.at(9.4, 0, -3.5, 0, () => X.barrel(B)); B.at(13.9, 0, -3.5, 0, () => X.crate(B, .7));
        B.at(10.6, 0, -3.4, 0, () => X.table(B, .7, .5, .8));
      },
      objs: {
        t1: { k: 'toy', m: 'valise', p: [11.0, .86, -7.4], t: 'Prendre la valise', say: 'On m’a fermée à double tour, et on a jeté ce qui m’ouvrait.', v: 'a2_o1', mute: 'L’objet murmure. Toi, tu n’entends qu’un souffle.' }, t2: { k: 'toy', m: 'bague', p: [11.5, .86, -7.4], t: 'Prendre la bague', say: 'Il me l’a donnée sur la plage. L’eau est montée très vite.', v: 'a2_o2', mute: 'L’objet murmure. Toi, tu n’entends qu’un souffle.' }, t3: { k: 'toy', m: 'photo', p: [12.0, .86, -7.4], t: 'Prendre la photo', say: 'Juste après le déclic, elle s’est envolée.', v: 'a2_o3', mute: 'L’objet murmure. Toi, tu n’entends qu’un souffle.' }, t4: { k: 'toy', m: 'lettre', p: [12.5, .86, -7.4], t: 'Prendre la lettre', say: 'Je l’avais glissée sous l’écorce, pour qu’on la trouve au printemps.', v: 'a2_o4', mute: 'L’objet murmure. Toi, tu n’entends qu’un souffle.' },
        p1: { k: 'place', p: [-5.4, .78, -3.8], t: 'Poser à cette table' }, p2: { k: 'place', p: [5.2, .78, -3.6], t: 'Poser à cette table' }, p3: { k: 'place', p: [-5.4, .78, -11.2], t: 'Poser à cette table' }, p4: { k: 'place', p: [2.6, .78, -11.4], t: 'Poser à cette table' },
        s1: { k: 'mark', see: 0, s: 'oiseau', p: [-5.4, 1.75, -3.8], big: 1, far: 16, st: [0, 0] }, s2: { k: 'mark', see: 0, s: 'cle', p: [5.2, 1.75, -3.6], big: 1, far: 16, st: [0, 0] }, s3: { k: 'mark', see: 0, s: 'arbre', p: [-5.4, 1.75, -11.2], big: 1, far: 16, st: [0, 0] }, s4: { k: 'mark', see: 0, s: 'vague', p: [2.6, 1.75, -11.4], big: 1, far: 16, st: [0, 0] },
        piano: { k: 'spot', p: [6.3, .95, -12.15], t: 'Jouer du piano', ui: 'keys', r: 2.3 }, box: { k: 'musicbox', p: [10.6, .81, -3.4], t: 'Écouter le mécanisme', ui: 'tune' }, door: { k: 'door2', p: [0, 0, -15.05], w: 1.8, h: 2.6 }, d0: { k: 'door', p: [0, 0, .06], w: 1.4, h: 2.4 },
      },
      docs: [{ p: [13.6, .93, -11.3], ry: .1, img: 'papier', t: 'Consignes au personnel', b: 'Les clients de la 13 sont à servir en premier.\nIls reviennent chaque année, le soir de l’orage.\nIls demandent toujours la même chose : oublier.\n\nNe pas leur dire quoi.\nNe pas leur dire que ça ne tient qu’un an.' }],
      peeks: [[7.4, -1.2, 5], [-7.6, -14, 5]],
      steps: [
        { k: 'match', items: { t1: 'p2', t2: 'p4', t3: 'p1', t4: 'p3' }, obj: 'Rendre à chaque table le souvenir qu’elle a perdu', hint: ['Un signe pâle flotte au-dessus de chaque table. Les objets sont dans la cuisine, à droite. {1} entend ce qu’ils racontent.', 'Dans la cuisine, à droite de la salle, quatre objets sur la grande table. Prends-en un : il murmure. {0} voit un signe au-dessus de chaque table.'], end: [N('Quatre chaises se reculent d’elles-mêmes. On s’assoit. On se souvient. On s’en va.')] },
        { k: 'calm', obj: 'Le personnel n’apprécie pas', spawn: [{ k: 'petit', n: 'Le groom des cuisines', p: [7.4, -9.6], t: 'La route était mouillée. C’est Dominique qui conduisait.', v: 'a2_g4' }, { k: 'petit', n: 'La demoiselle du vestiaire', p: [-7.4, -8], t: 'Vous avez dit : on ne veut plus jamais y penser. Il a répondu : c’est possible.', v: 'a2_g5' }, { k: 'suie', p: [0, -14], after: 3 }] },
        { k: 'melody', src: 'box', keys: 'piano', see: [0, 1], obj: 'Rejouer au piano la dernière danse', spawn: [{ k: 'suie', p: [-7, -13.8], after: 18 }, { k: 'suie', p: [7.4, -2], after: 34 }], hint: ['Les touches du piano portent des signes pâles. {1} en connaît l’ordre, grâce au mécanisme posé dans la cuisine.', 'Près de l’entrée de la cuisine, un petit mécanisme joue. Il fait vibrer cinq signes : dicte-les à {0}, au piano.'], open: ['door'], end: [N('Vous connaissez cet air. Vous le siffliez tous les trois, dans la voiture, juste avant le virage.')] },
        { k: 'exit', p: [0, -14], r: 1.8, obj: 'Demander à voir la direction, ensemble' },
      ],
    },
    {
      id: 'a2-4', title: 'La note', amb: 'hotel', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.016, 0x0e0a08], exp: 1.05, eye: [0, -15],
      build(B) {
        B.open(0, -7, 1.6, 2.5); B.open(0, -7.3, 1.6, 2.5); B.open(0, 0, 1.2, 2.2);
        B.room(-4, -7, 4, 0, { h: 3.2, floor: 'parquet', wall: 'papier', ceil: 'platre', wains: 1.2 });
        B.room(-8.5, -24, 8.5, -7.3, { h: 7, floor: 'dalles', wall: 'pierre', ceil: 'planches', bare: 1, t: .3 });
        B.at(-1.6, 0, -4.2, 0, () => { X.table(B, 1.9, .9, .78); B.at(0, .78, 0, 0, () => X.papers(B, 1.4, .6, 10)); X.candle(B, .75, .78, -.2, 1.9); }); B.at(-1.6, 0, -5.2, 0, () => X.chair(B)); B.at(0, 0, -3, 0, () => X.rug(B, 2.8, 3.4)); B.at(-3.75, 0, -2.4, PI / 2, () => X.shelf(B, 1.8, 2.5, .34)); B.at(4, 1.9, -1.6, -PI / 2, () => X.sconce(B, 1.6, 1)); B.box('fer', 3.55, 0, -4.4, .7, 1, .7, { c: 1 }); for (const [x, i] of [[-2.8, 1], [2.6, 2]]) B.at(x, 1.4, -7, 0, () => { });
        // bibliothèques de bocaux
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) if (i !== 1) B.at(s * 8.2, 0, -9.2 - i * 3.6, -s * PI / 2, () => X.shelf(B, 2.6, 4.6, .42, 'jars', 8)); for (const s of [-1, 1]) for (const z of [-10.6, -18]) B.at(s * 4.4, 0, z, PI / 2, () => X.shelf(B, 2.4, 2.4, .4, 'jars', 5));
        for (const s of [-1, 1]) for (const [z, c] of [[-10.6, [.4, .8, .9]], [-18, [1, .7, .35]]]) B.light(s * 5.2, 1.6, z, c, 2.6, .3, 7);
        for (const s of [-1, 1]) for (const z of [-9.4, -20]) B.at(s * 7.9, 2.6, z, -s * PI / 2, () => { B.light(-.0, 0, .6, [.5, .8, .85], 2, .3, 7); });
        // la chaudière
        B.at(0, 0, -23.2, 0, () => { B.cyl('fer', 0, 0, 0, 1.25, 1.25, 3.4, 26); B.lathe('fer', [[1.32, 0], [1.32, .2], [1.25, .22]], 26); B.at(0, 3.4, 0, 0, () => B.lathe('fer', [[1.25, 0], [.9, .5], [.3, .7], [.3, 3.6]], 24)); B.box('fer', 0, .7, 1.2, 1.1, .9, .16); B.at(0, .82, 1.3, 0, () => { B.T([1, .5, .2], () => B.box('uni', 0, 0, 0, .8, .62, .02)); }); B.flame(0, 1.1, 1.4, [1, .5, .18], 2.6); B.light(0, 1.2, 1.9, [1, .46, .16], 16, .3, 16); B.solid(0, 0, 2.7, 2.6); });
        for (const s of [-1, 1]) { B.bar('fer', [s * 1.2, 2.6, -23.2], [s * 8.2, 2.6, -23.2], .09, 10); B.bar('fer', [s * 8.2, 2.6, -23.2], [s * 8.2, 2.6, -12.8], .09, 10); B.bar('fer', [s * 8.2, 2.6, -12.8], [s * 8.2, .9, -12.8], .07, 10); } for (const [x, z] of [[-3.5, -12.8], [3.5, -12.8], [0, -9.5]]) B.at(x, 0, z, 0, () => X.bulb(B, 4.4, 7, 5)); B.at(0, 0, -15.4, 0, () => X.rug(B, 3.4, 4.4));
        B.at(6.9, 0, -22.4, 0, () => X.crate(B, .9)); B.at(-6.8, 0, -22.6, .3, () => X.barrel(B)); B.at(-6.0, 0, -22.9, .3, () => X.barrel(B));
      },
      objs: {
        safe: { k: 'safe', p: [3.19, .6, -4.4], ry: -PI / 2, t: 'Tourner le cadran du coffre', ui: 'dial', r: 2.1 }, door: { k: 'door2', p: [0, 0, -7.15], w: 1.6, h: 2.5 }, d0: { k: 'door', p: [0, 0, .06], w: 1.2, h: 2.2 },
        vL: { k: 'valve', p: [-8.1, 1.15, -12.8], ry: PI / 2, t: 'Tourner la vanne', hold: 1 }, vR: { k: 'valve', p: [8.1, 1.15, -12.8], ry: -PI / 2, t: 'Tourner la vanne', hold: 1 },
        ped: { k: 'pedestal', p: [0, 0, -18.4], t: 'Poser la photo, avec les trois visages', col: [.6, .6], m2: 'item', m2t: 'photo' },
        chA: { k: 'biglever', p: [-2.6, 0, -21.4], t: 'Payer la note', col: [.5, .5] }, chB: { k: 'biglever', p: [2.6, 0, -21.4], t: 'Brûler le registre', col: [.5, .5] },
      },
      docs: [{ p: [-1.7, .8, -4.0], ry: .1, img: 'papier', t: 'Votre contrat, dix ans plus tôt', b: 'Les clients de la chambre 13 cèdent à l’hôtel tout souvenir de Dominique et de l’accident.\n\nLe souvenir étant commun, il ne peut être retiré proprement. L’hôtel devra donc prendre aussi celui que chacun a de l’autre.\n\nLu et approuvé.\n\nDeux signatures. Les vôtres.' }],
      steps: [
        { k: 'dial', o: 'safe', code: [4, 10, 1], turn: 1, obj: 'Ouvrir le coffre du directeur', hint: ['Tiens-toi près du coffre pendant que {1} tourne : tu vois un éclat quand le chiffre est bon.', 'Le cadran ne bouge que sous tes doigts. Tourne cran par cran, {0} t’arrête au bon chiffre.'], open: ['door'], end: [N('Une photo. Trois enfants dans un noyer. Cette fois, le visage n’est pas gratté.'), N('Dominique. Vos dix ans. Vos vingt ans. Puis la route mouillée, et le virage.')] },
        { k: 'calm', obj: 'La cave aux souvenirs', spawn: [{ k: 'petit', n: 'Le plus vieux des grooms', p: [-3, -13], t: 'Moi, j’ai tout donné. Même mon visage. Je ne sais plus pourquoi je pleurais.', v: 'a2_g6' }, { k: 'suie', p: [3, -14] }, { k: 'suie', p: [0, -20], after: 2.5 }] },
        { k: 'goto', p: [0, -14.6], r: 2.0, obj: 'Avancer entre les bocaux', boss: [0, -19.9], end: [L('Monsieur Personne', 'Mes plus fidèles clients. Dix ans que vous revenez, et chaque année vous me demandez la même chose.', 'a2_dir2')] },
        { k: 'call', names: ['La cabane dans le noyer', 'La chanson dans la voiture', 'La route mouillée', 'Le troisième lit', 'La même rue', 'Les rires dans l’escalier', 'Le virage', 'Dominique'], head: 'Dites ce dont vous vous souvenez', sub: 'Il ne peut pas prendre ce que vous dites à voix haute.', start: [L('Monsieur Personne', 'Ne bougez pas. Dans une minute vous n’aurez plus mal. Dans une minute vous ne vous connaîtrez plus.', 'a2_dir3')], obj: 'Il vous tient tous les deux. Dites tout haut ce qu’il veut vous prendre', end: [N('Les bocaux tremblent. Un souvenir dit à deux est bien trop lourd pour lui.')] },
        { k: 'wind', a: 'vL', b: 'vR', time: 16, waves: [{ k: 'suie', p: [-6.4, -21] }, { k: 'suie', p: [6.4, -20.6] }, { k: 'petit', p: [0, -9] }, { k: 'suie', p: [-2, -21] }], obj: 'Pousser la chaudière : ouvrez les deux vannes, ensemble', start: [L('Monsieur Personne', 'Vous allez tout casser. Savez-vous combien de chagrins je garde ici ?', 'a2_dir4')], hint: ['Une vanne de chaque côté de la cave. Elles n’agissent que tournées ensemble. Lâchez pour vous défendre : rien n’est perdu.', 'Une vanne de chaque côté de la cave. Elles n’agissent que tournées ensemble. Lâchez pour vous défendre : rien n’est perdu.'] },
        { k: 'use', o: 'ped', tune: 1, obj: 'Poser la photo devant lui', bossEnd: 1, end: [L('Monsieur Personne', 'Trois… Moi aussi, j’étais avec quelqu’un. Avec qui étais-je ?', 'a2_dir5'), L('Une voix que vous connaissez', 'Vous avez payé pour ne plus avoir mal. Et vous vous êtes perdus de vue. Drôle d’affaire.', 'a2_dom')] },
        { k: 'choice', a: 'chA', b: 'chB', obj: 'Décider ensemble : tenez le même levier, en même temps', start: [N('Payer : la douleur s’en va, et l’autre avec elle. L’orage vous ramènera dans un an.'), N('Brûler : tout revient, à tout le monde. Dominique, le virage, et le reste.')] },
      ],
      endings: {
        a: { t: 'Client·es fidèles', view: 'aube', b: ['Le tampon tombe sur la page. Il fait déjà jour.', 'La dépanneuse arrive vers huit heures. Vous partagez un café, au bord de la route.', '« Vous venez d’où ? » « Oh, de par là. » « Moi aussi. C’est drôle. »', 'Vous échangez une poignée de main, un peu plus longue que nécessaire.', 'Au dos de votre main, à l’encre, une seule ligne : « Chambre 13. L’année prochaine, n’y va pas. »'] },
        b: { t: 'Le noyer', view: 'nuit', b: ['Le registre brûle page après page. Dans les couloirs, des gens crient des prénoms.', 'Les grooms ôtent leur casquette. Dessous, il y a des visages, tous différents, tous en larmes, tous vivants.', 'Au matin, il n’y a plus d’hôtel. Un pré, l’herbe couchée, et deux personnes assises côte à côte.', 'Vous parlez de Dominique jusqu’à midi. Ça fait très mal. Ça fait dix ans que ça n’avait pas fait autant de bien.', 'Le noyer est toujours là. La cabane aussi. Il manque une planche.'] },
      },
    },
  ],
};
