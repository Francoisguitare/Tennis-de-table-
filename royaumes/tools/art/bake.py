"""Royaumes — cuisson des images : rend les modèles et enregistre chaque image découpée (dossier de travail).
Usage : python bake.py units villager [k n]  |  set house tc oak ...  |  ground grass water ...  |  sets (liste)
Résultat : <travail>/<famille>_<nom>.npz, assemblés ensuite par pack.py"""
import os, sys, time, random, math
import numpy as np
from kit import *
import kit

WORK = os.environ.get('ROY_WORK', '/tmp/royaumes-art')
os.makedirs(WORK, exist_ok=True)
US = float(os.environ.get('US', 2.25))      # échelle des unités
UK = 0.75      # échelle de leurs ombres
BS = 2.5       # échelle des bâtiments, arbres, ressources


def finish(rgb, A, team, **kw):
    """image finale : le tissu du joueur est ramené à un gris clair que le jeu multiplie par la couleur"""
    base, tm = compose(rgb, A, team, None, **kw)
    a = np.clip(team, 0, 1)[..., None]
    img = base[..., :3] * (1 - a) + tm[..., :3] * a
    return to8(np.dstack([img, A])), to8(np.clip(team, 0, 1) * A)


def crop(a, pad=1, th=5):
    ys, xs = np.where(a > th)
    if len(xs) == 0:
        return None
    H, W = a.shape
    return max(0, xs.min() - pad), max(0, ys.min() - pad), min(W, xs.max() + 1 + pad), min(H, ys.max() + 1 + pad)


def cut(a, X, Y, w, h, k):
    return a[int(round(Y * k)):int(round((Y + h) * k)), int(round(X * k)):int(round((X + w) * k))]


def bake_units(name, part=None, samples=26):
    import units
    t0 = time.time()
    cells, W, Hb, H = units.build_sheet(name, part=part)
    t1 = time.time()
    rgb, A, team, _ = render_asset(US, (0, 0, W, Hb), samples, False)
    t2 = time.time()
    sh = render_shadow(UK, (0, 0, W, H), 24, 1.0)
    img, mk = finish(rgb, A, team)
    d8 = shade8(sh)
    out, warn = {}, []
    for (k, dr, X, Y, w, h, l, t, body) in cells:
        if body:
            c = cut(img, X, Y, w, h, US)
            q = crop(c[..., 3])
            if q[0] <= 1 or q[1] <= 1 or q[2] >= c.shape[1] - 1 or q[3] >= c.shape[0] - 1:
                warn.append('%s%d' % (k, dr))
            out['b_%s_%d' % (k, dr)] = c[q[1]:q[3], q[0]:q[2]]
            out['m_%s_%d' % (k, dr)] = cut(mk, X, Y, w, h, US)[q[1]:q[3], q[0]:q[2]]
            out['a_%s_%d' % (k, dr)] = np.array([(X + l) * US - round(X * US) - q[0], (Y + t) * US - round(Y * US) - q[1]], np.float32)
        c = edge_fade(cut(d8, X, Y, w, h, UK))
        q = crop(c, 1, 8)
        if q is None:
            continue
        out['s_%s_%d' % (k, dr)] = c[q[1]:q[3], q[0]:q[2]]
        out['t_%s_%d' % (k, dr)] = np.array([(X + l) * UK - round(X * UK) - q[0], (Y + t) * UK - round(Y * UK) - q[1]], np.float32)
    f = 'units_%s%s.npz' % (name, '' if not part else '_%d' % part[0])
    np.savez_compressed(os.path.join(WORK, f), **out)
    print('%s : %d images, %dx%d, modeles %.0fs rendu %.0fs ombres %.0fs %s' % (f, len(cells), W * US, Hb * US, t1 - t0, t2 - t1, time.time() - t2, ('DEBORDE ' + ' '.join(warn)) if warn else ''), flush=True)


def shade8(sh):
    """densité d'ombre -> 8 bits, bruit de fond retiré"""
    d = np.clip((sh - .035) / .965, 0, 1) * .84
    return to8(d)


def edge_fade(c, n=2):
    """fondu sur les bords d'une cellule : aucune coupure nette"""
    c = c.astype(np.float32)
    H, W = c.shape
    for i in range(n):
        k = i / n
        c[i, :] *= k
        c[H - 1 - i, :] *= k
        c[:, i] *= k
        c[:, W - 1 - i] *= k
    return c.astype(np.uint8)


