/* Aventure 1 — Trois heures sept (le pensionnat des Aulnes) */
import { X } from './props.js';
const MOON = [.42, .56, .85];
const L = (w, t, v) => ({ w, t, v }), N = t => ({ t });
export default {
  id: 'a1', title: 'Trois heures sept', place: 'Pensionnat des Aulnes', year: 'Novembre', skin: 'enfant', boss: 'orsel', tune: [0, 3, 2, 4, 1],
  pitch: 'Une lettre écrite par un enfant vous supplie de revenir. Vous n’êtes jamais venus ici.',
  names: ['Camille', 'Sacha'],
  intro: ['Vous avez reçu la même lettre, le même matin, à six cents kilomètres l’un de l’autre.', 'Pas de timbre. Une écriture d’enfant.', '« Vous aviez promis de revenir nous chercher. On compte toujours. Il est 3 h 07. »', 'Au dos, une adresse. Le pensionnat des Aulnes, fermé depuis 1987.', 'Vous n’y avez jamais mis les pieds. C’est du moins ce que vous croyez.'],
  acts: [
    {
      id: 'a1-1', title: 'La grille', amb: 'vent', start: [[-1, 3, 0], [1, 3, 0]], fog: [.030, 0x0b1220], bg: 0x0d1626, env: .5,
      build(B) {
        B.sun = { d: [.45, -.62, -.42], c: [.20, .27, .42], soft: .05 }; B.sky = [.020, .028, .046];
        B.floor('sol', -26, -36, 26, 12); for (const [z0, z1] of [[12, -8], [-8, -20], [-20, -33.4]]) B.quad('gravier', [-1.7, .012, z0], [3.4, 0, 0], [0, 0, z1 - z0]);
        B.solid(-14, -12, 1, 50); B.solid(14, -12, 1, 50); B.solid(0, 7.5, 40, 1);
        for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = 9 - i * 1.75, x = s * (6 + B.r() * 9); if (Math.abs(z + 10) < 1.5) continue; if (z < -12 && Math.abs(x) < 9) continue; B.at(x, 0, z, 0, () => X.tree(B, 7 + B.r() * 4, .8 + B.r() * .7)); }
        for (const s of [-1, 1]) for (let i = 0; i < 7; i++) B.at(s * (15 + B.r() * 9), 0, 8 - i * 6.5, 0, () => X.tree(B, 9, 1.2));
        for (const s of [-1, 1]) { B.at(s * 2.1, 0, -10, 0, () => X.pillar(B, 2.7, .7)); B.at(s > 0 ? 2.45 : -14, 0, -10, 0, () => X.fence(B, 11.55, 2.2)); }
        B.box('fer', 0, 3.0, -10, 4.4, .06, .06); B.at(0, 3.06, -10, 0, () => { B.decal('enseigne:PENSIONNAT DES AULNES', 0, .3, .04, 0, 3.4, .5, { alpha: 1 }); });
        B.at(-3.6, 0, -8.6, .3, () => X.lamppost(B, 1, 5.5));
        B.at(0, 0, -21, 0, () => X.statue(B)); B.at(0, 0, -21, 0, () => { B.lathe('pierre', [[1.5, 0], [1.6, .42], [1.4, .46], [1.36, .1], [.6, .1]], 24); B.solid(0, 0, 2.9, 2.9); });
        for (const [x, z, k] of [[-7, -16, 1], [-8.2, -17.6, 0], [-6.4, -18.8, 0], [-8.6, -20, 1], [-7, -21.4, 0]]) B.at(x, 0, z, .2, () => X.grave(B, k));
        B.at(7.5, 0, -17, 0, () => { for (const e of [-1, 1]) { B.bar('fer', [e, 0, .5], [e, 2.1, 0], .03); B.bar('fer', [e, 0, -.5], [e, 2.1, 0], .03); } B.bar('fer', [-1, 2.1, 0], [1, 2.1, 0], .03); for (const x of [-.5, .4]) { for (const e of [-.16, .16]) B.bar('fer', [x + e, 2.1, 0], [x + e, .5, x * .3], .007, 4); B.box('planches', x, .47, x * .3, .4, .03, .18); } B.solid(0, 0, 2.1, 1); });
        for (let i = 0; i < 34; i++) { const x = (B.r() - .5) * 26, z = 8 - B.r() * 40; if (Math.abs(x) > 2.6) B.at(x, 0, z, 0, () => X.rock(B, .12 + B.r() * .28, .1 + B.r() * .16)); }
        // façade
        const w = { c: [1, .55, .22], fm: 'bois' }; B.open(0, -34, 1.9, 2.9, { y: .5, jm: 'pierre', fm: 'pierre' });
        for (let k = -3; k <= 3; k++) { if (k) B.open(k * 3.6, -34, 1.2, 2.1, { y: 1.5, k: 'win', i: k === 2 ? .5 : .0, c: k === 2 ? w.c : [.2, .28, .4], fm: 'pierre' }); B.open(k * 3.6, -34.001, 1.2, 1.9, { y: 5.2, k: 'win', i: k === -1 ? .55 : 0, c: k === -1 ? [.5, .7, 1] : [.15, .2, .3], fm: 'pierre' }); }
        B.wall([-14, -34], [14, -34], 8, .3, { wall: 'pierre', bare: 1 }); for (const y of [.0, 4.4, 7.8]) B.box('pierre', 0, y, -33.92, 28, .22, .3);
        B.quad('ardoise', [-14.6, 8, -33.4], [29.2, 0, 0], [0, 5, -5]);
        B.box('pierre', 0, 8, -34.4, 4.2, 3.6, 1.2, { bv: .03 }); B.at(0, 11.6, -34.4, .785, () => B.lathe('ardoise', [[3.3, 0], [.6, 2.6], [.02, 5]], 4)); B.decal('cadran', 0, 9.9, -33.78, 0, 2.7, 2.7, { glow: 1.5 }); B.light(0, 9.9, -33.0, [1, .72, .4], 7, .4, 16);
        for (let i = 0; i < 3; i++) { B.box('pierre', 0, 0, -33.3 + (2 - i) * .34 - .1, 3.6 + (2 - i) * .4, .17 * (i + 1), .36); } B.quad('damier', [-1, .505, -33.6], [2, 0, 0], [0, 0, -2]); B.ramps.push([-2.2, -33.7, 2.2, -32.3, 'z', .5, 0], [-2, -36, 2, -33.7, 0, .5, .5]);
        for (const e of [-1, 1]) { B.at(e * 1.75, 0, -33.1, 0, () => { B.box('pierre', 0, 0, 0, .5, 1.2, .5); B.solid(0, 0, .5, .5); }); }
        for (const e of [-1, 1]) B.box('pierre', e * 8, 0, -33.4, 1.2, .7, .8);
      },
      objs: {
        gL: { k: 'gate', p: [-1.72, 0, -10], w: 1.68, h: 2.4, dir: 1 }, gR: { k: 'gate', p: [1.72, 0, -10], w: 1.68, h: 2.4, dir: -1 }, gate: { k: 'block', p: [0, 0, -10], col: [3.6, .3], link: ['gL', 'gR'] },
        hL: { k: 'handle', p: [-.5, 1.15, -9.9], t: 'Tirer la grille', hold: 1 }, hR: { k: 'handle', p: [.5, 1.15, -9.9], t: 'Tirer la grille', hold: 1 },
        lan: { k: 'lantern', p: [-1.75, 1.2, -33.1], pw: 0, t: 'Lanterne éteinte' }, bell: { k: 'bell', p: [1.75, 1.2, -33.1], pw: 1, t: 'Cloche muette' },
        door: { k: 'door2', p: [0, .5, -34.1], w: 1.9, h: 2.9 },
      },
      docs: [{ p: [-1.72, 1.45, -9.62], ry: 0, img: 'plaque', t: 'Plaque de la grille', b: 'PENSIONNAT DES AULNES\nfondé en 1921\nDirection : Mme Hortense Orsel\n\nEn dessous, gravé au couteau :\n« De la lumière pour qu’on vous voie.\nUne cloche pour qu’on vous entende.\nAlors on vous ouvrira. »' }],
      peeks: [[4.4, -23.5, 9], [-3.8, -15.2, 8]],
      steps: [
        { k: 'duo', a: 'hL', b: 'hR', time: 1.6, obj: 'Ouvrir la grille : tirez chacun un battant, en même temps', open: ['gate'], end: [N('La grille n’était pas fermée à clé. Elle attendait d’être tirée par deux personnes.')] },
        { k: 'powers', ids: ['lan', 'bell'], obj: 'Se faire voir et se faire entendre, devant la porte', open: ['door'], hint: ['Ta lumière rallume la lanterne éteinte, à gauche de la porte : vise-la et utilise ton pouvoir.', 'Ton écho réveille la cloche muette, à droite de la porte : vise-la et utilise ton pouvoir.'], end: [N('Là-haut, l’horloge marque 3 h 07. Votre montre aussi, depuis que vous avez passé la grille.')] },
        { k: 'exit', p: [0, -33.6], r: 1.9, obj: 'Entrer dans le pensionnat, ensemble' },
      ],
    },
    {
      id: 'a1-2', title: 'Ceux des portraits', amb: 'maison', start: [[-.8, -1.4, 0], [.8, -1.4, 0]], fog: [.022, 0x0b0d10], env: .8,
      build(B) {
        B.sun = { d: [.62, -.55, -.3], c: MOON.map(v => v * 1.6), soft: .03 };
        B.open(-6, -5, 1.9, 2.7, { dir: 'z' }); B.open(-6.2, -5, 1.9, 2.7, { dir: 'z' }); B.open(6, -5, 1.2, 2.3, { dir: 'z' }); B.open(6.2, -5, 1.2, 2.3, { dir: 'z' }); B.open(0, 0, 1.9, 2.9, { nof: 0 }); B.open(3.9, -13, 2, 2.6); B.open(3.9, -13.2, 2, 2.6);
        for (const x of [-4, 4]) B.open(x, 0, 1.3, 2.4, { y: 1.1, k: 'win', i: .35, c: MOON }); for (const z of [-2.6, -6.6]) B.open(-13.4, z, 1.2, 2.2, { y: .8, k: 'win', i: .5, c: MOON, curt: 'velours' }); B.open(13.4, -5, 1.2, 1.9, { y: 1, k: 'win', i: .4, c: MOON });
        B.room(-6, -13, 6, 0, { h: 5.4, floor: 'damier', wall: 'papier', ceil: 'platre', wains: 1.25, nm: 'Hall' });
        B.room(-13.4, -9, -6.2, -1, { h: 3.6, floor: 'parquet', wall: 'papier2', ceil: 'platre', wains: 1, nm: 'Parloir' });
        B.room(6.2, -9, 13.4, -1, { h: 3.4, floor: 'parquet', wall: 'papier', ceil: 'platre', wains: 1, nm: 'Loge' });
        B.room(1.4, -22, 6.4, -13.2, { h: 3, floor: 'planches', wall: 'enduit', ceil: 'platre', wains: 1.1, flat: 1, nm: 'Vestiaire' });
        // hall : grand escalier condamné
        B.at(-1.6, 0, -9.2, 0, () => { X.stairs(B, 3, 14, .175, .29); B.solid(0, -2, 3, 4.2); }); B.box('planches', -1.6, .9, -9.0, 3.2, .16, .05); B.at(-1.6, 1.5, -8.98, 0, () => B.box('planches', 0, 0, 0, 3.3, .16, .05), 1, 0, .22); B.at(-1.6, 1.25, -8.95, 0, () => B.box('planches', 0, 0, 0, 3.3, .16, .05), 1, 0, -.2);
        B.box('planches', -1.6, 2.45, -13 + .2, 3.4, .14, .5);
        B.at(0, 0, -4.4, 0, () => { X.rug(B, 3.2, 4.4); X.chandelier(B, 3.5, 2, .75, 10, 5.4); }); B.at(-5.6, 0, -10.6, Math.PI / 2, () => X.clock(B, 2.5));
        for (const z of [-2.2, -8.4]) { B.at(-6, 1.9, z, Math.PI / 2, () => X.sconce(B, 1.5, z < -5)); B.at(6, 1.9, z, -Math.PI / 2, () => X.sconce(B, 1.7, z > -5)); }
        B.at(5.5, 0, -9.6, -Math.PI / 2, () => { X.table(B, 1.3, .42, .82); X.candle(B, .4, .83, 0, 1.4); }); B.at(3.2, 0, -.6, Math.PI, () => X.bench(B, 1.6)); B.at(-3.4, 0, -.7, 0, () => { X.suitcase(B, .55, .38, .2); B.at(.6, 0, .1, .4, () => X.suitcase(B, .45, .32, .18, [.4, .3, .35])); });
        // parloir : portraits
        B.at(-9.8, 0, -5, 0, () => { X.rug(B, 3.4, 2.6); X.table(B, 1.1, 1.1, .7, 'bois', 1); X.candle(B, .1, .72, .1, 1.7); }); for (const a of [.6, 2.4, 4.1]) B.at(-9.8 + Math.sin(a) * 1.2, 0, -5 + Math.cos(a) * 1.2, a + Math.PI, () => X.chair(B)); B.at(-6.6, 0, -8.2, 0, () => X.dust(B, .7, 1.2, .7)); B.at(-12.2, 0, -8.5, 0, () => X.shelf(B, 1.5, 2.2, .3));
        const po = [['Lucie', -11.0, -9, 0], ['Bastien', -9.2, -9, 0], ['Margot', -7.6, -9, 0], ['Rémi', -9.8, -1, Math.PI], ['Agathe', -7.6, -1, Math.PI]]; for (const [n, x, z, ry] of po) { B.at(x, 1.45, z, ry, () => { X.frame(B, 'enfant:' + n, .62, .84); B.decal('laiton:' + n, 0, -.2, .02, 0, .34, .09); }); }
        // loge
        B.at(11.8, 0, -7.2, -Math.PI / 2, () => { X.table(B, 1.7, .8, .77); B.at(0, .77, 0, 0, () => X.papers(B, 1.2, .5, 6)); X.candle(B, -.6, .77, -.15, 1.6); }); B.at(10.9, 0, -7.2, Math.PI / 2, () => X.chair(B)); B.at(12.9, 0, -2.2, -Math.PI / 2, () => X.shelf(B, 1.4, 2.1, .3, 'boxes')); B.at(7, 0, -1.4, Math.PI, () => X.wardrobe(B, 1.1, 2.1, .5));
        B.box('bois', 9.6, 1.45, -8.95, 3.4, .95, .06); B.decal('texte:SERVICE', 9.6, 2.28, -8.91, 0, .9, .14, { alpha: 1 });
        // vestiaire
        for (let i = 0; i < 9; i++) { const z = -14 - i * .85; B.box('bois', 1.52, 1.62, z, .1, .06, .5); if (i % 3 !== 1) B.T([[.22, .24, .3], [.3, .2, .16], [.2, .24, .2]][i % 3], () => B.at(1.62, .52, z, Math.PI / 2, () => B.sheet('lin', (u, v) => [(u - .5) * (.5 - v * .25), v * 1.1, .05 + .06 * Math.sin(u * 14 + i) * (1 - v) + .07 * Math.sin(u * 3.14)], 16, 6, { dbl: 1 }))); }
        B.at(6.1, 0, -16.6, -Math.PI / 2, () => X.bench(B, 2.4)); B.at(3.9, 0, -18, 0, () => X.bulb(B, 2.35, 3, 2.4)); B.at(5.9, 0, -20.6, 0, () => X.crate(B, .6)); 
        B.open(3.9, -22, 1.2, 2.2); B.wall([1.4, -22], [6.4, -22], 3, .1, { bare: 1, wall: 'enduit' });
      },
      objs: {
        mk1: { k: 'mark', see: 0, s: 'II', p: [-11.0, 2.05, -8.94], ry: 0 }, mk2: { k: 'mark', see: 0, s: 'IV', p: [-9.2, 2.05, -8.94], ry: 0 }, mk3: { k: 'mark', see: 0, s: 'I', p: [-7.6, 2.05, -8.94], ry: 0 }, mk4: { k: 'mark', see: 0, s: 'III', p: [-9.8, 2.05, -1.06], ry: 3.1416 },
        b1: { k: 'pull', p: [8.3, 1.75, -8.86], n: 'Lucie', t: 'Tirer « Lucie »' }, b2: { k: 'pull', p: [9.15, 1.75, -8.86], n: 'Bastien', t: 'Tirer « Bastien »' }, b3: { k: 'pull', p: [10.0, 1.75, -8.86], n: 'Margot', t: 'Tirer « Margot »' }, b4: { k: 'pull', p: [10.85, 1.75, -8.86], n: 'Rémi', t: 'Tirer « Rémi »' },
        winch: { k: 'crank', p: [5.86, 1.1, -11.6], ry: -Math.PI / 2, t: 'Tenir la manivelle', hold: 1 }, grille: { k: 'portc', p: [3.9, 0, -13.1], w: 2, h: 2.6, col: [2, .3] },
        cale: { k: 'lever', p: [6.3, 1.2, -19.4], ry: -Math.PI / 2, t: 'Bloquer le contrepoids' }, door: { k: 'door', p: [3.9, 0, -22.05], w: 1.2, h: 2.2 }, d0: { k: 'door2', p: [0, 0, .06], w: 1.9, h: 2.9 },
      },
      docs: [
        { p: [11.8, .79, -6.8], ry: 0, img: 'journal', t: 'Coupure de presse, 15 novembre 1987', b: 'NEUF ENFANTS INTROUVABLES AUX AULNES\n\nLa nuit du 13 au 14, neuf pensionnaires ont disparu de leur dortoir. Les lits étaient faits. Les portes, fermées de l’intérieur.\n\nDeux autres enfants ont été retrouvés à l’aube sur la départementale, main dans la main. Ils ne se souviennent de rien. Pas même de leur prénom.\n\nLa directrice, Mme Orsel, reste introuvable.' },
        { p: [-9.6, .74, -5.25], ry: .3, img: 'papier', t: 'Règlement du soir', b: 'Au coucher, chaque enfant porte son masque de sommeil.\nOn ne l’enlève pas. On ne parle pas au travers.\n\nLes sonnettes de la loge appellent les enfants dans l’ordre de leur portrait.\n\nH. Orsel' }],
      peeks: [[5.2, -12, 6], [-12.6, -2, 4]],
      steps: [
        { k: 'order', ids: ['b1', 'b2', 'b3', 'b4'], seq: ['b3', 'b1', 'b4', 'b2'], who: 1, no: 'La sonnette ne répond qu’à l’oreille de {1}.', obj: 'Appeler les enfants dans l’ordre des portraits', hint: ['Dans le parloir (à gauche du hall), des chiffres pâles brillent au-dessus de quatre portraits. Tu es seul·e à les voir : dicte l’ordre.', 'Dans la loge (à droite du hall), quatre cordons portent des prénoms. {0} peut lire leur ordre dans le parloir.'], end: [N('Quatre sonnettes répondent, très loin au-dessus de vous. Puis des pas. Des petits pas.')] },
        { k: 'calm', obj: 'Quelqu’un approche. Touchez la créature pour l’apaiser', tip: 1, spawn: [{ k: 'petit', n: 'Lucie', p: [4, -11.6], t: 'Pas en haut. S’il vous plaît, pas en haut.', v: 'a1_lucie' }] },
        { k: 'winch', hold: 'winch', gate: 'grille', latch: 'cale', obj: 'Lever la grille du vestiaire : l’un tient la manivelle, l’autre passe', spawnAt: [{ k: 'suie', p: [2.4, -20.6] }, { k: 'suie', p: [5.4, -18.2] }], hint: ['La manivelle est au fond du hall, à droite. Tant que l’un la tient, la grille reste ouverte. Derrière, un levier bloque le contrepoids.', 'La manivelle est au fond du hall, à droite. Tant que l’un la tient, la grille reste ouverte. Derrière, un levier bloque le contrepoids.'], open: ['door'] },
        { k: 'exit', p: [3.9, -21], r: 1.8, obj: 'Passer la porte du vestiaire, ensemble' },
      ],
    },
    {
      id: 'a1-3', title: 'La chanson d’Auguste', amb: 'maison', start: [[-.7, -1.2, 0], [.7, -1.2, 0]], fog: [.02, 0x0b0e14], env: .8,
      build(B) {
        B.sun = { d: [.66, -.52, -.22], c: MOON.map(v => v * 2.4), soft: .025 };
        for (const z of [-3, -6, -9]) B.open(-6.5, z, 1.4, 3, { y: .7, k: 'win', i: .5, c: MOON, dir: 'z', curt: 'velours', ch: .4 }); B.open(6.5, -6, 2.6, 2.7, { dir: 'z' }); B.open(6.7, -6, 2.6, 2.7, { dir: 'z' }); B.open(0, 0, 1.2, 2.2); B.open(0, -12, 1.4, 2.3);
        B.room(-6.5, -12, 6.5, 0, { h: 4.6, floor: 'parquet', wall: 'papier2', ceil: 'platre', wains: 1.1, nm: 'Salle de musique' });
        B.room(6.7, -9, 12, -3, { h: 3.2, floor: 'parquet', wall: 'papier', ceil: 'platre', wains: 1, nm: 'Cabinet' });
        B.at(-2.6, 0, -9.6, .35, () => { X.piano(B); X.stick(B, -.6, 1.26, -.05, .12); X.stick(B, .62, 1.26, -.05, .09); B.light(-.6, 1.5, .1, X.WARM, 1.6, .03); B.light(.62, 1.46, .1, X.WARM, 1.2, .03); }); B.at(-2.3, 0, -8.75, .35, () => X.bench(B, .8));
        B.at(0, 0, -5.4, 0, () => { X.rug(B, 4.4, 5.2); }); B.at(1.6, 0, -5.8, 0, () => X.chandelier(B, 3.1, 3, .6, 9, 4.6));
        for (const [x, z, a] of [[2.2, -3.2, .4], [3.4, -3.8, .1], [1.2, -3.6, -.2], [3.0, -2.0, .3], [4.6, -2.8, -.4]]) B.at(x, 0, z, a, () => X.chair(B)); B.at(4.7, 0, -4.4, 2, () => X.chair(B, 'bois', 1));
        for (const [x, z, a] of [[2.4, -4.6, 0], [.6, -4.4, .2]]) B.at(x, 0, z, a, () => { B.bar('fer', [0, 0, 0], [0, 1.1, 0], .012); for (let i = 0; i < 3; i++) B.bar('fer', [0, .12, 0], [Math.cos(i * 2.1) * .25, 0, Math.sin(i * 2.1) * .25], .008); B.at(0, 1.05, 0, 0, () => { B.box('fer', 0, 0, 0, .46, .32, .01); B.decal('partition', 0, .17, .012, 0, .4, .28); }, 1, -.35); });
        B.at(-5.6, 0, -10.8, .6, () => X.dust(B, 1.1, 1.9, .9)); B.at(5.5, 0, -10.9, -.5, () => X.dust(B, 1.5, 1.25, .8)); B.at(5.6, 0, -.9, 0, () => X.dust(B, .8, 1.5, .7));
        B.at(3.0, 0, -11.75, 0, () => X.shelf(B, 1.6, 2.4, .32)); for (const [x, ry] of [[-6.5, Math.PI / 2]]) B.at(x, 1.9, -10.6, ry, () => X.sconce(B, 1.3, 1)); B.at(6.5, 1.9, -2.6, -Math.PI / 2, () => X.sconce(B, 1.5, 1)); B.at(6.5, 1.9, -9.8, -Math.PI / 2, () => X.sconce(B, 1.4, 1));
        B.at(4.9, 0, -8.2, -Math.PI / 2, () => { X.table(B, 2.6, .5, .85); });
        // cabinet d'Orsel
        B.at(9.4, 0, -6, 0, () => { X.rug(B, 2.6, 2.6); B.lathe('bois', [[.3, 0], [.26, .05], [.08, .14], [.07, .8], [.24, .92], [.25, .96], [.001, .961]], 18); B.solid(0, 0, .55, .55); }); B.at(9.4, 0, -6, 0, () => B.light(0, 2.3, .3, X.GAS, 2.6, .1)); B.at(9.4, 0, -6, 0, () => X.bulb(B, 2.4, 3.2, .1));
        B.at(11.7, 0, -4.4, -Math.PI / 2, () => X.shelf(B, 1.6, 2.3, .3)); B.at(11.65, 0, -7.4, -Math.PI / 2, () => { X.table(B, 1.2, .6, .77); X.candle(B, .4, .77, 0, 1.3); }); B.at(9.4, 1.35, -9, 0, () => X.frame(B, 'enfant:Auguste', .8, 1.05));
      },
      objs: {
        m1: { k: 'metro', p: [4.9, .85, -7.2], ry: -1.57, t: 'Arrêter ce métronome', lab: 1 }, m2: { k: 'metro', p: [4.9, .85, -7.7], ry: -1.57, t: 'Arrêter ce métronome' }, m3: { k: 'metro', p: [4.9, .85, -8.2], ry: -1.57, t: 'Arrêter ce métronome' }, m4: { k: 'metro', p: [4.9, .85, -8.7], ry: -1.57, t: 'Arrêter ce métronome' }, m5: { k: 'metro', p: [4.9, .85, -9.2], ry: -1.57, t: 'Arrêter ce métronome' },
        piano: { k: 'spot', p: [-2.45, .95, -9.25], t: 'Jouer du piano', ui: 'keys', r: 2.2 }, box: { k: 'musicbox', p: [9.4, .97, -6], t: 'Écouter la boîte à musique', ui: 'tune' }, door: { k: 'door', p: [0, 0, -12.05], w: 1.4, h: 2.3 }, d0: { k: 'door', p: [0, 0, .06], w: 1.2, h: 2.2 },
      },
      docs: [{ p: [11.6, .79, -7.2], ry: -1.3, img: 'papier', t: 'Journal de Mme Orsel, mars 1986', b: 'Auguste s’est éteint cette nuit, à 3 h 07.\n\nLe docteur a noté l’heure sur le certificat, comme on note une course.\n\nMais si 3 h 08 ne vient pas, alors il n’est pas encore mort. C’est aussi simple que cela. Il suffit d’empêcher l’heure de passer.\n\nJ’ai fait monter un horloger.' }],
      peeks: [[11.2, -3.7, 4.5], [-5.2, -1.6, 4]],
      steps: [
        { k: 'choose', ids: ['m1', 'm2', 'm3', 'm4', 'm5'], rounds: [[[0, 2, 3], [1, 3, 4], 3], [[1, 2, 4], [0, 1, 3], 1], [[0, 3, 4], [1, 2, 4], 4]], obj: 'Faire taire le bon métronome, trois fois de suite', hint: ['Des croix pâles marquent certains métronomes. {1} en entend battre d’autres. Le bon a les deux : la croix et le battement.', 'Tu vois vibrer certains métronomes. {0} voit une croix sur d’autres. Le bon a les deux : la croix et le battement.'], end: [N('Le silence retombe. Dans la pièce voisine, une boîte à musique se remonte toute seule.')] },
        { k: 'melody', src: 'box', keys: 'piano', see: [0, 1], obj: 'Rejouer au piano la chanson de la boîte à musique', spawn: [{ k: 'suie', p: [5.6, -1.8], after: 14 }, { k: 'suie', p: [-5.6, -4.4], after: 26 }], hint: ['Des signes pâles sont tracés sur les touches du piano. {1} connaît leur ordre, dans le cabinet.', 'La boîte à musique, dans le cabinet, fait vibrer cinq signes. {0} les voit sur le piano : dicte-les dans l’ordre.'], end: [N('La chanson va jusqu’au bout, pour la première fois depuis très longtemps.')] },
        { k: 'calm', obj: 'Deux silhouettes écoutaient', spawn: [{ k: 'petit', n: 'Bastien', p: [-5.6, -2], t: 'Elle compte les lits, la nuit. Elle dit qu’il en manque deux.', v: 'a1_bastien' }, { k: 'petit', n: 'Rémi', p: [5.6, -10], t: 'C’était sa chanson, à Auguste. Elle pleure quand on la joue.', v: 'a1_remi' }] },
        { k: 'take', o: 'box', item: 'La boîte à musique d’Auguste', t: 'Prendre la boîte à musique', obj: 'Emporter la boîte à musique', open: ['door'] },
        { k: 'exit', p: [0, -11], r: 1.8, obj: 'Monter au dortoir, ensemble' },
      ],
    },
    {
      id: 'a1-4', title: 'Onze lits', amb: 'maison', start: [[-.7, -1.2, 0], [.7, -1.2, 0]], fog: [.02, 0x0a0f18], env: .8,
      build(B) {
        B.sun = { d: [.58, -.60, -.16], c: MOON.map(v => v * 2.6), soft: .025 };
        for (let i = 0; i < 5; i++) B.open(-4.6, -3.2 - i * 3.6, 1.1, 2.2, { y: 1, k: 'win', i: .5, c: MOON, dir: 'z', curt: i % 2 ? 0 : 'lin', ch: .3 }); B.open(0, 0, 1.4, 2.3); B.open(2.6, -21, 1.2, 2.1);
        B.room(-4.6, -21, 4.6, 0, { h: 3.7, floor: 'planches', wall: 'enduit', ceil: 'platre', wains: 1.2, flat: 1, wm: 'bois', nm: 'Dortoir' });
        const nm = ['Lucie', 'Bastien', 'Margot', 'Rémi', 'Agathe', 'Simon', 'Céline', 'Mathieu', 'Jeanne', 'Camille', 'Sacha'];
        for (let i = 0; i < 11; i++) { const l = i < 6, z = -2.6 - (l ? i : i - 6) * 3.3; B.at(l ? 3.55 : -3.55, 0, z + (l ? 0 : -.2), l ? -Math.PI / 2 : Math.PI / 2, () => { X.bed(B, { tint: i > 8 ? [.95, .92, .85] : [.72, .74, .8] }); if (i < 9) B.decal('laiton:' + nm[i], 0, .86, -.905, 0, .3, .08); }); if (i % 2 === 0) B.at(l ? 4.3 : -4.3, 0, z - 1.65, l ? -Math.PI / 2 : Math.PI / 2, () => { X.nightstand(B); if (i % 4 === 0) X.candle(B, 0, .64, 0, 1.4); }); }
        B.at(0, 0, -5, 0, () => X.bulb(B, 2.7, 3.7, 1.6)); B.at(0, 0, -16.4, 0, () => X.bulb(B, 2.7, 3.7, 1.8)); B.at(0, 0, -10.6, 0, () => X.trunk(B, 1.3, .6, .62)); B.at(-2.2, 0, -20.6, 0, () => X.radiator(B, 1.4)); B.at(.6, 0, -20.7, 0, () => X.shelf(B, 1.1, 2, .3, 'boxes'));
        B.at(-1.4, 0, -.6, Math.PI, () => X.dust(B, .7, 1.1, .5)); B.decal('dessin', 4.58, 1.7, -4.3, -Math.PI / 2, .5, .36); B.decal('dessin', 4.58, 1.8, -10.9, -Math.PI / 2, .42, .3);
        B.room(2, -24, 3.4, -21.1, { h: 2.5, floor: 'pierre', wall: 'pierre', ceil: 'pierre', bare: 1, no: 's', nm: 'Passage' }); 
      },
      objs: {
        s1: { k: 'mark', see: 0, s: 'lune', p: [4.55, 2.15, -5.9], ry: -1.5708, big: 1 }, s2: { k: 'mark', see: 0, s: 'vague', p: [4.55, 2.15, -12.5], ry: -1.5708, big: 1 }, s3: { k: 'mark', see: 0, s: 'oiseau', p: [-4.55, 2.15, -6.1 + .03], ry: 1.5708, big: 1 }, s4: { k: 'mark', see: 0, s: 'arbre', p: [-4.55, 2.15, -9.4], ry: 1.5708, big: 1 },
        t1: { k: 'toy', m: 'ours', p: [-.45, .62, -10.6], t: 'Prendre l’ours', say: 'La lune veille au-dessus de mon lit.', v: 'a1_ours' }, t2: { k: 'toy', m: 'bateau', p: [-.12, .62, -10.6], t: 'Prendre le bateau', say: 'J’entends la mer contre le mur.', v: 'a1_bateau' }, t3: { k: 'toy', m: 'toupie', p: [.18, .62, -10.6], t: 'Prendre la toupie', say: 'Quelque chose vole, là où je dors.', v: 'a1_toupie' }, t4: { k: 'toy', m: 'soldat', p: [.46, .62, -10.6], t: 'Prendre le soldat', say: 'Mon lit est planté sous les branches.', v: 'a1_soldat' },
        p1: { k: 'place', p: [3.3, .56, -5.9], t: 'Poser sur ce lit' }, p2: { k: 'place', p: [3.3, .56, -12.5], t: 'Poser sur ce lit' }, p3: { k: 'place', p: [-3.3, .56, -6.1], t: 'Poser sur ce lit' }, p4: { k: 'place', p: [-3.3, .56, -9.4], t: 'Poser sur ce lit' },
        c1: { k: 'nameplate', p: [-4.44, .92, -12.7], ry: 1.5708, n: 0, t: 'Se souvenir', hold: 1, who: 0, r: 2.6 }, c2: { k: 'nameplate', p: [-4.44, .92, -16.0], ry: 1.5708, n: 1, t: 'Se souvenir', hold: 1, who: 1, r: 2.6 },
        arm: { k: 'slide', p: [2.6, 0, -20.7], w: 1.3, h: 2.15, col: [1.4, .6], m: 'wardrobe' }, d0: { k: 'door', p: [0, 0, .06], w: 1.4, h: 2.3 },
      },
      docs: [{ p: [.6, .83, -20.55], ry: 0, img: 'papier', t: 'Carnet de nuit de Mme Orsel', b: 'Il faut onze souffles pour tenir l’aiguille.\nUn par heure que l’on retient. Onze enfants, onze masques. La douzième heure, c’est Auguste.\n\nCette nuit, deux lits étaient vides. Ils se sont réveillés et ils ont couru.\n\nNeuf, c’est trop peu. L’aiguille tremble. Un jour elle avancera.\nIl faudra bien qu’ils reviennent.' }],
      peeks: [[-4, -19.6, 5], [3.9, -8.2, 3.4]],
      steps: [
        { k: 'match', items: { t1: 'p1', t2: 'p2', t3: 'p3', t4: 'p4' }, obj: 'Rendre les quatre jouets à leurs lits', hint: ['Au-dessus de quatre lits, un dessin pâle que tu es seul·e à voir. {1} entend ce que disent les jouets.', 'Prends un jouet dans la malle : il te murmure où il dort. {0} voit des dessins au-dessus des lits.'], end: [N('Quatre couvertures se creusent, comme si quelqu’un venait de s’y allonger.')] },
        { k: 'calm', obj: 'Ils sont trois', spawn: [{ k: 'petit', n: 'Margot', p: [-1.6, -19.8], t: 'Vous avez grandi.', v: 'a1_margot' }, { k: 'petit', n: 'Simon', p: [3.2, -18.6], t: 'On a gardé vos lits.', v: 'a1_simon' }, { k: 'petit', n: 'Agathe', p: [0, -2.2], t: 'Tu parlais en dormant, Sacha.', v: 'a1_agathe' }] },
        { k: 'duo', a: 'c1', b: 'c2', time: 2.4, obj: 'Deux lits sont restés faits. Asseyez-vous chacun devant le vôtre', hint: ['Au fond du dortoir, côté fenêtres, une plaque porte ton prénom.', 'Au fond du dortoir, côté fenêtres, une plaque porte ton prénom.'], flash: 1, open: ['arm'], end: [N('Vous aviez sept ans. Vous vous teniez la main. Derrière vous, neuf enfants dormaient sous leurs masques.'), N('« On reviendra. On vous le promet. »'), N('Qui passe la grille oublie. C’était le prix. Vous l’avez payé tous les deux.')] },
        { k: 'exit', p: [2.6, -22], r: 1.7, obj: 'Prendre le passage derrière l’armoire' },
      ],
    },
    {
      id: 'a1-5', title: 'La onzième heure', amb: 'horloge', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.018, 0x0c0b0c], env: .9,
      build(B) {
        B.open(0, -6, 1.6, 2.5); B.open(0, -6.2, 1.6, 2.5); B.sun = { d: [-.1, -.5, .86], c: [1.5, 1.25, .8], soft: .02 };
        B.room(-3.6, -6, 3.6, 0, { h: 3, floor: 'parquet', wall: 'papier', ceil: 'platre', wains: 1.1, nm: 'Bureau d’Orsel' });
        B.open(0, -21.2, 6, 6, { y: 2.2, k: 'win', i: 1.1, c: [1, .78, .45], nx: 6, ny: 6, fm: 'fer', nof: 1 });
        B.room(-7.5, -21.2, 7.5, -6.2, { h: 9.5, floor: 'planches', wall: 'pierre', ceil: 'planches', bare: 1, t: .3, nm: 'Chambre de l’horloge' });
        for (const z of [-9, -13, -17]) B.box('bois', 0, 8.6, z, 15, .34, .34); for (const x of [-5, 5]) B.box('bois', x, 0, -20.4, .36, 9, .36, { c: 1 });
        // bureau
        B.at(-2.4, 0, -3.6, Math.PI / 2, () => { X.table(B, 1.8, .85, .78); B.at(0, .78, 0, 0, () => X.papers(B, 1.4, .6, 12)); X.candle(B, .7, .78, -.2, 1.9); X.candle(B, -.75, .78, -.2, 1.0); }); B.at(-3.2, 0, -3.6, Math.PI / 2, () => X.chair(B)); B.at(3.35, 0, -4.4, -Math.PI / 2, () => X.shelf(B, 1.8, 2.4, .32)); B.at(0, 0, -3, 0, () => X.rug(B, 2.4, 3)); B.at(2.9, 0, -1, 0, () => X.dust(B, .9, 1.4, .8)); B.at(-3.6, 1.35, -1.3, Math.PI / 2, () => X.frame(B, 'enfant:Auguste', .55, .74));
        B.box('fer', 3.2, 0, -2.6, .6, .95, .6, { c: 1 }); 
        // onze chaises
        for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * .5 + Math.PI, x = Math.cos(a) * 3.9, z = -12.6 - Math.sin(a) * 3.9; B.at(x, 0, z, Math.atan2(-x, -(z + 12.6)), () => { X.chair(B); if (i < 9) B.decal('masque', 0, .56, .02, 0, .2, .26, { alpha: 1, flat: 1 }); }); }
        B.at(0, 0, -12.6, 0, () => { B.lathe('laiton', [[2.2, .0], [2.2, .02], [2.05, .02], [2.05, 0]], 40); B.lathe('laiton', [[1.2, .0], [1.2, .015], [1.12, .015], [1.12, 0]], 32); });
        // rouages
        B.at(-5.2, 3.2, -20.2, 0, () => X.gear(B, 1.5, 24, .14)); B.at(-3.3, 5.1, -20.3, 0, () => X.gear(B, .9, 16, .12, 'fer')); B.at(5.3, 4.2, -20.2, 0, () => X.gear(B, 1.7, 26, .14)); B.at(3.4, 2.2, -20.3, 0, () => X.gear(B, .8, 14, .12, 'fer')); B.at(5.9, 1.4, -20.1, 0, () => X.gear(B, 1, 16, .12, 'fer'));
        for (const e of [-1, 1]) { B.at(e * 6.7, 0, -13, 0, () => { B.box('fer', 0, 0, 0, .7, .9, 1.1, { c: 1 }); B.at(-e * .1, 1.0, 0, Math.PI / 2, () => X.gear(B, .42, 14, .08)); }); B.bar('fer', [e * 6.7, .9, -13], [e * 6.7, 8.6, -13], .03); }
        for (const [x, z] of [[-7, -8.5], [7, -8.5], [-7, -18], [7, -18]]) B.at(x, 0, z, 0, () => { B.lathe('fer', [[.2, 0], [.05, .06], [.03, 1.3], [.12, 1.36]], 10); X.candle(B, 0, 1.36, 0, 2.2); B.solid(0, 0, .3, .3); });
        B.at(-6.4, 0, -7.4, 0, () => X.crate(B, .8)); B.at(-5.6, 0, -7.0, .3, () => X.crate(B, .5)); B.at(6.3, 0, -7.3, 0, () => X.barrel(B));
      },
      objs: {
        safe: { k: 'safe', p: [2.89, .55, -2.6], ry: -1.5708, t: 'Tourner le cadran du coffre', ui: 'dial', r: 2 }, 
        door: { k: 'door2', p: [0, 0, -6.1], w: 1.6, h: 2.5 }, d0: { k: 'mark', see: 9, s: '', p: [0, -5, 0], ry: 0 },
        cL: { k: 'crank', p: [-6.3, 1.0, -13], ry: Math.PI / 2, t: 'Remonter l’horloge', hold: 1 }, cR: { k: 'crank', p: [6.3, 1.0, -13], ry: -Math.PI / 2, t: 'Remonter l’horloge', hold: 1 },
        ped: { k: 'pedestal', p: [0, 0, -17.6], t: 'Poser la boîte à musique', col: [.6, .6] }, pend: { k: 'pendulum', p: [0, 8.4, -19.6], L: 4.6 },
        chA: { k: 'biglever', p: [-2.6, 0, -19], t: 'Laisser passer l’heure', col: [.5, .5] }, chB: { k: 'biglever', p: [2.6, 0, -19], t: 'Rester et veiller sur eux', col: [.5, .5] },
      },
      docs: [{ p: [-2.3, .8, -3.3], ry: 1.4, img: 'cahier', t: 'Des brouillons de votre lettre', b: '« Vous aviez promis de revenir nous cherché »\n« Vous aviez promis de revenir nous chercher »\n« Vous aviez promis… »\n\nDes dizaines de pages. La même phrase, la même écriture d’enfant, de plus en plus réussie.\n\nEn bas de la dernière, d’une main d’adulte :\n« Assez ressemblant. Les envoyer à tous les deux. »' }],
      steps: [
        { k: 'dial', o: 'safe', code: [7, 3, 11], turn: 0, obj: 'Ouvrir le coffre de Mme Orsel', hint: ['Le cadran du coffre ne répond qu’à ta lumière. Tourne lentement, {1} t’arrête quand ça vibre.', 'Tiens-toi près du coffre pendant que {0} tourne : tu vois le cadran vibrer sur le bon chiffre.'], open: ['door'], end: [N('Une clé, et neuf fiches d’inscription. Neuf prénoms. Vous les connaissez presque tous.'), N('Sur le bureau, des brouillons. La lettre que vous avez reçue n’a pas été écrite par un enfant.')] },
        { k: 'calm', obj: 'Ils vous barrent la route', spawn: [{ k: 'petit', n: 'Céline', p: [-3, -9], t: 'On ne voulait pas vous faire peur. On voulait vous retenir.', v: 'a1_celine' }, { k: 'petit', n: 'Mathieu', p: [3, -9], t: 'La lettre, c’est pas nous.', v: 'a1_mathieu' }, { k: 'petit', n: 'Jeanne', p: [0, -10], t: 'Redescendez. Elle est juste derrière.', v: 'a1_jeanne' }] },
        { k: 'goto', p: [0, -12.6], r: 2.0, obj: 'Avancer jusqu’au cercle des chaises', end: [L('Mme Orsel', 'Vous voilà enfin. Deux lits vides, pendant toutes ces années. Asseyez-vous.', 'a1_orsel1')], boss: [0, -18.4] },
        { k: 'call', names: ['Lucie', 'Bastien', 'Rémi', 'Margot', 'Simon', 'Agathe', 'Céline', 'Mathieu', 'Jeanne'], bind: 1, obj: 'Vous êtes pris tous les deux. Personne ne peut venir. Sauf eux : appelez-les', start: [L('Mme Orsel', 'Onze souffles. L’aiguille ne tremblera plus.', 'a1_orsel2')], end: [N('Neuf petites mains défont les liens. Vous ne les aviez pas fait disparaître. Vous les aviez réveillés.')] },
        { k: 'wind', a: 'cL', b: 'cR', time: 16, waves: [{ k: 'suie', p: [-6, -7.4] }, { k: 'suie', p: [6, -7.6] }, { k: 'suie', p: [0, -19] }, { k: 'suie', p: [-6.6, -17] }, { k: 'suie', p: [6.6, -16] }], obj: 'Remonter l’horloge : tournez les deux manivelles', start: [L('Mme Orsel', 'Ne touchez pas à l’heure. Il est encore là. Tant qu’il est 3 h 07, il est encore là.', 'a1_orsel3')], hint: ['Une manivelle de chaque côté de la salle. Elles n’avancent que si vous tournez ensemble. Lâchez pour vous défendre : rien n’est perdu.', 'Une manivelle de chaque côté de la salle. Elles n’avancent que si vous tournez ensemble. Lâchez pour vous défendre : rien n’est perdu.'] },
        { k: 'use', o: 'ped', obj: 'Poser la boîte à musique d’Auguste devant elle', tune: 1, end: [L('Mme Orsel', 'Auguste… quelle heure est-il, mon ange ?', 'a1_orsel4'), L('Une voix d’enfant', 'Il est tard, maman. Laisse-les rentrer.', 'a1_auguste')], bossEnd: 1 },
        { k: 'choice', a: 'chA', b: 'chB', obj: 'Décider ensemble : tenez le même levier, en même temps', start: [N('Si l’heure passe, les portes s’ouvrent pour tous. Et en passant la grille, vous oublierez.'), N('Si vous restez, vous vous souviendrez de chacun d’eux. Pour toujours, à 3 h 07.')] },
      ],
      endings: {
        a: { t: '3 h 08', view: 'aube', b: ['L’aiguille avance d’un cran. Ce n’est presque rien, un petit bruit sec.', 'Neuf enfants descendent l’allée en courant. Aucun ne se retourne.', 'Vous vous réveillez chacun dans votre voiture, au bord de la départementale. Vous échangez un signe poli, comme deux inconnus.', 'Dans votre poche, il y a un carnet. Neuf prénoms, écrits de votre main.', 'Et en bas de la page : « Ils sont sortis. On avait promis. »'] },
        b: { t: 'Onze lits, onze enfants', view: 'nuit', b: ['Vous lâchez le levier. L’aiguille s’arrête. Il fait bon, tout à coup.', 'Vous redescendez au dortoir. Neuf enfants vous attendent, assis sur leurs lits, sans leurs masques.', 'Vous leur apprenez des chansons. Ils vous apprennent à compter les étoiles depuis la troisième fenêtre.', 'Sur la départementale, deux voitures vides ont encore leurs phares allumés.', 'Il est 3 h 07. Personne n’a peur.'] },
      },
    },
  ],
};
