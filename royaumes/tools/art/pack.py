"""Royaumes — assemble les images cuites en planches WebP et écrit le manifeste lu par le jeu.
Usage : python pack.py <dossier de sortie, ex. ../../art>   (images cuites lues dans ROY_WORK)"""
import os, sys, glob, json, hashlib
import numpy as np
from PIL import Image

WORK = os.environ.get('ROY_WORK', '/tmp/royaumes-art')
Q, QA = int(os.environ.get('Q', 84)), 88      # qualité couleur, qualité de la transparence
# planche -> groupes cuits (set_*.npz)
SHEETS = {
    'nature': ['oak', 'pine', 'birch', 'felled', 'gold', 'stone', 'berry'], 'deco': ['deco'],
    'house': ['house'], 'tc': ['tc'], 'camps': ['lumber', 'mine', 'mill', 'sails'], 'farm': ['farm'], 'site': ['site'], 'rubble': ['rubble'],
    'barracks': ['barracks'], 'archery': ['archery'], 'stable': ['stable'], 'smith': ['smith'], 'market': ['market'], 'monastery': ['monastery'],
    'siege': ['siege'], 'castle': ['castle'], 'wonder': ['wonder'], 'walls': ['wall', 'gate', 'tower'], 'palisade': ['pal'], 'fx': ['fx'],
}
# ordre de chargement : d'abord ce qui se voit dès la première seconde
ORDER = ['g-grass', 'g-noise', 'nature', 'u-villager', 'tc', 'ushadow', 'icons', 'g-forest', 'g-dirt', 'g-sand', 'g-dry', 'deco', 'water', 'site', 'house', 'u-sheep', 'u-scout', 'camps', 'farm', 'u-boar', 'u-deer']
CORE = 19     # nombre de fichiers indispensables avant d'utiliser les nouvelles images


def skyline(sizes, W):
    """place des rectangles dans une largeur W : profil supérieur, position la plus basse"""
    sky, pos, H = [(0, 0, W)], [None] * len(sizes), 0
    for i in sorted(range(len(sizes)), key=lambda i: (-sizes[i][1], -sizes[i][0])):
        w, h = sizes[i]
        best = None
        for a in range(len(sky)):
            x = sky[a][0]
            if x + w > W:
                break
            y, b, rest = 0, a, w
            while rest > 0:
                y = max(y, sky[b][1])
                rest -= sky[b][2]
                b += 1
            if best is None or (y + h, x) < best[:2]:
                best = (y + h, x, y)
        t, x, y = best
        pos[i] = (x, y)
        H = max(H, t)
        new = []
        for (sx, sy, sw) in sky:
            if sx + sw <= x or sx >= x + w:
                new.append((sx, sy, sw))
                continue
            if sx < x:
                new.append((sx, sy, x - sx))
            if sx + sw > x + w:
                new.append((x + w, sy, sx + sw - x - w))
        new.append((x, t, w))
        new.sort()
        sky = [new[0]]
        for s in new[1:]:
            if s[1] == sky[-1][1]:
                sky[-1] = (sky[-1][0], s[1], sky[-1][2] + s[2])
            else:
                sky.append(s)
    return pos, H


def pack(sizes, stack=1, limit=2048):
    """meilleure largeur : surface minimale, planche à peu près carrée (stack : hauteurs empilées)"""
    area = sum(w * h for w, h in sizes)
    lo = max(w for w, h in sizes)
    best = None
    for f in np.linspace(.75, 1.6, 18):
        W = min(limit, max(lo, int(np.sqrt(area * stack) * f)))
        pos, H = skyline(sizes, W)
        if H * stack > limit * 2:
            continue
        c = W * H * (1 + .1 * abs(np.log(W / (H * stack))))
        if best is None or c < best[0]:
            best = (c, pos, W, H)
    return best[1:]


files = {}


def save(out, name, im, q=Q, **kw):
    p = os.path.join(out, name + '.webp')
    im.save(p, 'WEBP', quality=q, method=6, **kw)
    n = os.path.getsize(p)
    files[name] = n
    print('%-12s %5dx%-5d %6.0f Ko' % (name, im.width, im.height, n / 1024), flush=True)


