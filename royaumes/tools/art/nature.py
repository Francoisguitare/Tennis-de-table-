"""Royaumes — arbres, rochers, minerais, buissons, petits décors (modèles 3D originaux)."""
import math, random
import numpy as np
from kit import *

V3 = lambda *p: np.array(p, float)


def _unit(a):
    return a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))


def leaf_quads(m, P, Nn, size, mt, tone, rg, asp=.62, fold=.25, hang=0.0):
    """feuilles : un quadrilatère plié en losange par point P, orienté selon Nn"""
    n = len(P)
    if not n:
        return
    Nn = _unit(Nn)
    t = rg.normal(size=(n, 3))
    if hang:
        t = t + V3(0, 0, -hang)
    a = _unit(t - Nn * np.sum(t * Nn, 1, keepdims=True))
    b = np.cross(Nn, a)
    s = size * rg.uniform(.6, 1.35, (n, 1))
    a, b, c = a * s, b * s * asp, Nn * s * fold
    m.quads(np.stack([P - a, P - a * .1 - b - c, P + a, P - a * .1 + b - c], 1), mt, tone)


def lumps_cloud(m, lumps, dens, mt, size, seed, shell=.80, soft=.45, up=.35, tone=.35, cull=.86, dark=0.0, lift=0.0):
    """feuillage en surface d'un ensemble de bosses (c, (rx,ry,rz)) ; rien à l'intérieur des autres bosses"""
    rg = np.random.RandomState(seed)
    C = np.array([c for c, r in lumps], float)
    Rr = np.array([r for c, r in lumps], float)
    for i, (c, r) in enumerate(lumps):
        r = np.asarray(r, float)
        n = int(dens * (r[0] * r[1] + r[0] * r[2] + r[1] * r[2]) / 3)
        d = _unit(rg.normal(size=(n, 3)))
        k = shell + (1.06 - shell) * rg.uniform(size=(n, 1)) ** .6
        P = np.asarray(c) + d * r * k
        keep = np.ones(n, bool)
        for j in range(len(lumps)):
            if j != i:
                keep &= np.sum(((P - C[j]) / (Rr[j] * cull)) ** 2, 1) > 1
        P, d = P[keep], d[keep]
        Nn = _unit(d / r * r.mean()) + rg.normal(size=d.shape) * soft + V3(0, 0, up)
        ton = tone * rg.uniform() + (1 - tone) * rg.uniform(size=len(P)) + .18 * (k[keep, 0] - .95)
        ton = ton * (1 - dark) + lift
        leaf_quads(m, P, Nn, size, mt, ton, rg)


def ruffle(rng, lumps, k=3, f=(.30, .52), out=(.72, 1.0)):
    """ajoute de petits bouquets à la surface des gros : contour naturel, creux et saillies"""
    add = []
    for c, q in lumps:
        q = np.asarray(q, float)
        for _ in range(k):
            d = np.array([rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(.25, .8)])
            d /= np.linalg.norm(d)
            r = q.mean() * rng.uniform(*f)
            add.append((np.asarray(c) + d * q * rng.uniform(*out), (r * rng.uniform(.85, 1.2), r * rng.uniform(.85, 1.2), r * rng.uniform(.65, .95))))
    return lumps + add


def branch(m, a, b, r0, r1, mt, wob=0.03, n=5, seg=7):
    rng = m.rng
    a, b = np.asarray(a, float), np.asarray(b, float)
    pts = []
    for i in range(n + 1):
        t = i / n
        p = a + (b - a) * t
        if 0 < i < n:
            p = p + np.array([rng.uniform(-wob, wob) for _ in range(3)])
        pts.append(p)
    m.tube(pts, [r0 + (r1 - r0) * (i / n) for i in range(n + 1)], mt, seg, cap=False)
    return pts


def roots(m, r, mt='bark', n=5):
    rng = m.rng
    for i in range(n):
        a = 2 * math.pi * (i + rng.uniform(-.3, .3)) / n
        d = V3(math.cos(a), math.sin(a), 0)
        L = r * rng.uniform(1.8, 2.7)
        m.tube([d * r * .3 + V3(0, 0, r * 1.5), d * r * 1.05 + V3(0, 0, r * .5), d * L + V3(0, 0, -.01)], [r * .5, r * .38, r * .10], mt, 6, cap=False)


