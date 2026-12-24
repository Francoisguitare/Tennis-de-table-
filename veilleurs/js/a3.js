/* Aventure 3 — La Dernière Lumière */
import { X } from './props.js';
const { PI } = Math, SEA = [.36, .50, .62];
const L = (w, t, v) => ({ w, t, v }), N = t => ({ t });
const rocks = (B, n, f) => { for (let i = 0; i < n; i++) { const [x, z, r, h] = f(i); B.at(x, 0, z, B.r() * 6, () => X.rock(B, r, h)); } };
export default {
  id: 'a3', title: 'La Dernière Lumière', place: 'Phare de l’Enfer-Bas', year: '21 décembre', skin: 'noye', boss: 'gardien', tune: [4, 1, 0, 2, 3],
  pitch: 'La relève d’un phare en pleine tempête. Un mot dit de l’allumer, un autre supplie de n’en rien faire.',
  names: ['Lou', 'Morgan'],
  intro: ['Le phare de l’Enfer-Bas s’est éteint il y a trois nuits. Son gardien, Le Guen, ne répond plus à la radio.', 'On vous envoie faire la relève. Un canot, deux cirés, quinze jours de vivres.', 'À la capitainerie, on vous a remis deux billets, retrouvés dans la même bouteille.', 'Le premier dit : « Rallumez. Par pitié, rallumez. » C’est une écriture d’enfant.', 'Le second dit : « Surtout, ne rallumez pas. Ils viendraient. »'],
  acts: [
    {
      id: 'a3-1', title: 'La cale', amb: 'tempete', start: [[-.9, 2.4, 0], [.9, 2.4, 0]], fog: [.026, 0x0b161c], bg: 0x0c181f, rain: 1, exp: 1.1, pas: 'pierre', dust: [.6, .7, .8],
      build(B) {
        B.sun = { d: [.4, -.7, -.3], c: [.16, .23, .30], soft: .06 }; B.sky = [.020, .032, .040];
        B.waters = [{ x0: -40, z0: -26, x1: 40, z1: 20, y: -.28, c: 0x07161a, o: .94 }];
        B.floor('dalles', -2.4, -5, 2.4, 6); B.floor('dalles', -26, -48, 26, -21.4); B.bnd(-14, -48, 14, 7); for (const s of [-1, 1]) { B.box('pierre', s * 2.55, -.6, .5, .3, .68, 11); } B.box('pierre', 0, -.6, 6.1, 5.4, .68, .3); B.box('pierre', 0, -.6, -5.1, 5.4, .59, .3);
        B.solid(-2.75, .5, .35, 11.4); B.solid(2.75, .5, .35, 11.4); B.solid(0, 6.2, 6, .4);
        // passe : dalles posées sur l'eau
        for (let r = 0; r < 10; r++) for (let c = 0; c < 5; c++) { const x = -3 + (c + .5) * 1.2, z = -20.6 + (r + .5) * 1.55; B.at(x + (B.r() - .5) * .08, 0, z + (B.r() - .5) * .08, (B.r() - .5) * .12, () => B.box('pierre', 0, -.3, 0, 1.06, .3 + B.r() * .02, 1.38, { bv: .05 })); } B.solid(-3.25, -12.8, .4, 16.6); B.solid(3.25, -12.8, .4, 16.6); B.solid(-3, -5, 1.2, .5); B.solid(3, -5, 1.2, .5);
        rocks(B, 46, i => { const s = i % 2 ? 1 : -1; return [s * (4.6 + B.r() * 12), 3 - i * .62, .7 + B.r() * 1.5, .5 + B.r() * 1.5]; });
        // canot, bollards, cordages
        B.at(-4.2, -.25, 1.6, .2, () => X.boat(B, 3.6)); B.at(1.7, 0, 3.6, 0, () => X.rope(B, .34)); B.at(-1.8, 0, -3.2, 0, () => X.rope(B, .28)); B.at(1.75, 0, -2.4, .4, () => X.crate(B, .6)); B.at(1.6, 0, 4.7, 0, () => X.barrel(B)); for (const [x, z] of [[-1.95, 1.2], [1.95, .4]]) B.at(x, 0, z, 0, () => { B.lathe('fer', [[.14, 0], [.1, .08], [.09, .36], [.17, .42], [.15, .52], [.001, .54]], 14); }); B.at(-2.05, 0, 4.4, 0, () => X.lamppost(B, 1, 3.4));
        for (let i = 0; i < 8; i++) for (const s of [-1, 1]) if (i < 7) B.at(s * (3.6 + i * .9), 0, -22 - i * .7, B.r() * 6, () => X.rock(B, .9 + B.r() * .7, .8 + B.r() * 1.2)); B.solid(-8, -22.3, 9.6, 1); B.solid(8, -22.3, 9.6, 1); B.solid(-11.5, -34, 1, 26); B.solid(11.5, -34, 1, 26);
        B.quad('gravier', [-1.4, .012, -21.4], [2.8, 0, 0], [0, 0, -14.5]); for (const s of [-1, 1]) B.at(s * 2.1, 0, -30, PI / 2, () => X.fence(B, 9, 1));
        rocks(B, 22, i => { const s = i % 2 ? 1 : -1; return [s * (4.4 + B.r() * 6.5), -24 - i * .6, .4 + B.r() * .8, .3 + B.r() * .7]; });
        // maison et tour
        const w = { c: [1, .6, .28], fm: 'bois' }; B.open(0, -36, 1.3, 2.35, { fm: 'pierre', jm: 'pierre' }); for (const x of [-4, 4]) B.open(x, -36, 1.1, 1.3, { y: 1.1, k: 'win', i: x < 0 ? .7 : .0, c: x < 0 ? w.c : [.15, .2, .25], fm: 'pierre' }); B.wall([-6.4, -36], [6.4, -36], 3.6, .3, { wall: 'pierre', bare: 1 }); B.quad('ardoise', [-6.9, 3.6, -35.4], [13.8, 0, 0], [0, 2.6, -2.8]); for (const e of [-1, 1]) B.at(e * 5.2, 4.6, -37.6, 0, () => B.box('pierre', 0, 0, 0, .8, 2.4, .7));
        B.at(8.4, 0, -40.5, 0, () => { B.lathe('pierre', [[3.4, 0], [3.0, 3], [2.4, 12], [2.1, 17], [2.7, 17.6], [2.7, 18.2]], 28); B.lathe('fer', [[1.5, 18.2], [1.5, 21], [1.75, 21.1], [.8, 22.4], [.05, 23]], 18); }); B.quad('damier', [-.7, .02, -35.8], [1.4, 0, 0], [0, 0, -1.6]); for (const e of [-1, 1]) B.at(e * 1.3, 0, -35.5, 0, () => { B.box('pierre', 0, 0, 0, .5, 1.1, .5); B.solid(0, 0, .5, .5); }); B.at(3, 0, -35.2, 0, () => X.barrel(B)); B.at(-2.6, 1.4, -35.82, 0, () => X.net(B, 1.6, 1.3));
      },
      objs: {
        h1: { k: 'handle', p: [-1.95, .75, 1.2], ry: 0, t: 'Haler l’amarre', hold: 1 }, h2: { k: 'handle', p: [1.95, .75, .4], ry: 0, t: 'Haler l’amarre', hold: 1 },
        bouee: { k: 'lever', p: [1.2, 1.05, -22.2], ry: 0, t: 'Abaisser la passerelle' },
        lan: { k: 'lantern', p: [-1.3, 1.1, -35.5], pw: 0, t: 'Fanal éteint' }, bell: { k: 'bell', p: [1.3, 1.1, -35.5], pw: 1, t: 'Cloche de brume' }, door: { k: 'door', p: [0, 0, -36.05], w: 1.3, h: 2.35 },
        planche: { k: 'prop', p: [0, 0, -12.8], dy: -3, draw: B => { for (const e of [-1, 0, 1]) B.box('planches', e * .42, .02, 0, .39, .06, 16.4, { bv: .01 }); for (let i = 0; i < 9; i++) B.box('planches', 0, .0, -7.6 + i * 1.9, 1.4, .04, .16); }, anim: (b, v) => { b.visible = v > 0; } },
      },
      docs: [{ p: [1.75, .62, -2.4], ry: .3, img: 'papier', t: 'Billet cloué à la caisse', b: 'La passe est mauvaise. Une dalle sur deux bascule.\n\nLes petits l’ont marquée à la craie d’eau. On ne la voit que si l’on sait regarder.\n\nLe Guen' }],
      peeks: [[-6.4, -26, 8], [5.6, -31, 6]],
      steps: [
        { k: 'duo', a: 'h1', b: 'h2', time: 1.8, obj: 'Amarrer le canot : tirez chacun sur une amarre, en même temps', end: [N('Le moteur tousse et meurt. Vous ne repartirez pas cette nuit.')] },
        { k: 'walk', see: 0, sym: 'main', y: .03, grid: [-3, -20.6, 1.2, 1.55, 5, 10], path: ['.#...', '.##..', '..#..', '..##.', '...#.', '..##.', '.##..', '.#...', '.##..', '..#..'], back: [0, -4.2], latch: 'bouee', set: 'planche', fall: 'La dalle bascule. L’eau est glacée, mais quelque chose de petit vous pousse vers le bord.', obj: 'Traverser la passe : l’un voit les dalles sûres, l’autre marche', hint: ['De petites mains pâles marquent les dalles solides. Guide {1} : à gauche, à droite, tout droit. Vous pouvez aussi passer ensemble, toi devant.', 'Avance seulement où {0} te dit de poser le pied. De l’autre côté, un levier abaisse une passerelle.'], end: [N('Des mains d’enfants, sur chaque pierre sûre. Certaines sont toutes fraîches.')] },
        { k: 'powers', ids: ['lan', 'bell'], obj: 'Rallumer le fanal et réveiller la cloche de brume, à la porte', open: ['door'], hint: ['Le fanal éteint est à gauche de la porte : vise-le et utilise ton pouvoir.', 'La cloche muette est à droite de la porte : vise-la et utilise ton pouvoir.'], end: [N('La cloche sonne. En contrebas, dans le noir, une autre cloche répond.')] },
        { k: 'exit', p: [0, -35.1], r: 1.7, obj: 'Entrer dans la maison des gardiens, ensemble' },
      ],
    },
    {
      id: 'a3-2', title: 'La maison des gardiens', amb: 'maisonmer', start: [[-.6, -1.2, 0], [.6, -1.2, 0]], fog: [.02, 0x0b1113], exp: 1.05,
      build(B) {
        B.sun = { d: [.62, -.55, -.25], c: SEA.map(v => v * 1.5), soft: .04 };
        B.open(0, 0, 1.3, 2.35); B.open(-5.2, -4, 1.1, 1.3, { y: 1.1, k: 'win', i: .45, c: SEA, dir: 'z', curt: 'lin' }); B.open(5.2, -5, 1.2, 2.2, { dir: 'z' }); B.open(5.4, -5, 1.2, 2.2, { dir: 'z' }); B.open(0, -9, 1.6, 2.3); B.open(0, -9.2, 1.6, 2.3); B.open(8.5, -9, 1.2, 1.3, { y: 1.1, k: 'win', i: .4, c: SEA }); B.open(-3.4, -17, 1.2, 1.4, { y: 1.2, k: 'win', i: .4, c: SEA });
        B.room(-5.2, -9, 5.2, 0, { h: 2.9, floor: 'planches', wall: 'enduit', ceil: 'planches', bare: 1 });
        B.room(5.4, -9, 11.6, -1.5, { h: 2.7, floor: 'planches', wall: 'papier', ceil: 'platre', wains: .9 });
        B.room(-5, -17, 5, -9.2, { h: 3.2, floor: 'dalles', wall: 'pierre', ceil: 'planches', bare: 1 });
        for (const z of [-3, -6]) B.box('bois', 0, 2.68, z, 10.4, .22, .24); for (const z of [-11.8, -14.6]) B.box('bois', 0, 2.95, z, 10, .24, .26);
        // cuisine
        B.at(-4.5, 0, -7.6, PI / 2, () => X.stove(B)); B.at(-.6, 0, -4.6, 0, () => { X.table(B, 1.7, .95, .76); X.candle(B, .5, .76, -.2, 1.8); }); B.at(-.6, 0, -3.7, PI, () => X.chair(B)); B.at(-.6, 0, -5.5, 0, () => X.chair(B)); B.at(1.6, 0, -5.4, 1, () => X.chair(B, 'bois', 1)); B.at(-2.7, 0, -8.7, 0, () => X.shelf(B, 1.4, 2, .3, 'jars')); B.at(2.8, 0, -8.7, 0, () => X.shelf(B, 1.4, 2, .3, 'books')); B.at(4.8, 0, -1.2, -PI / 2, () => X.wardrobe(B, 1.2, 2, .5)); B.at(-4.4, 0, -1.3, PI / 2, () => X.bench(B, 1.4)); B.at(-3, 0, -5, 0, () => X.bulb(B, 2.1, 2.9, 1.8)); B.at(3.4, 0, -3, 0, () => X.rope(B, .3));
        B.decal('carte', 2.6, 1.6, -.02, PI, 1.1, .8);
        // chambre
        B.at(10.5, 0, -7.6, 0, () => X.bed(B, {})); B.at(9.4, 0, -8.6, 0, () => { X.nightstand(B); X.candle(B, 0, .64, 0, 1.6); }); B.at(6.2, 0, -8.6, 0, () => X.trunk(B, 1, .6, .55)); B.at(11.3, 0, -3, -PI / 2, () => { X.table(B, 1.3, .6, .76); X.candle(B, -.45, .76, 0, 1.3); }); B.at(10.6, 0, -3, PI / 2, () => X.chair(B)); B.at(8.4, 0, -5, 0, () => X.rug(B, 2, 2.6)); B.at(6.8, 1.5, -1.5, PI, () => X.frame(B, 'visage:7', .5, .66));
        // remise aux crochets
        B.at(0, 0, -13, 0, () => X.bulb(B, 2.35, 3.2, 2.6)); B.at(-4.4, 0, -10.4, 0, () => X.barrel(B)); B.at(-3.7, 0, -10.1, 0, () => X.barrel(B)); B.at(4.3, 0, -10.2, 0, () => X.crate(B, .8)); B.at(-4.97, 1.7, -13, PI / 2, () => X.net(B, 2.4, 1.8)); B.at(3.9, 0, -16.2, .4, () => X.rope(B, .36));
        for (let i = 0; i < 4; i++) B.at(4.96, 1.2, -11.7 - i * 1.3, -PI / 2, () => { B.box('bois', 0, .1, .02, .5, .1, .04); B.bar('fer', [0, .12, .05], [0, .06, .14], .01); B.bar('fer', [0, .06, .14], [0, .12, .18], .01); B.box('bois', 0, -.52, .16, .5, .04, .3); });
      },
      objs: {
        coffre: { k: 'safe', p: [6.2, .42, -8.31], ry: 0, t: 'Tourner la serrure du coffre de marin', ui: 'dial', r: 2.1 }, d2: { k: 'door', p: [0, 0, -9.1], w: 1.6, h: 2.3 }, d0: { k: 'door', p: [0, 0, .06], w: 1.3, h: 2.35 },
        t1: { k: 'toy', m: 'bateau', p: [-1.2, .77, -4.7], t: 'Prendre le petit bateau', say: 'J’étais dans la cale, avec les poissons d’argent.', v: 'a3_o1', mute: 'Ça goutte, ça murmure. Toi, tu n’entends que l’eau.' }, t2: { k: 'toy', m: 'gourde', p: [-.85, .77, -4.35], t: 'Prendre la gourde', say: 'On nous a dit : suivez la flamme, là-haut, c’est le port.', v: 'a3_o2', mute: 'Ça goutte, ça murmure. Toi, tu n’entends que l’eau.' }, t3: { k: 'toy', m: 'cloche', p: [-.45, .77, -4.75], t: 'Prendre la clochette', say: 'J’ai tenu bon à la chaîne, jusqu’au fond.', v: 'a3_o3', mute: 'Ça goutte, ça murmure. Toi, tu n’entends que l’eau.' }, t4: { k: 'toy', m: 'lampe', p: [-.1, .77, -4.35], t: 'Prendre la lampe', say: 'Le ciel était tout blanc, avec une seule corne.', v: 'a3_o4', mute: 'Ça goutte, ça murmure. Toi, tu n’entends que l’eau.' },
        p1: { k: 'place', p: [4.75, .78, -11.7], t: 'Rendre à ce crochet' }, p2: { k: 'place', p: [4.75, .78, -13.0], t: 'Rendre à ce crochet' }, p3: { k: 'place', p: [4.75, .78, -14.3], t: 'Rendre à ce crochet' }, p4: { k: 'place', p: [4.75, .78, -15.6], t: 'Rendre à ce crochet' },
        ...Object.fromEntries(['flamme', 'lune', 'poisson', 'ancre'].map((s, i) => ['s' + i, { k: 'mark', see: 0, s, p: [4.92, 1.85, -11.7 - i * 1.3], ry: -PI / 2, st: [0, 1] }])),
        trappe: { k: 'prop', p: [-1.2, 0, -14.6], dy: .3, t: 'Descendre', col: [1.5, 1.5], draw: B => { B.box('fer', 0, .0, 0, 1.5, .05, 1.5); B.box('planches', 0, .05, 0, 1.34, .05, 1.34); B.bar('fer', [-.2, .12, .5], [.2, .12, .5], .016); }, anim: (b, v) => { b.rotation.x = -v * 1.9; b.position.set(0, 0, v ? -.75 : 0); } },
        w1: { k: 'crank', p: [-4.86, 1.1, -14.6], ry: PI / 2, t: 'Tirer la chaîne de la trappe', hold: 1 }, w2: { k: 'crank', p: [-1.2, 1.1, -16.86], ry: 0, t: 'Tirer la chaîne de la trappe', hold: 1 },
      },
      docs: [
        { p: [-.55, .78, -4.6], ry: .2, img: 'cahier', t: 'Journal du phare, dernières pages', b: '18 déc. — Éteint à minuit. Ils se tiennent sur les rochers et ils regardent le feu mort.\n19 déc. — Éteint. Ils ont frappé à la porte. Des petites mains mouillées.\n20 déc. — Ils ne sont pas méchants. Ils demandent toujours la même chose. Je ne peux pas. Si je rallume, on verra ce que mon père a fait.', hand: 1 },
        { p: [11.25, .78, -2.7], ry: -1.3, img: 'journal', t: 'L’Écho du Ponant, 23 décembre 1911', b: 'NAUFRAGE DE L’ESPÉRANCE\n\nLe trois-mâts L’Espérance, qui conduisait des orphelins aux colonies, s’est brisé sur l’Enfer-Bas. Vingt-trois enfants et deux accompagnants ont péri.\n\nLe gardien, M. Le Guen père, jure que son feu brûlait. Des témoins parlent d’une autre lumière, plus à l’est, sur les récifs.' }],
      peeks: [[-4.2, -3, 4], [10.8, -2.2, 4]],
      steps: [
        { k: 'dial', o: 'coffre', code: [9, 2, 6], turn: 0, obj: 'Ouvrir le coffre de marin, dans la chambre à droite', hint: ['La serrure ne répond qu’à toi. Tourne lentement, {1} t’arrête quand ça vibre.', 'Tiens-toi près du coffre pendant que {0} tourne : tu vois la serrure vibrer sur le bon chiffre.'], open: ['d2'], end: [N('Une clé rouillée, et quatre objets trempés qui n’ont jamais séché, posés sur la table de la cuisine.')] },
        { k: 'match', items: { t1: 'p3', t2: 'p1', t3: 'p4', t4: 'p2' }, obj: 'Rendre chaque objet à son crochet, dans la remise', hint: ['Dans la remise, au fond, un signe pâle brille au-dessus de chaque crochet. {1} entend ce que racontent les objets.', 'Prends un objet sur la table de la cuisine : il murmure. {0} voit les signes au-dessus des crochets, dans la remise.'], end: [N('Quatre petites flaques se forment sous les crochets, et prennent la forme de pieds nus.')] },
        { k: 'calm', tip: 1, obj: 'Des enfants sont entrés par la remise. Touchez-les pour les apaiser', spawn: [{ k: 'petit', n: 'Yann', p: [-3.6, -15.8], t: 'On a froid. On voudrait juste voir où est la terre.', v: 'a3_yann' }, { k: 'petit', n: 'Corentine', p: [3, -16.2], t: 'Le monsieur a éteint. Son papa aussi avait éteint.', v: 'a3_corentine' }] },
        { k: 'duo', a: 'w1', b: 'w2', time: 2, obj: 'Ouvrir la trappe : tirez les deux chaînes ensemble', open: ['trappe'], end: [N('L’air qui monte sent le varech, et le vieux bois brûlé.')] },
        { k: 'exit', p: [-1.2, -13.4], r: 1.7, obj: 'Descendre dans la grotte, ensemble' },
      ],
    },
    {
      id: 'a3-3', title: 'La grotte des naufrageurs', amb: 'grotte', start: [[-.7, -1.5, 0], [.7, -1.5, 0]], fog: [.026, 0x081316], exp: 1.5, pas: 'pierre', eye: [0, -20],
      build(B) {
        B.waters = [{ x0: -9, z0: -16, x1: 9, z1: -3.4, y: -.22, c: 0x06181b, o: .92 }, { x0: -9, z0: -34, x1: -3.2, z1: -20, y: -.12, c: 0x06181b, o: .9 }];
        B.sun = { d: [.12, -.62, .55], c: [.9, 1.25, 1.35], soft: .03 };
        B.floor('roche', -8, -3.2, 8, 0); B.floor('roche', -8, -36, 8, -16); B.bnd(-9, -36, 9, 0);
        const wall = (x0, z0, x1, z1, h = 6) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.15); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; for (let k = 0; k < 4; k++) B.ball('roche', x + (B.r() - .5) * .9, k * h / 3.4 + (B.r() - .5) * .5, z + (B.r() - .5) * .9, 1.1 + B.r() * .6, 1.2 + B.r() * .5, 1.1 + B.r() * .6, 9, { nz: .12 }); } B.solid((x0 + x1) / 2, (z0 + z1) / 2, Math.max(1.8, Math.abs(x1 - x0) + 1.2), Math.max(1.8, Math.abs(z1 - z0) + 1.2), true); };
        wall(-9.2, 1, -9.2, -36.5); wall(9.2, 1, 9.2, -36.5); wall(-8, 1.2, 8, 1.2); wall(-8, -37, 8, -37);
        for (let i = 0; i < 9; i++) for (let j = 0; j < 20; j++) { if (Math.abs(i - 5) < 1.2 && Math.abs(j - 14) < 1.5) continue; B.ball('roche', -9 + i * 2.25 + B.r(), 6.1 + B.r() * .7, 1 - j * 1.95 + B.r(), 1.7, .8 + B.r() * .5, 1.5, 8, { nz: .12 }); } for (let i = 0; i < 26; i++) { const x = (B.r() - .5) * 16, z = -B.r() * 35; B.at(x, 6.0, z, 0, () => B.lathe('roche', [[.02, -1 - B.r() * 1.4], [.12, -.6], [.32, .2]], 7)); }
        for (let r = 0; r < 9; r++) for (let c = 0; c < 5; c++) { const x = -3 + (c + .5) * 1.2, z = -16 + (r + .5) * 1.4; B.at(x, 0, z, (B.r() - .5) * .25, () => B.box('roche', 0, -.3, 0, 1.04, .3 + B.r() * .02, 1.24, { bv: .09 })); } for (const s of [-1, 1]) { B.solid(s * 6.2, -9.6, 6, 12.8); } rocks(B, 16, i => { const s = i % 2 ? 1 : -1; return [s * (4.6 + B.r() * 3), -4 - i * .72, .6 + B.r() * .6, .4 + B.r() * .7]; });
        // épave et butin
        B.at(-5.8, -.1, -27, .25, () => { for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { const p = []; for (let k = 0; k <= 6; k++) { const a = k / 6; p.push([e * (.2 + 2.0 * Math.sin(a * 1.5)), a * a * 3.0, -4 + i]); } if ((i * 7 + e) % 5) B.tube('bois', p, .075, 6); } B.box('bois', 0, .0, 0, .3, .3, 9.4); for (let k = 0; k < 6; k++) { const a = .25 + k * .12; for (const e of [-1, 1]) if ((k + e) % 3) B.box('planches', e * (.25 + 2 * Math.sin(a * 1.5)), a * a * 3, -.8 + (k % 3) * .7, .05, .32, 5.2); } }); B.solid(-5.8, -27, 4.2, 9.4); B.at(-3.3, 1.2, -23.6, .6, () => B.decal('texte:L’ESPÉRANCE', 0, .4, .1, 0, 1.6, .28, { alpha: 1 }), 1);
        B.at(5.9, 0, -23, -.4, () => { X.crate(B, .8); B.at(.9, 0, .2, .3, () => X.crate(B, .6)); B.at(.2, .8, 0, .5, () => X.crate(B, .5)); }); B.at(6.8, 0, -26, 0, () => X.barrel(B)); B.at(6.2, 0, -26.7, 0, () => X.barrel(B)); B.at(3.6, 0, -19.4, .3, () => X.trunk(B, 1, .6, .55)); B.at(7.2, 0, -19.6, 0, () => X.rope(B, .4));
        B.at(4.6, 0, -31, .2, () => { X.table(B, 1.6, .8, .8, 'planches'); X.candle(B, .5, .8, 0, 2); }); for (let i = 0; i < 5; i++) B.at(2.6 + i * 1.05, 0, -35.2, 0, () => { B.bar('fer', [0, 0, 0], [0, 1.7, 0], .02); B.at(0, 1.42, .1, 0, () => { B.box('fer', 0, 0, 0, .2, .02, .2); B.T([.9, .5, .3], () => B.cyl('uni', 0, .02, 0, .06, .06, .16, 10)); B.box('fer', 0, .2, 0, .2, .03, .2); }); });
        for (const [x, y, z, c, i] of [[-2.6, 1.5, -1, X.WARM, 2.4], [6.6, 2, -21, X.WARM, 3], [-6, 1.0, -30, [.3, .9, .85], 5], [1, 1.5, -10, [.25, .7, .7], 3]]) B.light(x, y, z, c, i, .2, 11); B.at(-2.6, 0, -1, 0, () => { B.lathe('fer', [[.2, 0], [.03, .06], [.03, 1.3], [.1, 1.36]], 8); X.candle(B, 0, 1.36, 0, 1.6); }); B.at(6.6, 1.1, -21, 0, () => B.box('fer', 0, 0, 0, .04, .8, .04));
      },
      objs: {
        lev: { k: 'lever', p: [2.9, 1.05, -16.9], ry: 0, t: 'Tendre la chaîne' }, chaine: { k: 'prop', p: [0, 0, -9.7], dy: -3, draw: B => { for (const e of [-1, 0, 1]) B.box('planches', e * .4, .02, 0, .37, .06, 13.2, { bv: .01 }); for (let i = 0; i < 8; i++) B.box('planches', 0, 0, -6 + i * 1.7, 1.3, .04, .16); }, anim: (b, v) => { b.visible = v > 0; } }, pot: { k: 'prop', p: [2.9, 0, -16.98], dy: -3, draw: B => B.box('bois', 0, 0, -.06, .16, 1.0, .14) },
        ...Object.fromEntries([0, 1, 2, 3].map(i => ['b' + i, { k: 'pull', p: [.6 + i * 1.0, 1.9, -33.8], n: ['BABORD', 'TRIBORD', 'PROUE', 'POUPE'][i], t: 'Sonner « ' + ['Bâbord', 'Tribord', 'Proue', 'Poupe'][i] + ' »' }])), port: { k: 'prop', p: [2.1, 0, -33.95], dy: -5, draw: B => { for (const e of [-2.1, 2.1]) B.box('bois', e, 0, 0, .16, 2.5, .16); B.box('bois', 0, 2.42, 0, 4.6, .16, .2); } },
        mk0: { k: 'mark', see: 0, s: 'III', p: [-3.35, 1.0, -29.6], ry: PI / 2 + .25, st: [2, 2], big: 1 }, mk1: { k: 'mark', see: 0, s: 'I', p: [-3.9, 1.0, -31.8], ry: PI / 2, st: [9, 9] },
        n1: { k: 'nameplate', p: [4.2, .86, -30.9], ry: 0, n: 0, t: 'Lire la liste des passagers', hold: 1, who: 0, r: 2.4 }, n2: { k: 'nameplate', p: [4.9, .86, -30.9], ry: 0, n: 1, t: 'Lire la liste des passagers', hold: 1, who: 1, r: 2.4 },
        ech: { k: 'slide', p: [7.2, 0, -34.6], w: 1.7, h: 2.2, col: [1.8, .8], m: 'rock' },
      },
      docs: [
        { p: [4.55, .82, -31.2], ry: .1, img: 'papier', t: 'Lettre de Le Guen père', b: 'On accroche les fanaux sur le récif, on éteint le phare, et la mer fait le reste.\n\nLa cargaison payait l’hiver.\nJe ne savais pas qu’il y avait des petits à bord.\nJe ne savais pas.\nJe ne savais pas.', hand: 1 },
        { p: [3.6, .64, -19.4], ry: .3, img: 'cahier', t: 'Livre de bord de L’Espérance', b: 'Manœuvre de détresse, apprise aux enfants comme une comptine :\n\n« La proue d’abord, car elle voit.\nTribord ensuite, car c’est la main.\nLa poupe après, car elle pleure.\nBâbord enfin, car c’est le cœur. »' }],
      peeks: [[-3.4, -20, 7], [6.6, -29.6, 5]],
      steps: [
        { k: 'walk', see: 1, sym: 'vague', grid: [-3, -16, 1.2, 1.4, 5, 9], path: ['...#.', '..##.', '..#..', '.##..', '.#...', '.##..', '..##.', '...#.', '..##.'], back: [0, -2.3], latch: 'lev', set: 'chaine', fall: 'La pierre s’enfonce. Quelque chose vous repousse doucement vers la rive.', obj: 'Traverser le bassin : cette fois, c’est à l’oreille', hint: ['Les pierres sonnent creux ou plein, et seul·e {1} l’entend. Laisse-toi guider jusqu’au levier de l’autre côté.', 'Les pierres pleines vibrent : tu y vois une vague. Guide {0}, ou passe devant.'] },
        { k: 'calm', obj: 'Ils sortent de l’épave', spawn: [{ k: 'petit', n: 'Maël', p: [-2.6, -23], t: 'On a suivi la lumière. La mauvaise.', v: 'a3_mael' }, { k: 'petit', n: 'Soizic', p: [2.4, -28], t: 'Vous nous aviez mis au lit. Vous aviez dit : demain, on sera arrivés.', v: 'a3_soizic' }, { k: 'suie', p: [6, -29] }] },
        { k: 'order', ids: ['b0', 'b1', 'b2', 'b3'], seq: ['b2', 'b1', 'b3', 'b0'], miss: [{ k: 'suie', p: [0, -24] }], obj: 'Au fond de la grotte, sonner la manœuvre de détresse de L’Espérance', hint: ['Le livre de bord est sur une malle, juste après le bassin. La comptine donne l’ordre des quatre cloches.', 'Quatre cordons au fond de la grotte. La comptine du livre de bord, sur la malle près du bassin, donne leur ordre.'], end: [N('Quatre notes sous la roche. Dehors, le vent se tait pour écouter.')] },
        { k: 'duo', a: 'n1', b: 'n2', time: 2.4, flash: 1, obj: 'Sur la table, la liste des passagers. Cherchez chacun votre nom', end: [N('Vingt-trois enfants. Et tout en bas, d’une autre encre, les deux accompagnants.'), N('Lou. Morgan. Noyés le 21 décembre 1911.'), N('Vos cirés n’ont jamais séché. Vous ne vous étiez pas demandé pourquoi.')], open: ['ech'] },
        { k: 'exit', p: [7.0, -33.6], r: 1.8, obj: 'Prendre l’échelle qui monte dans la tour' },
      ],
    },
    {
      id: 'a3-4', title: 'La lanterne', amb: 'tempete', start: [[-.7, -1.2, 0], [.7, -1.2, 0]], fog: [.014, 0x0a141a], exp: 1.1, pas: 'bois', eye: [0, -8.5],
      build(B) {
        B.sun = { d: [.5, -.5, -.3], c: SEA.map(v => v * 1.2), soft: .05 }; const G = { i: .45, c: [.30, .44, .56], nx: 4, ny: 4, fm: 'fer', nof: 1 };
        for (const z of [-4.2, -8.5, -12.8]) for (const x of [-7, 7]) B.open(x, z, 3.4, 3.4, { y: .9, k: 'win', dir: 'z', ...G }); for (const x of [-4.4, 0, 4.4]) B.open(x, -17, 3.4, 3.4, { y: .9, k: 'win', ...G });
        B.room(-7, -17, 7, 0, { h: 5.4, floor: 'planches', wall: 'enduit', ceil: 'planches', bare: 1 }); for (const x of [-7, 7]) for (const z of [-2.1, -6.35, -10.65, -15]) B.box('fer', x - Math.sign(x) * .1, 0, z, .16, 5.4, .16);
        // la grande optique
        B.at(0, 0, -8.5, 0, () => { B.lathe('fer', [[1.2, 0], [1.2, .14], [.5, .2], [.4, .9], [.95, 1.0], [.95, 1.1], [.001, 1.11]], 28); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; B.bar('laiton', [Math.cos(a) * .92, 1.1, Math.sin(a) * .92], [Math.cos(a) * .92, 3.2, Math.sin(a) * .92], .022); } for (let k = 0; k < 9; k++) B.T([.55, .75, .72], () => B.at(0, 1.2 + k * .22, 0, 0, () => B.lathe('uni', [[.86, 0], [.93, .1], [.86, .2]], 40))); B.lathe('laiton', [[.95, 3.18], [.98, 3.24], [.5, 3.5], [.08, 3.7], [.02, 5.4]], 28); B.solid(0, 0, 2, 2); });
        B.at(-5.9, 0, -1, .4, () => X.barrel(B)); B.at(-5.2, 0, -.8, 0, () => X.barrel(B)); B.at(5.8, 0, -1, -.2, () => X.crate(B, .8)); B.at(3.2, 0, -.7, 0, () => { X.table(B, 1.3, .6, .78); X.candle(B, .4, .78, 0, 1.8); }); B.at(-3, 0, -.4, 0, () => X.shelf(B, 1.4, 2, .3, 'boxes')); for (const [x, z] of [[-6.3, -15.8], [6.3, -15.8]]) B.at(x, 0, z, 0, () => { B.lathe('fer', [[.2, 0], [.03, .06], [.03, 1.3], [.1, 1.36]], 8); X.candle(B, 0, 1.36, 0, 2.4); B.solid(0, 0, .3, .3); }); B.at(5.6, 0, -16, 0, () => X.rope(B, .35));
      },
      objs: {
        ...Object.fromEntries([[-4, -4.8], [4, -4.8], [-4, -12.2], [4, -12.2]].map(([x, z], i) => ['m' + i, { k: 'mirror', p: [x, 0, z], col: [.5, .5], t: 'Tourner le miroir', arrow: 1 }])),
        ...Object.fromEntries([['q0', -4, -4.8, 0], ['q1', 4, -4.8, 3], ['q2', -4, -12.2, 1], ['q3', 4, -12.2, 2]].map(([n, x, z, g]) => [n, { k: 'mark', see: 0, s: 'oeil', big: 1, p: [x + [0, 1, 0, -1][g] * 1.15, .035, z + [1, 0, -1, 0][g] * 1.15], ry: 0, flat: 1, st: [0, 0] }])),
        cL: { k: 'crank', p: [-6.75, 1.05, -8.5], ry: PI / 2, t: 'Faire tourner l’optique', hold: 1 }, cR: { k: 'crank', p: [6.75, 1.05, -8.5], ry: -PI / 2, t: 'Faire tourner l’optique', hold: 1 },
        feu: { k: 'prop', p: [0, 1.12, -8.5], dy: 1, draw: B => { B.T([1, .8, .5], () => B.cyl('uni', 0, 0, 0, .1, .07, .5, 12)); }, anim: (b, v, t) => { b.scale.set(1 + .06 * Math.sin(t * 9), v ? 1 : .15, 1 + .06 * Math.sin(t * 9)); }, r: 2.6, t: 'Rallumer le feu', glow: 1 },
        chA: { k: 'biglever', p: [-2.4, 0, -14.8], t: 'Montrer la terre aux enfants', col: [.5, .5] }, chB: { k: 'biglever', p: [2.4, 0, -14.8], t: 'Avertir le bateau au large', col: [.5, .5] },
      },
      docs: [{ p: [3.0, .8, -.6], ry: -.2, img: 'papier', t: 'Second billet, celui de Le Guen fils', b: 'Si vous rallumez, le feu montrera les récifs, l’épave, les fanaux de mon père. Tout.\n\nCent ans que ma famille garde ce phare pour que personne ne regarde en bas.\n\nEt si vous rallumez, eux, ils monteront. Et ils me demanderont pourquoi.', hand: 1 }],
      steps: [
        { k: 'mirrors', ids: ['m0', 'm1', 'm2', 'm3'], goal: [0, 3, 1, 2], obj: 'Tourner les quatre miroirs vers leur marque', hint: ['Autour de chaque miroir, un œil pâle est dessiné au sol. La flèche de laiton du miroir doit pointer vers lui.', 'Chaque miroir a une flèche de laiton. {0} voit au sol la direction qu’elle doit prendre : tourne-les à sa demande.'], end: [N('Les miroirs s’alignent. L’optique attrape un éclair et le garde.')] },
        { k: 'use', o: 'feu', obj: 'Rallumer le feu', end: [N('La mèche prend du premier coup, comme si elle n’attendait que ça.'), L('Le Guen', 'Éteignez ça ! Éteignez, malheureux, ils vont voir !', 'a3_lg1')], boss: [0, -15.8] },
        { k: 'calm', obj: 'Les enfants montent, attirés par la lumière', spawn: [{ k: 'petit', n: 'Annaïg', p: [-5, -14], t: 'C’est vous ! C’est vous qui nous racontiez les étoiles !', v: 'a3_annaig' }, { k: 'petit', n: 'Goulven', p: [5, -14], t: 'On peut rentrer, maintenant ?', v: 'a3_goulven' }, { k: 'suie', p: [0, -15.6], after: 2 }] },
        { k: 'call', names: ['Yann', 'Corentine', 'Maël', 'Soizic', 'Annaïg', 'Goulven', 'Lou', 'Morgan'], head: 'Faites l’appel, comme tous les soirs à bord', sub: 'Vous connaissez chaque nom. Même les deux derniers.', start: [L('Le Guen', 'Mon père a éteint, et moi j’ai gardé le noir. Restez avec moi dans le noir. Restez.', 'a3_lg2')], obj: 'Ses mains vous clouent sur place. Faites l’appel : qu’on vous réponde', end: [N('Vingt-trois voix répondent « présent », depuis l’escalier, depuis les rochers, depuis l’eau.')] },
        { k: 'wind', a: 'cL', b: 'cR', time: 16, waves: [{ k: 'suie', p: [-5.8, -15] }, { k: 'suie', p: [5.8, -15] }, { k: 'suie', p: [0, -2] }, { k: 'suie', p: [0, -15.4] }], obj: 'Lancer l’optique : tournez les deux manivelles, ensemble', hint: ['Une manivelle de chaque côté, sous les vitres. Elles n’avancent que si vous tournez ensemble. Lâchez pour vous défendre : rien n’est perdu.', 'Une manivelle de chaque côté, sous les vitres. Elles n’avancent que si vous tournez ensemble. Lâchez pour vous défendre : rien n’est perdu.'], tune: 1, bossEnd: 1, end: [L('Le Guen', 'Ils sourient… Pourquoi est-ce qu’ils sourient ? Pardon. Pardon, les petits.', 'a3_lg3')] },
        { k: 'choice', a: 'chA', b: 'chB', obj: 'Un seul faisceau, deux directions. Décider ensemble : tenez le même levier', start: [N('Vers la terre : les vingt-trois enfants verront enfin le chemin. Vous pourrez partir avec eux.'), N('Vers le large : un cargo approche, trente marins à bord. Sans le feu, il touchera le récif. Mais il faudra le tenir chaque nuit.')] },
      ],
      endings: {
        a: { t: 'La terre', view: 'aube', b: ['Le faisceau se pose sur la plage, tout droit, comme un chemin de craie.', 'Ils descendent en se tenant par la main. Vingt-trois. Vous recomptez, par habitude.', 'Goulven vous attend au bord de l’eau : « Vous venez ? »', 'Au large, un cargo met la barre à temps. Le timonier jurera qu’une cloche a sonné, quatre notes, sous la mer.', 'On retrouvera deux cirés jaunes sur la cale, soigneusement pliés, et parfaitement secs.'] },
        b: { t: 'Les gardiens', view: 'nuit', b: ['Le faisceau balaie le large. Le cargo vire. Trente personnes ne sauront jamais rien.', 'Les enfants ne sont pas fâchés. Ils s’assoient dans l’escalier, un par marche.', 'Chaque nuit, vous rallumez. Chaque nuit, vous racontez une étoile de plus.', 'La capitainerie a noté : « Phare de l’Enfer-Bas, automatisé en 1994. » Personne ne l’a jamais automatisé.', 'Et quelquefois, quand la mer est plate, on entend vingt-cinq personnes rire là-haut.'] },
      },
    },
  ],
};