def paste(A, x, y, c):
    A[y:y + c.shape[0], x:x + c.shape[1]] = c


def solid(b):
    """bornes du corps opaque (sans l'ombre) et haut « utile » : première ligne assez large, pas la pointe d'un drapeau"""
    a = b[..., 3] > 200
    ys, xs = np.where(a)
    if not len(ys):                      # fumée, ombres : rien d'opaque
        return 0, 0, b.shape[1], b.shape[0], 0
    n = a.sum(1)
    top = int(np.argmax(n > .16 * n.max()))
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1, top


r1 = lambda v: round(float(v), 1)

# ---------- Toucher ----------
HIT = 4       # silhouettes des corps opaques : une case pour 4 x 4 px, pleine dès qu'un tiers de ses pixels le sont
hits = {}
ALPHA = [chr(c) for c in range(35, 127) if c != 92]      # 91 signes sans échappement en JSON ; les 45 premiers terminent un nombre


def silhouette(name, a):
    """écrit dans le manifeste : longueurs alternées vide / plein, chaque ligne comparée à celle du dessus"""
    H, W = -(-a.shape[0] // HIT), -(-a.shape[1] // HIT)
    a = np.pad(a > 200, ((0, H * HIT - a.shape[0]), (0, W * HIT - a.shape[1])))
    a = (a.reshape(H, HIT, W, HIT).sum((1, 3)) >= HIT * HIT / 3).astype(np.uint8)
    f = np.vstack([a[:1], a[1:] ^ a[:-1]]).ravel()
    ends = np.flatnonzero(np.diff(np.concatenate([[0], f, [0]])))
    s = ''
    for n in np.diff(np.concatenate([[0], ends])):
        while n >= 45:
            s += ALPHA[45 + n % 46]
            n //= 46
        s += ALPHA[n]
    hits[name] = [W, H, s]


# ---------- Icônes de l'interface ----------
ICON = 80     # plus grand côté d'une icône (px)
icons = []    # [clé, image RGBA, masque du tissu | None]


def icon(key, b, m=None):
    """image recadrée sur le corps opaque, sans son ombre, réduite une fois pour toutes"""
    a = (b[..., 3] / 255.) ** 8
    ys, xs = np.where(a > .02)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    k = min(1, ICON / max(box[2] - box[0], box[3] - box[1]))
    size = [max(1, int(round((box[i + 2] - box[i]) * k))) for i in (0, 1)]
    cut = lambda c: np.asarray(Image.fromarray(c.astype(np.float32)).resize(size, Image.LANCZOS, box=box)).clip(0, 1)
    al = cut(a)
    rgb = [cut(b[..., i] / 255. * a) / np.maximum(al, 1e-3) for i in range(3)]
    im = (np.dstack(rgb + [al]).clip(0, 1) * 255 + .5).astype(np.uint8)
    icons.append((key, im, None if m is None or not m.any() else (cut(m / 255.) * 255 + .5).astype(np.uint8)))


def over(b, c, a, x, y):
    """pose l'image c (opacité a, 0 à 1) sur b, coin haut gauche en x, y"""
    h, w = a.shape
    o, a, n = b[y:y + h, x:x + w].astype(float), a[..., None], b.shape[2] - 1
    oa = o[..., n:] / 255.
    t = a + oa * (1 - a)
    o[..., :n] = (c[..., :n] * a + o[..., :n] * oa * (1 - a)) / np.maximum(t, 1e-3)
    o[..., n:] = t * 255
    b[y:y + h, x:x + w] = o.round()


def pack_icons(out):
    load = lambda g: np.load(os.path.join(WORK, g + '.npz'))

    def fixed(z, k):
        """image et masque du tissu (mêmes dimensions)"""
        b, m = z['b_' + k].copy(), np.zeros(z['b_' + k].shape[:2], np.uint8)
        if 'm_' + k in z.files:
            dx, dy = (int(v) for v in z['o_' + k])
            n = z['m_' + k]
            m[dy:dy + n.shape[0], dx:dx + n.shape[1]] = n
        return b, m
    # murs : un tronçon plutôt qu'un pilier seul ; champ : blé mûr
    pose = {'wall': '10', 'palisade': '10', 'farm': '3', 'gold': '1.4', 'stone': '1.4', 'berry': '1.4'}
    for g in sum((v for k, v in SHEETS.items() if k not in ('nature', 'deco', 'site', 'rubble', 'fx')), ['gold', 'stone', 'berry']):
        z = load('set_' + g)
        for t in sorted({k[2:].split('.')[0] for k in z.files if k[0] == 'b'} - {'sails'}):
            k = t + '.' + pose.get(t, '0')
            b, m = fixed(z, k)
            if t == 'mill':                      # ses ailes sont une image à part
                y = load('set_sails')
                c, n = fixed(y, 'sails.0')
                f = z['a_' + k][2] / y['a_sails.0'][2]
                size = [int(round(v * f)) for v in c.shape[1::-1]]
                big = lambda v: np.asarray(Image.fromarray(v.astype(np.float32)).resize(size, Image.BICUBIC)).clip(0, 255)
                a = big(c[..., 3]) / 255.
                c = np.dstack([big(c[..., i] * (c[..., 3] / 255.)) / np.maximum(a, 1e-3) for i in range(3)]).clip(0, 255)
                x0, y0 = (int(round(z['a_' + k][i] - y['a_sails.0'][i] * f)) for i in (0, 1))
                over(b, c, a, x0, y0)
                q = m[y0:y0 + size[1], x0:x0 + size[0]]
                q[:] = q * (1 - a) + big(n) * a
            icon(('r:' if '.' in pose.get(t, '0') else 'b:') + t, b, m)
    icon('r:tree', load('set_oak')['b_tree0.0'])
    icon('r:fish', load('set_fx')['b_jump.0'])
    for n, k in (('sheep', ''), ('boar', '.boar'), ('deer', '.deer')):
        icon('r:carcass' + k, load('units_' + n)['b_x_1'])
    for f in sorted(glob.glob(os.path.join(WORK, 'units_*.npz'))):
        n = os.path.basename(f)[6:-4]
        z = np.load(f)
        # fantassins de face ; bêtes, cavaliers et engins de trois quarts
        v = 'i_2' if n in ('sheep', 'boar', 'deer', 'knight', 'scout', 'ram', 'mangonel', 'treb', 'trebU') else 'i_1'
        if 'b_' + v in z.files:
            icon('u:' + n, z['b_' + v], z['m_' + v])
    parts = [(k, im, 0) for k, im, _ in icons] + [(k, np.dstack([np.full(m.shape + (3,), 255, np.uint8), m]), 1) for k, _, m in icons if m is not None]
    pos, W, H = pack([(p.shape[1] + 2, p.shape[0] + 2) for _, p, _ in parts])
    A, man = np.zeros((H, W, 4), np.uint8), {}
    for (k, p, t), (x, y) in zip(parts, pos):
        paste(A, x + 1, y + 1, p)
        man[k] = man.get(k, []) + ([x + 1, y + 1] if t else [x + 1, y + 1, p.shape[1], p.shape[0]])
    save(out, 'icons', Image.fromarray(A, 'RGBA'), alpha_quality=QA)
    return man


def pack_sprites(out, spr):
    for sheet, groups in SHEETS.items():
        parts, keys = [], []
        for g in groups:
            z = np.load(os.path.join(WORK, 'set_%s.npz' % g))
            for k in z.files:
                if k[0] != 'b':
                    continue
                k = k[2:]
                b = z['b_' + k]
                ax, ay, sc = z['a_' + k]
                x0, y0, x1, y1, top = solid(b)
                e = {'k': k, 'a': [r1(ax), r1(ay)], 's': r1(sc), 'o': [x0, y0, x1, y1, top]}
                parts.append((b, e, 'b'))
                if 'm_' + k in z.files:
                    m = z['m_' + k]
                    parts.append((np.dstack([np.full(m.shape + (3,), 255, np.uint8), m]), e, 'm'))
                    e['mo'] = [int(v) for v in z['o_' + k]]
                if 's_' + k in z.files:
                    m = z['s_' + k]
                    parts.append((np.dstack([np.zeros(m.shape + (3,), np.uint8), m]), e, 'h'))
                    e['ho'] = [r1(v) for v in z['t_' + k]]
                keys.append(e)
        pos, W, H = pack([(p.shape[1] + 2, p.shape[0] + 2) for p, _, _ in parts])
        A, S = np.zeros((H, W, 4), np.uint8), np.zeros((H, W), np.uint8)
        for (p, e, t), (x, y) in zip(parts, pos):
            paste(A, x + 1, y + 1, p)
            if t == 'b':
                paste(S, x + 1, y + 1, p[..., 3])
            e[t] = [x + 1, y + 1, p.shape[1], p.shape[0]]
        if sheet not in ('deco', 'fx', 'rubble'):
            silhouette(sheet, S)
        save(out, sheet, Image.fromarray(A, 'RGBA'), alpha_quality=QA)
        for e in keys:
            # [planche, échelle, x, y, l, h, ancre x, ancre y, bornes opaques ×4, haut utile, masque (x y l h dx dy) | 0, ombre (x y l h ax ay) | 0]
            spr[e['k']] = [sheet, e['s']] + e['b'] + e['a'] + e['o'] + [e['m'] + e['mo'] if 'm' in e else 0, e['h'] + e['ho'] if 'h' in e else 0]


def pack_units(out, units, ush):
    by = {}
    for f in sorted(glob.glob(os.path.join(WORK, 'units_*.npz'))):
        n = os.path.basename(f)[6:-4]
        by.setdefault('villager' if n.startswith('villager') else n, []).append(np.load(f))
    sh = []
    for n, zs in by.items():
        P = []
        for z in zs:
            for k in z.files:
                if k[0] == 'b':
                    P.append((k[2:], z['b' + k[1:]], z['m' + k[1:]], z['a' + k[1:]]))
                if k[0] == 's':
                    sh.append((n, k[2:], z[k], z['t' + k[1:]]))
        team = any(m.any() for _, _, m, _ in P)
        pos, W, H = pack([(b.shape[1] + 2, b.shape[0] + 2) for _, b, _, _ in P], 2 if team else 1)
        A = np.zeros((H * (2 if team else 1), W, 4), np.uint8)
        fr = {}
        for (k, b, m, a), (x, y) in zip(P, pos):
            paste(A, x + 1, y + 1, b)
            if team:
                paste(A, x + 1, H + y + 1, np.dstack([np.full(m.shape + (3,), 255, np.uint8), m]))
            f, d = k.rsplit('_', 1)
            fr.setdefault(f, {})[int(d)] = [x + 1, y + 1, b.shape[1], b.shape[0], r1(a[0]), r1(a[1])]
        save(out, 'u-' + n, Image.fromarray(A, 'RGBA'), alpha_quality=QA)
        silhouette('u-' + n, A[:H, :, 3])
        # vues 1 à 5 à la suite (6 nombres chacune) ; une seule vue pour les corps à terre
        units[n] = {'w': W, 'h': H, 't': int(team), 'f': {f: sum((v[d] for d in sorted(v)), []) for f, v in sorted(fr.items())}}
    pos, W, H = pack([(s.shape[1] + 2, s.shape[0] + 2) for _, _, s, _ in sh])
    A = np.zeros((H, W, 4), np.uint8)
    for (n, k, s, a), (x, y) in zip(sh, pos):
        paste(A, x + 1, y + 1, np.dstack([np.zeros(s.shape + (3,), np.uint8), s]))
        f, d = k.rsplit('_', 1)
        ush.setdefault(n, {}).setdefault(f, {})[int(d)] = [x + 1, y + 1, s.shape[1], s.shape[0], r1(a[0]), r1(a[1])]
    from scipy.ndimage import gaussian_filter
    A[..., 3] = gaussian_filter(A[..., 3].astype(float), .6)      # grain du rendu adouci : planche trois fois plus légère
    save(out, 'ushadow', Image.fromarray(A, 'RGBA'), 20, alpha_quality=40)
    for n, v in ush.items():
        for f, q in v.items():
            v[f] = sum((q.get(d, [0] * 6) for d in range(8 if len(q) > 1 else 1)), []) if len(q) > 1 else list(q.values())[0]


def noise_tile(g):
    """bruit périodique (512x256) qui découpe les bords entre deux sols : brins d'herbe + taches moyennes ; opacité 0 à .72"""
    from scipy.ndimage import gaussian_filter
    L = np.asarray(Image.fromarray(g).convert('L').resize((512, 256), Image.LANCZOS)).astype(float)
    rank = lambda a: a.ravel().argsort().argsort().reshape(a.shape) / a.size
    fine = rank(-(gaussian_filter(L, .7, mode='wrap') - gaussian_filter(L, 7, mode='wrap')))
    rg = np.random.RandomState(5)
    # taches de 10 à 40 px, aplaties comme le sol vu de biais
    mid = sum(rank(gaussian_filter(rg.normal(size=L.shape), (s * .5, s), mode='wrap')) * w for s, w in ((3, .3), (7, .4), (14, .3)))
    return (rank(fine * .42 + rank(mid) * .58) * .72 * 255).astype(np.uint8)


def pack_ground(out, mean):
    for k in ('grass', 'dry', 'forest', 'sand', 'dirt'):
        f = np.load(os.path.join(WORK, 'gnd_%s.npz' % k))['f']
        mean[k] = [int(round(v)) for v in f.reshape(-1, 3).mean(0)]
        save(out, 'g-' + k, Image.fromarray(f), 80)
        if k == 'grass':
            n = noise_tile(f)
            save(out, 'g-noise', Image.fromarray(np.dstack([np.zeros(n.shape + (3,), np.uint8), n]), 'RGBA'), 80, alpha_quality=50)
    f = np.load(os.path.join(WORK, 'gnd_water.npz'))['f']
    n, h, w, _ = f.shape
    mean['water'] = [int(round(v)) for v in f.reshape(-1, 3).mean(0)]
    A = np.zeros((h * (n // 2), w * 2, 3), np.uint8)
    for i in range(n):
        A[(i // 2) * h:(i // 2 + 1) * h, (i % 2) * w:(i % 2 + 1) * w] = f[i]
    save(out, 'water', Image.fromarray(A), 72)
    return [n, w, h, 2]


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    spr, units, ush = {}, {}, {}
    pack_sprites(out, spr)
    pack_units(out, units, ush)
    ico = pack_icons(out)
    mean = {}
    water = pack_ground(out, mean)
    h = hashlib.sha1()
    for f in sorted(files):
        h.update(open(os.path.join(out, f + '.webp'), 'rb').read())
    names = ORDER + [f for f in files if f not in ORDER]
    assert set(names) == set(files), set(names) ^ set(files)
    # nombres serrés : 12.0 -> 12
    sm = lambda o: {k: sm(v) for k, v in o.items()} if isinstance(o, dict) else [sm(v) for v in o] if isinstance(o, list) else int(o) if isinstance(o, float) and o == int(o) else o
    man = sm({'v': h.hexdigest()[:8], 'core': CORE, 'files': [[f, files[f]] for f in names], 'spr': spr, 'units': units, 'ush': ush, 'icons': ico, 'hit': hits, 'water': water, 'mean': mean})
    txt = '/* Royaumes : manifeste des images (généré par tools/art/pack.py, ne pas modifier à la main) */\n(window.R=window.R||{}).ART=' + json.dumps(man, separators=(',', ':')) + ';\n'
    open(os.path.join(out, 'manifest.js'), 'w').write(txt)
    print('manifeste %.0f Ko, images %.2f Mo, %d fichiers' % (len(txt) / 1024, sum(files.values()) / 1048576, len(files)))