def skirt(m, r, n, mt='leaf:grass', seed=1):
    """herbes au pied"""
    rg = m.rng
    for i in range(n):
        a = rg.uniform(0, 6.28)
        q = r * rg.uniform(.7, 1.5)
        tuft(m, math.cos(a) * q, math.sin(a) * q, 6, .055 * rg.uniform(.7, 1.3), .022, mt)


def crown(rng, n, c, r, q, low=-.45, inn=(.70, 1.0), bump=.22):
    """bouquets répartis sur une couronne bosselée : points de Fibonacci bousculés, bas dégarni"""
    c, r = np.asarray(c, float), np.asarray(r, float)
    ph = [rng.uniform(0, 6.28) for _ in range(6)]
    out, i = [], 0
    ga = math.pi * (3 - math.sqrt(5))
    a0 = rng.uniform(0, 6.28)
    while i < n:
        z = 1 - (1 - low) * (i + rng.uniform(.1, .9)) / n
        a = a0 + i * ga + rng.uniform(-.30, .30)
        w = math.sqrt(max(0, 1 - z * z))
        d = V3(math.cos(a) * w, math.sin(a) * w, z)
        f = 1 + bump * (math.sin(2 * a + ph[0]) * .5 + math.sin(3 * a + ph[1] + z * 2) * .4 + math.sin(z * 5 + ph[2] + a) * .4)
        p = c + d * r * f * rng.uniform(*inn)
        s = rng.uniform(*q)
        out.append((p, (s * rng.uniform(.95, 1.25), s * rng.uniform(.95, 1.25), s * rng.uniform(.62, .85))))
        i += 1
    return out


def t_oak(m, v=0, H=1.36, spread=0.50):
    """feuillu : couronne large, irrégulière, faite de nombreux petits bouquets séparés par des creux sombres"""
    rng = m.rng = random.Random(100 + v)
    rg = np.random.RandomState(100 + v)
    mt = ['leaf:oak', 'leaf', 'leaf:olive', 'leaf:oak'][v % 4]
    H *= [1.0, .92, 1.06, .88][v % 4]
    spread *= [1.0, 1.08, .92, 1.10][v % 4]
    lean = V3(rng.uniform(-.06, .06), rng.uniform(-.06, .06), 0)
    r = .056
    top = V3(0, 0, H * .34) + lean * .5
    branch(m, (0, 0, -.02), top, r * 1.25, r * .85, 'bark', .014)
    roots(m, r)
    skirt(m, .10, 9)
    c = V3(0, 0, H * .60) + lean
    R = V3(spread, spread * rng.uniform(.9, 1.05), H * .40)
    # masses principales inégales (jamais une boule), puis petits bouquets à leur surface
    mass, lumps = [], []
    a0 = rng.uniform(0, 6.28)
    for k in range(5):
        a = a0 + 2 * math.pi * k / 5 + rng.uniform(-.35, .35)
        f = rng.uniform(.40, .58)
        mass.append((c + V3(math.cos(a) * R[0], math.sin(a) * R[1], 0) * rng.uniform(.42, .62) + V3(0, 0, R[2] * rng.uniform(-.42, .16)), R * V3(f, f, f * .92)))
    mass.append((c + V3(R[0] * rng.uniform(-.16, .16), R[1] * rng.uniform(-.16, .16), R[2] * .40), R * rng.uniform(.50, .60)))
    for k in range(2):
        a = rng.uniform(0, 6.28)
        mass.append((c + V3(math.cos(a) * R[0], math.sin(a) * R[1], 0) * rng.uniform(.25, .50) + V3(0, 0, R[2] * rng.uniform(.30, .62)), R * rng.uniform(.28, .40)))
    MC, MR = np.array([p for p, q in mass]), np.array([q for p, q in mass])
    for p, q in mass:
        g = crown(rng, int(8 + 46 * (q[0] / spread) ** 1.6), p, q, (spread * .13, spread * .24), low=-.80, inn=(.74, 1.02), bump=.16)
        lumps += [l for l in g if (np.sum(((l[0] - MC) / (MR * .80)) ** 2, 1) > 1).all()]
    for p, q in lumps[::4]:
        branch(m, top, p - V3(0, 0, q[2] * .3), r * .42, r * .10, 'bark', .02)
    for p, q in mass:
        m.ball(p, tuple(np.array(q) * .72), 'leaf:shade', 12, 9, smooth=True, rnd=.18, noise=.14)
    for p, q in lumps:
        m.ball(p, tuple(np.array(q) * .62), 'leaf:shade', 8, 6, smooth=True, rnd=.18, noise=.14)
    lumps_cloud(m, mass, 16000, mt, .0165, 180 + v, shell=.80, soft=.8, up=.2, tone=.2, cull=.70, dark=.85)
    lumps_cloud(m, lumps, 46000, mt, .0145, 100 + v, shell=.72, soft=.50, up=.34, tone=.55, cull=.74, lift=.10)
    lumps_cloud(m, lumps, 20000, mt, .0160, 150 + v, shell=1.0, soft=1.0, tone=.45, cull=.94)
    # feuilles échappées : bord effrangé
    for p, q in lumps:
        n = 26
        d = _unit(rg.normal(size=(n, 3)) + _unit(p - c) * 1.2)
        P = p + d * np.array(q) * rg.uniform(1.02, 1.34, (n, 1))
        leaf_quads(m, P, d + rg.normal(size=(n, 3)) * .8 + V3(0, 0, .4), .0150, mt, rg.uniform(.25, 1, n), rg)