# ---------------------------------------------------------------- bâtiments, arbres, ressources, décors
def layout(items, scale):
    """modélise chaque pièce, la pose dans sa case ; renvoie les cases (clé, X, Y, w, h, l, t)"""
    from units import place, shelves
    reset()
    todo = []
    for (key, fn, bev) in items:
        m = Mesh(random.Random(11))
        fn(m)
        _, (x0, y0, x1, y1) = bounds(m.verts())
        ob = m.build(key, bevel=bev)
        l, t = math.ceil(-x0) + 9, math.ceil(-y0) + 9
        todo.append([key, ob, l + math.ceil(x1) + 12, t + math.ceil(y1) + 9, l, t])
    todo.sort(key=lambda c: -c[3])
    area = sum(c[2] * c[3] for c in todo)
    W = int(max(math.sqrt(area * 1.15), max(c[2] for c in todo)))
    pos, H = shelves([(c[2], c[3]) for c in todo], W)
    cells = []
    for (key, ob, w, h, l, t), (X, Y) in zip(todo, pos):
        ob.location = place(X + l, Y + t)
        cells.append((key, X, Y, w, h, l, t))
    return cells, W, H


SHADE = .72      # opacité maximale d'une ombre : reste sous le seuil « plein » du jeu


def cell_fade(cells, W, H, scale, n):
    """1 au milieu de chaque case, 0 sur ses bords : l'ombre s'éteint avant la coupe"""
    f = np.zeros((int(round(H * scale)), int(round(W * scale))), np.float32)
    for (_, X, Y, w, h, l, t) in cells:
        c = cut(f, X, Y, w, h, scale)
        r = lambda q: np.clip(np.minimum(np.arange(q), np.arange(q)[::-1]) / (n * scale) - .3, 0, 1)
        c[:] = r(c.shape[0])[:, None] * r(c.shape[1])[None, :]
    return f


def bake_sheet(name, items, scale=BS, samples=48, k=.5, shadow=True, sep=False):
    """pièces fixes : corps et ombre dans la même image (sep : ombre à part, à 1x), masque d'équipe rogné à part"""
    t0 = time.time()
    cells, W, H = layout(items, scale)
    t1 = time.time()
    rgb, A, team, sh = render_asset(scale, (0, 0, W, H), samples, shadow and not sep, 28, k)
    if shadow and not sep:
        sh = np.clip((sh - .03) / .97, 0, 1) * cell_fade(cells, W, H, scale, 6)[:A.shape[0], :A.shape[1]]
    base, tm = compose(rgb, A, team, None if sep else sh, shadow_gain=SHADE)
    a = np.clip(team, 0, 1)[..., None]
    img = to8(np.dstack([base[..., :3] * (1 - a) + tm[..., :3] * a, A if sep else base[..., 3]]))
    mk = to8(np.clip(team, 0, 1) * A)
    if sep:
        s1 = render_shadow(1.0, (0, 0, W, H), 40, 1.0)
        s1 = to8(np.clip((s1 - .03) / .97, 0, 1) * cell_fade(cells, W, H, 1.0, 6)[:s1.shape[0], :s1.shape[1]])
    out, warn = {}, []
    for (key, X, Y, w, h, l, t) in cells:
        c = cut(img, X, Y, w, h, scale)
        q = crop(c[..., 3], 1, 6)
        if q[0] <= 1 or q[1] <= 1 or q[2] >= c.shape[1] - 1 or q[3] >= c.shape[0] - 1:
            warn.append(key)
        ax, ay = (X + l) * scale - round(X * scale), (Y + t) * scale - round(Y * scale)
        out['b_' + key] = c[q[1]:q[3], q[0]:q[2]]
        out['a_' + key] = np.array([ax - q[0], ay - q[1], scale], np.float32)
        d = cut(mk, X, Y, w, h, scale)
        r = crop(d, 1, 10)
        if r is not None:
            out['m_' + key] = d[r[1]:r[3], r[0]:r[2]]
            out['o_' + key] = np.array([r[0] - q[0], r[1] - q[1]], np.float32)
        if sep:
            d = cut(s1, X, Y, w, h, 1.0)
            r = crop(d, 1, 8)
            out['s_' + key] = d[r[1]:r[3], r[0]:r[2]]
            out['t_' + key] = np.array([l - r[0], t - r[1]], np.float32)
    np.savez_compressed(os.path.join(WORK, 'set_%s.npz' % name), **out)
    print('set_%s : %d pieces, %dx%d, modeles %.0fs, rendu %.0fs %s' % (name, len(cells), W * scale, H * scale, t1 - t0, time.time() - t1, ('DEBORDE ' + ' '.join(warn)) if warn else ''), flush=True)


