"""Royaumes — modèles 3D des bâtiments (créations originales)."""
import math, random
import numpy as np
from kit import *


V3 = lambda *p: np.array(p, float)


# ---------------------------------------------------------------- pièces communes
def paving(m, x0, y0, x1, y1, s=.17, z=.012, mt='stone', hole=None, rag=.0):
    """dallage de pierres irrégulières (coordonnées du jeu)"""
    rng = m.rng
    y = y0
    while y < y1 - 1e-3:
        h = min(s * rng.uniform(.8, 1.2), y1 - y)
        if y1 - y - h < s * .4:
            h = y1 - y
        x = x0
        while x < x1 - 1e-3:
            w = min(s * rng.uniform(.9, 1.9), x1 - x)
            if x1 - x - w < s * .5:
                w = x1 - x
            cx, cy = x + w / 2, y + h / 2
            edge = min(cx - x0, x1 - cx, cy - y0, y1 - cy)
            if not (hole and hole(cx, cy)) and not (edge < s and rng.random() < rag):
                m.box((cx, -cy, z / 2 + rng.uniform(-.003, .003)), (w - .014, h - .014, z + .012), mt, jit=.005)
            x += w
        y += h


def round_wall(m, x, y, r, z0, z1, row=.10, mt='stone', depth=.018, core='mortar', full=False, taper=0.0, rng=None):
    """tour ronde : une boîte par pierre, sur la moitié visible"""
    rng = rng or m.rng
    m.cyl((x, -y, z0), (x, -y, z1 - .002), r, r * (1 - taper), core, 28, smooth=True)
    z = z0
    while z < z1 - 1e-4:
        h = min(row * rng.uniform(.85, 1.15), z1 - z)
        if z1 - z - h < row * .4:
            h = z1 - z
        rr = r * (1 - taper * (z + h / 2 - z0) / max(1e-6, z1 - z0))
        a = rng.uniform(0, .5)
        end = a + 2 * math.pi
        while a < end - .02:
            l = row * rng.uniform(1.0, 1.9) / rr
            l = min(l, end - a)
            t = a + l / 2
            c, s_ = math.cos(t), math.sin(t)
            if full or c * .707 - s_ * .707 > -.32:
                d = depth * rng.uniform(.5, 1.3)
                R = np.stack([V3(-s_, c, 0), V3(-c, -s_, 0), V3(0, 0, 1)], 1)
                m.box((x + c * (rr + d / 2 - .012), -y + s_ * (rr + d / 2 - .012), z + h / 2), (l * rr - .010, d + .03, h - .010), mt, R=R, jit=.004)
            a += l
        z += h


def cone_roof(m, x, y, r, z, rise, mt='slate', row=.060, wid=.070, thick=.012, knob=True):
    """toit conique couvert d'ardoises"""
    c0 = V3(x, -y, 0)
    m.tube([c0 + V3(0, 0, z), c0 + V3(0, 0, z + rise)], [r, .004], 'wood:dark', 26, smooth=False)
    S = math.hypot(r, rise)
    n = max(3, int(S / row))
    rs = S / n
    tilt = math.atan2(thick * 1.1, rs)
    for i in range(n):
        t = i / n
        rr = r * (1 - t)
        k = max(5, int(2 * math.pi * rr / wid))
        for j in range(k):
            a = 2 * math.pi * (j + (.5 if i % 2 else 0) + m.rng.uniform(-.06, .06)) / k
            c, s_ = math.cos(a), math.sin(a)
            if c * .707 - s_ * .707 < -.45:
                continue
            e = V3(c, s_, 0)
            wx = V3(-s_, c, 0)
            up = V3(-c * r, -s_ * r, rise) / S
            nr = np.cross(wx, up)
            if nr[2] < 0:
                nr = -nr
            ln = rs * 1.7
            p = c0 + e * rr + V3(0, 0, z + rise * t) + up * (ln / 2 - rs * .12) + nr * thick
            w = 2 * math.pi * rr / k * .97
            m.box(p, (w, ln, thick), mt, R=np.stack([wx, up, nr], 1) @ rotx(-tilt), jit=.002, tx=min(.9, rs * 1.7 / max(.02, S * (1 - t))) * 0)
    if knob:
        m.tube([c0 + V3(0, 0, z + rise - .05), c0 + V3(0, 0, z + rise + .07)], [.022, .006], 'metal:dark', 8)


def crenels(m, x0, y0, x1, y1, z, h=.10, w=.10, gap=.085, t=.075, mt='stone', sides='LRKB'):
    """créneaux au bord d'une terrasse rectangulaire"""
    for side in sides:
        hh = {'L': y1, 'R': x1, 'K': -y0, 'B': -x0}[side]
        W = Wall(m, side, hh)
        a, b = (x0, x1) if side in 'LK' else (y0, y1)
        n = max(2, int(round((b - a + gap) / (w + gap))))
        ww = (b - a - gap * (n - 1)) / n
        for i in range(n):
            u = a + i * (ww + gap)
            W.box(u, u + ww, z, z + h * m.rng.uniform(.94, 1.06), -t, .012, mt, jit=.005)
        W.box(a, b, z - .035, z + .004, -t, .022, mt, jit=.003)


def machicolation(m, x0, y0, x1, y1, z, mt='stone', sides='LR', s=.10, out=.05):
    """corbeaux qui portent un couronnement"""
    for side in sides:
        W = Wall(m, side, y1 if side == 'L' else x1)
        a, b = (x0, x1) if side == 'L' else (y0, y1)
        n = max(2, int(round((b - a) / s)))
        for i in range(n + 1):
            u = a + (b - a) * i / n
            W.box(u - .018, u + .018, z - .09, z, -.01, out, mt, jit=.003)
            W.box(u - .018, u + .018, z - .14, z - .085, -.01, out * .55, mt, jit=.003)


def voussoirs(m, W, u0, u1, z0, z1, w0=0.0, d=.035, t=.055, mt='stone:light', jamb=True):
    """encadrement d'arc en plein cintre : claveaux et piédroits"""
    r = (u1 - u0) / 2
    um = (u0 + u1) / 2
    zs = z1 - r
    k = max(7, int(math.pi * r / .065) | 1)
    for i in range(k):
        a0, a1 = math.pi * i / k, math.pi * (i + 1) / k
        a = (a0 + a1) / 2
        c = W.p(um - math.cos(a) * (r + t / 2), zs + math.sin(a) * (r + t / 2), w0 + d / 2 - .01)
        rad = W.u * -math.cos(a) + V3(0, 0, 1) * math.sin(a)
        tg = np.cross(W.w, rad)
        m.box(c, (t, (r + t / 2) * (a1 - a0) * .94, d + .02), mt, R=np.stack([rad, tg, W.w], 1), jit=.003)
    if jamb:
        for s, u in ((-1, u0), (1, u1)):
            z = z0
            i = 0
            while z < zs - .01:
                h = min(.085, zs - z)
                b = t * (1.35 if i % 2 else .95)
                W.box(min(u, u + s * b), max(u, u + s * b), z + .004, z + h - .004, w0 - .01, w0 + d, mt, jit=.003)
                z += h
                i += 1


def opening(m, W, u0, u1, z0, z1, fill='black', arch=True, w=.006):
    """baie sombre au nu du mur"""
    r = (u1 - u0) / 2 if arch else 0
    W.box(u0, u1, z0, z1 - r, -.05, w, fill)
    if arch:
        um = (u0 + u1) / 2
        m.cyl(W.p(um, z1 - r, -.05), W.p(um, z1 - r, w), r, r, fill, 22, smooth=False)


def arcade(m, W, spans, z0, z_top, deep, mt='stone', u_min=None, u_max=None, trim='stone:light'):
    """mur percé d'arcs réels (profondeur vraie) ; spans = [(u0, u1, hauteur de clé)]"""
    ends = [u_min] + [x for s in spans for x in s[:2]] + [u_max]
    for i in range(0, len(ends), 2):
        a, b = ends[i], ends[i + 1]
        if b - a > .01:
            W.box(a, b, z0, z_top, -deep, 0, 'mortar')
            W.stones(a, b, z0, z_top, .085, mt, (), .022)
    for (a, b, zk) in spans:
        r = (b - a) / 2
        um = (a + b) / 2
        zs = zk - r
        n = 16
        for i in range(n):
            u0, u1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            c = max(abs(u0 - um), abs(u1 - um)) * .985
            zz = zs + math.sqrt(max(0, r * r - c * c))
            W.box(u0 - .001, u1 + .001, zz, z_top, -deep, .0, 'mortar', rnd=.5)
        # parement au-dessus de l'arc
        z = zk + .055
        if z_top - z > .02:
            W.stones(a - .02, b + .02, z, z_top, .075, mt, (), .020)
        for s in (-1, 1):
            for j in range(3):
                zz = zs + r * (.45 + .28 * j)
                u = um + s * (r + .055)
                c = math.sqrt(max(0, 1 - ((zz - zs) / (r + .055)) ** 2)) * (r + .055)
                e = um + s * c
                f = um + s * r
                if abs(f - e) > .02:
                    W.box(min(e, f), max(e, f), zz - .035, zz + .035, -.02, .016, mt, jit=.003)
        voussoirs(m, W, a, b, z0, zk, 0, .040, .055, trim)


def hay(m, x, y, s=.16, z=0.0, rot=0.0):
    """botte de foin"""
    m.push((x, -y, z), rotz(rot))
    m.box((0, 0, s * .45), (s * 1.5, s * .95, s * .85), 'thatch:hay', jit=.012)
    for i in range(70):
        f = m.rng.choice(((0, 0, 1), (0, -1, 0), (1, 0, 0)))
        p = V3(m.rng.uniform(-.75, .75) * s, m.rng.uniform(-.47, .47) * s, s * .45 + m.rng.uniform(-.42, .42) * s)
        if f[2]:
            p[2] = s * .87
        elif f[1]:
            p[1] = -s * .475
        else:
            p[0] = s * .75
        d = V3(m.rng.gauss(0, 1), m.rng.gauss(0, 1), m.rng.gauss(0, .5))
        d /= np.linalg.norm(d)
        m.beam(p - d * .03, p + d * .03, .004, .004, 'thatch:hay')
    for q in (-.4, .4):
        m.box((q * s, 0, s * .45), (.010, s * .985, s * .89), 'fabric:linen')
    m.pop()


def heap(m, x, y, r, n, mt, s=(.03, .055), h=.6, seed=2, gold=0.0):
    """tas de cailloux ou de minerai"""
    rng = random.Random(seed)
    for i in range(n):
        a, q = rng.uniform(0, 6.28), math.sqrt(rng.random())
        z = (1 - q) * r * h * rng.uniform(.6, 1.0)
        m.rock((x + math.cos(a) * q * r, -y + math.sin(a) * q * r, z + .012), rng.uniform(*s), 'gold' if rng.random() < gold else mt, 9, 6, 8)


def fence(m, pts, h=.17, mt='wood:grey', rails=2, step=.24):
    """clôture de piquets et de traverses ; pts en coordonnées du jeu"""
    rng = m.rng
    for (a, b) in zip(pts[:-1], pts[1:]):
        a, b = V3(a[0], -a[1], 0), V3(b[0], -b[1], 0)
        L = np.linalg.norm(b - a)
        n = max(1, int(round(L / step)))
        for i in range(n + 1):
            p = a + (b - a) * i / n
            m.beam(p, p + V3(rng.uniform(-.008, .008), rng.uniform(-.008, .008), h * rng.uniform(.95, 1.15)), .030, .030, mt, jit=.003)
        for r in range(rails):
            z = h * (.42 + .42 * r)
            for i in range(n):
                p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
                m.beam(p + V3(0, 0, z + rng.uniform(-.008, .008)), q + V3(0, 0, z + rng.uniform(-.008, .008)), .018, .026, mt, jit=.003, ext=.012)


def torch(m, W, u, z):
    m.beam(W.p(u, z - .06, .01), W.p(u, z + .01, .055), .012, .012, 'metal:dark')
    m.tube([W.p(u, z - .01, .055), W.p(u, z + .055, .060)], [.010, .020], 'wood:dark', 7)
    m.tube([W.p(u, z + .05, .060), W.p(u, z + .085, .060), W.p(u, z + .13, .062)], [.018, .022, .002], 'fire', 8)


def shield_on(m, W, u, z, r=.07, mt='paint'):
    c = W.p(u, z, .02)
    m.cyl(c, c + W.w * .012, r, r * .96, mt, 16, smooth=False)
    m.tube([c + W.w * .004, c + W.w * .016], r * 1.05, 'metal:dark', 16, cap=False, smooth=False)
    m.ball(c + W.w * .016, (r * .26,) * 3, 'metal:steel', 9, 6)


def cart(m, x, y, rot=0.0, load='sack', s=1.0):
    """charrette à deux roues"""
    m.push((x, -y, 0), rotz(rot), s)
    r = .115
    for sy in (-1, 1):
        cw(m, V3(0, sy * .165, r), r)
        m.beam((-.24, sy * .10, .125), (.44, sy * .085, .105), .026, .030, 'wood')
    m.beam((0, -.17, r), (0, .17, r), .030, .030, 'wood:dark')
    for i in range(5):
        m.box((-.02, -.10 + .05 * i, .150), (.46, .046, .016), 'wood:light', jit=.002)
    for sy in (-1, 1):
        for i in range(2):
            m.box((-.02, sy * .128, .185 + i * .045), (.46, .014, .040), 'wood:light', jit=.002)
        for q in (-.23, 0, .19):
            m.beam((q, sy * .138, .14), (q, sy * .145, .26), .022, .018, 'wood')
    m.box((-.245, 0, .205), (.014, .25, .085), 'wood:light', jit=.002)
    m.beam((.36, 0, .02), (.36, 0, .11), .022, .022, 'wood')
    if load == 'sack':
        for (a, b) in ((-.14, -.05), (-.02, .05), (.10, -.03)):
            sack(m, a, b, .155, .055, rot=a * 9)
    elif load == 'hay':
        for i in range(150):
            p = V3(m.rng.uniform(-.24, .20), m.rng.uniform(-.13, .13), .17)
            p[2] += .17 * (1 - (abs(p[1]) / .15) ** 2) * m.rng.random() ** .4
            d = V3(m.rng.gauss(0, 1), m.rng.gauss(0, 1), m.rng.gauss(0, .5))
            d /= np.linalg.norm(d)
            m.beam(p - d * .06, p + d * .06, .008, .008, 'thatch:hay')
        m.ball((-.02, 0, .19), (.22, .12, .12), 'thatch:hay', 12, 8, noise=.15)
    elif load in ('stone', 'gold'):
        rg = random.Random(4)
        for i in range(26):
            m.rock((rg.uniform(-.20, .17), rg.uniform(-.09, .09), .17 + .07 * rg.random()), rg.uniform(.03, .045), 'gold' if load == 'gold' and rg.random() < .55 else 'rock', 9, 6, 8)
    m.pop()


def cw(m, c, r=.11, w=.030, spokes=4, ax=(0, 1, 0), mt='wood'):
    """roue de charrette"""
    ax = np.asarray(ax, float) / np.linalg.norm(ax)
    M = basis(ax, (0, 0, 1))
    n = 18
    V, F = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        d = M[:, 0] * math.cos(a) + M[:, 1] * math.sin(a)
        for (rr, t) in ((r, -.5), (r, .5), (r * .82, .5), (r * .82, -.5)):
            V.append(c + d * rr + ax * w * t)
    for i in range(n):
        j = (i + 1) % n
        for q in range(4):
            F.append((i * 4 + q, i * 4 + (q + 1) % 4, j * 4 + (q + 1) % 4, j * 4 + q))
    m.add(V, F, mt)
    for i in range(spokes):
        a = math.pi * i / spokes + .2
        d = M[:, 0] * math.cos(a) + M[:, 1] * math.sin(a)
        m.beam(c - d * r * .86, c + d * r * .86, w * .5, w * .5, mt, up=ax)
    m.cyl(c - ax * w * .9, c + ax * w * .9, r * .2, r * .2, 'wood:dark', 10, smooth=False)
    m.tube([c + ax * w * .5, c + ax * w * .55], r * 1.005, 'metal:rust', 18, cap=False, smooth=False)