def t_pine(m, v=0, H=1.72, spread=0.37):
    """sapin : étages de branches retombantes garnies d'aiguilles"""
    rng = m.rng = random.Random(300 + v)
    rg = np.random.RandomState(300 + v)
    H *= [1.0, .90, 1.08, .96][v % 4]
    spread *= [1.0, 1.08, .94, .86][v % 4]
    r = .042
    lx, ly = rng.uniform(-.03, .03), rng.uniform(-.03, .03)
    branch(m, (0, 0, -.02), (lx, ly, H * .97), r * 1.2, .005, 'bark:pine', .006, 7)
    roots(m, r, 'bark:pine', 4)
    skirt(m, .08, 5)
    m.tube([(0, 0, H * .15), (lx, ly, H * .9)], [spread * .42, .01], 'leaf:shade', 9, rnd=.1)
    lv = 17
    for i in range(lv):
        t = i / (lv - 1)
        z = H * (.12 + .85 * t ** .95)
        R = spread * (1 - t) ** .86 * rng.uniform(.88, 1.12) + .028
        n = max(5, int(12 * (1 - t) + 5))
        a0 = rng.uniform(0, 6.28)
        for k in range(n):
            a = a0 + 2 * math.pi * (k + rng.uniform(-.25, .25)) / n
            L = R * rng.uniform(.78, 1.16)
            d = V3(math.cos(a), math.sin(a), 0)
            s = V3(-d[1], d[0], 0)
            dz = L * rng.uniform(.26, .44)
            o = V3(lx * t, ly * t, z)
            p1, p2 = o + d * L * .6 - V3(0, 0, dz * .30), o + d * L - V3(0, 0, dz * .80)
            q = max(14, int(150 * L + 10))
            w = (np.arange(q) + rg.uniform(size=q)) / q
            w = w[w > .10][:, None]
            q = len(w)
            b = o * (1 - w) ** 2 + p1 * 2 * w * (1 - w) + p2 * w * w
            side = np.where(np.arange(q) % 2, -1.0, 1.0)[:, None]
            ln = (L * .30 * (1 - w * .60) + .018) * rg.uniform(.75, 1.25, (q, 1))
            dv = _unit(d * .70 + s * side * rg.uniform(.45, 1.0, (q, 1)) + V3(0, 0, 1) * rg.uniform(-.50, .02, (q, 1)))
            x = _unit(np.cross(V3(0, 0, 1) + d * .3, dv)) * (.0115 * rg.uniform(.8, 1.4, (q, 1)))
            tone = .12 + .74 * w[:, 0] ** 1.4 + rg.uniform(-.2, .3, q)
            m.quads(np.stack([b, b + dv * ln * .4 + x, b + dv * ln, b + dv * ln * .4 - x], 1), 'leaf:pine', tone)
            # aiguilles dressées : relief sur le dessus
            up = _unit(dv + V3(0, 0, .55))
            m.quads(np.stack([b, b + up * ln * .32 + x * .8, b + up * ln * .62, b + up * ln * .32 - x * .8], 1), 'leaf:pine', tone + .12)