def sets():
    import bld, nature
    B = bld.BLD
    one = lambda n, v=0: ('%s.%d' % (n, v), lambda m: B[n][0](m, v), .0035)
    nat = lambda key, fn, *a: (key, lambda m: fn(m, *a), 0)

    def deco(fn, v, s):
        def f(m):
            m.rng = random.Random(s)
            fn(m, v)
        return f
    S = {n: ([one(n)], BS) for n in ('tc', 'lumber', 'mine', 'mill', 'barracks', 'archery', 'stable', 'smith', 'market', 'tower', 'monastery', 'siege', 'castle', 'wonder')}
    S['house'] = ([one('house', v) for v in range(3)], BS)
    S['wall'] = ([one('wall', v) for v in range(16)], BS)
    S['pal'] = ([one('palisade', v) for v in range(16)] + [one('pgate', v) for v in range(2)], BS)
    S['gate'] = ([one('gate', v) for v in range(2)], BS)
    S['farm'] = ([one('farm', v) for v in range(4)], 2.0)
    S['sails'] = ([('sails.%d' % i, (lambda i: lambda m: bld.mill_sails(m, i / 20 * math.pi / 2))(i), .0035) for i in range(20)], 2.0)
    S['site'] = ([one('found', v) for v in range(1, 6)] + [one('scaf', v) for v in range(1, 6)], 1.6)
    S['rubble'] = ([one('rubble', v) for v in (1, 2, 3, 4, 5, 10)], 1.6)
    for f, k in (('oak', 0), ('pine', 1), ('birch', 2)):
        S[f] = ([nat('tree%d.%d' % (k, v), nature.TREES[f], v) for v in range(4)], BS)
    S['felled'] = ([nat('felled%d.%d' % (k, v), nature.felled, f, v) for k, f in enumerate(('oak', 'pine', 'birch')) for v in range(2)], BS)
    for f in ('gold', 'stone', 'berry'):
        fn = {'gold': nature.ore_gold, 'stone': nature.ore_stone, 'berry': nature.berry}[f]
        S[f] = ([nat('%s.%d.%d' % (f, v, st), fn, v, st) for v in range(3) for st in range(1, 5)], BS)
    S['deco'] = ([('d_' + n, deco(fn, v, 40 + i), 0) for i, (n, fn, v) in enumerate(nature.DECALS)] + [nat('bones.%d' % v, nature.bones, v) for v in range(2)], BS)
    return S


def bake_ground(kind, samples=64):
    import ground
    t0 = time.time()
    if kind == 'water':
        fr = [to8(tone(f, 1.0, 1.0, 1.0)) for f in ground.water_frames(1.25, 16)]
        np.savez_compressed(os.path.join(WORK, 'gnd_water.npz'), f=np.stack(fr))
    else:
        im = to8(tone(ground.render_ground(kind, 2, samples), 1.0, 1.03, 1.05))
        np.savez_compressed(os.path.join(WORK, 'gnd_%s.npz' % kind), f=im)
    print('sol %s : %.0fs' % (kind, time.time() - t0), flush=True)


if __name__ == '__main__':
    a = sys.argv[1:]
    spp = os.environ.get('SPP')
    if a[0] == 'units':
        bake_units(a[1], (int(a[2]), int(a[3])) if len(a) > 3 else None, int(spp or 26))
    elif a[0] == 'set':
        S = sets()
        for n in a[1:]:
            it, sc = S[n]
            bake_sheet(n, it, sc * float(os.environ.get('K', 1)), int(spp or 48), shadow=n != 'sails', sep=n in ('oak', 'pine', 'birch'))
    elif a[0] == 'sets':
        print(' '.join(sets()))
    elif a[0] == 'ground':
        for n in a[1:]:
            bake_ground(n, int(spp or 64))