def well(m, x, y):
    """puits couvert"""
    round_wall(m, x, y, .135, 0, .15, .05, 'stone:grey', .014, full=True)
    m.cyl((x, -y, .148), (x, -y, .152), .105, .105, 'black', 18, smooth=False)
    for s in (-1, 1):
        m.beam((x + s * .14, -y, .0), (x + s * .14, -y, .42), .026, .026, 'wood:beam')
    m.cyl((x - .15, -y, .32), (x + .15, -y, .32), .018, .018, 'wood:light', 8)
    m.tube([(x + .02, -y, .32), (x + .02, -y, .20)], .004, 'fabric:linen', 4)
    m.cyl((x + .02, -y, .145), (x + .02, -y, .205), .028, .034, 'wood:light', 10)
    gable_roof(m, x - .15, y - .09, x + .15, y + .09, .42, .12, 'x', 'shingle', .040, .050, over=.03, eave=.03, thick=.008, sag=0, ridge=False)


def timber_front(m, W, u0, u1, z0, z1, posts, rails=(), braces=(), t=0.045, d=0.018, mt='wood:beam'):
    """colombage : poteaux, traverses, écharpes"""
    W.box(u0, u1, z0, z0 + t, 0, d * 1.3, mt, jit=0.002)
    W.box(u0, u1, z1 - t, z1, 0, d * 1.3, mt, jit=0.002)
    for u in posts:
        W.box(u - t / 2, u + t / 2, z0, z1, 0, d, mt, jit=0.0025)
    for (a, b, z) in rails:
        W.box(a, b, z - t * .4, z + t * .4, 0, d * .9, mt, jit=0.002)
    for (a, za, b, zb) in braces:
        W.beam(a, za, b, zb, t * .85, d * .8, mt)


def b_house(m, v=0):
    """maison à colombage : socle de pierre, étage en encorbellement ; 0 = tuiles, 1 = symétrique au crépi clair, 2 = chaume"""
    yard(m, 1.0, 0.03)
    if v == 1:
        m.push((0, 0, 0), np.array([[0, -1.0, 0], [-1.0, 0, 0], [0, 0, 1.0]]))
        _house(m, 'tile', 'plaster:white', 11)
        m.pop()
    else:
        _house(m, *(('tile', 'plaster', 5) if v == 0 else ('thatch', 'plaster:ochre', 17)))
    # fanion sur le pignon
    x, y = (0, .90) if v == 1 else (.90, 0)
    flagpole(m, x, y, .92, 1.47, .010)
    flag(m, x, y, 1.45, .24, .15, phase=.6 + v)


def _house(m, roof, plaster, seed):
    X, Y = 0.74, 0.58
    zf, zw = 0.13, 0.56
    stone_block(m, -X, -Y, X, Y, 0, zf, 0.075, 'stone', depth=0.03)
    m.bx(-X + .02, -Y + .02, zf, X - .02, Y - .02, zw, plaster)
    L = Wall(m, 'L', Y - .02)
    Rr = Wall(m, 'R', X - .02)
    # façade gauche (longue)
    timber_front(m, L, -X + .02, X - .02, zf, zw, [-X + .045, -0.44, -0.10, 0.14, 0.44, X - .045],
                 rails=[(-0.10, X - .02, 0.31)], braces=[(-X + .06, zf + .03, -0.46, zw - .04), (0.46, zw - .04, X - .06, zf + .03)])
    door(m, L, -0.385, -0.155, 0.02, 0.40, arch=False, mt='wood:red')
    L.box(-0.45, -0.09, 0.0, 0.035, 0, 0.12, 'stone:light', jit=0.004)
    window(m, L, 0.20, 0.38, 0.26, 0.43, shutters='paint')
    # pignon droit
    timber_front(m, Rr, -Y + .02, Y - .02, zf, zw, [-Y + .045, -0.2, 0.2, Y - .045], rails=[], braces=[(-Y + .06, zw - .04, -0.22, zf + .04), (0.22, zf + .04, Y - .06, zw - .04)])
    window(m, Rr, -0.10, 0.10, 0.25, 0.42, shutters='paint')
    # pignon (triangle) en plâtre + colombage
    rise = 0.56
    ov = 0.05
    m.bx(-X - .0, -Y - ov + .02, zw, X + ov, Y + ov, zw + .05, 'wood:beam')
    G = X + ov - 0.02
    yb = Y + ov
    zb = zw + .05
    m.add([(G, -yb, zb), (G, yb, zb), (G, 0, zb + rise)], [(0, 1, 2)], plaster)
    m.add([(-G, -yb, zb), (-G, yb, zb), (-G, 0, zb + rise)], [(2, 1, 0)], plaster)
    WG = Wall(m, 'R', G)
    k = rise / yb
    WG.box(-0.022, 0.022, zb, zb + rise - 0.06, 0, .018, 'wood:beam')
    WG.box(-yb * .62, yb * .62, zb + rise * .36 - .02, zb + rise * .36 + .02, 0, .020, 'wood:beam')
    for s in (-1, 1):
        WG.beam(s * 0.34, zb, s * 0.02, zb + rise * .36, .036, .015, 'wood:beam')
        WG.beam(s * (yb - .03), zb + .01, s * 0.01, zb + rise - .03, .045, .019, 'wood:beam')
    window(m, WG, -0.075, 0.075, zb + .045, zb + .165, shutters=None)
    if roof == 'tile':
        gable_roof(m, -X - ov, -yb, X + ov, yb, zb, rise, 'x', 'tile', 0.062, 0.078, over=0.085, eave=0.10, sag=0.016)
    else:
        e, o = .12, .10
        x0, x1, zl, zt = -X - ov - o, X + ov + o, zb - k * e, zb + rise
        A, B = V3(x0, -yb - e, zl), V3(x1, -yb - e, zl)
        C, D = V3(x1, 0, zt), V3(x0, 0, zt)
        A2, B2 = V3(x1, yb + e, zl), V3(x0, yb + e, zl)
        thatch_slope(m, A, B, C, D, 'thatch', 8, .070, 190, .21)
        thatch_slope(m, A2, B2, D, C, 'thatch', 8, .070, 130, .21)
        m.tube([D + V3(-.02, 0, .068), (C + D) / 2 + V3(0, 0, .060), C + V3(.02, 0, .068)], .050, 'thatch:old', 10)
        for i in range(9):
            q = D + (C - D) * (i + .5) / 9
            m.tube([q + V3(0, -.075, .040), q + V3(0, 0, .124), q + V3(0, .075, .040)], .007, 'wood:dark', 5)
    # cheminée
    cx, cy = -0.34, -0.20
    m.push((cx, -cy, 0))
    z0 = zb + rise * .45
    stone_block(m, -.085, -.075, .085, .075, z0, zb + rise + .20, 0.055, 'stone:grey', depth=0.012)
    m.box((0, 0, zb + rise + .215), (.215, .195, .035), 'stone:light', jit=.004)
    m.box((0, 0, zb + rise + .235), (.12, .10, .02), 'black')
    m.pop()
    # auvent en tissu à la couleur du joueur au-dessus de la porte
    for u in (-0.44, -0.10):
        m.beam(L.p(u, .42, .0), L.p(u, .36, .23), .018, .018, 'wood:beam')
    m.grid(lambda a, v: L.p(-0.47 + .40 * a, .47 - .115 * v - .012 * math.sin(math.pi * a) * v, .01 + .25 * v) + np.array([0, 0, .008 * math.sin(a * 22) * v]), 16, 5, 'cloth')
    m.grid(lambda a, v: L.p(-0.47 + .40 * a, .355 - .05 * v * (0.6 + .4 * abs(math.sin(a * math.pi * 5))) + .008 * math.sin(a * 22) - .012 * math.sin(math.pi * a), .26 + .004 * v), 40, 2, 'cloth:mid')
    # vie quotidienne
    barrel(m, 0.60, 0.80, .062, .155)
    sack(m, 0.77, 0.80, r=.050, rot=.4)
    logs(m, 0.87, -0.22, 3, .034, .40, 'y')
    around(m, -X, -Y, X, Y, 34, seed=seed)


def b_tc(m, v=0):
    """forum : halle de pierre à arcades, étage à colombage, grand toit d'ardoise et beffroi"""
    paving(m, -1.96, -1.96, 1.96, 1.96, .20, .010, 'stone:warm', hole=lambda x, y: x < 1.0 and y < 1.0 and x > -1.2 and y > -1.2, rag=.55)
    yard(m, 2.0, .02, z=.002)
    B = 1.34
    z1, z2 = .66, 1.16
    # rez-de-chaussée : arcades sur les deux faces visibles
    m.bx(-B, -B + .34, 0, B - .34, B, z1, 'plaster:ochre')
    m.bx(-B, -B, 0, -B + .05, B, z1, 'stone')
    L, R_ = Wall(m, 'L', B), Wall(m, 'R', B)
    sp = [(-1.12, -.66, .50), (-.50, -.04, .50), (.12, .58, .50), (.74, 1.16, .50)]
    arcade(m, L, sp, 0, z1, .13, 'stone', -B, B)
    arcade(m, R_, [(-1.16, -.74, .50), (-.58, -.12, .50), (.04, .50, .50), (.66, 1.12, .50)], 0, z1, .13, 'stone', -B, B)
    m.bx(-B, -B, z1 - .06, B, B, z1, 'wood:dark')
    for (x, y) in ((B, B), (-B, B), (B, -B)):
        quoins(m, x, y, 0, z1, 'stone:light', .10, .10, .035, 1 if x > 0 else -1, 1 if y > 0 else -1)
    # portes au fond des arcades
    Li, Ri = Wall(m, 'L', B - .34), Wall(m, 'R', B - .34)
    door(m, Li, -.42, -.12, .02, .40, mt='wood:red')
    door(m, Ri, -.50, -.20, .02, .40, mt='wood:red')
    # bandeau de pierre
    for W in (L, R_):
        W.box(-B - .05, B + .05, z1 - .03, z1 + .03, 0, .06, 'stone:light', jit=.003)
    # étage à colombage
    E = B + .06
    m.bx(-E, -E, z1 + .02, E, E, z2, 'plaster')
    L2, R2 = Wall(m, 'L', E), Wall(m, 'R', E)
    posts = [-E + .03, -.98, -.62, -.31, 0, .31, .62, .98, E - .03]
    br = [(-E + .05, z1 + .06, -1.0, z2 - .04), (1.0, z2 - .04, E - .05, z1 + .06), (-.60, z2 - .04, -.33, z1 + .06), (.33, z1 + .06, .60, z2 - .04)]
    for W in (L2, R2):
        timber_front(m, W, -E, E, z1 + .02, z2, posts, [(-E, E, z1 + .17)], br, .046, .018)
        for u in (-.80, -.155, .155, .80):
            window(m, W, u - .075, u + .075, z1 + .22, z1 + .38, shutters='paint' if abs(u) > .5 else None)
    # grand toit
    pyramid_roof(m, -E - .10, -E - .10, E + .10, E + .10, z2, .92, 'slate', .066, .080, top=.40)
    # lucarnes
    for (side, sgn) in (('L', 1), ('R', 1)):
        for u in (-.55, .55):
            W = Wall(m, side, E - .22)
            W.box(u - .10, u + .10, z2 + .16, z2 + .46, -.34, 0, 'plaster')
            window(m, W, u - .055, u + .055, z2 + .27, z2 + .40)
            a, b = W.p(u - .15, z2 + .43, .05), W.p(u, z2 + .58, .05)
            c = W.p(u + .15, z2 + .43, .05)
            n = -W.w * .50
            tile_roof(m, a, a + n, b + n, b, 'slate', .05, .06, .010)
            tile_roof(m, c + n, c, b, b + n, 'slate', .05, .06, .010)
            m.add([W.p(u - .12, z2 + .44, .004), W.p(u + .12, z2 + .44, .004), W.p(u, z2 + .56, .004)], [(0, 1, 2)], 'plaster')
    # beffroi
    zb = z2 + .86
    T = .30
    m.bx(-T - .06, -T - .06, zb - .10, T + .06, T + .06, zb + .06, 'wood:beam')
    m.bx(-T + .06, -T + .06, zb, T - .06, T - .06, zb + .42, 'black')
    for (x, y) in ((-T, -T), (T, -T), (-T, T), (T, T)):
        m.beam((x, -y, zb), (x, -y, zb + .46), .06, .06, 'wood:beam')
    for side in 'LR':
        W = Wall(m, side, T)
        W.box(-T, T, zb + .04, zb + .16, -.03, .015, 'wood', jit=.003)
        W.box(-T, T, zb + .38, zb + .46, -.03, .02, 'wood:beam')
        W.box(-.02, .02, zb + .16, zb + .38, -.03, .015, 'wood:beam')
        for s in (-1, 1):
            W.beam(s * T, zb + .24, s * (T - .12), zb + .38, .03, .015, 'wood:beam')
    m.tube([(0, 0, zb + .36), (0, 0, zb + .30), (0, 0, zb + .20), (0, 0, zb + .17)], [.03, .06, .085, .10], 'metal:bronze', 14)
    pyramid_roof(m, -T - .09, -T - .09, T + .09, T + .09, zb + .46, .52, 'slate', .050, .060)
    flagpole(m, 0, 0, zb + .95, zb + 1.38, .012)
    flag(m, 0, 0, zb + 1.36, .40, .24, phase=.4)
    # bannières du joueur
    for u in (-.58, .66):
        banner(m, L, u if u > 0 else u, .60 + .02, .13, .34, off=.075)
    for u in (-.66, .58):
        banner(m, R_, u, .62, .13, .34, off=.075)
    for (x, y) in ((-1.72, 1.72), (1.72, 1.72), (1.72, -1.72)):
        m.box((x, -y, .05), (.16, .16, .10), 'stone:light', jit=.004)
        flagpole(m, x, y, .08, 1.00, .014)
        flag(m, x, y, .98, .34, .20, phase=x + y)
    # vie de la place
    well(m, 1.62, .10)
    barrel(m, -1.25, 1.62, .062, .155)
    barrel(m, -1.10, 1.70, .058, .145)
    crate(m, -.78, 1.66, .15, rot=.3)
    sack(m, -.60, 1.70, r=.052)
    cart(m, .62, 1.66, .06, 'sack')
    logs(m, 1.68, -.95, 3, .045, .46, 'y')
    crate(m, 1.62, .80, .15, rot=.1)
    crate(m, 1.66, .98, .12, rot=.5)
    around(m, -B, -B, B, B, 30, seed=8, gap=.03)


def b_lumber(m, v=0):
    """camp de bûcherons : halle ouverte sur poteaux, grumes, billot, planches"""
    yard(m, 1.0, .02)
    x0, y0, x1, y1 = -.86, -.80, .24, .72
    z = .44
    # sol de copeaux
    for i in range(170):
        x, y = m.rng.uniform(-.8, .85), m.rng.uniform(-.8, .85)
        m.box((x, -y, .008), (.022, .010, .004), 'wood:light', R=rotz(m.rng.uniform(0, 6)))
    # poteaux et charpente
    for x in (x0 + .04, x1 - .04):
        for y in (y0 + .04, -.04, y1 - .04):
            m.box((x, -y, .02), (.11, .11, .05), 'stone', jit=.006)
            m.beam((x, -y, .03), (x, -y, z), .060, .060, 'wood:beam', jit=.003)
            for s in (-1, 1):
                yy = y + s * .16
                if y0 <= yy <= y1:
                    m.beam((x, -y, z - .16), (x, -yy, z - .01), .034, .034, 'wood:beam')
    for x in (x0 + .04, x1 - .04):
        m.beam((x, -y0 + .04, z), (x, -y1 - .04, z), .060, .062, 'wood:beam')
    for y in (y0 + .04, -.04, y1 - .04):
        m.beam((x0, -y, z), (x1, -y, z), .055, .060, 'wood:beam')
        m.beam(((x0 + x1) / 2, -y, z), ((x0 + x1) / 2, -y, z + .34), .045, .045, 'wood:beam')
    # paroi du fond en planches
    n = 17
    for i in range(n):
        y = y0 + (y1 - y0) * (i + .5) / n
        m.box((x0 + .05, -y, z / 2), (.016, (y1 - y0) / n * .95, z - .02), 'wood:grey', jit=.003)
    n = 12
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n
        m.box((x, -(y0 + .05), z / 2), ((x1 - x0) / n * .95, .016, z - .02), 'wood:grey', jit=.003)
    gable_roof(m, x0, y0, x1, y1, z + .03, .38, 'y', 'shingle', .070, .078, over=.10, eave=.13, thick=.014, sag=.022)
    # tenture du joueur sur le pignon + fanion
    W = Wall(m, 'L', y1 + .115)
    banner(m, W, (x0 + x1) / 2, z + .30, .15, .32, off=.03)
    flagpole(m, x1 + .06, y1 + .04, 0, 1.05, .012)
    flag(m, x1 + .06, y1 + .04, 1.04, .26, .16, phase=1.0)
    # bois empilé sous la halle et dehors
    logs(m, -.52, -.05, 4, .062, .95, 'y')
    logs(m, -.10, -.30, 3, .055, .66, 'y')
    logs(m, .64, -.42, 4, .068, .74, 'y')
    # chevalet et planches
    for i in range(6):
        m.box((.60, -(.18 + (i % 2) * .012), .015 + i * .022), (.56, .115, .018), 'wood:light', jit=.004)
    # billot et hache
    m.cyl((.62, -.66, 0), (.62, -.66, .125), .085, .080, 'bark', 14)
    m.cyl((.62, -.66, .124), (.62, -.66, .128), .078, .078, 'wood:light', 14, smooth=False)
    m.beam((.62, -.66, .14), (.80, -.60, .33), .014, .016, 'wood:light')
    m.box((.625, -.655, .145), (.030, .012, .085), 'metal:steel', R=rotz(.3) @ roty(.5))
    for i in range(9):
        a = m.rng.uniform(0, 6.28)
        r = m.rng.uniform(.13, .26)
        p = V3(.62 + math.cos(a) * r, -.66 + math.sin(a) * r, .02)
        d = V3(m.rng.gauss(0, 1), m.rng.gauss(0, 1), .1)
        d /= np.linalg.norm(d)
        m.beam(p - d * .05, p + d * .05, .030, .026, 'wood:light', jit=.004)
    # scie passe-partout contre un poteau
    m.box((x1 + .015, -.36, .20), (.008, .34, .045), 'metal:steel', R=rotx(.7))
    around(m, x0, y0, x1, y1, 16, seed=12, gap=.05)