def t_birch(m, v=0, H=1.62, spread=0.31):
    """bouleau : tronc blanc, feuillage clair et léger"""
    rng = m.rng = random.Random(500 + v)
    rg = np.random.RandomState(500 + v)
    H *= [1.0, 1.07, .92, .98][v % 4]
    top = V3(rng.uniform(-.06, .06), rng.uniform(-.06, .06), H * .92)
    branch(m, (0, 0, -.02), top, .034, .008, 'bark:birch', .010, 7)
    if v % 4 == 1:
        branch(m, (.03, .01, -.01), top * .8 + V3(.16, .10, 0), .024, .006, 'bark:birch', .010, 7)
    skirt(m, .07, 6)
    mt = ['leaf:birch', 'leaf:birch', 'leaf', 'leaf:birch'][v % 4]
    lumps = []
    n = 22
    for i in range(n):
        t = .34 + .64 * i / (n - 1)
        p = top * t
        a = i * 2.4 + rng.uniform(-.5, .5)
        R = spread * math.sin(math.pi * min(1, (t - .20) / .92)) ** .75
        q = R * rng.uniform(.26, .42) + .040
        e = p + V3(math.cos(a), math.sin(a), 0) * R * rng.uniform(.55, 1.0) + V3(0, 0, H * rng.uniform(-.01, .05))
        branch(m, p - V3(0, 0, .05), e, .008, .003, 'bark:birch', .008, 3, 5)
        lumps.append((e, (q, q, q * rng.uniform(.9, 1.3))))
    lumps.append((top, (.055, .055, .11)))
    big = lumps
    lumps = ruffle(rng, lumps, 2, (.35, .6))
    for c, q in lumps:
        m.ball(c, tuple(np.array(q) * .66), 'leaf:shade', 8, 6, smooth=True, rnd=.7, noise=.12)
    lumps_cloud(m, lumps, 40000, mt, .0130, 500 + v, shell=.66, soft=.45, up=.3, tone=.5, cull=.70)
    lumps_cloud(m, lumps, 14000, mt, .0135, 550 + v, shell=1.0, soft=.9, tone=.5, cull=1.0)
    # rameaux pendants
    for c, q in big:
        for _ in range(5):
            a = rng.uniform(0, 6.28)
            b = np.asarray(c) + V3(math.cos(a), math.sin(a), 0) * q[0] * .9
            L = rng.uniform(.06, .17)
            w = rg.uniform(size=(22, 1))
            P = b - V3(0, 0, L) * w + rg.normal(size=(22, 3)) * .009
            leaf_quads(m, P, V3(math.cos(a), math.sin(a), .5) + rg.normal(size=(22, 3)) * .5, .0135, mt, rg.uniform(.3, 1, 22), rg, hang=1.0)


TREES = {'oak': t_oak, 'pine': t_pine, 'birch': t_birch}


