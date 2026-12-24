/* Aventure 4 — Puits n° 9 */
import { X } from './props.js';
const { PI } = Math;
const L = (w, t, v) => ({ w, t, v }), N = t => ({ t });
const lampe = (B, x, y, z, i = 2.4) => { B.at(x, y, z, 0, () => { B.box('fer', 0, -.02, 0, .16, .02, .16); B.T([1, .75, .4], () => B.cyl('uni', 0, 0, 0, .05, .05, .14, 10)); B.box('fer', 0, .14, 0, .16, .025, .16); B.tube('fer', [[-.05, .16, 0], [0, .24, 0], [.05, .16, 0]], .005); B.flame(0, .07, 0, [1, .62, .28], 1.1); B.light(0, .1, .16, [1, .6, .28], i, .05, 9); }); };
/* galerie : parois et voûte de roche, cadres de bois */
const tunnel = (B, x0, z0, x1, z1, h, o = {}) => { const V = Math.abs(z1 - z0) > Math.abs(x1 - x0); if (!o.nof) B.floor('gravier', Math.min(x0, x1) - (V ? o.w || 2 : 0), Math.min(z0, z1) - (V ? 0 : o.w || 2), Math.max(x0, x1) + (V ? o.w || 2 : 0), Math.max(z0, z1) + (V ? 0 : o.w || 2)); };
const rockWall = (B, x0, z0, x1, z1, h = 2.8, solid = 1) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .85)); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; for (let k = 0; k < 3; k++) B.ball('roche', x + (B.r() - .5) * .3, .3 + k * h / 2.5 + (B.r() - .5) * .3, z + (B.r() - .5) * .3, .72 + B.r() * .3, .8 + B.r() * .3, .72 + B.r() * .3, 8, { nz: .14 }); } if (solid) B.solid((x0 + x1) / 2, (z0 + z1) / 2, Math.max(1.0, Math.abs(x1 - x0) + .9), Math.max(1.0, Math.abs(z1 - z0) + .9), true); };
const roof = (B, x0, z0, x1, z1, h) => { const nx = Math.max(1, Math.round((x1 - x0) / 1.3)), nz = Math.max(1, Math.round((z1 - z0) / 1.3)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) B.ball('roche', x0 + (x1 - x0) * i / nx + (B.r() - .5) * .4, h + .55 + B.r() * .25, z0 + (z1 - z0) * j / nz + (B.r() - .5) * .4, 1.05, .6 + B.r() * .25, 1.05, 7, { nz: .15 }); };
export default {
  id: 'a4', title: 'Puits n° 9', place: 'Concession de Montbrun', year: 'Février', skin: 'galibot', boss: 'contremaitre', tune: [1, 3, 0, 4, 2],
  pitch: 'On vous paie pour sceller une vieille mine. À quatre heures du matin, quelqu’un appelle d’en bas.',
  names: ['Swann', 'Maxime'],
  intro: ['Le contrat tient sur une page : couler le béton dans le puits n° 9, à Montbrun, avant le lever du jour.', 'La mine est vide depuis 1906. Plus d’accès, plus de courant, plus de ligne.', 'À quatre heures, dans la cabane du carreau, le vieux téléphone de fond a sonné.', 'Une respiration, des coups contre la pierre. Trois, puis trois, puis trois.', 'Puis une voix aimable a pris la ligne : « Ici la surface. On va vous guider. »'],
  acts: [
    {
      id: 'a4-1', title: 'Le carreau', amb: 'vent', start: [[-.9, 2, 0], [.9, 2, 0]], fog: [.024, 0x10131a], bg: 0x121722, exp: 1.1, pas: 'gravier',
      build(B) {
        B.sun = { d: [-.45, -.65, -.4], c: [.22, .27, .38], soft: .05 }; B.sky = [.024, .030, .042];
        B.floor('sol', -24, -34, 24, 9); B.quad('gravier', [-2.2, .012, 8], [4.4, 0, 0], [0, 0, -9]); B.quad('gravier', [-2.2, .012, -1], [4.4, 0, 0], [0, 0, -10]); B.quad('gravier', [-8, .014, -8], [16, 0, 0], [0, 0, -9]); B.quad('gravier', [-8, .014, -17], [16, 0, 0], [0, 0, -9]);
        for (const [x, z, w, d] of [[0, 5.4, 40, 1], [-13, -14, 1, 42], [13, -14, 1, 42]]) B.solid(x, z, w, d); for (const s of [-1, 1]) B.at(s > 0 ? 1.8 : -12.8, 0, 4.6, 0, () => X.fence(B, 11, 2)); for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; B.at(s * (14 + B.r() * 7), 0, 6 - i * 3.2, 0, () => X.tree(B, 7 + B.r() * 3, 1)); }
        // chevalement
        B.at(0, 0, -20, 0, () => { for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { B.bar('fer', [x, 0, z], [x * .32, 13, z * .32], .16, 6); B.box('pierre', x, 0, z, .8, .5, .8, { c: 1 }); } for (let k = 1; k < 6; k++) { const y = k * 2.2, s = 3 * (1 - y / 13 * .68); for (const [a, b] of [[[-s, y, -s], [s, y, -s]], [[-s, y, s], [s, y, s]], [[-s, y, -s], [-s, y, s]], [[s, y, -s], [s, y, s]]]) B.bar('fer', a, b, .07, 5); const t = 3 * (1 - (y + 2.2) / 13 * .68); B.bar('fer', [-s, y, s], [t, y + 2.2, t], .05, 5); B.bar('fer', [s, y, -s], [-t, y + 2.2, -t], .05, 5); B.bar('fer', [-s, y, -s], [-t, y + 2.2, t], .05, 5); B.bar('fer', [s, y, s], [t, y + 2.2, -t], .05, 5); } B.box('fer', 0, 13, 0, 2.6, .2, 2.6); for (const e of [-.5, .5]) B.at(e, 14.2, 0, PI / 2, () => X.gear(B, 1.1, 30, .1, 'fer')); for (const e of [-.5, .5]) B.bar('fer', [e, 13.2, 1.1], [e * .5, 2.6, .2], .02, 4); });
        // recette : cage d'ascenseur entre deux murets
        B.at(0, 0, -20, 0, () => { for (const e of [-1, 1]) { B.box('fer', e * 1.05, 0, 0, .1, 2.6, 2.1); B.solid(e * 1.05, 0, .16, 2.1); } B.box('fer', 0, 2.5, 0, 2.2, .12, 2.2); B.box('fer', 0, 0, -1.05, 2.1, 2.5, .08); B.solid(0, -1.05, 2.1, .16); B.quad('planches', [-1, .03, 1.05], [2, 0, 0], [0, 0, -2.1]); lampe(B, .8, 2.0, -.7, 2); });
        // cabane
        B.at(-6.6, 0, -10.6, 0, () => { }); B.open(-4.4, -10.4, 1.1, 2.1, { dir: 'z' }); B.open(-6.8, -8.2, 1, 1, { y: 1.1, k: 'win', i: .8, c: [1, .62, .3] }); B.wall2([-4.4, -13], [-4.4, -8.2], 2.7, .18, { wall: 'planches', bare: 1 }); B.wall2([-9.2, -8.2], [-4.4, -8.2], 2.7, .18, { wall: 'planches', bare: 1 }); B.wall2([-9.2, -13], [-9.2, -8.2], 2.7, .18, { wall: 'planches', bare: 1 }); B.wall2([-9.2, -13], [-4.4, -13], 2.7, .18, { wall: 'planches', bare: 1 }); B.floor('planches', -9.1, -12.9, -4.5, -8.3, .02); B.ceil('planches', -9.1, -12.9, -4.5, -8.3, 2.6); B.quad('ardoise', [-9.6, 2.72, -7.8], [5.6, 0, 0], [0, 1.1, -2.9]); B.quad('ardoise', [-4, 2.72, -13.4], [-5.6, 0, 0], [0, 1.1, 2.9]);
        B.at(-6.8, 0, -10.6, 0, () => { X.table(B, 1.3, .7, .78, 'planches'); X.bulb(B, 2.1, 2.6, 2.6); }); B.at(-6.8, 0, -11.4, 0, () => X.chair(B)); B.at(-8.7, 0, -12, PI / 2, () => X.stove(B)); B.at(-5.2, 0, -12.6, 0, () => X.shelf(B, 1, 1.9, .3, 'boxes'));
        // machinerie
        B.at(7, 0, -13, 0, () => { B.box('pierre', 0, 0, 0, 4.4, .4, 3.2, { c: 1 }); B.at(0, 1.6, .2, PI / 2, () => X.gear(B, 1.1, 26, .3, 'fer')); B.box('fer', 1.2, .4, .4, 1, 1.4, 1.6); B.cyl('fer', -1.4, .4, 0, .4, .4, 1.5, 16); }); B.at(4.4, 0, -11.3, 0, () => B.box('fer', 0, .8, 0, 2.6, 1.3, .16)); for (const e of [-1.2, 1.2]) B.box('fer', 4.4 + e, 0, -11.3, .1, .9, .1); B.at(4.4, 2.5, -11.2, 0, () => { lampe(B, 0, 0, .15, 2.4); }); B.solid(4.4, -11.3, 2.7, .3);
        B.at(-2.6, 0, -16, .1, () => X.cart(B, 1)); B.at(5.4, 0, -17, 1.2, () => X.cart(B, 0)); B.at(3.2, 0, .6, 0, () => X.lamppost(B, 1, 4.5)); B.at(-3.6, 0, -4.8, .3, () => X.crate(B, .8)); B.at(-4.3, 0, -5.2, 0, () => X.barrel(B)); for (let i = 0; i < 4; i++) B.at(9.5, .12 + (i > 2 ? .22 : 0), -4 + (i % 3) * .3, 0, () => B.bar('ecorce', [-1.6, 0, 0], [1.6, 0, 0], .13, 8)); for (let i = 0; i < 26; i++) { const x = (B.r() - .5) * 22, z = 4 - B.r() * 32; if (Math.abs(x) > 3.2 || z < -24) B.at(x, 0, z, 0, () => X.rock(B, .15 + B.r() * .4, .1 + B.r() * .25)); }
      },
      objs: {
        tel: { k: 'phone', p: [-9.0, 1.55, -9.6], ry: PI / 2, t: 'Décrocher' }, 
        ...Object.fromEntries([1, 0, 0, 1].map((v, i) => ['e' + i, { k: 'switch', p: [3.5 + i * .6, 1.5, -11.2], n: ['TREUIL', 'POMPE', 'SIRENE', 'CAGE'][i], t: 'Basculer « ' + ['Treuil', 'Pompe', 'Sirène', 'Cage'][i] + ' »' }])),
        ...Object.fromEntries([1, 0, 0, 1].map((v, i) => ['f' + i, { k: 'mark', see: 0, s: v ? 'haut' : 'bas', p: [-8.4 + i * .95, 2.05, -8.32], ry: PI, st: [1, 1] }])), ...Object.fromEntries(['TREUIL', 'POMPE', 'SIRENE', 'CAGE'].map((n, i) => ['g' + i, { k: 'prop', p: [-8.4 + i * .95, 1.6, -8.33], ry: PI, dy: -9, draw: B => { B.box('planches', 0, .02, -.02, .8, .14, .02); B.decal('laiton:' + n, 0, .09, .01, 0, .6, .12); } }])),
        cg: { k: 'bars', p: [0, 0, -18.9], w: 2, h: 2.4, col: [2.1, .2] },
      },
      docs: [{ p: [-6.7, .8, -10.5], ry: .1, img: 'papier', t: 'Ordre de fermeture', b: 'Concession de Montbrun, puits n° 9\n\nPar la présente, il est ordonné de sceller l’accès avant l’aube. Ne pas descendre. Ne pas répondre aux bruits, qui sont ceux de la roche.\n\nToute personne restée au fond sera réputée absente.\n\nLe papier est neuf. L’encre est violette, et la signature illisible.' }],
      peeks: [[8.6, -20, 8], [-7.6, -19, 7]],
      steps: [
        { k: 'use', o: 'tel', obj: 'Répondre au téléphone, dans la cabane', end: [L('La surface', 'Bonjour ! Mado, à la surface. Il y a des bruits en bas, il faut vérifier avant de couler. Remettez le courant, je vous descends.', 'a4_mado1')] },
        { k: 'switches', ids: ['e0', 'e1', 'e2', 'e3'], goal: [1, 0, 0, 1], obj: 'Mettre les quatre interrupteurs du treuil dans la bonne position', hint: ['Dans la cabane, sur le mur de la fenêtre, quatre étiquettes. Tu vois une flèche pâle au-dessus de chacune : haut ou bas.', 'Le tableau électrique est dehors, à droite, près de la machine. {0} peut lire les positions sur le mur de la cabane.'], open: ['cg'], end: [N('Le treuil gémit. Loin sous vos pieds, on frappe. Trois, puis trois, puis trois.')] },
        { k: 'calm', tip: 1, obj: 'Quelque chose est remonté avec la cage. Touchez-le pour l’apaiser', spawn: [{ k: 'petit', n: 'Aimé', p: [2.6, -23], t: 'La dame du téléphone, nous on ne la connaît pas.', v: 'a4_g1' }] },
        { k: 'exit', p: [0, -19.6], r: 1.35, obj: 'Entrer dans la cage, ensemble' },
      ],
    },
    {
      id: 'a4-2', title: 'La galerie des petits', amb: 'mine', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.034, 0x0c0b0a], exp: 1.4, pas: 'gravier',
      build(B) {
        B.floor('gravier', -2, -18, 2, 1); B.floor('gravier', -7, -32, 7, -18); B.floor('gravier', -2, -46, 2, -32);
        rockWall(B, -2.6, 1.4, -2.6, -17.2); rockWall(B, 2.6, 1.4, 2.6, -17.2); rockWall(B, -2, 2, 2, 2); rockWall(B, -7.6, -17.6, -2.6, -17.6, 3.4); rockWall(B, 2.6, -17.6, 7.6, -17.6, 3.4); rockWall(B, -7.8, -18, -7.8, -32, 3.4); rockWall(B, 7.8, -18, 7.8, -32, 3.4); rockWall(B, -7.6, -32.6, -2.2, -32.6, 3.4); rockWall(B, 2.2, -32.6, 7.6, -32.6, 3.4); rockWall(B, -2.6, -33, -2.6, -46); rockWall(B, 2.6, -33, 2.6, -46); rockWall(B, -2, -47, 2, -47);
        roof(B, -2.2, -17.5, 2.2, 1.5, 2.6); roof(B, -7.2, -32, 7.2, -18, 3.5); roof(B, -2.2, -46.5, 2.2, -32.5, 2.6);
        for (let i = 0; i < 7; i++) B.at(0, 0, .2 - i * 2.7, 0, () => X.timber(B, 3.4, 2.4)); for (let i = 0; i < 4; i++) if (i !== 0) B.at(0, 0, -33.4 - i * 3, 0, () => X.timber(B, 3.4, 2.4)); for (const [x, z] of [[-3.6, -22], [3.6, -22], [-3.6, -28], [3.6, -28]]) B.at(x, 0, z, 0, () => { B.bar('ecorce', [0, 0, 0], [0, 3.6, 0], .13, 9); B.solid(0, 0, .3, .3); });
        B.at(0, 0, .5, PI / 2, () => X.rails(B, 19)); B.at(0, 0, -32.2, PI / 2, () => X.rails(B, 14)); B.at(-.0, 0, -44.8, 0, () => X.cart(B, 1)); B.at(5.6, 0, -19.4, .7, () => X.cart(B, 0)); B.at(-5.6, 0, -30.4, .4, () => X.cart(B, 1));
        for (const [x, y, z, i] of [[-1.55, 1.9, -5, 2.2], [1.55, 1.9, -12.8, 2.2], [-3.6, 2.1, -21.8, 2.6], [3.6, 2.1, -27.8, 2.6], [1.5, 1.9, -36, 2], [-1.5, 1.9, -42, 2.2], [3.4, 1.2, -19.3, 1.6]]) lampe(B, x, y, z, i);
        B.at(3.4, 0, -19.3, 0, () => X.crate(B, .8)); B.at(3.2, .8, -19.4, 0, () => 0); B.at(-1.3, 0, -8.4, .3, () => X.crate(B, .5)); B.at(6.4, 0, -30.8, 0, () => { X.crate(B, .7); B.at(-.8, 0, .2, .4, () => X.barrel(B, .7, .24)); }); for (let i = 0; i < 5; i++) B.at(-6.6 + i * .3, 0, -19.2, 0, () => B.bar('bois', [0, 0, 0], [.15, 1.2, -.3], .018));
        for (let i = 0; i < 24; i++) { const z = 0 - B.r() * 45, w = z < -18 && z > -32 ? 6.2 : 1.5, x = (B.r() < .5 ? -1 : 1) * (w - B.r() * .5); B.at(x, 0, z, 0, () => X.rock(B, .1 + B.r() * .22, .08 + B.r() * .2)); }
        // quatre aiguillages contre les parois de la salle
        for (const [x, z] of [[-6.4, -22.4], [-6.4, -27], [6.4, -22.4], [6.4, -27]]) B.at(x, 0, z, 0, () => { B.box('bois', 0, 0, 0, .3, .8, .3); B.solid(0, 0, .3, .3); });
      },
      objs: {
        ...Object.fromEntries([[-6.4, -22.4], [-6.4, -27], [6.4, -22.4], [6.4, -27]].map(([x, z], i) => ['a' + i, { k: 'lever', p: [x - Math.sign(x) * .16, .9, z], ry: x < 0 ? PI / 2 : -PI / 2, t: 'Actionner l’aiguillage ' + (i + 1) }])),
        winch: { k: 'crank', p: [2.0, 1.05, -31.75], ry: 0, t: 'Tenir le treuil', hold: 1 }, pw: { k: 'prop', p: [2.0, 0, -31.86], dy: -9, draw: B => B.box('bois', 0, 0, 0, .3, 1.4, .16) }, porte: { k: 'portc', p: [0, 0, -32.7], w: 2.6, h: 2.4, col: [3.6, .4] }, cale: { k: 'lever', p: [-1.75, 1.1, -39], ry: PI / 2, t: 'Caler la herse' }, pc: { k: 'prop', p: [-1.86, 0, -39], dy: -9, draw: B => B.box('bois', 0, 0, 0, .16, 1.3, .3) },
        tel: { k: 'phone', p: [1.8, 1.45, -41], ry: -PI / 2, t: 'Décrocher' }, pt: { k: 'prop', p: [1.92, 0, -41], dy: -9, draw: B => B.box('bois', 0, 0, 0, .14, 1.9, .4) }, wag: { k: 'block', p: [0, 0, -45], col: [1.4, 1] },
      },
      docs: [{ p: [3.4, .82, -19.1], ry: .1, img: 'cahier', t: 'Carnet du porion, mars 1906', b: 'Galibots descendus ce matin : 9.\nÂges : 11, 12, 12, 10, 13, 11, 12, 9, 13.\n\nIls passent où les adultes ne passent pas.\n\nCoup de grisou à quatre heures. Le feu gagne la veine. M. Vasseur a fait murer la galerie pour l’étouffer.\n\nOn les entendait encore frapper à midi. Par trois.' }],
      peeks: [[0, -16.4, 7], [5.8, -29, 6]],
      steps: [
        { k: 'goto', p: [0, -21], r: 2.4, obj: 'Suivre les rails', end: [N('Des sabots, dans la poussière. Pointure d’enfant. Les traces ne vont que dans un sens.')] },
        { k: 'choose', ids: ['a0', 'a1', 'a2', 'a3'], rounds: [[[0, 2], [2, 3], 2], [[1, 3], [0, 1], 1], [[2, 3], [1, 3], 3]], miss: [{ k: 'suie', p: [0, -30.6] }], obj: 'Actionner le bon aiguillage, trois fois de suite', hint: ['Des croix pâles marquent certains leviers. {1} entend cogner sous d’autres. Le bon a les deux.', 'Des coups résonnent sous certains leviers : des cercles bleus. {0} voit des croix sur d’autres. Le bon a les deux.'], end: [N('Trois coups, trois coups, trois coups. Ils vous répondent.')] },
        { k: 'winch', hold: 'winch', gate: 'porte', latch: 'cale', obj: 'Lever la herse : l’un tient le treuil, l’autre passe', spawnAt: [{ k: 'petit', n: 'Émile', p: [.6, -43], t: 'Il a dit : c’est pour deux jours. Il a dit ça.', v: 'a4_emile' }, { k: 'suie', p: [-1, -42] }], hint: ['Le treuil est à droite de la herse. Tant que l’un le tient, l’autre peut passer dessous et la caler, un peu plus loin à gauche.', 'Le treuil est à droite de la herse. Tant que l’un le tient, l’autre peut passer dessous et la caler, un peu plus loin à gauche.'] },
        { k: 'use', o: 'tel', obj: 'Le téléphone sonne, au bout de la galerie', end: [L('La surface', 'Très bien, vous avancez ! Ne vous occupez pas des petits. Ils mentent beaucoup, à cet âge.', 'a4_mado2'), N('Vous n’aviez pas parlé des petits.')] },
        { k: 'exit', p: [0, -42.6], r: 1.7, obj: 'Continuer derrière le wagonnet, ensemble' },
      ],
    },
    {
      id: 'a4-3', title: 'La salle des pompes', amb: 'mine', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.026, 0x0b0c0c], exp: 1.6, pas: 'pierre', eye: [0, -11],
      build(B) {
        B.waters = [{ x0: -8, z0: -22, x1: 8, z1: -12.6, y: -.14, c: 0x07100f, o: .93 }];
        B.floor('dalles', -8, -12.6, 8, 1); B.floor('dalles', -8, -31, 8, -22); B.bnd(-8, -31, 8, 1);
        B.open(0, -30.6, 1.8, 2.5); const w = { wall: 'pierre', bare: 1 }; B.wall([-8, 1], [-8, -30.6], 4.6, .3, w); B.wall([8, -30.6], [8, 1], 4.6, .3, w); B.wall([8, 1], [-8, 1], 4.6, .3, w); B.wall([-8, -30.6], [8, -30.6], 4.6, .3, w); roof(B, -7.6, -30.4, 7.6, .8, 4.5);
        for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const x = -3.6 + (c + .5) * 1.2, z = -22 + (r + .5) * 1.566; B.at(x, 0, z, (B.r() - .5) * .1, () => B.box('planches', 0, -.12, 0, 1.1, .12, 1.46, { bv: .02 })); } for (const s of [-1, 1]) B.solid(s * 5.9, -17.3, 4.3, 9.2);
        for (const s of [-1, 1]) for (const z of [-5, -10, -25]) B.at(s * 4, 0, z, 0, () => { B.box('pierre', 0, 0, 0, .7, 4.6, .7); B.solid(0, 0, .7, .7, true); });
        // pompes
        for (const s of [-1, 1]) { B.at(s * 6.5, 0, -7.6, 0, () => { B.cyl('fer', 0, 0, 0, .75, .75, 2, 22); B.lathe('fer', [[.82, 0], [.82, .14], [.75, .16]], 22); B.at(0, 2, 0, 0, () => B.lathe('fer', [[.75, 0], [.5, .3], [.14, .42], [.14, 2.6]], 20)); B.at(-s * .78, 1.1, 0, -s * PI / 2, () => B.lathe('laiton', [[.001, .04], [.17, .03], [.17, 0]], 20), 1, 0); B.solid(0, 0, 1.6, 1.6); }); B.bar('fer', [s * 6.5, 1.6, -8.3], [s * 6.5, 1.6, -13.4], .11, 10); B.bar('fer', [s * 6.5, 1.6, -13.4], [s * 6.5, -.3, -13.4], .11, 10); }
        // écurie : les chevaux du fond
        for (let i = 0; i < 3; i++) { B.box('planches', -7.8 + .0, 0, -1.2 - i * 1.7, 2.2, 1.4, .08); B.solid(-7.2, -1.2 - i * 1.7, 1.6, .16); } for (let i = 0; i < 40; i++) B.bar('lin', [-7.6 + B.r() * 1.4, .02, -.4 - B.r() * 4], [-7.6 + B.r() * 1.6, .05 + B.r() * .1, -.4 - B.r() * 4], .008, 3); B.decal('laiton:NOIRAUD', -7.83, 1.7, -.4, PI / 2, .5, .14); B.decal('laiton:BIJOU', -7.83, 1.7, -2.1, PI / 2, .5, .14);
        B.at(2.6, 0, -2.6, 0, () => { X.table(B, 2.2, .8, .8, 'planches'); }); lampe(B, 3.4, .81, -2.8, 2.6); lampe(B, -4, 2.2, -4.6, 2.6); lampe(B, 4, 2.2, -10.4, 2.4); lampe(B, -4, 2.2, -25.4, 2.6); lampe(B, 4, 2.2, -24.6, 2.4); lampe(B, -1.4, 2.2, -30.2, 2); B.light(0, .8, -17, [.35, .6, .6], 2.4, .3, 9);
        B.at(6.8, 0, -1, 0, () => X.crate(B, .8)); B.at(-6.6, 0, -28.6, 0, () => X.barrel(B)); B.at(-5.9, 0, -29.2, 0, () => X.barrel(B)); B.at(0, 0, -23, PI / 2, () => X.rails(B, 7)); B.at(6.4, 0, -27.6, .3, () => X.cart(B, 1));
        // tableau aux lampes
        for (let i = 0; i < 4; i++) B.at(7.82, 1.25, -23.4 - i * 1.35, -PI / 2, () => { B.box('planches', 0, -.5, .02, 1.1, 1.3, .05); B.box('bois', 0, -.52, .2, .6, .04, .34); B.bar('fer', [0, .55, .04], [0, .5, .2], .012); });
      },
      objs: {
        lev: { k: 'lever', p: [3.0, 1.0, -22.8], ry: PI, t: 'Abaisser le ponton' }, pl: { k: 'prop', p: [3.0, 0, -22.7], dy: -9, draw: B => B.box('fer', 0, 0, 0, .16, 1.1, .14) }, ponton: { k: 'prop', p: [0, 0, -17.3], dy: -9, draw: B => { for (const e of [-1, 0, 1]) B.box('planches', e * .42, .02, 0, .39, .06, 9.8, { bv: .01 }); }, anim: (b, v) => { b.visible = v > 0; } },
        vL: { k: 'valve', p: [-5.6, 1.1, -7.6], ry: PI / 2, t: 'Ouvrir la vanne', hold: 1 }, vR: { k: 'valve', p: [5.6, 1.1, -7.6], ry: -PI / 2, t: 'Ouvrir la vanne', hold: 1 },
        t1: { k: 'toy', m: 'lampe', p: [1.8, .81, -2.6], t: 'Prendre la lampe', say: 'Moi c’est Louis. Je portais la lumière devant, pour qu’on n’ait pas peur.', v: 'a4_o1', mute: 'Ça toussote, tout bas. Toi, tu n’entends qu’un souffle.' }, t2: { k: 'toy', m: 'gourde', p: [2.2, .81, -2.4], t: 'Prendre la gourde', say: 'Moi c’est Paulin. Ma mère y mettait du café et de la chicorée. J’en gardais pour Bijou, le cheval.', v: 'a4_o2', mute: 'Ça toussote, tout bas. Toi, tu n’entends qu’un souffle.' }, t3: { k: 'toy', m: 'pic', p: [2.65, .81, -2.65], t: 'Prendre le pic', say: 'Moi c’est Achille. C’est moi qui tape. Trois, trois, trois.', v: 'a4_o3', mute: 'Ça toussote, tout bas. Toi, tu n’entends qu’un souffle.' }, t4: { k: 'toy', m: 'cage', p: [3.05, .81, -2.4], t: 'Prendre la cage', say: 'Moi c’est Jeannot. J’avais le canari. Il s’est tu avant nous.', v: 'a4_o4', mute: 'Ça toussote, tout bas. Toi, tu n’entends qu’un souffle.' },
        p1: { k: 'place', p: [7.55, .8, -23.4], t: 'Poser ici' }, p2: { k: 'place', p: [7.55, .8, -24.75], t: 'Poser ici' }, p3: { k: 'place', p: [7.55, .8, -26.1], t: 'Poser ici' }, p4: { k: 'place', p: [7.55, .8, -27.45], t: 'Poser ici' },
        ...Object.fromEntries(['oiseau', 'pic', 'flamme', 'feuille'].map((s, i) => ['s' + i, { k: 'mark', see: 0, s, p: [7.74, 2.1, -23.4 - i * 1.35], ry: -PI / 2, big: 1, st: [3, 3] }])),
        door: { k: 'door2', p: [0, 0, -30.65], w: 1.8, h: 2.5, m: 'planches' }, tel: { k: 'phone', p: [-1.9, 1.45, -30.36], ry: 0, t: 'Décrocher' },
      },
      docs: [{ p: [2.9, .82, -2.85], ry: .15, img: 'papier', t: 'Rapport de la compagnie, 1907', b: 'Le standard de surface a été détruit par l’explosion. Aucune communication n’a donc pu avoir lieu avec le fond après quatre heures.\n\nM. Vasseur, contremaître, est descendu couper lui-même la ligne. Il n’est pas remonté.\n\nIl n’y a jamais eu de téléphoniste nommée Mado.' }],
      peeks: [[-6.4, -10.6, 5], [5.6, -29, 5]],
      steps: [
        { k: 'wind', a: 'vL', b: 'vR', time: 8, waves: [{ k: 'suie', p: [-2, -11.6] }, { k: 'suie', p: [2, -11.8] }], obj: 'Faire baisser l’eau : ouvrez les deux vannes, ensemble', hint: ['Une vanne de chaque côté, sur les grosses pompes. Elles n’agissent que tournées ensemble. Lâchez pour vous défendre : rien n’est perdu.', 'Une vanne de chaque côté, sur les grosses pompes. Elles n’agissent que tournées ensemble. Lâchez pour vous défendre : rien n’est perdu.'], end: [N('Les pompes hoquettent. L’eau descend d’une main et découvre un plancher.')] },
        { k: 'walk', see: 1, sym: 'pic', grid: [-3.6, -22, 1.2, 1.566, 6, 6], path: ['...##.', '..##..', '..#...', '.##...', '.###..', '...#..'], back: [0, -11.6], latch: 'lev', set: 'ponton', fall: 'La planche cède. On vous tire par la manche jusqu’au bord sec.', obj: 'Traverser le plancher pourri : écoutez où l’on frappe', hint: ['Certaines planches sonnent plein, et seul·e {1} l’entend. Laisse-toi guider jusqu’au levier, de l’autre côté, à droite.', 'On frappe sous les planches solides : tu y vois un pic. Guide {0}, ou passe devant.'] },
        { k: 'calm', obj: 'Ils sortent de l’écurie', spawn: [{ k: 'petit', n: 'Rosalie', p: [-6, -26], t: 'Elle a la voix d’une dame. Mais elle respire comme lui.', v: 'a4_rosalie' }, { k: 'petit', n: 'Marius', p: [2, -29], t: 'Ne scellez pas. S’il vous plaît. On est encore tous là.', v: 'a4_marius' }] },
        { k: 'match', items: { t1: 'p3', t2: 'p4', t3: 'p2', t4: 'p1' }, obj: 'Rendre à chaque galibot sa place, au tableau des lampes', hint: ['De l’autre côté de l’eau, à droite, un signe pâle au-dessus de chaque étagère. {1} entend à qui sont les objets.', 'Quatre objets sur la table, près de l’entrée. Prends-en un : il parle. {0} voit les signes, au tableau des lampes, de l’autre côté de l’eau.'], end: [N('Quatre lampes s’allument sans flamme.')] },
        { k: 'use', o: 'tel', obj: 'Le téléphone sonne. Répondre une dernière fois', open: ['door'], end: [L('La surface', 'Le mur est juste devant vous. Scellez-le, et rentrez chez vous.', 'a4_mado3'), L('La surface', 'Je l’ai bien fait, moi. On s’habitue au bruit.', 'a4_vas1'), N('Ce n’est plus une voix de femme. Le fil du téléphone pend, coupé net, depuis 1906.')] },
        { k: 'exit', p: [0, -29.6], r: 1.7, obj: 'Aller jusqu’au mur, ensemble' },
      ],
    },
    {
      id: 'a4-4', title: 'Le mur', amb: 'mine', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.022, 0x0d0b09], exp: 1.5, pas: 'gravier', eye: [0, -9],
      build(B) {
        B.floor('gravier', -8, -19, 8, 1); const h = 4.8; rockWall(B, -8.4, 1, -8.4, -19, h); rockWall(B, 8.4, 1, 8.4, -19, h); rockWall(B, -8, 1.8, 8, 1.8, h); rockWall(B, -8.4, -19.6, -3.6, -19.6, h); rockWall(B, 3.6, -19.6, 8.4, -19.6, h); roof(B, -8, -20, 8, 1.4, h); B.at(0, 0, .4, PI / 2, () => X.rails(B, 13));
        for (const [x, z] of [[-4.4, -3.5], [4.4, -3.5], [-4.4, -9], [4.4, -9], [-4.4, -14.5], [4.4, -14.5]]) B.at(x, 0, z, 0, () => { B.bar('ecorce', [0, 0, 0], [0, 5, 0], .16, 9); B.solid(0, 0, .36, .36); }); for (const z of [-3.5, -9, -14.5]) B.bar('ecorce', [-5.4, 4.5, z], [5.4, 4.5, z], .15, 9);
        for (const [x, y, z, i] of [[-4.4, 2.2, -3.2, 3], [4.4, 2.2, -8.7, 3], [-4.4, 2.2, -14.2, 3], [4.4, 2.2, -14.2, 3], [0, 3.6, -9, 3.4]]) lampe(B, x, y, z, i);
        B.box('bois', -3.2, 0, -19.1, .4, 3.8, .5); B.box('bois', 3.2, 0, -19.1, .4, 3.8, .5); B.box('bois', 0, 3.6, -19.1, 7, .45, .5); B.solid(0, -20.4, 8, .4);
        B.at(-6.6, 0, -1, .3, () => X.cart(B, 1)); B.at(6.4, 0, -1.2, 0, () => X.crate(B, .9)); B.at(5.4, 0, -.8, .2, () => X.crate(B, .6)); B.at(6.9, 0, -17, 0, () => X.barrel(B)); B.at(-6.9, 0, -17.2, 0, () => { X.barrel(B); B.at(.7, 0, .2, 0, () => X.barrel(B)); }); for (let i = 0; i < 26; i++) { const x = (B.r() - .5) * 14, z = -B.r() * 18; if (Math.abs(x) > 1.6) B.at(x, 0, z, 0, () => X.rock(B, .1 + B.r() * .3, .1 + B.r() * .22)); }
        for (const s of [-1, 1]) B.at(s * 7.2, 0, -9, 0, () => { B.box('fer', 0, 0, 0, .7, 1.0, .9, { c: 1 }); B.cyl('fer', -s * .1, 1.0, 0, .24, .24, .3, 16); });
        B.at(0, 0, -10.5, 0, () => 0);
      },
      objs: {
        mur: { k: 'prop', p: [0, 0, -19.4], dy: -9, col: [6.2, .6], draw: B => { for (let r = 0; r < 12; r++) for (let c = 0; c < 9; c++) B.T([.8 + B.r() * .4, .75 + B.r() * .35, .7 + B.r() * .3], () => B.box('pierre', -2.7 + c * .68 + (r % 2) * .3 - .1, r * .3, (B.r() - .5) * .07, .64, .27, .4, { bv: .03 })); } },
        ...Object.fromEntries([-1.8, 0, 1.8].map((x, i) => ['k' + i, { k: 'mark', see: 1, s: 'main', p: [x, 1.2 + (i % 2) * .4, -19.05], ry: 0, big: 1, far: 18 }])),
        cL: { k: 'crank', p: [-6.8, .75, -9], ry: PI / 2, t: 'Pomper l’air vers le mur', hold: 1 }, cR: { k: 'crank', p: [6.8, .75, -9], ry: -PI / 2, t: 'Pomper l’air vers le mur', hold: 1 },
        ped: { k: 'pedestal', p: [0, 0, -14.2], t: 'Poser la lampe de Louis devant lui', col: [.6, .6], m2: 'item', m2t: 'lampe' },
        chA: { k: 'biglever', p: [-2.6, 0, -16.6], t: 'Abattre le mur', col: [.5, .5] }, chB: { k: 'biglever', p: [2.6, 0, -16.6], t: 'Sceller la galerie', col: [.5, .5] },
      },
      docs: [{ p: [6.4, .92, -1.1], ry: .2, img: 'papier', t: 'Ordre de fermeture, 10 mars 1906', b: 'Concession de Montbrun, puits n° 9\n\nPar la présente, il est ordonné de sceller l’accès avant l’aube. Ne pas descendre. Ne pas répondre aux bruits, qui sont ceux de la roche.\n\nToute personne restée au fond sera réputée absente.\n\nVasseur, contremaître\n\nMot pour mot, le papier que vous avez dans la poche.' }],
      steps: [
        { k: 'goto', p: [0, -9.4], r: 2.0, obj: 'S’approcher du mur', boss: [0, -15.6], end: [L('Vasseur', 'Ne me regardez pas comme ça. Il fallait choisir. Neuf en bas, deux cents en haut. J’ai compté vite, c’est tout.', 'a4_vas2')] },
        { k: 'calm', obj: 'Les derniers galibots', spawn: [{ k: 'petit', n: 'Séraphin', p: [-5.6, -12.6], t: 'Le feu était déjà éteint. Il l’a su le lendemain. Il n’a rien dit.', v: 'a4_seraphin' }, { k: 'petit', n: 'Honorine', p: [5.6, -12.6], t: 'On m’avait coupé les cheveux pour que je puisse descendre.', v: 'a4_honorine' }, { k: 'suie', p: [0, -17.6], after: 2 }] },
        { k: 'call', names: ['Louis', 'Paulin', 'Achille', 'Jeannot', 'Émile', 'Rosalie', 'Marius', 'Séraphin', 'Honorine', 'Aimé'], head: 'Faites l’appel de la remontée', sub: 'Personne n’est « réputé absent ». Vous avez croisé chacun d’eux.', start: [L('Vasseur', 'Restez avec moi. À trois, on entendra moins.', 'a4_vas3')], obj: 'La roche se referme sur vous deux. Faites l’appel de la remontée', end: [N('« Présent. » Dix fois, de l’autre côté du mur. Vasseur, lui, en avait noté neuf.')] },
        { k: 'wind', a: 'cL', b: 'cR', time: 16, waves: [{ k: 'suie', p: [-6.4, -16] }, { k: 'suie', p: [6.4, -16] }, { k: 'suie', p: [0, -1.4] }, { k: 'suie', p: [-2, -17.4] }], obj: 'Leur envoyer de l’air : actionnez les deux pompes, ensemble', hint: ['Une pompe de chaque côté de la salle. Elles n’agissent que si vous tournez ensemble. Lâchez pour vous défendre : rien n’est perdu.', 'Une pompe de chaque côté de la salle. Elles n’agissent que si vous tournez ensemble. Lâchez pour vous défendre : rien n’est perdu.'] },
        { k: 'use', o: 'ped', tune: 1, bossEnd: 1, obj: 'Poser la lampe de Louis devant Vasseur', end: [L('Vasseur', 'C’est la lampe de mon garçon. Il n’était pas sur la liste. J’ai… j’ai écrit neuf. Il y en avait dix.', 'a4_vas4'), L('Louis', 'Je suis là, papa. Ouvre.', 'a4_louis')] },
        { k: 'choice', a: 'chA', b: 'chB', obj: 'Décider ensemble : tenez le même levier, en même temps', start: [N('Abattre le mur : ils sortent. La vieille galerie ne tiendra pas, et le puits s’effondrera derrière vous.'), N('Sceller : la montagne tient, le village dort. Et vous saurez, vous aussi, ce que l’on entend la nuit.')] },
      ],
      endings: {
        a: { t: 'Dix lampes', view: 'aube', b: ['La première pierre tombe vers l’intérieur. Une main noire la rattrape, et la pose proprement de côté.', 'Vous remontez les échelons, dix petites lampes devant vous, et un homme sans chapeau qui ferme la marche.', 'Le puits s’effondre à six heures douze. À la surface, il n’y a que vous deux, et de la neige.', 'Dans la neige, des traces de sabots. Elles partent vers le village. Dix paires, et une grande.', 'Au cimetière de Montbrun, quelqu’un a corrigé la stèle à la craie. Dix.'] },
        b: { t: 'Réputés absents', view: 'nuit', b: ['Le béton coule jusqu’à l’aube. Le contrat est rempli. On vous félicite.', 'L’argent arrive sur votre compte, d’une compagnie dissoute en 1907.', 'La nuit, vous dormez mal. Ce sont les tuyaux, sans doute. Trois, puis trois, puis trois.', 'Un matin, votre téléphone sonne. Un numéro que vous ne connaissez pas. Deux personnes, sur un chantier.', 'Vous vous entendez répondre, d’une voix très aimable : « Ici la surface. On va vous guider. »'] },
      },
    },
  ],
};