def b_mine(m, v=0):
    """camp de mineurs : abri de rondins contre un talus rocheux, galerie, wagonnet"""
    yard(m, 1.0, .02)
    rng = random.Random(21)
    # talus rocheux à l'arrière
    for i in range(70):
        t = rng.random()
        x, y = (rng.uniform(-.92, .34), rng.uniform(-.92, -.46)) if t < .6 else (rng.uniform(-.92, -.58), rng.uniform(-.9, .55))
        d = max(-x, -y)
        r = rng.uniform(.09, .20)
        m.rock((x, -y, r * .15 + max(0, d - .42) * .95 * rng.uniform(.5, 1)), (r, r * rng.uniform(.8, 1.2), r * rng.uniform(.6, .95)), 'rock:brown')
    for (x, y, r, z) in ((-.70, -.70, .34, .30), (-.40, -.78, .28, .34), (-.78, -.32, .27, .26), (-.05, -.80, .22, .24), (-.80, .20, .20, .12)):
        m.rock((x, -y, z), (r, r * .9, r * .95), 'rock:brown', 18, 12, 14)
    # abri
    x0, y0, x1, y1 = -.58, -.52, .34, .40
    z = .46
    m.bx(x0, -(y1 - .05), 0, x1 - .05, -y0, z, 'wood:dark')
    L, R_ = Wall(m, 'L', y1), Wall(m, 'R', x1)
    for W, a, b, hole in ((L, x0, x1, (-.34, .12)), (R_, y0, y1, None)):
        n = 6
        for i in range(n):
            zz = z * (i + .5) / n
            segs = [(a, b)]
            if hole and zz < .38:
                segs = [(a, hole[0]), (hole[1], b)]
            for (p, q) in segs:
                m.tube([W.p(p - .03, zz, -.015), W.p(q + .03, zz, -.015)], z / n * .54, 'bark', 9)
                for e in (p - .03, q + .03):
                    m.cyl(W.p(e - .002, zz, -.015), W.p(e + .002, zz, -.015), z / n * .52, z / n * .52, 'wood:light', 9, smooth=False)
    # galerie étayée
    L.box(-.34, .12, 0, .40, -.30, .0, 'black')
    L.box(-.39, -.33, 0, .42, -.02, .055, 'wood:beam', jit=.004)
    L.box(.11, .17, 0, .42, -.02, .055, 'wood:beam', jit=.004)
    L.box(-.44, .22, .40, .47, -.02, .065, 'wood:beam', jit=.004)
    # toit en appentis de planches
    A, B = V3(x0 - .10, -(y1 + .16), z + .02), V3(x1 + .12, -(y1 + .16), z + .02)
    C, D = V3(x1 + .12, -(y0 - .02), z + .30), V3(x0 - .10, -(y0 - .02), z + .30)
    nn = np.cross(B - A, D - A)
    nn /= np.linalg.norm(nn)
    m.add([A, B, C, D, A - nn * .025, B - nn * .025, C - nn * .025, D - nn * .025], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'wood:dark')
    tile_roof(m, A, B, C, D, 'shingle', .085, .095, .016, jit=1.0)
    m.add([(x1, -y1, z), (x1, -y0, z), (x1, -y0, z + .29), (x1, -y1, z + .04)], [(0, 1, 2, 3)], 'wood:grey')
    for q in (0, 1):
        m.beam(A + (B - A) * q + V3(0, 0, -.02), D + (C - D) * q + V3(0, 0, -.02), .035, .06, 'wood:beam')
    # rails et wagonnet
    for s in (-.27, .05):
        m.beam((s, -.30, .022), (s, -.98, .022), .018, .022, 'metal:rust')
    for i in range(6):
        y = .47 + i * .095
        m.box((-.11, -y, .008), (.46, .045, .018), 'wood:grey', jit=.004)
    m.push((-.11, -.74, 0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            cw(m, V3(sx * .16, sy * .10, .062), .050, .020, 3, (1, 0, 0), 'metal:dark')
    m.box((0, 0, .155), (.27, .32, .14), 'wood:grey', taper=-.18, jit=.004)
    for z_ in (.10, .215):
        m.box((0, 0, z_), (.30 + (z_ - .1) * .5, .35 + (z_ - .1) * .5, .016), 'metal:rust')
    for i in range(24):
        m.rock((rng.uniform(-.12, .12), rng.uniform(-.14, .14), .225 + rng.uniform(0, .05)), rng.uniform(.030, .045), 'gold' if rng.random() < .5 else 'rock:ore', 9, 6, 8)
    m.pop()
    # tas de minerai
    heap(m, .66, -.45, .23, 60, 'rock:ore', (.035, .065), .75, 5, .42)
    heap(m, .66, .22, .20, 52, 'rock', (.035, .065), .75, 6)
    # outils
    m.beam((.44, -.62, .02), (.37, -.42, .40), .014, .014, 'wood:light')
    m.tube([(.29, -.42, .37), (.33, -.415, .41), (.37, -.41, .425), (.41, -.405, .41), (.45, -.40, .37)], [.004, .011, .014, .011, .004], 'metal:dark', 6)
    barrel(m, .82, .60, .058, .145)
    crate(m, .64, .68, .13, rot=.25)
    m.beam(L.p(.23, .37, .02), L.p(.23, .37, .10), .012, .012, 'metal:dark')
    m.box(L.p(.23, .315, .10), (.040, .040, .055), 'glass:lit')
    banner(m, R_, -.06, .43, .15, .30, off=.05)
    flagpole(m, .40, .46, 0, 1.02, .012)
    flag(m, .40, .46, 1.01, .26, .16, phase=2.0)
    around(m, x0, y0, x1, y1, 12, seed=14, gap=.10)


MILL_HUB = V3(.44, -.06, .92)     # centre des ailes (repère Blender)
MILL_AX = V3(1.0, -.42, .10)


def b_mill(m, v=0):
    """moulin à vent : tour de pierre ronde, calotte de chaume, meule et sacs ; les ailes sont des images à part"""
    yard(m, 1.0, .02)
    c = (-.16, -.16)
    r0, r1, zt = .50, .385, .84
    round_wall(m, c[0], c[1], r0, 0, zt, .062, 'stone:light', .015, taper=1 - r1 / r0)
    # porte et fenêtres
    m.push((c[0], -c[1], 0), rotz(-math.pi / 2 + .12))
    W = Wall(m, 'R', .46)
    door(m, W, -.10, .10, .0, .30, arch=True, mt='wood:red', depth=.07)
    m.pop()
    for (a, z) in ((-math.pi * .5 + .15, .58), (-.45, .36)):
        m.push((c[0], -c[1], 0), rotz(a))
        W = Wall(m, 'R', r0 - (r0 - r1) * z / zt)
        window(m, W, -.05, .05, z - .06, z + .07, depth=.04)
        m.pop()
    # galerie de bois
    m.tube([(c[0], -c[1], zt - .02), (c[0], -c[1], zt + .02)], r1 + .06, 'wood:beam', 28, smooth=False)
    # calotte conique de chaume
    base = V3(c[0], -c[1], zt + .01)
    R0, rise = r1 + .10, .50
    m.tube([base, base + V3(0, 0, rise * .55), base + V3(0, 0, rise * .88), base + V3(0, 0, rise)], [R0, R0 * .58, R0 * .24, .02], 'thatch', 26)
    def pt(t, a):
        rr = R0 * (1 - t) ** .80
        return base + V3(math.cos(a) * rr, math.sin(a) * rr, rise * t + .012)
    lay = 9
    for j in range(lay):
        t0 = j / lay * .93
        n = int(330 * (1 - t0) ** .8) + 30
        for i in range(n):
            a = 2 * math.pi * (i + m.rng.random()) / n
            if math.cos(a) * .707 - math.sin(a) * .707 < -.45:
                continue
            t = t0 + m.rng.uniform(-.012, .03)
            p = pt(max(0, t), a)
            q = pt(min(.995, t + m.rng.uniform(.12, .19)), a + m.rng.uniform(-.03, .03))
            if j == 0:
                p = p - (q - p) * m.rng.uniform(.10, .30)
            w = m.rng.uniform(.006, .011)
            o = V3(math.cos(a), math.sin(a), .8) * .010
            m.beam(p + o * 1.4, q + o * .3, w, w, 'thatch')
    m.ball(base + V3(0, 0, rise + .01), (.035, .035, .045), 'wood:beam', 10, 7)
    flagpole(m, c[0], c[1], zt + rise, zt + rise + .30, .010)
    flag(m, c[0], c[1], zt + rise + .29, .25, .15, phase=.3)
    # moyeu et arbre
    ax = MILL_AX / np.linalg.norm(MILL_AX)
    m.tube([MILL_HUB - ax * .34, MILL_HUB], [.060, .050], 'wood:beam', 12)
    # meule, sacs, charrette de grain
    m.cyl((.60, -.62, .0), (.60, -.62, .075), .145, .145, 'stone:grey', 22, smooth=False)
    m.cyl((.60, -.62, .074), (.60, -.62, .078), .030, .030, 'black', 12, smooth=False)
    m.cyl((.36, -.74, .105), (.40, -.70, .105), .105, .105, 'stone:grey', 20, smooth=False)
    for (x, y, r_) in ((-.10, .62, .058), (.03, .66, .055), (-.22, .70, .055), (-.05, .76, .050)):
        sack(m, x, y, r=r_, rot=x * 7)
    cart(m, .66, .06, -1.35, 'hay', .92)
    around(m, c[0] - r0, c[1] - r0, c[0] + r0 * .8, c[1] + r0 * .9, 16, seed=3)


def mill_sails(m, ph=0.0):
    """ailes entoilées ; ph = angle"""
    ax = MILL_AX / np.linalg.norm(MILL_AX)
    M = basis(ax, (0, 0, 1))      # x = haut
    c = MILL_HUB + ax * .05
    m.tube([c - ax * .06, c + ax * .05], [.052, .034], 'wood:dark', 12)
    L = .70
    for i in range(4):
        a = ph + i * math.pi / 2
        d = M[:, 0] * math.cos(a) + M[:, 1] * math.sin(a)
        s = -M[:, 0] * math.sin(a) + M[:, 1] * math.cos(a)
        m.beam(c, c + d * L, .026, .030, 'wood:beam', up=ax)
        w = .150
        for k in range(8):
            q = .15 + k * (L - .16) / 7
            m.beam(c + d * q - s * .02 + ax * .004, c + d * q + s * w, .010, .010, 'wood:light', up=ax)
        for k in (.5, 1.0):
            m.beam(c + d * .15 + s * w * k, c + d * (L - .01) + s * w * k, .010, .010, 'wood:light', up=ax)

        def g(u, v_, d=d, s=s):
            return c + d * (.17 + (L - .19) * v_) + s * (.012 + (w - .012) * u) + ax * (.014 + .016 * math.sin(math.pi * u) * (1 + .3 * math.sin(v_ * 9)))
        m.grid(g, 8, 14, 'fabric')
        m.grid(lambda u, v_: g(u, .72 + .28 * v_) + ax * .004, 8, 5, 'cloth')


def dummy(m, x, y, rot=0.0):
    """mannequin d'entraînement"""
    m.push((x, -y, 0), rotz(rot))
    m.beam((0, 0, 0), (0, 0, .46), .030, .030, 'wood:beam')
    m.beam((0, -.17, .36), (0, .17, .36), .026, .026, 'wood:beam')
    m.ball((0, 0, .30), (.060, .072, .100), 'thatch:hay', 11, 8, noise=.08)
    m.ball((0, 0, .465), (.045, .045, .052), 'fabric:linen', 10, 7, noise=.05)
    for z in (.24, .34):
        m.tube([(0, 0, z - .006), (0, 0, z + .006)], .072, 'fabric:brown', 11, cap=False)
    m.pop()


def rack(m, x, y, rot=0.0, n=5):
    """râtelier d'armes"""
    m.push((x, -y, 0), rotz(rot))
    for s in (-1, 1):
        m.beam((s * .20, 0, 0), (s * .20, 0, .30), .026, .026, 'wood:beam')
        m.beam((s * .20, -.08, .01), (s * .20, .08, .01), .026, .022, 'wood:beam')
    m.beam((-.22, 0, .27), (.22, 0, .27), .024, .024, 'wood')
    m.beam((-.22, 0, .08), (.22, 0, .08), .024, .024, 'wood')
    for i in range(n):
        u = -.16 + .32 * i / (n - 1)
        m.beam((u, -.035, .02), (u + .01, -.005, .52), .011, .011, 'wood:light')
        if i % 2 == 0:
            m.tube([(u + .01, -.005, .51), (u + .011, -.003, .545), (u + .012, 0, .60)], [.010, .018, .001], 'metal:steel', 5)
        else:
            m.box((u + .035, -.006, .49), (.055, .008, .070), 'metal:steel')
    m.pop()


def b_barracks(m, v=0):
    """caserne : rez-de-chaussée de pierre, étage à colombage, faîte le long de y ; cour d'exercice"""
    yard(m, 1.5, .02)
    x0, y0, x1, y1 = -1.30, -1.26, .44, 1.20
    z1, z2 = .46, .84
    stone_block(m, x0, y0, x1, y1, 0, z1, .082, 'stone:grey', depth=.024)
    for (x, y, sx, sy) in ((x1, y1, 1, 1), (x0, y1, -1, 1), (x1, y0, 1, -1)):
        quoins(m, x, y, 0, z1, 'stone:light', .09, .09, .034, sx, sy)
    L, R_ = Wall(m, 'L', y1), Wall(m, 'R', x1)
    opening(m, L, -.70, -.22, 0, .43, 'black', True, .026)
    for i in range(9):
        a = -.70 + .48 * (i + .5) / 9
        c = (a + .46) / .24
        L.box(a - .024, a + .024, .0, .19 + math.sqrt(max(0, 1 - c * c)) * .24 - .01, .02, .036, 'wood:red', jit=.002)
    for z in (.10, .27):
        L.box(-.68, -.24, z - .011, z + .011, .034, .046, 'metal:dark')
    voussoirs(m, L, -.70, -.22, 0, .43, .022, .045, .060)
    torch(m, L, -.84, .30)
    torch(m, L, -.08, .30)
    for u in (-1.05, .20):
        window(m, Wall(m, 'L', y1 + .028), u - .045, u + .045, .17, .33, depth=.035, frame='stone:light', sill='stone:light')
    # étage en encorbellement
    o = .06
    X0, Y0, X1, Y1 = x0 - o, y0 - o, x1 + o, y1 + o
    m.bx(X0, -Y1, z1, X1, -Y0, z2, 'plaster:ochre')
    for u in np.linspace(x0 + .05, x1 - .05, 9):
        L.box(u - .025, u + .025, z1 - .045, z1 + .01, 0, o + .03, 'wood:beam', jit=.002)
    for u in np.linspace(y0 + .05, y1 - .05, 12):
        R_.box(u - .025, u + .025, z1 - .045, z1 + .01, 0, o + .03, 'wood:beam', jit=.002)
    L2, R2 = Wall(m, 'L', Y1), Wall(m, 'R', X1)
    timber_front(m, L2, X0, X1, z1, z2, [X0 + .025, -1.0, -.72, -.44, -.16, .12, X1 - .025], [(X0, X1, z1 + .13)], [(X0 + .04, z1 + .03, -1.02, z2 - .03), (.14, z2 - .03, X1 - .04, z1 + .03)], .044, .018)
    ps = [Y0 + .025, -1.0, -.70, -.35, 0, .35, .70, 1.0, Y1 - .025]
    timber_front(m, R2, Y0, Y1, z1, z2, ps, [(Y0, Y1, z1 + .13)], [(Y0 + .04, z1 + .03, -1.02, z2 - .03), (1.02, z2 - .03, Y1 - .04, z1 + .03), (-.33, z1 + .15, -.02, z2 - .03), (.02, z2 - .03, .33, z1 + .15)], .044, .018)
    for u in (-.85, -.52, .52, .85):
        window(m, R2, u - .06, u + .06, z1 + .17, z1 + .31, shutters='paint')
    window(m, L2, -.64, -.52, z1 + .17, z1 + .31, shutters=None)
    window(m, L2, -.36, -.24, z1 + .17, z1 + .31, shutters=None)
    # pignon
    k = .58
    xm = (X0 + X1) / 2
    hw = (X1 - X0) / 2
    m.add([L2.p(X0, z2, 0), L2.p(X1, z2, 0), L2.p(xm, z2 + k, 0)], [(0, 1, 2)], 'plaster:ochre')
    L2.box(X0, X1, z2 - .01, z2 + .04, 0, .026, 'wood:beam')
    L2.box(xm - .022, xm + .022, z2, z2 + k - .05, 0, .020, 'wood:beam')
    for s in (-1, 1):
        L2.beam(xm + s * (hw - .04), z2 + .01, xm + s * .02, z2 + k - .04, .044, .020, 'wood:beam')
        L2.beam(xm + s * .44, z2 + .02, xm + s * .02, z2 + .26, .034, .016, 'wood:beam')
    gable_roof(m, X0, Y0, X1, Y1, z2, k, 'y', 'slate', .066, .080, over=.09, eave=.11, sag=.016)
    # écu et bannières
    shield_on(m, L2, xm, z2 + .30, .085)
    for u in (-.17, .17):
        banner(m, R2, u, z2 - .03, .15, .42, off=.055)
    banner(m, L, -1.18, z1 - .02, .12, .32, off=.08)
    # cheminée
    stone_block(m, -1.02, -.90, -.84, -.72, z2 + .20, z2 + .78, .055, 'stone:grey', depth=.012)
    m.box((-.93, .81, z2 + .80), (.24, .24, .035), 'stone:light', jit=.004)
    # cour d'exercice
    rack(m, .98, -.72, -math.pi / 2)
    dummy(m, .98, -.08, .3)
    dummy(m, 1.02, .46, -.2)
    for (x, y, r) in ((.60, .98, .07), (.60, 1.12, .06)):
        barrel(m, x, y, .060, .150)
    crate(m, .66, -1.16, .16, rot=.15)
    for i in range(3):
        m.push((.62, -(.74 + i * .012), .10), rotx(-.28) @ rotz(0))
        m.cyl((0, -.010 - i * .02, 0), (0, .002 - i * .02, 0), .085, .085, 'paint', 16, smooth=False)
        m.pop()
    flagpole(m, -1.34, 1.34, 0, 1.42, .014)
    flag(m, -1.34, 1.34, 1.40, .34, .21, phase=.8)
    fence(m, [(1.40, -1.36), (1.40, 1.36), (.92, 1.36)], .15, 'wood:grey', 2, .27)
    around(m, x0, y0, x1, y1, 26, seed=31, gap=.05)


def target(m, x, y, rot=0.0):
    """cible de paille sur chevalet"""
    m.push((x, -y, 0), rotz(rot))
    for s in (-1, 1):
        m.beam((.07, s * .13, 0), (.015, s * .05, .50), .022, .022, 'wood:beam')
    m.beam((-.17, 0, 0), (.0, 0, .48), .022, .022, 'wood:beam')
    M = roty(math.pi / 2 - .16)
    m.push((.045, 0, .29), M)
    m.cyl((0, 0, -.035), (0, 0, .030), .175, .175, 'thatch:hay', 24, smooth=False)
    for (r, mt, z) in ((.160, 'fabric:white', .032), (.122, 'cloth', .034), (.084, 'fabric:white', .036), (.046, 'cloth', .038)):
        m.cyl((0, 0, .02), (0, 0, z), r, r, mt, 24, smooth=False)
    for (a, b) in ((.02, .03), (-.05, .02), (.04, -.06)):
        m.tube([(a, b, .03), (a + .01, b + .015, .20)], .0055, 'wood:light', 5)
        m.box((a + .01, b + .015, .195), (.022, .004, .035), 'fabric:red')
    m.pop()
    m.pop()


def b_archery(m, v=0):
    """archerie : longue halle de bois ouverte sur le pas de tir, cibles de paille"""
    yard(m, 1.5, .02)
    x0, y0, x1, y1 = -1.32, -1.28, .22, 1.22
    z = .50
    m.bx(x0 + .03, -(y1 - .03), .06, x1 - .42, -(y0 + .03), z, 'wood:dark')
    m.bx(x0, -y1, 0, x1, -y0, .055, 'stone:grey')
    stone_block(m, x0, y0, x1, y1, 0, .07, .07, 'stone:grey', depth=.02)
    L = Wall(m, 'L', y1)
    # bardage vertical du pignon
    n = 19
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        if a > x1 - .44:
            continue
        L.box(a + .003, b - .003, .07, z, -.03, -.008 + m.rng.uniform(0, .006), 'wood', jit=.002)
    door(m, L, -.92, -.66, .06, .40, mt='wood:red')
    window(m, L, -.44, -.30, .22, .36, shutters='paint')
    # galerie ouverte côté droit : poteaux, râteliers d'arcs
    R_ = Wall(m, 'R', x1)
    back = Wall(m, 'R', x1 - .42)
    n = 30
    for i in range(n):
        a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
        back.box(a + .003, b - .003, .07, z, 0, .012 + m.rng.uniform(0, .006), 'wood', jit=.002)
    for y in np.linspace(y0 + .04, y1 - .04, 6):
        m.beam((x1 - .04, -y, .05), (x1 - .04, -y, z), .055, .055, 'wood:beam', jit=.002)
        for s in (-1, 1):
            if y0 < y + s * .15 < y1:
                m.beam((x1 - .04, -y, z - .15), (x1 - .04, -(y + s * .15), z - .01), .030, .030, 'wood:beam')
    m.beam((x1 - .04, -y0, z), (x1 - .04, -y1, z), .055, .060, 'wood:beam')
    m.beam((x1 - .04, -(y0 + .04), .22), (x1 - .04, -(y1 - 1.0), .22), .026, .034, 'wood')
    m.beam((x1 - .04, -(y1 - .50), .22), (x1 - .04, -(y1 - .04), .22), .026, .034, 'wood')
    for i in range(7):
        y = -1.05 + i * .20
        pts = [back.p(y + .035 * (1 - ((q - 5) / 5) ** 2), .13 + .033 * q, .035) for q in range(11)]
        m.tube(pts, .0075, 'wood:light', 5)
        m.tube([pts[0], pts[-1]], .0028, 'fabric:white', 4)
    for i in range(4):
        c = back.p(.62 + i * .13, .10, .07)
        m.tube([c, c + V3(0, 0, .20)], [.030, .034], 'wood:red', 9)
        for q in range(5):
            m.tube([c + V3(.012 * math.cos(q * 1.3), .012 * math.sin(q * 1.3), .18), c + V3(.016 * math.cos(q * 1.3), .016 * math.sin(q * 1.3), .26)], .004, 'fabric:white', 4)
    # toit
    k = .56
    gable_roof(m, x0, y0, x1, y1, z + .03, k, 'y', 'shingle', .072, .080, over=.10, eave=.12, thick=.014, sag=.02)
    xm, hw = (x0 + x1) / 2, (x1 - x0) / 2
    m.add([L.p(x0, z, 0), L.p(x1, z, 0), L.p(xm, z + k + .01, 0)], [(0, 1, 2)], 'wood:grey')
    n = 19
    for i in range(n):
        u = x0 + (x1 - x0) * (i + .5) / n
        h = (1 - abs(u - xm) / hw) * k
        if h > .06:
            L.box(u - .037, u + .037, z, z + h - .01, -.01, .010 + m.rng.uniform(0, .006), 'wood', jit=.002)
    L.box(x0, x1, z - .02, z + .035, 0, .030, 'wood:beam')
    banner(m, L, xm, z + .40, .17, .40, off=.045)
    # pas de tir : cibles, bottes de foin, tonneau de flèches
    target(m, 1.04, -.78, .10)
    target(m, 1.10, .06, .0)
    target(m, 1.02, .86, -.12)
    hay(m, .72, -1.20, .15, rot=.2)
    hay(m, .98, -1.26, .15, rot=-.1)
    hay(m, .86, -1.22, .14, z=.13, rot=.5)
    barrel(m, .52, 1.10, .058, .15)
    for i in range(6):
        m.tube([(.52 + .02 * math.cos(i), -1.10 + .02 * math.sin(i), .10), (.52 + .045 * math.cos(i), -1.10 + .045 * math.sin(i), .27)], .005, 'wood:light', 4)
        m.box((.52 + .045 * math.cos(i), -1.10 + .045 * math.sin(i), .27), (.012, .012, .035), 'fabric:white')
    flagpole(m, 1.36, 1.36, 0, 1.22, .013)
    flag(m, 1.36, 1.36, 1.20, .32, .20, phase=2.2)
    fence(m, [(1.42, -1.40), (1.42, 1.10)], .14, 'wood:grey', 2, .28)
    around(m, x0, y0, x1, y1, 20, seed=33, gap=.05)


def b_stable(m, v=0):
    """écurie : trois stalles sous un grand toit de chaume, chevaux, foin et abreuvoir"""
    from people import horse
    yard(m, 1.5, .02)
    x0, y0, x1, y1 = -1.30, -1.20, 1.24, .42
    z = .56
    stone_block(m, x0, y0, x1, y1, 0, .10, .075, 'stone', depth=.02)
    m.bx(x0 + .02, -(y1 - .52), .10, x1 - .02, -y0, z, 'wood:dark')
    m.bx(x0 + .02, -(y1 - .02), .0, x1 - .02, -y0, .05, 'soil')
    L, R_ = Wall(m, 'L', y1), Wall(m, 'R', x1)
    bk = Wall(m, 'L', y1 - .52)
    n = 34
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        bk.box(a + .003, b - .003, .10, z, 0, .010, 'wood:grey', jit=.002)
    # pignon droit bardé
    n = 21
    for i in range(n):
        a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
        R_.box(a + .003, b - .003, .10, z, -.02, .004 + m.rng.uniform(0, .006), 'wood', jit=.002)
    timber_front(m, R_, y0, y1, .10, z, [y0 + .025, -.55, .0, y1 - .025], [], [(y0 + .05, z - .03, -.60, .16), (.03, .16, y1 - .05, z - .03)], .044, .026)
    window(m, R_, -.40, -.18, .27, .43, shutters='paint')
    # stalles
    posts = np.linspace(x0 + .035, x1 - .035, 4)
    for u in posts:
        m.beam(L.p(u, .02, -.03), L.p(u, z, -.03), .065, .065, 'wood:beam', jit=.002)
        for s in (-1, 1):
            if x0 < u + s * .17 < x1:
                m.beam(L.p(u, z - .17, -.03), L.p(u + s * .17, z - .01, -.03), .034, .034, 'wood:beam')
        if x0 + .1 < u < x1 - .1:
            m.box(L.p(u, .20, -.28), (.030, .48, .32), 'wood', jit=.003)
    m.beam(L.p(x0, z, -.03), L.p(x1, z, -.03), .06, .065, 'wood:beam')
    for i in range(3):
        a, b = posts[i] + .035, posts[i + 1] - .035
        for zz in (.12, .19, .26):
            L.box(a, b if i != 1 else (a + b) / 2 - .1, zz - .026, zz + .026, -.035, -.010, 'wood', jit=.002)
        if i != 1:
            L.box(a, b, .285, .315, -.045, .0, 'wood:beam', jit=.002)
        for q in range(40):
            p = L.p(m.rng.uniform(a, b), .065, -m.rng.uniform(.0, .45))
            d = V3(m.rng.gauss(0, 1), m.rng.gauss(0, 1), .1)
            d /= np.linalg.norm(d)
            m.beam(p - d * .05, p + d * .05, .006, .006, 'thatch:hay')
    # chevaux
    for (u, coat, mane) in ((-.86, 'fur:#6d4022', 'flat:#1d120b'), (.82, 'fur:#a88a68', 'flat:#e0d4bd')):
        m.push(L.p(u, 0, -.215), rotz(-math.pi / 2))
        horse(m, None, coat, mane, None, None, False, sc=.58)
        m.pop()
    m.push((.34, -.98, 0), rotz(math.pi + .30))
    horse(m, None, 'fur:#8b5a33', 'flat:#24160d', 'blaze', 'cloth', False, sc=.70)
    m.pop()
    # toit de chaume
    k = .66
    ym = (y0 + y1) / 2
    hw = (y1 - y0) / 2
    e, ov = .12, .12
    s = k / hw
    zb = z + .03 - s * e
    X0, X1 = x0 - ov, x1 + ov
    A, B = V3(X0, -(y1 + e), zb), V3(X1, -(y1 + e), zb)
    C, D = V3(X1, -ym, z + .03 + k), V3(X0, -ym, z + .03 + k)
    A2, B2 = V3(X1, -(y0 - e), zb), V3(X0, -(y0 - e), zb)
    thatch_slope(m, A, B, C, D, 'thatch', 9, .075, 190)
    thatch_slope(m, A2, B2, D, C, 'thatch', 3, .075, 60)
    m.tube([D + V3(-.03, 0, .075), (C + D) / 2 + V3(0, 0, .065), C + V3(.03, 0, .075)], .055, 'thatch:old', 10)
    for i in range(16):
        x = X0 + (X1 - X0) * (i + .5) / 16
        for sg in (-1, 1):
            m.beam((x, -ym, z + k + .145), (x + .05, -ym - sg * .13, z + k + .05), .011, .011, 'wood:light')
    m.add([(x1 - .01, -y1, z), (x1 - .01, -y0, z), (x1 - .01, -ym, z + k + .02)], [(0, 1, 2)], 'wood:grey')
    n = 21
    for i in range(n):
        u = y0 + (y1 - y0) * (i + .5) / n
        h = (1 - abs(u - ym) / hw) * k
        if h > .05:
            R_.box(u - .036, u + .036, z, z + h, -.02, .004 + m.rng.uniform(0, .006), 'wood', jit=.002)
    R_.box(y0, y1, z - .02, z + .035, 0, .030, 'wood:beam')
    opening(m, R_, ym - .10, ym + .10, z + .10, z + .32, 'black', False, .014)
    for sg in (-1, 1):
        R_.beam(ym + sg * (hw + e), zb + .02, ym, z + k + .06, .055, .035, 'wood:beam', w=.12)
    banner(m, L, posts[1], z - .02, .13, .34, off=.02)
    banner(m, L, posts[2], z - .02, .13, .34, off=.02)
    # cour : foin, abreuvoir, clôture
    for (x, y, zz, r) in ((-1.12, .82, 0, .1), (-.86, .86, 0, -.1), (-1.0, .84, .135, .3), (-1.10, 1.14, 0, 1.4)):
        hay(m, x, y, .155, zz, r)
    m.box((1.08, -.82, .07), (.20, .52, .12), 'wood', jit=.004)
    m.box((1.08, -.82, .125), (.15, .47, .012), 'glass:#3d6a78')
    for yy in (.60, 1.04):
        m.box((1.08, -yy, .07), (.23, .03, .135), 'wood:beam')
    sack(m, .86, .60, r=.052)
    fence(m, [(-1.42, .60), (-1.42, 1.42), (1.42, 1.42), (1.42, .50)], .17, 'wood:grey', 2, .28)
    flagpole(m, 1.42, 1.42, 0, 1.22, .013)
    flag(m, 1.42, 1.42, 1.20, .32, .20, phase=.2)
    around(m, x0, y0, x1, y1, 14, seed=35, gap=.05)


def b_smith(m, v=0):
    """forge : atelier de pierre au foyer rougeoyant, grande cheminée, enclume"""
    yard(m, 1.5, .02)
    x0, y0, x1, y1 = -1.22, -1.22, .86, .62
    z = .56
    stone_block(m, x0, y0, x1, y1, 0, z, .092, 'stone:dark', depth=.028)
    for (x, y, sx, sy) in ((x1, y1, 1, 1), (x0, y1, -1, 1), (x1, y0, 1, -1)):
        quoins(m, x, y, 0, z, 'stone:grey', .10, .10, .036, sx, sy)
    L, R_ = Wall(m, 'L', y1), Wall(m, 'R', x1)
    # grande baie et foyer
    opening(m, L, -.62, .06, 0, .46, 'black', True, .030)
    L.box(-.60, .04, .0, .13, .02, .050, 'stone:grey', jit=.004)
    L.box(-.52, -.04, .13, .145, .02, .060, 'glass:lit')
    rf = random.Random(6)
    for i in range(17):
        u = -.50 + .44 * rf.random()
        h = rf.uniform(.09, .20) * (1 - abs(u + .28) * 1.6)
        m.tube([L.p(u, .14, .045), L.p(u + rf.uniform(-.02, .02), .14 + h * .5, .050), L.p(u + rf.uniform(-.03, .03), .14 + h, .050)], [.030, .024, .002], 'fire', 7)
    voussoirs(m, L, -.62, .06, 0, .46, .028, .050, .070, 'stone:light')
    RF = Wall(m, 'R', x1 + .032)
    door(m, RF, -.86, -.60, .0, .38, arch=False, mt='wood', depth=.045)
    for u in (-.30, .22):
        window(m, RF, u - .08, u + .08, .22, .38, shutters='paint', depth=.05, glass='glass:lit')
    # toit
    k = .54
    xm, hw = (x0 + x1) / 2, (x1 - x0) / 2
    gable_roof(m, x0, y0, x1, y1, z, k, 'y', 'slate', .068, .082, over=.09, eave=.11, sag=.014)
    m.add([L.p(x0, z, .02), L.p(x1, z, .02), L.p(xm, z + k, .02)], [(0, 1, 2)], 'plaster:clay')
    L.box(x0, x1, z - .02, z + .035, 0, .045, 'wood:beam')
    L.box(xm - .024, xm + .024, z, z + k - .05, 0, .040, 'wood:beam')
    for s in (-1, 1):
        L.beam(xm + s * (hw - .04), z + .01, xm + s * .02, z + k - .04, .046, .040, 'wood:beam')
        L.beam(xm + s * .50, z + .02, xm + s * .02, z + .25, .036, .036, 'wood:beam')
    shield_on(m, L, xm, z + .25, .09)
    # cheminée massive
    cx, cy = .46, -.62
    stone_block(m, cx - .20, cy - .18, cx + .20, cy + .18, z, z + .86, .075, 'stone:grey', depth=.020)
    stone_block(m, cx - .15, cy - .13, cx + .15, cy + .13, z + .86, z + 1.12, .065, 'stone:grey', depth=.016)
    m.box((cx, -cy, z + .87), (.46, .42, .04), 'stone:light', jit=.004)
    m.box((cx, -cy, z + 1.14), (.38, .34, .045), 'stone:light', jit=.004)
    m.box((cx, -cy, z + 1.165), (.20, .17, .01), 'black')
    # auvent de l'atelier
    A, B = V3(-.86, -(y1 + .26), .53), V3(.32, -(y1 + .26), .53)
    C, D = V3(.32, -(y1 + .02), .63), V3(-.86, -(y1 + .02), .63)
    tile_roof(m, A, B, C, D, 'shingle', .070, .080, .014)
    nn = V3(0, 0, -.02)
    m.add([A + nn, B + nn, C + nn, D + nn], [(0, 1, 2, 3), (3, 2, 1, 0)], 'wood:dark')
    for x in (-.80, .26):
        m.beam((x, -(y1 + .02), .36), (x, -(y1 + .23), .52), .032, .032, 'wood:beam')
    m.beam((-.88, -(y1 + .24), .52), (.34, -(y1 + .24), .52), .034, .036, 'wood:beam')
    # enclume, billot, outils, tonneau d'eau, lingots, armes forgées
    m.cyl((.62, -1.02, 0), (.62, -1.02, .13), .080, .075, 'bark', 12)
    m.box((.62, -1.02, .155), (.09, .06, .05), 'metal:dark')
    m.box((.62, -1.02, .195), (.19, .075, .038), 'metal')
    m.tube([(.71, -1.02, .197), (.79, -1.02, .205)], [.030, .004], 'metal', 8)
    m.beam((.60, -1.00, .222), (.72, -1.06, .222), .012, .012, 'wood:light')
    m.box((.60, -1.00, .226), (.030, .055, .028), 'metal:dark', R=rotz(-.45))
    barrel(m, .98, .94, .070, .17)
    m.cyl((.98, -.94, .162), (.98, -.94, .166), .056, .056, 'glass:#345a68', 14, smooth=False)
    heap(m, -1.10, 1.02, .20, 60, 'flat:#1d1b1a', (.028, .050), .62, 8)
    rack(m, 1.18, -.10, -math.pi / 2, 5)
    for i in range(5):
        m.box((.98 + (i % 3) * .07 + (i // 3) * .035, -(1.22 + 0), .018 + (i // 3) * .034), (.055, .16, .030), 'metal', taper=.2)
    crate(m, 1.20, .52, .16, rot=.2)
    logs(m, -.40, 1.30, 3, .040, .5, 'x')
    flagpole(m, 1.36, 1.36, 0, 1.12, .013)
    flag(m, 1.36, 1.36, 1.10, .32, .20, phase=1.2)
    banner(m, R_, -.04, z - .02, .15, .36, off=.05)
    around(m, x0, y0, x1, y1, 24, seed=37, gap=.05)


def stall(m, x, y, rot, w=.62, d=.40, stripes=6, goods='fruit', team=True):
    """étal couvert d'une toile rayée"""
    m.push((x, -y, 0), rotz(rot))
    h0, h1 = .40, .54
    for sx in (-1, 1):
        m.beam((sx * w / 2, -d / 2, 0), (sx * w / 2, -d / 2, h0), .024, .024, 'wood')
        m.beam((sx * w / 2, d / 2, 0), (sx * w / 2, d / 2, h1), .024, .024, 'wood')
    m.beam((-w / 2, -d / 2, h0), (w / 2, -d / 2, h0), .020, .020, 'wood')
    m.beam((-w / 2, d / 2, h1), (w / 2, d / 2, h1), .020, .020, 'wood')
    for i in range(stripes):
        mt = 'cloth' if (i % 2 == 0) == team else 'fabric:white'

        def g(a, v, i=i):
            u = (i + a) / stripes
            x_ = -w * .54 + w * 1.08 * u
            y_ = -d * .56 + d * 1.14 * v
            z_ = h0 + (h1 - h0) * (v * 1.14 - .06) + .018 - .022 * math.sin(math.pi * v) + .006 * math.sin(u * 25)
            return V3(x_, y_, z_)
        m.grid(g, 4, 8, mt)

        def f(a, v, i=i):
            p = g(a, 0, i)
            u = (i + a) / stripes
            return p - V3(0, .003 * v, v * (.045 + .022 * math.sin(math.pi * ((i + a) % 1))))
        m.grid(f, 6, 2, mt)
    # comptoir
    m.box((0, -d * .48, .09), (w * .92, d * .50, .16), 'wood', jit=.003)
    m.box((0, -d * .50, .180), (w * .98, d * .62, .022), 'wood:light', jit=.003)
    rg = random.Random(int(abs(x * 100) + abs(y * 37)))
    n = 4
    for i in range(n):
        cx = -w * .40 + w * .80 * (i + .5) / n
        if goods == 'pots':
            r = rg.uniform(.032, .044)
            m.tube([(cx, -d * .52, .11), (cx, -d * .52, .135), (cx, -d * .52, .17), (cx, -d * .52, .28), (cx, -d * .52, .295)], [r * .6, r, r * 1.05, r * .55, r * .7], rg.choice(['flat:#a0522d', 'flat:#8a4526', 'flat:#c98a5a', 'flat:#5c6f78']), 12)
            continue
        if goods == 'cloth':
            for j in range(3):
                m.box((cx, -d * .52, .122 + j * .024), (.10, .16, .022), rg.choice(['fabric:red', 'fabric:yellow', 'fabric:blue', 'fabric:green', 'fabric:linen', 'cloth']), jit=.004)
            continue
        m.box((cx, -d * .52, .122), (w * .80 / n * .88, d * .44, .030), 'wood:light', jit=.002)
        col = [['flat:#b3341f', 'flat:#c8452a'], ['flat:#d9962c', 'flat:#e3ab3d'], ['flat:#6f8f2e', 'flat:#83a53a'], ['flat:#5a2c52', 'flat:#6d3a62']][(i + rg.randrange(4)) % 4] if goods == 'fruit' else [['flat:#c9a36a', 'flat:#b88b50'], ['flat:#e6d9b0', 'flat:#d8c890'], ['flat:#a86b34', 'flat:#8d5528'], ['flat:#c98f86', 'flat:#b5766c']][i % 4]
        for q in range(22):
            m.ball((cx + rg.uniform(-.42, .42) * w * .80 / n * .8, -d * .52 + rg.uniform(-.17, .17) * d, .225 + rg.uniform(0, .02)), rg.uniform(.013, .019), col[q % 2], 7, 5)
    m.pop()


def b_market(m, v=0):
    """marché : halle à colombage au toit de tuiles, étals rayés, denrées et charrette"""
    yard(m, 1.5, .02, z=.002)
    paving(m, -.20, -1.42, 1.44, 1.44, .17, .008, 'stone:warm', rag=.6)
    x0, y0, x1, y1 = -1.32, -1.28, -.16, 1.24
    zf, z = .14, .62
    stone_block(m, x0, y0, x1, y1, 0, zf, .075, 'stone', depth=.026)
    m.bx(x0 + .02, -(y1 - .02), zf, x1 - .02, -(y0 + .02), z, 'plaster')
    L, R_ = Wall(m, 'L', y1 - .02), Wall(m, 'R', x1 - .02)
    timber_front(m, L, x0 + .02, x1 - .02, zf, z, [x0 + .045, -.98, -.50, x1 - .045], [(x0 + .02, -.98, .38), (-.50, x1 - .02, .38)], [(-1.24, zf + .04, -1.0, .36), (-.48, .36, -.24, zf + .04)], .044, .018)
    ps = [y0 + .045, -.86, -.44, 0, .44, .86, y1 - .045]
    timber_front(m, R_, y0 + .02, y1 - .02, zf, z, ps, [(y0, y1, z - .13)], [(y0 + .06, zf + .03, -.88, z - .15), (.88, z - .15, y1 - .06, zf + .03)], .044, .018)
    opening(m, L, -.94, -.54, .0, .50, 'black', False, .012)
    for i in range(7):
        L.box(-.94 + .4 * i / 7 + .003, -.94 + .4 * (i + 1) / 7 - .003, .02, .495, .008, .024, 'wood:red', jit=.002)
    for zz in (.13, .36):
        L.box(-.93, -.55, zz - .010, zz + .010, .022, .032, 'metal:dark')
    for (a, b) in ((-.80, -.50), (-.38, -.06), (.06, .38), (.50, .80)):
        window(m, R_, (a + b) / 2 - .075, (a + b) / 2 + .075, .24, .42, shutters='paint' if abs(a + b) > 1 else None)
    # pignon + toit
    k = .54
    xm, hw = (x0 + x1) / 2, (x1 - x0) / 2
    m.add([L.p(x0, z, 0), L.p(x1, z, 0), L.p(xm, z + k, 0)], [(0, 1, 2)], 'plaster')
    L.box(x0, x1, z - .01, z + .04, 0, .030, 'wood:beam')
    L.box(xm - .022, xm + .022, z, z + k - .05, 0, .022, 'wood:beam')
    for s_ in (-1, 1):
        L.beam(xm + s_ * (hw - .04), z + .01, xm + s_ * .02, z + k - .04, .044, .022, 'wood:beam')
        L.beam(xm + s_ * .32, z + .02, xm + s_ * .02, z + .24, .034, .018, 'wood:beam')
    gable_roof(m, x0, y0, x1, y1, z + .02, k, 'y', 'tile', .066, .080, over=.09, eave=.11, sag=.018)
    # enseigne : balance dorée
    m.beam(L.p(xm, z + .14, 0), L.p(xm, z + .14, .20), .016, .016, 'metal:dark')
    c = L.p(xm, z + .10, .16)
    m.beam(c - L.u * .07, c + L.u * .07, .009, .009, 'metal:gold')
    for s_ in (-1, 1):
        q = c + L.u * .068 * s_
        m.tube([q, q - V3(0, 0, .06)], .003, 'metal:gold', 4)
        m.ball(q - V3(0, 0, .066), (.026, .026, .009), 'metal:gold', 10, 5)
    # étals
    stall(m, .42, -.86, -.0, .66, .40, 6, 'fruit', True)
    stall(m, .52, .02, math.pi / 2, .66, .40, 6, 'cloth', False)
    stall(m, .34, .98, .05, .70, .42, 6, 'bread', True)
    stall(m, 1.10, .80, math.pi / 2 - .05, .56, .38, 5, 'pots', True)
    cart(m, 1.12, -.52, -1.45, 'sack', .95)
    for (x, y, r) in ((1.28, .18, .062), (1.16, .30, .058), (.90, -1.24, .062)):
        barrel(m, x, y, r, .155)
    for (x, y, s_, r) in ((1.06, -1.18, .16, .2), (1.24, -1.12, .13, .6), (.96, .22, .13, .1)):
        crate(m, x, y, s_, rot=r)
    for (x, y) in ((-.04, 1.30), (.0, -1.34), (.84, 1.32), (1.30, -.98)):
        sack(m, x, y, r=.052, rot=x * 5)
    for (x, y) in ((-1.38, 1.38), (1.40, -1.40), (1.38, 1.38)):
        flagpole(m, x, y, 0, 1.05, .012)
        flag(m, x, y, 1.03, .28, .17, phase=x * 2 + y)
    around(m, x0, y0, x1, y1, 16, seed=41, gap=.05)


def b_tower(m, v=0):
    """tour de guet carrée, hourd de bois et créneaux"""
    yard(m, .5, .0, soft=.20)
    a = .37
    H = 1.30
    stone_block(m, -a - .05, -a - .05, a + .05, a + .05, 0, .16, .085, 'stone:grey', depth=.024)
    stone_block(m, -a, -a, a, a, .16, H, .078, 'stone', depth=.020)
    for (x, y, sx, sy) in ((a, a, 1, 1), (-a, a, -1, 1), (a, -a, 1, -1)):
        quoins(m, x, y, .16, H, 'stone:light', .090, .085, .030, sx, sy)
    L, R_ = Wall(m, 'L', a), Wall(m, 'R', a)
    door(m, Wall(m, 'L', a + .070), -.095, .095, .0, .31, arch=True, mt='wood:red', depth=.045)
    for W in (L, R_):
        for (u, z) in ((0, .56), (0, .92)):
            W.box(u - .014, u + .014, z - .075, z + .075, -.03, .026, 'black')
            W.box(u - .045, u + .045, z - .010, z + .010, -.03, .025, 'black')
            W.box(u - .05, u + .05, z + .08, z + .10, 0, .032, 'stone:light', jit=.003)
    m.bx(-a, -a, H - .04, a, a, H, 'stone:grey')
    machicolation(m, -a, -a, a, a, H + .01, 'stone:light', 'LR', .105, .085)
    b = a + .085
    stone_block(m, -b, -b, b, b, H, H + .10, .060, 'stone', depth=.014)
    m.bx(-b + .07, -b + .07, H + .095, b - .07, b - .07, H + .10, 'wood:grey')
    crenels(m, -b, -b, b, b, H + .10, .105, .105, .080, .065, 'stone', 'KBLR')
    banner(m, L, 0, 1.24, .17, .42, off=.055)
    banner(m, R_, 0, 1.24, .17, .42, off=.055)
    torch(m, L, .20, .34)
    flagpole(m, -.10, -.10, H + .08, H + .72, .013)
    flag(m, -.10, -.10, H + .70, .36, .22, phase=.7)
    around(m, -a - .05, -a - .05, a + .05, a + .05, 12, seed=43)


def b_monastery(m, v=0):
    """monastère : nef de pierre claire, contreforts, vitraux, clocher à flèche, cloître fleuri"""
    yard(m, 1.5, .02)
    x0, y0, x1, y1 = -1.26, -.92, .92, .42
    z = .80
    st = 'stone:white'
    stone_block(m, x0, y0, x1, y1, 0, z, .078, st, depth=.016)
    L, R_ = Wall(m, 'L', y1), Wall(m, 'R', x1)
    for W, a, b in ((L, x0, x1), (R_, y0, y1)):
        W.box(a - .03, b + .03, 0, .10, 0, .05, 'stone:light', jit=.003)
        W.box(a - .03, b + .03, z - .06, z, 0, .045, 'stone:light', jit=.003)
    # contreforts et vitraux de la nef
    us = np.linspace(x0 + .06, x1 - .06, 6)
    for u in us:
        L.box(u - .05, u + .05, 0, .44, 0, .16, st, jit=.003)
        L.box(u - .05, u + .05, .44, .62, 0, .10, st, jit=.003)
        m.add([L.p(u - .055, .44, .165), L.p(u + .055, .44, .165), L.p(u + .055, .52, .09), L.p(u - .055, .52, .09)], [(0, 1, 2, 3)], 'stone:light')
        m.add([L.p(u - .055, .62, .105), L.p(u + .055, .62, .105), L.p(u + .055, .72, .0), L.p(u - .055, .72, .0)], [(0, 1, 2, 3)], 'stone:light')
    LF = Wall(m, 'L', y1 + .020)
    gl = ['glass:#2f63b0', 'glass:#b03a3a', 'glass:#c79a2f', 'glass:#3f8a55', 'glass:#6a45a8']
    for i in range(5):
        u = (us[i] + us[i + 1]) / 2
        if i == 1:
            door(m, LF, u - .10, u + .10, .02, .40, arch=True, mt='wood:red', depth=.045)
            continue
        opening(m, LF, u - .075, u + .075, .24, .64, gl[i], True, .006)
        voussoirs(m, LF, u - .075, u + .075, .24, .64, .0, .030, .034, 'stone:light')
        LF.box(u - .006, u + .006, .24, .60, .004, .016, 'stone:light')
    # façade droite : rosace et portail
    ym = (y0 + y1) / 2
    opening(m, R_, ym - .14, ym + .14, .0, .40, 'black', True, .020)
    for i in range(6):
        a = ym - .14 + .28 * (i + .5) / 6
        c = (a - ym) / .14
        R_.box(a - .021, a + .021, .0, .26 + math.sqrt(max(0, 1 - c * c)) * .14 - .008, .015, .030, 'wood:red', jit=.002)
    voussoirs(m, R_, ym - .14, ym + .14, 0, .40, .014, .045, .055, 'stone:light')
    voussoirs(m, R_, ym - .195, ym + .195, 0, .455, .030, .045, .045, 'stone:light')
    k = .62
    hw = (y1 - y0) / 2
    m.add([R_.p(y0, z, .0), R_.p(y1, z, .0), R_.p(ym, z + k, .0)], [(0, 1, 2)], 'stone:white')
    n = 8
    for i in range(n):
        zz = z + k * i / n
        h_ = k / n
        w_ = hw * (1 - (i + .5) / n)
        if w_ > .06:
            R_.stones(ym - w_, ym + w_, zz, zz + h_, h_ * .98, st, (), .016)
    c = R_.p(ym, z + .10, .02)
    m.cyl(c, c + R_.w * .012, .150, .150, 'glass:#2f63b0', 28, smooth=False)
    m.tube([c, c + R_.w * .030], .165, 'stone:light', 28, cap=False, smooth=False)
    for i in range(6):
        a = math.pi * i / 6
        d = R_.u * math.cos(a) + V3(0, 0, 1) * math.sin(a)
        m.beam(c + R_.w * .018 - d * .15, c + R_.w * .018 + d * .15, .010, .012, 'stone:light', up=R_.w)
    m.ball(c + R_.w * .018, (.035,) * 3, 'glass:#c79a2f', 10, 7)
    for s_ in (-1, 1):
        R_.beam(ym + s_ * (hw + .05), z - .03, ym, z + k + .03, .055, .034, 'stone:light')
    gable_roof(m, x0, y0, x1, y1, z, k, 'x', 'tile', .064, .078, over=.05, eave=.07, sag=.0, barge=None)
    # croix faîtière
    p = R_.p(ym, z + k + .05, .0)
    m.box(p + V3(0, 0, .10), (.022, .022, .20), 'metal:gold')
    m.box(p + V3(0, 0, .13), (.022, .11, .022), 'metal:gold')
    # clocher
    tx0, ty0, tx1, ty1 = .42, -1.34, 1.02, -.74
    zt = 1.50
    stone_block(m, tx0, ty0, tx1, ty1, 0, zt, .080, st, depth=.016)
    for (x, y, sx, sy) in ((tx1, ty1, 1, 1), (tx0, ty1, -1, 1), (tx1, ty0, 1, -1)):
        quoins(m, x, y, 0, zt, 'stone:light', .09, .08, .026, sx, sy)
    TL, TR = Wall(m, 'L', ty1 + .018), Wall(m, 'R', tx1 + .018)
    for W, mid in ((TL, (tx0 + tx1) / 2), (TR, (ty0 + ty1) / 2)):
        for zz in (.98, 1.44):
            W.box(mid - .33, mid + .33, zz, zz + .045, 0, .040, 'stone:light', jit=.003)
        for s_ in (-1, 1):
            opening(m, W, mid + s_ * .115 - .070, mid + s_ * .115 + .070, 1.06, 1.38, 'black', True, .018)
            voussoirs(m, W, mid + s_ * .115 - .070, mid + s_ * .115 + .070, 1.06, 1.38, .012, .030, .030, 'stone:light')
        opening(m, W, mid - .05, mid + .05, .55, .80, 'black', True, .018)
    pyramid_roof(m, tx0 - .05, ty0 - .05, tx1 + .05, ty1 + .05, zt + .03, 1.02, 'slate', .052, .062)
    cx, cy = (tx0 + tx1) / 2, (ty0 + ty1) / 2
    m.box((cx, -cy, zt + 1.15), (.020, .020, .22), 'metal:gold')
    m.box((cx, -cy, zt + 1.18), (.020, .11, .020), 'metal:gold')
    # bannières, jardin
    banner(m, R_, ym - .40, .66, .13, .36, off=.07)
    banner(m, R_, ym + .40, .66, .13, .36, off=.07)
    rg = random.Random(9)
    for (gx0, gy0, gx1, gy1) in ((-1.20, .92, -.42, 1.36), (-.20, .92, .56, 1.36)):
        m.bx(gx0, -gy1, 0, gx1, -gy0, .035, 'soil')
        for (a, b, c_, d_) in ((gx0, gy0, gx1, gy0), (gx1, gy0, gx1, gy1), (gx1, gy1, gx0, gy1), (gx0, gy1, gx0, gy0)):
            m.beam((a, -b, .03), (c_, -d_, .03), .035, .055, 'wood:grey')
        for i in range(26):
            x, y = rg.uniform(gx0 + .05, gx1 - .05), rg.uniform(gy0 + .05, gy1 - .05)
            tuft(m, x, y, 9, .085, .035, 'leaf:grass', .03)
            if rg.random() < .75:
                m.ball((x, -y, .10), .017, rg.choice(['flat:#d8d2e8', 'flat:#c04a5a', 'flat:#d9b03a', 'flat:#8a5fb0']), 7, 5)
    well(m, 1.16, .92)
    for i in range(3):
        x = 1.24
        y = -.40 + i * .30
        m.box((x, -y, .10), (.05, .13, .20), 'stone:grey', jit=.004)
        m.cyl((x - .025, -y, .20), (x + .025, -y, .20), .065, .065, 'stone:grey', 14, smooth=False)
    flagpole(m, 1.38, 1.38, 0, 1.12, .012)
    flag(m, 1.38, 1.38, 1.10, .30, .18, phase=1.7)
    around(m, x0, y0, x1, y1 + .14, 22, seed=45, gap=.05)


def b_siege(m, v=0):
    """atelier de siège : grande grange, portail béant, grue, bois et mangonneau en chantier"""
    import units
    yard(m, 1.5, .02)
    x0, y0, x1, y1 = -1.30, -1.32, .80, .52
    z = .66
    stone_block(m, x0, y0, x1, y1, 0, .12, .08, 'stone:grey', depth=.024)
    m.bx(x0 + .02, -(y1 - .02), .12, x1 - .02, -(y0 + .02), z, 'wood:dark')
    L, R_ = Wall(m, 'L', y1 - .01), Wall(m, 'R', x1 - .01)
    for W, a, b in ((L, x0, x1), (R_, y0, y1)):
        n = int((b - a) / .068)
        for i in range(n):
            p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            W.box(p + .003, q - .003, .12, z, -.02, .004 + m.rng.uniform(0, .007), 'wood:grey', jit=.002)
    timber_front(m, R_, y0, y1, .12, z, [y0 + .03, -.72, -.10, y1 - .03], [], [(-.69, .16, -.13, z - .04), (-.07, z - .04, y1 - .06, .16)], .050, .030)
    window(m, R_, -1.10, -.90, .30, .48, shutters='paint')
    # portail
    a, b = -.72, .22
    opening(m, L, a, b, 0, .56, 'black', False, .020)
    for (p, q) in ((a - .06, a), (b, b + .06)):
        L.box(p, q, 0, .60, 0, .060, 'wood:beam', jit=.003)
    L.box(a - .10, b + .10, .56, .63, 0, .070, 'wood:beam', jit=.003)
    for (h, s_) in ((a - .02, -1), (b + .02, 1)):
        m.push(L.p(h, 0, .04), rotz(-s_ * 2.05 if s_ > 0 else 2.05))
        for i in range(6):
            m.box((-s_ * (.035 + i * .072), 0, .27), (.068, .018, .50), 'wood:red', jit=.002)
        for zz in (.10, .42):
            m.box((-s_ * .22, -.014, zz), (.42, .014, .035), 'wood:beam')
        m.pop()
    # toit
    k = .62
    xm, hw = (x0 + x1) / 2, (x1 - x0) / 2
    gable_roof(m, x0, y0, x1, y1, z + .03, k, 'y', 'shingle', .078, .090, over=.12, eave=.12, thick=.015, sag=.022)
    n = 30
    for i in range(n):
        u = x0 + (x1 - x0) * (i + .5) / n
        h = (1 - abs(u - xm) / hw) * k
        if h > .05:
            L.box(u - .033, u + .033, z, z + h, -.02, .004 + m.rng.uniform(0, .007), 'wood:grey', jit=.002)
    L.box(x0, x1, z - .02, z + .04, 0, .034, 'wood:beam')
    L.box(xm - .11, xm + .11, z + .10, z + .34, -.02, .018, 'black')
    for s_ in (-1, 1):
        L.box(xm + s_ * .13 - .02, xm + s_ * .13 + .02, z + .08, z + .36, 0, .032, 'wood:beam')
    L.box(xm - .16, xm + .16, z + .34, z + .38, 0, .034, 'wood:beam')
    m.beam(L.p(xm, z + .42, -.05), L.p(xm, z + .42, .34), .045, .045, 'wood:beam')
    m.tube([L.p(xm, z + .41, .30), L.p(xm, z + .02, .30)], .006, 'fabric:linen', 5)
    m.box(L.p(xm, z - .05, .30), (.12, .10, .10), 'wood:light', jit=.004)
    banner(m, L, x0 + .22, z + .02, .15, .40, off=.05)
    banner(m, L, x1 - .22, z + .02, .15, .40, off=.05)
    # chantier
    m.push((.50, -1.10, 0), rotz(math.pi * .9), .80)
    units.mangonel('', None)(m)
    m.pop()
    logs(m, 1.14, -.62, 4, .062, .86, 'y')
    for i in range(7):
        m.box((1.16, -(.24 + (i % 2) * .01), .014 + i * .022), (.13, .56, .018), 'wood:light', jit=.004)
    cw(m, V3(.86, -.70, .15), .15, .045, 5, (.95, -.25, .16))
    cw(m, V3(-.92, -.98, .035), .14, .045, 5, (0, .05, 1))
    cw(m, V3(-.98, -1.04, .085), .14, .045, 5, (.05, .1, 1))
    heap(m, -.38, 1.22, .15, 26, 'rock', (.045, .062), .7, 3)
    crate(m, 1.18, .92, .17, rot=.2)
    barrel(m, 1.30, 1.16, .062, .155)
    flagpole(m, 1.38, 1.38, 0, 1.15, .013)
    flag(m, 1.38, 1.38, 1.13, .32, .20, phase=.9)
    around(m, x0, y0, x1, y1, 16, seed=47, gap=.05)


def b_castle(m, v=0):
    """château : donjon carré, quatre tours rondes, courtines crénelées et châtelet d'entrée"""
    yard(m, 2.0, .02, soft=.5)
    q = 1.50
    r, HT = .40, 1.42
    HW = .92
    t = .17
    # cour pavée
    paving(m, -q, -q, q, q, .22, .010, 'stone:grey')
    # tours et courtines du fond d'abord
    for (a, b, c, d) in ((-q, -q - t, q, -q + t), (-q - t, -q, -q + t, q), (-q, q - t, q, q + t), (q - t, -q, q + t, q)):
        stone_block(m, a, b, c, d, 0, HW, .088, 'stone:grey', depth=.022)
        m.bx(a, -d, HW - .02, c, -b, HW + .004, 'stone:grey')
        crenels(m, a, b, c, d, HW, .115, .115, .085, .055, 'stone:grey', 'KL' if abs(c - a) > abs(d - b) else 'BR')
    L, R_ = Wall(m, 'L', q + t), Wall(m, 'R', q + t)
    for W in (L, R_):
        W.box(-q, q, 0, .10, 0, .055, 'stone', jit=.004)
        for u in (-.98, .98) if W is L else (-.92, -.30, .30, .92):
            W.box(u - .014, u + .014, .44, .62, -.03, .030, 'black')
            W.box(u - .045, u + .045, .52, .54, -.03, .029, 'black')
    for (x, y) in ((-q, -q), (q, -q), (-q, q), (q, q)):
        round_wall(m, x, y, r + .045, 0, .16, .085, 'stone', .022)
        round_wall(m, x, y, r, .16, HT, .082, 'stone', .018)
        # couronne en encorbellement
        for i in range(22):
            a = 2 * math.pi * i / 22
            e = V3(math.cos(a), math.sin(a), 0)
            if e[0] * .707 - e[1] * .707 < -.4:
                continue
            m.box(V3(x, -y, HT - .02) + e * (r + .03), (.035, .10, .09), 'stone:light', R=np.stack([V3(-e[1], e[0], 0), -e, V3(0, 0, 1)], 1), jit=.003)
        round_wall(m, x, y, r + .07, HT + .02, HT + .16, .070, 'stone', .014)
        for zz, aa in ((.62, -.25), (1.05, -1.25), (.80, -.95)):
            e = V3(math.cos(aa), math.sin(aa), 0)
            R = np.stack([V3(-e[1], e[0], 0), -e, V3(0, 0, 1)], 1)
            m.box(V3(x, -y, zz) + e * (r + .012), (.030, .04, .17), 'black', R=R)
        cone_roof(m, x, y, r + .14, HT + .16, .80, 'slate', .056, .066)
        flagpole(m, x, y, HT + .90, HT + 1.22, .010)
        flag(m, x, y, HT + 1.20, .24, .15, phase=x * 2 + y)
    # donjon
    k, zk = .74, 1.86
    stone_block(m, -k, -k, k, k, 0, zk, .092, 'stone', depth=.022)
    for (x, y, sx, sy) in ((k, k, 1, 1), (-k, k, -1, 1), (k, -k, 1, -1)):
        quoins(m, x, y, .5, zk, 'stone:light', .10, .10, .034, sx, sy)
    KL, KR = Wall(m, 'L', k + .024), Wall(m, 'R', k + .024)
    for W in (KL, KR):
        for u in (-.38, .38):
            opening(m, W, u - .055, u + .055, 1.36, 1.60, 'glass:lit', True, .006)
            voussoirs(m, W, u - .055, u + .055, 1.36, 1.60, .0, .028, .034, 'stone:light')
        W.box(-k - .03, k + .03, 1.24, 1.29, -.01, .030, 'stone:light', jit=.003)
        banner(m, W, 0, 1.80, .30, .74, off=.06)
    machicolation(m, -k, -k, k, k, zk + .01, 'stone:light', 'LR', .12, .085)
    b = k + .085
    stone_block(m, -b, -b, b, b, zk, zk + .11, .06, 'stone', depth=.015)
    m.push(V3(0, 0, zk + .108))
    paving(m, -b + .05, -b + .05, b - .05, b - .05, .15, .012, 'stone:grey', hole=lambda x, y: abs(x) < .40 and abs(y) < .40)
    m.pop()
    crenels(m, -b, -b, b, b, zk + .11, .115, .115, .085, .065, 'stone', 'KBLR')
    pyramid_roof(m, -.50, -.50, .50, .50, zk + .20, .56, 'slate', .056, .068)
    stone_block(m, -.45, -.45, .45, .45, zk + .10, zk + .21, .055, 'stone', depth=.012)
    flagpole(m, 0, 0, zk + .72, zk + 1.30, .014)
    flag(m, 0, 0, zk + 1.28, .46, .28, phase=.5)
    # châtelet d'entrée sur la face gauche
    gy, gw, gz = q + t + .20, .44, 1.14
    stone_block(m, -gw, q - .1, gw, gy, 0, gz, .080, 'stone', depth=.020)
    G = Wall(m, 'L', gy + .022)
    opening(m, G, -.20, .20, 0, .58, 'black', True, .006)
    voussoirs(m, G, -.20, .20, 0, .58, .0, .045, .065, 'stone:light')
    for i in range(6):
        u = -.20 + .40 * (i + .5) / 6
        G.box(u - .010, u + .010, .20, .38 + math.sqrt(max(0, 1 - (u / .2) ** 2)) * .2 - .01, .006, .024, 'metal:dark')
    for zz in (.24, .34, .44):
        G.box(-.19, .19, zz - .008, zz + .008, .010, .026, 'metal:dark')
    for u in (-.33, .33):
        torch(m, G, u, .42)
    shield_on(m, G, 0, .76, .10)
    for u in (-.31, .31):
        banner(m, G, u, 1.08, .13, .40, off=.045)
    machicolation(m, -gw, q - .1, gw, gy, gz + .01, 'stone:light', 'LR', .11, .065)
    stone_block(m, -gw - .065, q - .1, gw + .065, gy + .065, gz, gz + .07, .06, 'stone', depth=.014)
    m.push(V3(0, 0, gz + .068))
    paving(m, -gw, q - .04, gw, gy, .13, .012, 'stone:grey')
    m.pop()
    crenels(m, -gw - .065, q - .1, gw + .065, gy + .065, gz + .07, .10, .105, .08, .06, 'stone', 'BLR')
    m.box((0, -(gy + .10), .012), (.42, .24, .026), 'wood', jit=.003)
    around(m, -q, -q, q + t, q + t, 26, seed=51, gap=.08)


def column(m, x, y, z0, z1, r=.055, mt='stone:white'):
    m.box((x, -y, z0 + .02), (r * 2.9, r * 2.9, .04), mt)
    m.tube([(x, -y, z0 + .04), (x, -y, z0 + .065)], [r * 1.3, r * 1.12], mt, 16)
    m.tube([(x, -y, z0 + .06), (x, -y, (z0 + z1) / 2), (x, -y, z1 - .09)], [r, r * .97, r * .84], mt, 12, smooth=False)
    m.tube([(x, -y, z1 - .095), (x, -y, z1 - .075), (x, -y, z1 - .035)], [r * .95, r * 1.1, r * 1.45], 'metal:gold', 14)
    m.box((x, -y, z1 - .018), (r * 3.1, r * 3.1, .036), mt)


def b_wonder(m, v=0):
    """merveille : sanctuaire à degrés, péristyle de colonnes blanches et coupole d'or"""
    yard(m, 2.5, .02, soft=.4)
    st = 'stone:white'
    z = 0
    for (h, a) in ((.13, 2.36), (.13, 2.22), (.13, 2.08)):
        stone_block(m, -a, -a, a, a, z, z + h, h, st, depth=.014)
        m.bx(-a, -a, z + h - .004, a, a, z + h + .002, 'stone:light')
        z += h
    zb = z
    # escaliers d'honneur sur les deux faces visibles
    for side in 'LR':
        W = Wall(m, side, 2.08)
        n = 9
        for i in range(n):
            d = .42 * (n - i) / n
            W.box(-.46, .46, zb * i / n, zb * (i + 1) / n, 0, d, 'stone:light', jit=.002)
        for s_ in (-1, 1):
            W.box(s_ * .53 - .07, s_ * .53 + .07, 0, zb + .03, 0, .40, st, jit=.003)
            m.push(W.p(s_ * .53, zb + .03, .30))
            m.tube([(0, 0, 0), (0, 0, .05), (0, 0, .10), (0, 0, .13)], [.030, .022, .060, .070], 'metal:gold', 12)
            for i in range(6):
                a = i * 1.05
                m.tube([V3(math.cos(a) * .025, math.sin(a) * .025, .12), V3(math.cos(a) * .02, math.sin(a) * .02, .18), V3(0, 0, .26)], [.022, .020, .002], 'fire', 7)
            m.pop()
    # corps central
    k = 1.36
    H = zb + 1.06
    stone_block(m, -k, -k, k, k, zb, H, .13, st, depth=.012)
    KL, KR = Wall(m, 'L', k + .014), Wall(m, 'R', k + .014)
    for W in (KL, KR):
        opening(m, W, -.24, .24, zb, zb + .72, 'black', True, .006)
        for i in range(8):
            u = -.24 + .48 * (i + .5) / 8
            W.box(u - .028, u + .028, zb, zb + .48 + math.sqrt(max(0, 1 - (u / .24) ** 2)) * .24 - .01, .004, .020, 'metal:gold' if i in (3, 4) else 'wood:red', jit=.001)
        voussoirs(m, W, -.24, .24, zb, zb + .72, .0, .045, .065, 'metal:gold')
        for u in (-.92, .92):
            opening(m, W, u - .11, u + .11, zb + .22, zb + .76, 'glass:#2f63b0', True, .006)
            voussoirs(m, W, u - .11, u + .11, zb + .22, zb + .76, .0, .030, .040, 'stone:light')
    # péristyle
    p = 1.80
    n = 9
    zc = zb + .96
    for i in range(n):
        u = -p + 2 * p * i / (n - 1)
        if i != (n - 1) / 2:
            column(m, u, p, zb, zc)
            if i < n - 1:
                column(m, p, u, zb, zc)
    e = p + .12
    i_ = p - .12
    for (a, b, c, d) in ((-e, i_, e, e), (i_, -e, e, i_), (-i_, -e, i_, -i_), (-e, -e, -i_, i_)):
        m.bx(a, -d, zc, c, -b, zc + .10, st)
    m.bx(-e - .02, -e - .02, zc + .10, e + .02, e + .02, zc + .145, 'metal:gold')
    m.bx(-e - .04, -e - .04, zc + .145, e + .04, e + .04, zc + .182, st)
    m.push(V3(0, 0, zc + .180))
    paving(m, -e + .06, -e + .06, e - .06, e - .06, .26, .010, 'stone:light', hole=lambda x, y: abs(x) < 1.12 and abs(y) < 1.12)
    m.pop()
    for k_ in (1.34, 1.60):
        for (a, b, c, d) in ((-k_, k_ - .022, k_, k_ + .022), (k_ - .022, -k_, k_ + .022, k_ - .022)):
            m.bx(a, -d, zc + .188, c, -b, zc + .201, 'metal:gold')
    for side in 'LR':
        W = Wall(m, side, e + .004)
        for i in range(34):
            u = -e + 2 * e * (i + .5) / 34
            W.box(u - .022, u + .022, zc + .03, zc + .075, 0, .014, 'cloth')
        # fronton central
        a = .52
        m.add([W.p(-a, zc + .19, .02), W.p(a, zc + .19, .02), W.p(0, zc + .48, .02), W.p(-a, zc + .19, -.25), W.p(a, zc + .19, -.25), W.p(0, zc + .48, -.25)], [(0, 1, 2), (3, 0, 2, 5), (1, 4, 5, 2)], st)
        for s_ in (-1, 1):
            W.beam(s_ * (a + .03), zc + .20, 0, zc + .50, .045, .045, 'metal:gold')
        c = W.p(0, zc + .30, .03)
        m.cyl(c, c + W.w * .02, .078, .070, 'metal:gold', 20)
        for u in (-1.35, -.45, .45, 1.35):
            banner(m, Wall(m, side, p + .02), u * .99, zc - .02, .17, .56, off=.07)
    # terrasse supérieure, tambour et coupole
    z2 = zc + .19
    stone_block(m, -1.18, -1.18, 1.18, 1.18, z2, z2 + .22, .11, st, depth=.012)
    m.push(V3(0, 0, z2 + .216))
    paving(m, -1.13, -1.13, 1.13, 1.13, .19, .010, 'stone:light', hole=lambda x, y: x * x + y * y < .62)
    m.pop()
    crenels(m, -1.18, -1.18, 1.18, 1.18, z2 + .22, .055, .10, .10, .05, 'stone:light', 'KBLR')
    zt, R0 = z2 + .22, .92
    round_wall(m, 0, 0, R0, zt, zt + .50, .085, st, .012)
    for i in range(16):
        a = 2 * math.pi * (i + .5) / 16
        ex = V3(math.cos(a), math.sin(a), 0)
        if ex[0] * .707 - ex[1] * .707 < -.25:
            continue
        m.push(V3(0, 0, 0), rotz(a))
        W = Wall(m, 'R', R0 + .012)
        opening(m, W, -.075, .075, zt + .08, zt + .38, 'glass:lit', True, .010)
        voussoirs(m, W, -.075, .075, zt + .08, zt + .38, .0, .030, .036, 'metal:gold')
        m.pop()
        m.push(V3(0, 0, 0), rotz(a + math.pi / 16))
        m.tube([(R0 + .05, 0, zt), (R0 + .05, 0, zt + .46)], [.034, .030], st, 9)
        m.pop()
    m.tube([(0, 0, zt + .47), (0, 0, zt + .54)], R0 + .09, 'metal:gold', 40, smooth=False)
    m.tube([(0, 0, zt + .54), (0, 0, zt + .58)], R0 + .04, st, 40, smooth=False)
    zd = zt + .57
    Rd = R0 + .015

    def dome(a, vv):
        an = a * 2 * math.pi
        t_ = vv * math.pi / 2
        rr = Rd * math.cos(t_) ** .92
        rr *= 1 + .012 * abs(math.sin(an * 12)) * math.cos(t_)
        return V3(math.cos(an) * rr, math.sin(an) * rr, zd + math.sin(t_) * Rd * 1.02)
    m.grid(dome, 96, 26, 'gold')
    for i in range(24):
        a = i / 24
        m.tube([dome(a, q_ / 14) + V3(0, 0, .004) for q_ in range(14)], [.017 - .0008 * q_ for q_ in range(14)], 'metal:gold', 6)
    zl = zd + Rd * 1.0
    m.tube([(0, 0, zl - .03), (0, 0, zl + .05)], .17, 'metal:gold', 20, smooth=False)
    for i in range(8):
        a = 2 * math.pi * i / 8
        m.tube([(math.cos(a) * .12, math.sin(a) * .12, zl + .04), (math.cos(a) * .12, math.sin(a) * .12, zl + .22)], .018, st, 7)
    m.tube([(0, 0, zl + .21), (0, 0, zl + .25)], .165, 'metal:gold', 20, smooth=False)
    m.tube([(0, 0, zl + .25), (0, 0, zl + .32), (0, 0, zl + .40), (0, 0, zl + .62)], [.13, .11, .045, .004], 'gold', 16)
    # obélisques d'angle
    for (x, y) in ((-2.02, 2.02), (2.02, 2.02), (2.02, -2.02)):
        m.box((x, -y, zb - .02 + .08), (.30, .30, .16), st, jit=.003)
        m.box((x, -y, zb + .14 + .42), (.19, .19, .84), 'stone:light', taper=.32)
        m.box((x, -y, zb + .98 + .07), (.125, .125, .15), 'gold', taper=.98)
        for zz in (.24, .44):
            m.box((x, -y, zb + zz), (.196 - zz * .05, .196 - zz * .05, .030), 'metal:gold')
    around(m, -2.36, -2.36, 2.36, 2.36, 20, seed=53, gap=.01)


WT, WH = .15, .62


def wall_seg(m, d, mt='stone'):
    """demi-mur du centre vers le bord d (0 = y-, 1 = x+, 2 = y+, 3 = x-)"""
    a, b, c, e = {0: (-WT, -.5, WT, 0), 1: (0, -WT, .5, WT), 2: (-WT, 0, WT, .5), 3: (-.5, -WT, 0, WT)}[d]
    stone_block(m, a, b, c, e, 0, WH, .082, mt, depth=.020)
    m.bx(a, -e, WH - .01, c, -b, WH + .003, 'stone:grey')
    along_x = d in (1, 3)
    n = 3
    for i in range(n):
        u = (i + .5) / n * .5 * (1 if d in (1, 2) else -1)
        for s_ in (-1, 1):
            w = s_ * (WT - .022)
            h = .085 * m.rng.uniform(.94, 1.06)
            if along_x:
                m.box((u, -w, WH + h / 2), (.098, .058, h), mt, jit=.005)
            else:
                m.box((w, -u, WH + h / 2), (.058, .098, h), mt, jit=.005)
    if along_x:
        m.bx(a, -WT - .030, WH - .045, c, -WT, WH - .008, 'stone:light')
        m.bx(a, -WT - .040, 0, c, -WT, .075, 'stone:grey')
    else:
        m.bx(WT, -e, WH - .045, WT + .030, -b, WH - .008, 'stone:light')
        m.bx(WT, -e, 0, WT + .040, -b, .075, 'stone:grey')


def b_wall(m, v=0):
    """rempart de pierre selon les murs voisins (bits : 1 = y-, 2 = x+, 4 = y+, 8 = x-)"""
    m.rng = random.Random(60 + v)
    for d in range(4):
        if v & (1 << d):
            wall_seg(m, d)
    if v in (5, 10):
        W = Wall(m, 'L' if v == 10 else 'R', WT + .02)
        shield_on(m, W, 0, .38, .070)
        return
    a = .235 if v else .33
    H = .80
    stone_block(m, -a - .03, -a - .03, a + .03, a + .03, 0, .11, .10, 'stone:grey', depth=.022)
    stone_block(m, -a, -a, a, a, .11, H, .080, 'stone', depth=.020)
    for (x, y, sx, sy) in ((a, a, 1, 1), (-a, a, -1, 1), (a, -a, 1, -1)):
        quoins(m, x, y, .11, H, 'stone:light', .085, .075, .028, sx, sy)
    b = a + .035
    m.bx(-b, -b, H - .02, b, b, H + .03, 'stone:light')
    m.push(V3(0, 0, H + .028))
    paving(m, -b + .04, -b + .04, b - .04, b - .04, .12, .010, 'stone:grey')
    m.pop()
    crenels(m, -b, -b, b, b, H + .03, .10, .10, .075, .06, 'stone', 'KBLR')
    if not (v & 4):
        banner(m, Wall(m, 'L', a), 0, H - .07, .15, .36, off=.055)
    if not (v & 2):
        banner(m, Wall(m, 'R', a), 0, H - .07, .15, .36, off=.055)


def b_gate(m, v=0):
    """porte fortifiée ; v = 1 : rempart le long de x (passage selon y), sinon le long de y"""
    m.rng = random.Random(80)
    al = v == 1
    side = 'L' if al else 'R'
    d = .27
    H = .98

    def blk(u0, u1, w0, w1, z0, z1, row, mt, dp=.020):
        if al:
            stone_block(m, u0, w0, u1, w1, z0, z1, row, mt, depth=dp)
        else:
            stone_block(m, w0, u0, w1, u1, z0, z1, row, mt, depth=dp)
    # corps au-dessus du passage
    blk(-.27, .27, -d + .04, d - .04, .62, H - .04, .072, 'stone')
    # deux tours
    for s_ in (-1, 1):
        a, b = (-.5, -.235) if s_ < 0 else (.235, .5)
        blk(a, b, -d - .02, d + .02, 0, .10, .10, 'stone:grey', .024)
        blk(a, b, -d, d, .10, H, .078, 'stone')
    W = Wall(m, side, d - .04 + .022)
    F = Wall(m, side, d + .022)
    # vantaux
    W.box(-.235, .235, 0, .63, -.20, -.10, 'black')
    for i in range(8):
        a = -.235 + .47 * i / 8
        b = a + .47 / 8
        c = ((a + b) / 2) / .235
        W.box(a + .003, b - .003, .012, .38 + math.sqrt(max(0, 1 - c * c)) * .235, -.045, -.020, 'wood:red', jit=.002)
    for zz in (.12, .30, .46):
        W.box(-.225, .225, zz - .012, zz + .012, -.025, -.008, 'metal:dark')
    for i in range(5):
        for j in range(2):
            m.ball(W.p(-.18 + .09 * i, .12 + .18 * j, -.004), .010, 'metal:dark', 6, 4)
    voussoirs(m, W, -.235, .235, 0, .625, -.03, .050, .060, 'stone:light', jamb=False)
    # couronnement
    e = d + .035
    if al:
        m.bx(-.5, -e, H - .01, .5, e, H + .035, 'stone:light')
        m.push(V3(0, 0, H + .033))
        paving(m, -.5, -e + .05, .5, e - .05, .13, .010, 'stone:grey')
        m.pop()
        crenels(m, -.5, -e, .5, e, H + .035, .10, .10, .08, .06, 'stone', 'KL')
    else:
        m.bx(-e, -.5, H - .01, e, .5, H + .035, 'stone:light')
        m.push(V3(0, 0, H + .033))
        paving(m, -e + .05, -.5, e - .05, .5, .13, .010, 'stone:grey')
        m.pop()
        crenels(m, -e, -.5, e, .5, H + .035, .10, .10, .08, .06, 'stone', 'BR')
    shield_on(m, W, 0, .80, .085)
    for u in (-.37, .37):
        banner(m, F, u, .88, .13, .40, off=.045)
        torch(m, F, u, .32)
    x, y = (0, -.1) if al else (-.1, 0)
    flagpole(m, x, y, H, H + .60, .012)
    flag(m, x, y, H + .58, .34, .21, phase=1.1)


def stake(m, x, y, h=.60, r=.046):
    rg = m.rng
    lx, ly = rg.uniform(-.012, .012), rg.uniform(-.012, .012)
    m.tube([(x, -y, -.01), (x + lx, -y + ly, h)], [r * 1.05, r * .96], 'bark', 9, cap=False)
    m.tube([(x + lx, -y + ly, h - .004), (x + lx * 1.2, -y + ly * 1.2, h + r * 2.6)], [r * .97, .004], 'wood:light', 9, smooth=False)


def b_palisade(m, v=0):
    """palissade de pieux appointés selon les voisins"""
    m.rng = rg = random.Random(90 + v)
    st = .094
    pts = [(0, 0, .70)]
    for d in range(4):
        if v & (1 << d):
            ux, uy = ((0, -1), (1, 0), (0, 1), (-1, 0))[d]
            for i in range(1, 6):
                pts.append((ux * st * i, uy * st * i, rg.uniform(.56, .66)))
            # lisse horizontale
            for z in (.20, .44):
                a = V3(ux * .02, -uy * .02, z)
                b = V3(ux * .5, -uy * .5, z)
                o = V3(0, -.052, 0) if ux else V3(.052, 0, 0)
                m.tube([a + o, b + o], .017, 'bark', 6)
    if not v:
        for (x, y) in ((.10, 0), (-.10, 0), (0, .10), (0, -.10), (.08, .08), (-.08, -.08)):
            pts.append((x, y, rg.uniform(.52, .62)))
    for (x, y, h) in pts:
        stake(m, x, y, h)
        if rg.random() < .30:
            tuft(m, x + rg.uniform(-.05, .12), y + rg.uniform(.05, .10), 6, .06)
    if v in (0, 5, 10):
        W = Wall(m, 'L' if v != 5 else 'R', .055)
        banner(m, W, 0, .50, .10, .22, off=.02)


def b_pgate(m, v=0):
    """porte de palissade"""
    m.rng = random.Random(110)
    al = v == 1
    side = 'L' if al else 'R'
    W = Wall(m, side, 0)
    for u in (-.44, .44):
        p = W.p(u, 0, 0)
        m.tube([p - V3(0, 0, .01), p + V3(0, 0, .84)], [.066, .060], 'bark', 11, cap=False)
        m.tube([p + V3(0, 0, .835), p + V3(0, 0, .97)], [.061, .004], 'wood:light', 11, smooth=False)
    m.tube([W.p(-.54, .76, .055), W.p(.54, .76, .055)], .036, 'bark', 9)
    for u in (-.44, .44):
        m.tube([W.p(u - .075, .72, .0), W.p(u, .76, .095), W.p(u + .075, .80, .0)], .014, 'fabric:linen', 6)
    for i in range(9):
        a = -.375 + .75 * i / 9
        W.box(a + .003, a + .75 / 9 - .003, .025, .60 + (.02 if i % 2 else 0), -.018, .014, 'wood', jit=.003)
    for zz in (.13, .48):
        W.box(-.36, .36, zz - .026, zz + .026, .012, .034, 'wood:beam', jit=.002)
    for s_ in (-1, 1):
        W.beam(s_ * .35, .15, s_ * .03, .46, .044, .018, 'wood:beam', w=.018)
    W.box(-.004, .004, .025, .62, .012, .018, 'black')
    m.tube([W.p(.05, .31, .040), W.p(.05, .27, .048)], .020, 'metal:dark', 8)
    banner(m, W, 0, .73, .22, .20, off=.105)


def b_farm(m, v=0):
    """champ : sillons et culture selon ce qu'il reste à récolter (0 = presque nu, 3 = blé mûr)"""
    rg = m.rng = random.Random(120 + v)
    h = 1.46

    def edge(u, w):
        return min(1.0, min(u, 1 - u, w, 1 - w) * 2 * h / .05)

    rows = 10

    def soil(u, w):
        x, y = -h + 2 * h * u, -h + 2 * h * w
        f = .5 + .5 * math.cos((x + h) / (2 * h) * rows * 2 * math.pi + math.pi)
        e = min(1, min(u, 1 - u, w, 1 - w) * 2 * h / .10)
        return V3(x, -y, .004 + (.052 * f + rg.uniform(-.006, .006)) * e)
    m.grid(lambda a, b: soil(a, 1 - b), 150, 90, 'soil', .5, False, None)
    for i in range(140):
        x, y = rg.uniform(-h, h), rg.uniform(-h, h)
        m.rock((x, -y, .025), rg.uniform(.010, .022), 'soil', 7, 5, 5)
    mt, n, hh = [('leaf:grass', 26, .055), ('leaf:grass', 60, .13), ('leaf:wheatg', 100, .23), ('leaf:wheat', 118, .30)][v]
    for r in range(rows):
        x0 = -h + 2 * h * (r + .5) / rows
        for i in range(n):
            y = -h + .07 + (2 * h - .14) * (i + rg.random()) / n
            x = x0 + rg.gauss(0, .024)
            if v == 0 and rg.random() < .35:
                continue
            if v < 2:
                for _ in range(5 if v else 4):
                    a = rg.uniform(0, 6.28)
                    L = hh * rg.uniform(.6, 1.15)
                    d = V3(math.cos(a), math.sin(a), 0)
                    s_ = V3(-d[1], d[0], 0) * rg.uniform(.007, .012)
                    b = V3(x, -y, .045)
                    p1 = b + d * L * .35 + V3(0, 0, L * .65)
                    p2 = b + d * L * .75 + V3(0, 0, L * .85)
                    m.add([b - s_, b + s_, p1 + s_, p1 - s_, p2], [(0, 1, 2, 3), (3, 2, 4)], mt)
            else:
                for _ in range(3):
                    L = hh * rg.uniform(.82, 1.14)
                    lx, ly = rg.gauss(.02, .022), rg.gauss(0, .022)
                    b = V3(x + rg.gauss(0, .012), -y + rg.gauss(0, .010), .04)
                    t = b + V3(lx, ly, L)
                    w = .0045
                    m.add([b + V3(-w, -w, 0), b + V3(w, w, 0), t + V3(w, w, 0), t + V3(-w, -w, 0)], [(0, 1, 2, 3)], mt)
                    m.add([b + V3(-w, w, 0), b + V3(w, -w, 0), t + V3(w, -w, 0), t + V3(-w, w, 0)], [(0, 1, 2, 3)], mt)
                    d = V3(lx * 1.5 + .010, ly * 1.5, .055)
                    e = t + d
                    q = .0125 if v == 3 else .010
                    m.add([t, t + d * .4 + V3(q, 0, 0), e, t + d * .4 - V3(q, 0, 0)], [(0, 1, 2, 3)], mt, rg.uniform(.5, 1))
                    m.add([t, t + d * .4 + V3(0, q, 0), e, t + d * .4 - V3(0, q, 0)], [(0, 1, 2, 3)], mt, rg.uniform(.5, 1))
    # bornes, outils et fanion
    for (x, y) in ((-h, -h), (h, -h), (h, h), (-h, h)):
        m.beam((x, -y, 0), (x, -y, .17), .034, .034, 'wood:grey', jit=.003)
    flagpole(m, -h, h, 0, .62, .010)
    flag(m, -h, h, .61, .22, .14, phase=v)


# ---------------------------------------------------------------- chantiers et ruines
def b_found(m, v=2):
    """chantier : sol piqueté, tranchées de fondation, matériaux ; v = taille en cases"""
    rg = m.rng = random.Random(130 + v)
    h = v / 2 - .06
    yard(m, v / 2, .02)
    k = h - .10
    n = max(3, int(v * 3.2))
    for i in range(n * 4):
        sd, t = i % 4, (i // 4 + .5) / n * 2 - 1
        x, y = {0: (t, -1), 1: (1, t), 2: (t, 1), 3: (-1, t)}[sd]
        m.rock((x * k, -y * k, .025), (rg.uniform(.05, .085), rg.uniform(.05, .085), rg.uniform(.035, .06)), rg.choice(['rock:brown', 'rock']), 9, 6, 8)
    for (x, y) in ((-h, -h), (h, -h), (h, h), (-h, h)):
        m.beam((x, -y, 0), (x, -y, .20), .028, .028, 'wood:light')
    for (a, b) in (((-h, -h), (h, -h)), ((h, -h), (h, h)), ((h, h), (-h, h)), ((-h, h), (-h, -h))):
        m.tube([(a[0], -a[1], .16), (b[0], -b[1], .16)], .005, 'fabric:white', 4)
    if v > 1:
        logs(m, -k * .35, -k * .2, 3 if v > 2 else 2, .05, .5 * v / 2.2, 'y')
        for i in range(5):
            m.box((k * .35, k * .25, .016 + i * .022), (.12, .24 * v, .018), 'wood:light', jit=.005)
        heap(m, k * .25, k * .45, .13 + .03 * v, 26, 'rock', (.035, .055), .6, v)


def b_scaf(m, v=2):
    """échafaudage sur les deux faces visibles"""
    m.rng = random.Random(140 + v)
    h = v / 2 - .05
    H = {1: 1.0, 2: .92, 3: 1.05, 4: 1.35, 5: 1.6}[v]
    lv = max(2, int(H / .36))
    for side in 'LR':
        W = Wall(m, side, h)
        n = max(2, int(v * 1.35) + 1)
        us = np.linspace(-h, h, n)
        for u in us:
            for w in (0, -.16):
                m.tube([W.p(u, 0, w), W.p(u + m.rng.uniform(-.01, .01), H * m.rng.uniform(.98, 1.08), w)], .016, 'wood:light', 6)
        for j in range(1, lv + 1):
            z = H * j / (lv + .15)
            for w in (.012, -.17):
                m.tube([W.p(-h - .05, z, w), W.p(h + .05, z, w)], .013, 'wood', 6)
            if j <= lv:
                for q in range(3):
                    w0 = -.15 + q * .050
                    W.box(-h, h, z + .012, z + .026, w0, w0 + .045, 'wood:light', jit=.004)
        for i in range(n - 1):
            if i % 2 == 0:
                m.tube([W.p(us[i], .03, .018), W.p(us[i + 1], H * .9, .018)], .011, 'wood', 6)
    # échelle
    W = Wall(m, 'L', h + .08)
    u = -h * .2
    for s_ in (-1, 1):
        m.beam(W.p(u + s_ * .055, 0, .10), W.p(u + s_ * .05, H * .95, -.06), .016, .020, 'wood')
    for i in range(int(H / .075)):
        t = (i + .7) / (H / .075)
        m.beam(W.p(u - .055, H * .95 * t, .10 - .16 * t), W.p(u + .055, H * .95 * t, .10 - .16 * t), .012, .012, 'wood:light')


def b_rubble(m, v=2):
    """ruines : pierres, poutres calcinées, tuiles ; v = taille, 10 = champ brûlé"""
    if v == 10:
        rg = m.rng = random.Random(160)
        yard(m, 1.5, .02, mt='soil')
        for i in range(260):
            x, y = rg.uniform(-1.35, 1.35), rg.uniform(-1.35, 1.35)
            L = rg.uniform(.03, .09)
            m.beam((x, -y, .0), (x + rg.uniform(-.03, .03), -y + rg.uniform(-.03, .03), L), .007, .007, 'flat:#2c2118')
        return
    rg = m.rng = random.Random(150 + v)
    h = v / 2
    yard(m, h, .02, mt='soil')
    for i in range(int(48 * v * v / 4) + 14):
        a, q = rg.uniform(0, 6.28), math.sqrt(rg.random())
        x, y = math.cos(a) * q * h * .86, math.sin(a) * q * h * .86
        z = (1 - q) * .16 * min(v, 3) / 2 * rg.random()
        r = rg.uniform(.035, .085)
        if rg.random() < .72:
            m.rock((x, -y, z + r * .3), (r, r * rg.uniform(.7, 1.1), r * rg.uniform(.6, .9)), rg.choice(['rock:brown', 'rock:ore', 'stone:dark', 'stone', 'stone:grey']), 9, 6, 9)
        else:
            m.box((x, -y, z + .02), (rg.uniform(.05, .10), rg.uniform(.05, .08), .016), rg.choice(['tile', 'slate', 'shingle']), R=rotz(rg.uniform(0, 6)) @ rotx(rg.uniform(-.5, .5)))
    for i in range(int(5 + v * 3)):
        a, q = rg.uniform(0, 6.28), math.sqrt(rg.random()) * .7
        c = V3(math.cos(a) * q * h, math.sin(a) * q * h, rg.uniform(.05, .16))
        d = V3(rg.gauss(0, 1), rg.gauss(0, 1), rg.gauss(0, .30))
        d /= np.linalg.norm(d)
        L = rg.uniform(.12, .30) * (1 + .12 * v)
        m.beam(c - d * L, c + d * L, .045, .045, rg.choice(['flat:#1d1713', 'flat:#2a2019', 'wood:dark', 'wood:beam']), jit=.006)
    if v > 1:
        k = h * .62
        for (x, y, hh) in ((-k, k * .2, .34), (-k, k * .5, .20), (-k * .6, -k, .28), (-k * .2, -k, .16)):
            stone_block(m, x - .11, y - .11, x + .11, y + .11, 0, hh * (.7 + .1 * v), .08, 'stone:dark', depth=.02)


BLD = {'house': (b_house, 2), 'tc': (b_tc, 4), 'lumber': (b_lumber, 2), 'mine': (b_mine, 2), 'mill': (b_mill, 2),
       'barracks': (b_barracks, 3), 'archery': (b_archery, 3), 'stable': (b_stable, 3), 'smith': (b_smith, 3),
       'market': (b_market, 3), 'tower': (b_tower, 1), 'monastery': (b_monastery, 3), 'siege': (b_siege, 3),
       'castle': (b_castle, 4), 'wonder': (b_wonder, 5), 'wall': (b_wall, 1), 'gate': (b_gate, 1),
       'palisade': (b_palisade, 1), 'pgate': (b_pgate, 1), 'farm': (b_farm, 3),
       'found': (b_found, 1), 'scaf': (b_scaf, 1), 'rubble': (b_rubble, 1)}