def felled(m, fam='oak', v=0):
    """arbre abattu : souche entaillée, tronc ébranché, reste du houppier"""
    rng = m.rng = random.Random(700 + v + len(fam) * 10)
    rg = np.random.RandomState(700 + v + len(fam) * 10)
    bk, lf, r = {'oak': ('bark', 'leaf:oak', .058), 'pine': ('bark:pine', 'leaf:pine', .048), 'birch': ('bark:birch', 'leaf:birch', .042)}[fam]
    # souche
    m.tube([(-.20, .06, -.01), (-.20, .06, .085)], [r * 1.35, r * 1.12], bk, 12, cap=False)
    m.tube([(-.20, .06, .080), (-.20, .06, .092)], [r * 1.10, r * 1.04], 'wood:light', 12, smooth=False)
    m.push((-.20, .06, 0))
    roots(m, r, bk, 5)
    m.pop()
    # tronc couché (vers la droite du joueur) et moignons
    a = -.38 + v * .50
    d = V3(math.cos(a), math.sin(a), 0)
    s = V3(-d[1], d[0], 0)
    p0 = V3(-.10, .0, r * .95)
    L = .52
    p1 = p0 + d * L + V3(0, 0, .02)
    m.tube([p0, p0 + d * L * .5 + V3(0, 0, .006), p1], [r * 1.02, r * .9, r * .66], bk, 12, cap=False)
    m.tube([p0 - d * .006, p0 + d * .004], [r * .99, r * 1.0], 'wood:light', 12, smooth=False)
    for i in range(5):
        t = rng.uniform(.25, .95)
        g = rng.choice([-1, 1])
        b = p0 + d * L * t
        e = b + s * g * rng.uniform(.09, .15) + V3(0, 0, rng.uniform(.02, .10)) + d * .05
        m.tube([b, e], [r * .30, r * .18], bk, 7, cap=False)
        m.tube([e, e + (e - b) * .02], [r * .18, r * .17], 'wood:light', 7, smooth=False)
    # houppier au sol
    lum = []
    for i in range(9):
        c = p1 + d * (.02 + .30 * i / 8) + s * rng.uniform(-.15, .15) * (1 - i / 12)
        q = rng.uniform(.070, .115) * (1 - i / 22)
        c[2] = q * .74
        lum.append((c, (q, q, q * .78)))
        m.ball(c, (q * .8, q * .8, q * .6), 'leaf:shade', 9, 6, rnd=.3, noise=.1)
    lumps_cloud(m, lum, 60000, lf, .0140, 700 + v, soft=.6)
    # copeaux et rameaux
    n = 46
    ang, q = rg.uniform(0, 6.28, n), rg.uniform(.05, .42, n)
    P = np.stack([-.1 + np.cos(ang) * q, np.sin(ang) * q, np.full(n, .012)], 1)
    leaf_quads(m, P, V3(0, 0, 1) + rg.normal(size=(n, 3)) * .3, .014, lf, rg.uniform(size=n), rg)
    for i in range(16):
        m.box((-.20 + rng.gauss(0, .10), .06 + rng.gauss(0, .08), .008), (.028, .014, .008), 'wood:light', R=rotz(rng.uniform(0, 6)))


# ---------------------------------------------------------------- minerais, baies
def _mound(m, v, step, seed, mts, big=(.13, .19)):
    """amas de rochers, du plus gros au plus petit ; step 1..4 = quantité restante"""
    rng = m.rng = random.Random(seed + v * 13)
    out = []
    n = [0, 3, 5, 7, 9][step]
    pos = [(0, 0), (-.20, .10), (.20, -.06), (.02, .22), (-.05, -.21), (.24, .18), (-.26, -.12), (-.18, .27), (.17, -.27)]
    rng.shuffle(pos) if v % 2 else None
    f = [0, .74, .84, .93, 1.0][step]
    for i in range(n):
        x, y = pos[i]
        x += rng.uniform(-.04, .04)
        y += rng.uniform(-.04, .04)
        r = rng.uniform(*big) * f * (1.12 if i == 0 else .92 if i < 4 else .70)
        h = r * rng.uniform(.95, 1.35)
        sd = rng.randrange(1 << 30)
        m.rock((x, -y, h * .42), (r, r * rng.uniform(.8, 1.05), h), mts[i % len(mts)], 16, 11, 13, seed=sd)
        out.append((x, y, r, h))
    for i in range(14 + step * 7):
        a, q = rng.uniform(0, 6.28), .16 + .30 * f * math.sqrt(rng.random())
        r = rng.uniform(.014, .036)
        m.rock((math.cos(a) * q, math.sin(a) * q * .95, r * .3), (r, r * .9, r * .8), mts[0], 8, 6, 8)
    return rng, out


def ore_gold(m, v=0, step=4):
    """roche brune veinée d'or, pépites au sol"""
    rng, rk = _mound(m, v, step, 900, ['rock:ore', 'rock:ore'])
    for (x, y, r, h) in rk:
        o = V3(x, -y, h * .42)
        for k in range(2 if r > .10 else 1):
            # un filon : grand cercle incliné, semé d'éclats qui se touchent
            ax = _unit(V3(rng.uniform(-.7, .7), rng.uniform(-.7, .7), rng.uniform(.35, 1)))
            e1 = _unit(np.cross(ax, V3(1, .3, 0)))
            e2 = np.cross(ax, e1)
            off = rng.uniform(-.25, .45)
            for i in range(26):
                t = 2 * math.pi * i / 26 + rng.uniform(-.06, .06)
                d = _unit(e1 * math.cos(t) + e2 * math.sin(t) + ax * (off + .10 * math.sin(3 * t)))
                if d[2] < -.1 or d[0] - d[1] * 0 < -.9 or rng.random() < .22:
                    continue
                q = rng.uniform(.016, .034) * (r / .15)
                m.rock(o + d * V3(r, r, h) * rng.uniform(.80, .88), (q * 1.3, q, q), 'gold', 8, 6, 8)
    for i in range(5 + step * 4):
        a, q = rng.uniform(0, 6.28), .22 + .22 * math.sqrt(rng.random())
        r = rng.uniform(.012, .030)
        m.rock((math.cos(a) * q, math.sin(a) * q, r * .5), r, 'gold', 8, 6, 8)


def ore_stone(m, v=0, step=4):
    rng, rk = _mound(m, v, step, 940, ['rock', 'rock:pale', 'rock'], (.14, .20))
    # quelques blocs déjà équarris
    for i in range(step):
        a, q = rng.uniform(-2.4, .9), rng.uniform(.30, .38)
        m.box((math.cos(a) * q, math.sin(a) * q, .04), (.115, .08, .08), 'stone:grey', R=rotz(rng.uniform(0, 3)), jit=.007)


def berry(m, v=0, step=4):
    """buisson à baies rouges ; step = quantité de fruits"""
    rng = m.rng = random.Random(980 + v)
    rg = np.random.RandomState(980 + v)
    lum = []
    base = [(-.14, .03, .15), (.13, -.05, .16), (.01, .13, .14), (.0, -.13, .13), (-.02, .0, .17)]
    for (x, y, r) in base:
        r *= rng.uniform(.88, 1.12)
        x, y = x + rng.uniform(-.03, .03), y + rng.uniform(-.03, .03)
        lum.append(((x, y, r * .98), (r, r, r * 1.0)))
        m.ball((x, y, r * .95), (r * .84, r * .84, r * .86), 'leaf:dark', 10, 7, rnd=.1)
    lumps_cloud(m, lum, 38000, 'leaf:berry', .0165, 980 + v, soft=.55)
    skirt(m, .20, 10)
    C = np.array([c for c, r in lum])
    Rr = np.array([r for c, r in lum])
    n = [0, 9, 20, 34, 52][step]
    k = 0
    while k < n:
        i = rng.randrange(len(lum))
        a, e = rng.uniform(-2.9, 1.3), math.asin(rng.uniform(-.1, .97))
        d = V3(math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))
        p = C[i] + d * Rr[i] * 1.06
        if np.any(np.sum(((p - C) / Rr) ** 2, 1) < 1.0):
            continue
        k += 1
        for j in range(rng.randint(2, 4)):
            m.ball(p + V3(rng.gauss(0, .012), rng.gauss(0, .012), rng.gauss(0, .010)), .0135, 'berry', 8, 6)


def bones(m, v=0):
    """ossements"""
    rng = m.rng = random.Random(1100 + v)
    mt = 'plain:#e6dfcd'
    m.ball((.20, -.02, .045), (.050, .042, .044), mt, 12, 8)
    m.ball((.235, -.045, .028), (.030, .026, .024), mt, 9, 6)
    for s in (-1, 1):
        m.ball((.238, -.03 + s * .016 - .012, .050), .011, 'black', 7, 5)
    m.tube([(.12, 0, .02), (-.05, .01, .03), (-.20, .0, .02)], .011, mt, 7)
    for i in range(6):
        x = .08 - i * .038
        for s in (-1, 1):
            m.tube([(x, 0, .03), (x - .01, s * .045, .055), (x - .02, s * .075, .008)], [.007, .006, .004], mt, 6)
    for (a, b) in (((-.20, .03), (-.36, .10)), ((-.20, -.03), (-.34, -.12)), ((.05, .10), (.15, .20)), ((.02, -.12), (-.10, -.22))):
        p, q = V3(a[0], a[1], .012), V3(b[0], b[1], .012)
        m.tube([p, q], .009, mt, 7)
        for e in (p, q):
            m.ball(e, .014, mt, 7, 5)


# ---------------------------------------------------------------- petits décors plats
def _flowers(m, col, n, r=.16, h=.085, size=.017):
    rg = m.rng
    for i in range(n):
        a, q = rg.uniform(0, 6.28), r * math.sqrt(rg.random())
        x, y = math.cos(a) * q, math.sin(a) * q
        hh = h * rg.uniform(.7, 1.25)
        t = V3(x + rg.gauss(0, .012), y + rg.gauss(0, .012), hh)
        m.tube([(x, y, 0), t], .0028, 'leaf:grass', 4)
        for k in range(5):
            b = 2 * math.pi * k / 5 + a
            e = V3(math.cos(b), math.sin(b), .35) * size
            s = V3(-math.sin(b), math.cos(b), 0) * size * .55
            m.quads(np.array([[t, t + e * .6 + s, t + e * 1.1, t + e * .6 - s]]), 'plain:' + col, [rg.random()])
        m.ball(t + V3(0, 0, .003), size * .28, 'plain:#d9b02a', 6, 4)
    for i in range(int(n * .8)):
        a, q = rg.uniform(0, 6.28), r * math.sqrt(rg.random())
        tuft(m, math.cos(a) * q, math.sin(a) * q, 5, .055 * rg.uniform(.7, 1.2), .02)


def d_tuft(m, v):
    for i in range(3 + v):
        tuft(m, m.rng.gauss(0, .06), m.rng.gauss(0, .06), 11, .085 * m.rng.uniform(.7, 1.3), .03, 'leaf:grass' if v < 3 else 'leaf:dry')


def d_fern(m, v):
    rg = m.rng
    for i in range(7):
        a = 2 * math.pi * (i + rg.uniform(-.2, .2)) / 7
        d = V3(math.cos(a), math.sin(a), 0)
        s = V3(-d[1], d[0], 0)
        L = rg.uniform(.13, .18)
        P = [d * L * t + V3(0, 0, .085 * math.sin(math.pi * min(1, t * .95)) + .01) for t in np.linspace(0, 1, 9)]
        for j in range(1, 9):
            w = .040 * (1 - j / 9.5)
            for g in (-1, 1):
                e = P[j] + s * g * w + d * .012 - V3(0, 0, .008)
                m.quads(np.array([[P[j] - d * .008, e - d * .006, e + d * .006, P[j] + d * .008]]), 'leaf:dark' if v else 'leaf', [rg.random()])


def d_stones(m, v):
    rg = m.rng
    for i in range(3 + v * 2):
        a, q = rg.uniform(0, 6.28), .12 * math.sqrt(rg.random())
        r = rg.uniform(.022, .050) * (1.15 if i == 0 else .8)
        m.rock((math.cos(a) * q, math.sin(a) * q, r * .25), (r, r * .85, r * .66), rg.choice(['rock', 'rock:brown']), 10, 7, 9)
    for i in range(2):
        tuft(m, rg.gauss(0, .10), rg.gauss(0, .08), 6, .06, .02)


def d_bush(m, v):
    rg = m.rng
    lum = []
    for i in range(3):
        r = rg.uniform(.055, .080)
        lum.append(((rg.uniform(-.07, .07), rg.uniform(-.05, .05), r * .85), (r, r, r * .9)))
        m.ball(lum[-1][0], r * .82, 'leaf:shade', 9, 6, rnd=.2)
    lumps_cloud(m, lum, 44000, ['leaf', 'leaf:olive', 'leaf:dark'][v % 3], .0140, 60 + v, soft=.6)


def d_reeds(m, v):
    rg = m.rng
    for i in range(15):
        x, y = rg.gauss(0, .07), rg.gauss(0, .05)
        h = rg.uniform(.16, .30)
        a = rg.uniform(0, 6.28)
        l = rg.uniform(.02, .07)
        b, t = V3(x, y, 0), V3(x + math.cos(a) * l, y + math.sin(a) * l, h)
        s = V3(-math.sin(a), math.cos(a), 0) * .006
        q = (b + t) / 2 + V3(0, 0, .02)
        m.add([b - s, b + s, q + s, q - s, t], [(0, 1, 2, 3), (3, 2, 4)], 'leaf:grass' if rg.random() < .7 else 'leaf:dry')
        if i % 4 == 0:
            m.tube([(x, y, 0), (x, y, h * .98)], .004, 'leaf:dry', 5)
            m.tube([(x, y, h * .80), (x, y, h * .97)], .0105, 'plain:#5c3a1e', 7)


def d_mush(m, v):
    rg = m.rng
    for i in range(4):
        x, y, r = rg.gauss(0, .05), rg.gauss(0, .04), rg.uniform(.016, .028)
        m.tube([(x, y, 0), (x, y, r * 1.5)], r * .34, 'plain:#e9e0cc', 7)
        m.ball((x, y, r * 1.5), (r, r, r * .62), 'plain:' + ('#a8482c' if v else '#a07a4c'), 10, 6)


def d_log(m, v):
    rg = m.rng
    a = -.4 + v * 1.1
    d = V3(math.cos(a), math.sin(a), 0)
    m.tube([-d * .17 + V3(0, 0, .03), d * .17 + V3(0, 0, .03)], [.036, .030], 'bark', 10, cap=False)
    m.tube([-d * .175 + V3(0, 0, .03), -d * .165 + V3(0, 0, .03)], [.034, .035], 'wood:light', 10, smooth=False)
    for i in range(4):
        tuft(m, rg.gauss(0, .12), rg.gauss(0, .07), 7, .06, .02)


def d_clover(m, v):
    """plaque d'herbe grasse / feuilles mortes"""
    rg = np.random.RandomState(80 + v)
    n = 240
    a, q = rg.uniform(0, 6.28, n), .20 * np.sqrt(rg.uniform(size=n))
    P = np.stack([np.cos(a) * q, np.sin(a) * q, rg.uniform(.006, .022, n)], 1)
    leaf_quads(m, P, V3(0, 0, 1) + rg.normal(size=(n, 3)) * .35, .0125, ['leaf', 'leaf:autumn'][v % 2], rg.uniform(size=n), rg)


DECALS = [('tuft0', d_tuft, 0), ('tuft1', d_tuft, 1), ('tuft2', d_tuft, 2), ('dry0', d_tuft, 3),
          ('white', lambda m, v: _flowers(m, '#f4f1e6', 9), 0), ('yellow', lambda m, v: _flowers(m, '#edc62e', 10), 0),
          ('poppy', lambda m, v: _flowers(m, '#cf3a22', 7, size=.020), 0), ('blue', lambda m, v: _flowers(m, '#6a74d6', 9), 0),
          ('fern0', d_fern, 0), ('fern1', d_fern, 1), ('stones0', d_stones, 0), ('stones1', d_stones, 1), ('stones2', d_stones, 2),
          ('bush0', d_bush, 0), ('bush1', d_bush, 1), ('reeds0', d_reeds, 0), ('reeds1', d_reeds, 1), ('mush0', d_mush, 0), ('mush1', d_mush, 1),
          ('log0', d_log, 0), ('clover', d_clover, 0), ('leaves', d_clover, 1)]
