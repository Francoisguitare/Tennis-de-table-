"""Royaumes — personnages articulés (créations originales).
Repère local : +X devant, +Y à gauche, +Z en haut ; taille totale = 1 (mise à l'échelle au placement)."""
import math, random
import numpy as np
from kit import *

A3 = lambda *p: np.array(p, float)


def ik(a, c, l1, l2, hint):
    """articulation intermédiaire (coude, genou) d'un membre a -> c"""
    d = c - a
    L = np.linalg.norm(d)
    mx = (l1 + l2) * .998
    if L > mx:
        c = a + d / L * mx
        d = c - a
        L = mx
    L = max(L, abs(l1 - l2) + 1e-4)
    u = d / np.linalg.norm(d)
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0, l1 * l1 - x * x))
    n = hint - u * np.dot(hint, u)
    k = np.linalg.norm(n)
    n = n / k if k > 1e-6 else A3(0, 0, 1)
    return a + u * x + n * h, c


def loft(m, rings, mt, n=14, rnd=None, cap=(True, True), folds=0.0, nf=9, ph=0.0, smooth=True):
    """peau tendue sur des anneaux : (centre, axe avant, axe gauche, rayon avant, rayon côté[, amplitude des plis])"""
    V, F, U = [], [], []
    for r in rings:
        c, fx, fy, rx, ry = r[:5]
        fo = r[5] if len(r) > 5 else 0.0
        for k in range(n):
            a = 2 * math.pi * k / n
            f = 1 + fo * math.cos(a * nf + ph)
            V.append(c + fx * (math.cos(a) * rx * f) + fy * (math.sin(a) * ry * f))
    for j in range(len(rings) - 1):
        for k in range(n):
            k2 = (k + 1) % n
            F.append((j * n + k, j * n + k2, (j + 1) * n + k2, (j + 1) * n + k))
            U.append([(j * .1, k * .05), (j * .1, k * .05 + .05), (j * .1 + .1, k * .05 + .05), (j * .1 + .1, k * .05)])
    if cap[0]:
        F.append(tuple(range(n))[::-1])
        U.append([(0, 0)] * n)
    if cap[1]:
        F.append(tuple((len(rings) - 1) * n + k for k in range(n)))
        U.append([(0, 0)] * n)
    m.add(V, F, mt, rnd, U, smooth)


def limb(m, pts, rad, mt, n=9):
    m.tube(pts, rad, mt, n, None, True, True)


# ---------------------------------------------------------------- poses
def stand():
    return dict(hip=A3(0, 0, .505), pelvis_yaw=0.0, lean=0.03, side=0.0, twist=0.0, head_yaw=0.0, head_pitch=0.0,
                footL=(A3(.01, .070, 0), 0.0), footR=(A3(-.015, -.070, 0), 0.0), toeL=.25, toeR=-.25,
                handL=A3(.035, .165, .44), handR=A3(.035, -.165, .44), elL=A3(-.6, .8, 0), elR=A3(-.6, -.8, 0), tool=None)


def walk(ph, stride=.165, lift=.055, arm=.13, lean=.06, bob=.012):
    """cycle de marche ; ph dans 0..1"""
    p = stand()

    def foot(q):
        q = q % 1.0
        st = .58
        if q < st:
            u = q / st
            x = stride * (1 - 2 * u)
            pit = .28 * max(0, 1 - u * 5) - .55 * max(0, (u - .72) / .28)
            z = .035 * max(0, (u - .72) / .28)
        else:
            u = (q - st) / (1 - st)
            e = u * u * (3 - 2 * u)
            x = -stride + 2 * stride * e
            z = lift * math.sin(math.pi * u) + .035 * (1 - u)
            pit = -.55 * (1 - u) ** 1.2 + .28 * u
        return x, z, pit
    xl, zl, pl = foot(ph)
    xr, zr, pr = foot(ph + .5)
    p['footL'] = (A3(xl, .060, zl), pl)
    p['footR'] = (A3(xr, -.060, zr), pr)
    p['hip'] = A3(0, 0, .495 - bob * math.cos(4 * math.pi * (ph + .04)))
    p['pelvis_yaw'] = .13 * math.sin(2 * math.pi * ph + math.pi / 2) * -1
    p['twist'] = .20 * math.cos(2 * math.pi * ph)
    p['side'] = .02 * math.sin(2 * math.pi * ph)
    p['lean'] = lean
    s = math.cos(2 * math.pi * ph)
    p['handL'] = A3(.03 - arm * s, .155, .455 + .03 * abs(s))
    p['handR'] = A3(.03 + arm * s, -.155, .455 + .03 * abs(s))
    p['toeL'], p['toeR'] = .10, -.10
    return p


def lerp_pose(a, b, t):
    """interpolation de deux poses"""
    o = {}
    for k in a:
        x, y = a[k], b[k]
        if x is None or y is None:
            o[k] = x if t < .5 else y
        elif isinstance(x, tuple):
            o[k] = tuple(p + (q - p) * t for p, q in zip(x, y))
        elif isinstance(x, dict):
            o[k] = {q: x[q] + (y[q] - x[q]) * t for q in x}
        else:
            o[k] = x + (y - x) * t
    return o


def keyed(keys, u):
    """keys = [(temps, pose)] ; u dans 0..1"""
    for i in range(len(keys) - 1):
        t0, p0 = keys[i]
        t1, p1 = keys[i + 1]
        if t0 <= u <= t1:
            k = (u - t0) / max(1e-6, t1 - t0)
            return lerp_pose(p0, p1, k * k * (3 - 2 * k))
    return keys[-1][1]


def P(**kw):
    p = stand()
    for k, v in kw.items():
        p[k] = v
    return p


# ---------------------------------------------------------------- corps
SKINS = ['#d9a57c', '#c98f66', '#e2b48c']


class Body:
    """calcule les articulations puis habille le corps"""

    def __init__(self, m, pose, fit):
        self.m, self.p, self.o = m, pose, fit
        p = pose
        hip = p['hip']
        cy, sy = math.cos(p['pelvis_yaw']), math.sin(p['pelvis_yaw'])
        self.pf, self.pl = A3(cy, sy, 0), A3(-sy, cy, 0)
        # colonne : inclinaison avant puis torsion
        R = rotz(p['twist']) @ roty(p['lean']) @ rotx(-p['side'])
        self.R = R
        self.f, self.l, self.u = R[:, 0], R[:, 1], R[:, 2]
        self.hip = hip
        self.waist = hip + self.u * .075
        self.chest = hip + self.u * .205
        self.sh = hip + self.u * .298
        self.neck = hip + self.u * .335
        sw = fit.get('sw', .105)
        self.sL = self.sh + self.l * sw - self.u * .012
        self.sR = self.sh - self.l * sw - self.u * .012
        hp = .052
        self.hL = hip + self.pl * hp
        self.hR = hip - self.pl * hp
        Rh = rotz(p['twist'] * .4 + p['head_yaw']) @ roty(p['lean'] * .45 + p['head_pitch'])
        self.Rh = Rh
        self.head = self.neck + Rh @ A3(.012, 0, .082)
        # jambes
        fl, al = p['footL']
        fr, ar = p['footR']
        self.legs = []
        for h, (ft, an), toe, s in ((self.hL, (fl, al), p['toeL'], 1), (self.hR, (fr, ar), p['toeR'], -1)):
            Rf = rotz(toe) @ roty(-an)
            ank = ft + Rf @ A3(-.022, 0, .055)
            kn, ank = ik(h, ank, .235, .225, A3(1.0, .15 * s, .1))
            self.legs.append((h, kn, ank, Rf, ft))
        # bras
        self.arms = []
        for S, hd, el in ((self.sL, p['handL'], p['elL']), (self.sR, p['handR'], p['elR'])):
            e, h2 = ik(S, hd, .155, .150, el)
            self.arms.append((S, e, h2))

    def hz(self):
        """hauteur de l'ourlet de la tunique"""
        return self.hip[2] * self.o['hem'] / .505

    # ---- morceaux
    def leg(self, mt='fabric:brown', boot='flat:#4a3220', bh=.55, thick=1.0, shoe=True):
        hem = self.o.get('hem')
        for (h, k, a, Rf, ft) in self.legs:
            top, r0 = h + A3(0, 0, .02), .056
            if hem is not None:
                q = min(.92, max(0, (h[2] - self.hz() - .010) / max(.02, h[2] - k[2])))
                top, r0 = h + (k - h) * q, .056 - .014 * q
            limb(self.m, [top, top * .5 + k * .5, k, k * .62 + a * .38, a], [r0 * thick, (r0 * .5 + .021) * thick, .040 * thick, .040 * thick, .027 * thick], mt, 9)
            # botte
            t = k + (a - k) * (1 - bh)
            if bh > 0:
                limb(self.m, [t, k * .3 + a * .7, a, a - A3(0, 0, .012)], [.043 * thick, .040 * thick, .033, .033], boot, 9)
                self.m.tube([t + (a - k) * .02, t - (a - k) * .02], .047 * thick, boot, 9)
            u = Rf[:, 2]
            fx, fy = Rf[:, 0], Rf[:, 1]
            b = a - u * .055 + fx * .0
            rg = []
            for (x, w, hh) in ((-.032, .022, .030), (-.015, .029, .044), (.02, .030, .046), (.055, .031, .034), (.082, .027, .024), (.100, .013, .014)):
                c = b + fx * x + u * hh * .5
                rg.append((c, u, fy, hh * .5, w))
            loft(self.m, rg, boot, 10)

    def torso(self, mt, bulk=1.0, mat_low=None, folds=.05, flare=1.0, chest=1.0, trim=None):
        """buste et jupe de tunique (jupe seulement si l'ourlet « hem » est défini)"""
        f, l, u = self.f, self.l, self.u
        b = bulk
        # plis du buste : quelques bourrelets obliques qui partent de la ceinture
        rings = [
            (self.waist, f, l, .054 * b, .076 * b, folds * .25),
            (self.waist * .78 + self.chest * .22, f, l, .063 * b, .086 * b, folds * .95),
            (self.waist * .5 + self.chest * .5, f, l, .062 * b, .088 * b, folds * .55),
            (self.chest, f, l, .068 * b * chest, .099 * b, folds * .35),
            (self.sh - u * .035, f, l, .064 * b * chest, .109 * b, folds * .25),
            (self.sh + u * .004, f, l, .050 * b, .094 * b, 0),
            (self.sh + u * .024, f, l, .036 * b, .056 * b, 0),
            (self.neck + u * .006, f, l, .031 * b, .034 * b, 0)]
        loft(self.m, rings, mt, 30, nf=7, ph=.6)
        if self.o.get('hem') is not None:
            hz = self.hz()
            pts = []
            for (h, k, a, Rf, ft) in self.legs:
                q = max(0, min(1, (h[2] - hz) / max(.05, h[2] - k[2])))
                pts.append(h + (k - h) * q)
            c = (pts[0] + pts[1]) / 2
            c = A3(c[0], c[1], hz)
            d = pts[0] - pts[1]
            sx, sy = abs(np.dot(d, self.pf)) * .5, abs(np.dot(d, self.pl)) * .5
            ry = (.072 + sy * 1.05) * flare * b
            k = math.sqrt(max(.12, 1 - min(.88, (sy / max(.03, ry - .046)) ** 2)))
            rx = (.062 + sx / k) * flare * b
            H = self.hip
            pf, pl = self.pf, self.pl
            r = [(self.waist + u * .014, f, l, .054 * b, .076 * b, folds * .2),
                 (self.waist - u * .022, f, l, .065 * b, .089 * b, folds * .9),
                 (H * .85 + c * .15 + u * .004, pf, pl, .070 * b + (rx - .070 * b) * .22, .094 * b + (ry - .094 * b) * .22, folds * 1.3),
                 (H * .45 + c * .55, pf, pl, .070 * b + (rx - .070 * b) * .62, .094 * b + (ry - .094 * b) * .62, folds * 1.8),
                 (c, pf, pl, rx, ry, folds * 2.4)]
            low = mat_low or mt
            loft(self.m, r, low, 40, cap=(False, False), ph=1.3, nf=8)
            # dessous sombre et ourlet épais
            loft(self.m, [(c + A3(0, 0, .002), pf, pl, rx * .93, ry * .93, folds * 2.2), (c + A3(0, 0, .05), pf, pl, rx * .70, ry * .70, 0)], 'flat:#2a2019', 40, cap=(False, True), ph=1.3, nf=8)
            if trim:
                loft(self.m, [(c - A3(0, 0, .003), pf, pl, rx * 1.012, ry * 1.012, folds * 2.4), (c + A3(0, 0, .016), pf, pl, rx * 1.006, ry * 1.006, folds * 2.3)], trim, 40, cap=(False, False), ph=1.3, nf=8)
        if trim:
            loft(self.m, [(self.sh + u * .020, f, l, .041 * b, .062 * b), (self.neck + u * .004, f, l, .035 * b, .039 * b)], trim, 18, cap=(False, False))

    def belt(self, mt='flat:#3c2716', w=.020, buckle=True, k=1.10):
        c = self.waist + self.u * .004
        loft(self.m, [(c - self.u * w * .5, self.f, self.l, .059 * k, .082 * k), (c + self.u * w * .5, self.f, self.l, .058 * k, .081 * k)], mt, 18)
        if buckle:
            self.m.box(c + self.f * .066 * k, (.010, .024, .024), 'metal:gold', R=self.R)

    def pouch(self, side=1, mt='flat:#6b4526', s=.030):
        c = self.waist + self.l * side * .072 + self.f * .036 - self.u * .035
        self.m.ball(c, (s * .8, s, s * 1.15), mt, 8, 6)

    def arm(self, mt, fore=None, cuff=None, thick=1.0, skin=None, shoulder=1.0, glove=None):
        sk = 'skin:' + (skin or SKINS[0])
        for (S, E, H) in self.arms:
            limb(self.m, [S + (S - E) * .06, S * .5 + E * .5, E], [.038 * thick * shoulder, .035 * thick, .029 * thick], mt, 9)
            limb(self.m, [E, E * .55 + H * .45, H * .92 + E * .08], [.030 * thick, .029 * thick, .021 * thick], fore or mt, 9)
            d = (H - E) / np.linalg.norm(H - E)
            if cuff:
                self.m.tube([H - d * .055, H - d * .008], [.029 * thick, .026 * thick], cuff, 9)
            M = basis(d)
            self.m.ball(H + d * .016, (.021, .021, .029), glove or sk, 9, 7, R=M)

    def headgear(self, kind=None, hair='#4a3020', beard=None, skin=None, mt=None):
        m = self.m
        sk = 'skin:' + (skin or SKINS[0])
        R, c = self.Rh, self.head
        f, l, u = R[:, 0], R[:, 1], R[:, 2]
        limb(m, [self.neck - self.u * .02, c - u * .045], [.029, .028], sk, 9)
        # visage : crâne + mâchoire + nez
        m.ball(c + u * .012, (.056, .047, .058), sk, 12, 9, R=R)
        m.ball(c + f * .016 - u * .026, (.036, .034, .036), sk, 10, 7, R=R)
        m.ball(c + f * .058 - u * .008, (.012, .008, .014), sk, 6, 5, R=R)
        for s in (-1, 1):
            m.ball(c + f * .049 + l * s * .018 + u * .008, (.006, .008, .007), 'flat:#1c130d', 6, 4, R=R)
            m.ball(c + l * s * .046 - u * .002, (.010, .008, .014), sk, 6, 5, R=R)
        h = 'flat:' + hair
        if kind not in ('hood', 'coif', 'helm', 'kettle', 'great', 'monk'):
            m.ball(c + u * .020 - f * .010, (.058, .052, .058), h, 12, 8, R=R, noise=.06)
        if kind in ('none', 'cap', 'straw', None):
            m.ball(c - f * .030 - u * .020, (.034, .046, .046), h, 10, 7, R=R, noise=.08)
        if beard:
            b = 'flat:' + beard
            m.ball(c + f * .030 - u * .046, (.030, .033, .034), b, 9, 7, R=R, noise=.10)
            m.ball(c + f * .050 - u * .026, (.012, .024, .008), b, 8, 5, R=R)
        if kind == 'straw':
            # chapeau de paille à large bord
            pr = [(.100, -.004), (.094, .006), (.060, .014), (.052, .040), (.040, .058), (.012, .064)]
            rg = [(c + u * (.024 + z) - f * .004, f, l, r, r * .96) for r, z in pr]
            loft(m, [(c + u * .012 - f * .004, f, l, .050, .048)] + rg, mt or 'straw', 24)
            loft(m, [(c + u * .038 - f * .004, f, l, .058, .055), (c + u * .050 - f * .004, f, l, .056, .053)], 'cloth', 18)
        elif kind == 'cap':
            loft(m, [(c + u * .020 - f * .004, f, l, .060, .054), (c + u * .036 - f * .006, f, l, .062, .056), (c + u * .062 - f * .012, f, l, .046, .042), (c + u * .078 - f * .020, f, l, .016, .016)], mt or 'cloth', 14)
        elif kind == 'hood':
            q = mt or 'cloth'
            loft(m, [(c - u * .052 - f * .004, f, l, .054, .058), (c - u * .010 - f * .012, f, l, .056, .058), (c + u * .030 - f * .014, f, l, .060, .058), (c + u * .062 - f * .018, f, l, .046, .046), (c + u * .078 - f * .030, f, l, .018, .020)], q, 16)
            # ouverture : visage visible
            m.ball(c + f * .026 - u * .004, (.046, .037, .046), sk, 12, 8, R=R)
            m.ball(c + f * .072 - u * .010, (.010, .007, .012), sk, 6, 5, R=R)
            for s in (-1, 1):
                m.ball(c + f * .066 + l * s * .015 + u * .007, (.006, .007, .006), 'flat:#1c130d', 6, 4, R=R)
            # collet sur les épaules
            loft(m, [(self.sh - self.u * .030, self.f, self.l, .078, .124, .03), (self.sh + self.u * .012, self.f, self.l, .060, .092, .02), (self.neck + self.u * .006, self.f, self.l, .043, .046)], q, 18, cap=(False, True))
        elif kind in ('coif', 'helm', 'kettle', 'great'):
            mail = 'metal:mail'
            loft(m, [(self.sh - self.u * .018, self.f, self.l, .070, .108), (self.sh + self.u * .016, self.f, self.l, .055, .078), (self.neck + self.u * .010, self.f, self.l, .046, .050), (c - u * .030, f, l, .053, .053)], mail, 18, cap=(False, False))
            loft(m, [(c - u * .046 - f * .004, f, l, .050, .052), (c - u * .012 - f * .012, f, l, .054, .056), (c + u * .030 - f * .010, f, l, .060, .056), (c + u * .060 - f * .008, f, l, .046, .044), (c + u * .074 - f * .008, f, l, .018, .018)], mail, 16)
            m.ball(c + f * .024 - u * .004, (.044, .035, .043), sk, 12, 8, R=R)
            m.ball(c + f * .068 - u * .010, (.010, .007, .012), sk, 6, 5, R=R)
            for s in (-1, 1):
                m.ball(c + f * .062 + l * s * .015 + u * .006, (.006, .007, .006), 'flat:#1c130d', 6, 4, R=R)
            st = mt or 'metal:steel'
            if kind == 'helm':
                loft(m, [(c + u * .012 - f * .002, f, l, .066, .061), (c + u * .034 - f * .002, f, l, .066, .061), (c + u * .060 - f * .002, f, l, .054, .050), (c + u * .084 - f * .002, f, l, .028, .026), (c + u * .098 - f * .002, f, l, .006, .006)], st, 16)
                loft(m, [(c + u * .010 - f * .002, f, l, .069, .064), (c + u * .022 - f * .002, f, l, .069, .064)], 'metal:bronze', 16)
                m.box(c + f * .072 + u * .000, (.008, .014, .052), st, R=R)
            elif kind == 'kettle':
                loft(m, [(c + u * .018, f, l, .104, .098), (c + u * .026, f, l, .100, .094), (c + u * .034, f, l, .064, .060), (c + u * .062, f, l, .055, .051), (c + u * .082, f, l, .026, .025), (c + u * .088, f, l, .006, .006)], st, 18)
            elif kind == 'great':
                loft(m, [(c - u * .052 + f * .006, f, l, .060, .054), (c - u * .010 + f * .008, f, l, .068, .060), (c + u * .036 + f * .004, f, l, .064, .058), (c + u * .062, f, l, .046, .044), (c + u * .070, f, l, .010, .010)], st, 14)
                m.box(c + f * .074 + u * .010, (.008, .066, .008), 'black', R=R)
                m.box(c + f * .075 - u * .018, (.006, .010, .060), 'metal:gold', R=R)
                m.box(c + f * .075 + u * .012, (.005, .070, .014), 'metal:gold', R=R)
                m.box(c + f * .078 + u * .012, (.006, .056, .005), 'black', R=R)
        elif kind == 'monk':
            # tonsure
            loft(m, [(c - u * .020, f, l, .054, .051), (c + u * .012, f, l, .060, .054), (c + u * .036, f, l, .055, .050), (c + u * .046, f, l, .044, .040)], h, 16)
            m.ball(c + f * .024 - u * .004, (.043, .036, .046), sk, 12, 8, R=R)
            m.ball(c + u * .030, (.045, .041, .040), sk, 12, 8, R=R)
        elif kind == 'scarf':
            loft(m, [(c - u * .035 - f * .010, f, l, .050, .053), (c + u * .000 - f * .012, f, l, .058, .055), (c + u * .034 - f * .008, f, l, .062, .056), (c + u * .062 - f * .012, f, l, .046, .043), (c + u * .074 - f * .016, f, l, .014, .014)], mt or 'fabric:linen', 14)
            m.ball(c + f * .022 - u * .004, (.043, .036, .044), sk, 12, 8, R=R)

    def cape(self, mt='cloth', L=.62, w=.115, sway=0.0):
        f, l, u = self.f, self.l, self.u
        top = self.sh + u * .020 - f * .040

        def g(a, v):
            q = (a - .5) * 2
            ww = w * (1 + .30 * v)
            back = .035 + .060 * v + .03 * v * v + sway * v * v
            return top + l * (q * ww) - f * (back * (1 - .35 * q * q)) - A3(0, 0, v * L * .62) - u * (v * L * .0) + f * (math.sin(a * 16) * .008 * v)
        self.m.grid(g, 14, 8, mt)


@recipe
def m_straw(arg):
    """paille tressée"""
    n = N('straw')
    p = n.obj()
    a = n.noise(p, 60, 4, .7)
    b = n.noise(p, 9, 3, .6)
    c = n.ramp(a, [(.30, lin('#7a5a2a')), (.50, lin('#b18b48')), (.72, lin('#cda962'))])
    c = n.mix(n.m('MULTIPLY', b, .45), c, lin('#8a6a36'))
    c = _creux(n, c, .6, .05)
    return n.done(n.bsdf(c, .9, n.bump(a, .6, .006), spec=.12))


def _creux(n, col, amount=.6, dist=.05, tint='#1d150d'):
    a = n.ao(dist, 6)
    f = n.m('MULTIPLY', n.m('SUBTRACT', 1.0, n.ramp(a, [(.25, 0.), (.95, 1.)])), amount)
    return n.mix(f, col, lin(tint))


@recipe
def m_skin(arg):
    n = N('skin')
    p = n.obj()
    c = lin(arg)
    col = n.mix(n.m('MULTIPLY', n.noise(p, 30, 3), .35), c, (c[0] * .72, c[1] * .55, c[2] * .48))
    return n.done(n.bsdf(col, .6, spec=.25))


# ---------------------------------------------------------------- objets tenus
def frame(d, up=(0, 0, 1)):
    """repère d'un outil : x = le long du manche"""
    d = np.asarray(d, float)
    d = d / np.linalg.norm(d)
    u = np.asarray(up, float)
    u = u - d * np.dot(u, d)
    k = np.linalg.norm(u)
    u = u / k if k > 1e-5 else basis(d)[:, 0]
    return d, u, np.cross(d, u)


def axe(m, g, d, up, L=.34, grip=.10, head='metal:steel'):
    x, u, s = frame(d, up)
    a, b = g - x * grip, g + x * (L - grip)
    m.tube([a, b], [.0105, .0115], 'wood:light', 6)
    c = b - x * .022
    V = []
    for t in (-.007, .007):
        V += [c + x * .020 + s * t, c - x * .020 + s * t, c - x * .040 + u * .075 + s * t * .2, c + x * .036 + u * .080 + s * t * .2]
    m.add(V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4), (1, 5, 6, 2), (3, 2, 6, 7), (0, 4, 5, 1)], head)
    m.box(c - u * .012, (.036, .022, .026), 'metal:dark', R=np.stack([x, u, s], 1))


def pick(m, g, d, up, L=.38, grip=.12):
    x, u, s = frame(d, up)
    a, b = g - x * grip, g + x * (L - grip)
    m.tube([a, b], [.0105, .012], 'wood:light', 6)
    pts = [b - u * .115 - x * .045, b - u * .060 - x * .006, b, b + u * .060 - x * .006, b + u * .115 - x * .045]
    m.tube(pts, [.003, .011, .014, .011, .003], 'metal:dark', 6)


def hammer(m, g, d, up, L=.24, grip=.06):
    x, u, s = frame(d, up)
    b = g + x * (L - grip)
    m.tube([g - x * grip, b], [.010, .010], 'wood:light', 6)
    m.box(b, (.036, .092, .036), 'metal:dark', R=np.stack([x, u, s], 1))


def hoe(m, g, d, up, L=.62, grip=.26):
    x, u, s = frame(d, up)
    b = g + x * (L - grip)
    m.tube([g - x * grip, b], [.010, .010], 'wood:light', 6)
    m.box(b + u * .040, (.012, .080, .070), 'metal:dark', R=np.stack([x, u, s], 1))


def sword(m, g, d, up, L=.40, w=.017, hilt='metal:gold', blade='metal:steel'):
    x, u, s = frame(d, up)
    a, b = g + x * .022, g + x * L
    V = [a + u * w, a + s * .006, a - u * w, a - s * .006]
    c = b - x * .05
    V += [c + u * w * .8, c + s * .005, c - u * w * .8, c - s * .005, b]
    m.add(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)], blade)
    m.box(g + x * .022, (.013, .100, .016), hilt, R=np.stack([x, u, s], 1))
    m.tube([g - x * .045, g + x * .020], .0095, 'flat:#3a2417', 6)
    m.ball(g - x * .052, .015, hilt, 7, 5)


def spear(m, g, d, L=1.05, grip=.42, head=.085, mt='wood:light', tip='metal:steel', pennon=False):
    x, u, s = frame(d, (0, 0, 1) if abs(np.asarray(d, float)[2]) < .95 * np.linalg.norm(d) else (1, 0, 0))
    a, b = g - x * grip, g + x * (L - grip)
    m.tube([a, b], [.0095, .0095], mt, 6)
    V = [b, b + x * head * .35 + u * .020, b + x * head * .35 + s * .006, b + x * head * .35 - u * .020, b + x * head * .35 - s * .006, b + x * head]
    m.add(V, [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 1, 4)], tip)
    m.tube([b - x * .03, b + x * .004], .0125, 'metal:dark', 6)
    if pennon is not None:
        q = b - x * .045

        def f(a_, v):
            return q - x * (v * .085 * (1 - .55 * a_)) + pennon * (a_ * .19) + A3(0, 0, math.sin(a_ * 7) * .012) - A3(0, 0, .03 * a_ * a_)
        m.grid(f, 9, 3, 'cloth')


def round_shield(m, c, nrm, up, r=.105, rim='metal:dark', face='cloth', boss=True, kite=False):
    x, u, s = frame(nrm, up)

    def pt(a, k):
        rr = r * k
        dx, dy = math.cos(a) * rr, math.sin(a) * rr
        if kite:
            dx *= .86
            dy = dy * (1.0 if dy > 0 else 1.62)
            if dy < 0:
                dx *= max(.05, 1 + dy / (r * 1.75)) ** .7
        return c + s * dx + u * dy + x * (.030 * (1 - k * k) + .004)
    n = 20
    V, F = [c + x * .034], []
    for j, k in enumerate((.35, .7, .93)):
        for i in range(n):
            V.append(pt(2 * math.pi * i / n, k))
    for i in range(n):
        F.append((0, 1 + i, 1 + (i + 1) % n))
        for j in range(2):
            F.append((1 + j * n + i, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n))
    m.add(V, F, face, None, None, True)
    V = []
    for i in range(n):
        a = 2 * math.pi * i / n
        V += [pt(a, .92) + x * .006, pt(a, 1.03) + x * .002, pt(a, 1.03) - x * .010, pt(a, .92) - x * .014]
    F = []
    for i in range(n):
        j = (i + 1) % n
        for q in range(4):
            q2 = (q + 1) % 4
            F.append((i * 4 + q, i * 4 + q2, j * 4 + q2, j * 4 + q))
    m.add(V, F, rim, None, None, False)
    m.add([V[i * 4 + 3] for i in range(n)], [tuple(range(n))[::-1]], 'wood')
    if boss:
        m.ball(c + x * .036, (.024, .024, .018), 'metal:steel', 9, 6, R=basis(x))


def bow(m, g, d_up, fwd, L=.62, pull=0.0, arrow=False, mt='wood:light'):
    """arc tenu en g ; d_up = axe de l'arc, fwd = direction du tir, pull = corde tirée"""
    u = np.asarray(d_up, float)
    u /= np.linalg.norm(u)
    f = np.asarray(fwd, float)
    f = f - u * np.dot(f, u)
    f /= np.linalg.norm(f)
    pts, rad = [], []
    bend = .085 + pull * .30
    for i in range(11):
        t = (i / 10 - .5) * 2
        pts.append(g + u * (t * L / 2 * (1 - .10 * pull * 3)) - f * (bend * t * t) + f * (.020 * math.cos(t * 6.0) * (abs(t) > .8)))
        rad.append(.0145 * (1 - .50 * abs(t)))
    m.tube(pts, rad, mt, 6)
    st = g - f * (bend + pull) if pull else None
    sp = [pts[0], st if st is not None else (pts[0] + pts[-1]) / 2, pts[-1]]
    m.tube(sp, .0036, 'fabric:white', 4, smooth=False)
    if arrow:
        a = st if st is not None else g - f * bend
        b = a + f * .42
        m.tube([a, b], .0062, 'wood:light', 5)
        m.tube([b, b + f * .040], [.012, .001], 'metal:steel', 5)
        for k in range(3):
            an = k * 2.1
            w = u * math.cos(an) + np.cross(f, u) * math.sin(an)
            m.add([a + f * .012, a + f * .065, a + f * .055 + w * .016, a + w * .018], [(0, 1, 2, 3), (3, 2, 1, 0)], 'fabric:white')
    return st


def quiver(m, B, side=-1):
    a = B.chest - B.f * .078 + B.l * side * .010 - B.u * .080
    b = B.sh - B.f * .080 + B.l * side * .070 + B.u * .055
    m.tube([a, b], [.026, .031], 'flat:#5d3a20', 9)
    x = (b - a) / np.linalg.norm(b - a)
    for i in range(6):
        o = B.l * (math.cos(i) * .015) + B.f * (math.sin(i * 1.7) * .014)
        m.tube([b + o - x * .02, b + o + x * .045], .0035, 'wood:light', 4)
        m.box(b + o + x * .045, (.012, .012, .032), 'fabric:white', R=basis(x))


def bundle(m, c, d, n=6, L=.40, r=.022):
    """fagot de bois"""
    d = np.asarray(d, float)
    d /= np.linalg.norm(d)
    M = basis(d)
    off = [(0, 0), (1, 0), (-1, 0), (.5, .87), (-.5, .87), (.5, -.87), (-.5, -.87)]
    for (a, b) in off[:n]:
        o = c + M[:, 0] * a * r * 2 + M[:, 1] * b * r * 2
        l = L * m.rng.uniform(.88, 1.06)
        m.tube([o - d * l / 2, o + d * l / 2], r * m.rng.uniform(.88, 1.06), 'bark', 8, cap=False)
        for s in (-1, 1):
            m.cyl(o + d * s * (l / 2 - .004), o + d * s * (l / 2 + .001), r * .95, r * .95, 'wood:light', 8, smooth=False)
    for t in (-.28, .28):
        m.tube([c + d * (L * t - .006), c + d * (L * t + .006)], r * 3.1, 'thatch:hay', 10, cap=False)


def basket(m, c, u, r=.060, h=.075, fill='berry'):
    M = basis(u)
    f, l = M[:, 0], M[:, 1]
    k = M[:, 2]
    loft(m, [(c, f, l, r * .72, r * .72), (c + k * h * .5, f, l, r * .92, r * .92), (c + k * h, f, l, r, r)], 'thatch:hay', 14)
    m.tube([c + k * (h - .006), c + k * (h + .008)], r * 1.07, 'wood:light', 14, cap=False)
    cols = {'berry': ['flat:#a3263c', 'flat:#7d1f3a', 'flat:#c03a4c'], 'wheat': ['thatch:hay'], 'meat': ['flat:#a8453a', 'flat:#c9a08a']}[fill]
    for i in range(16):
        a, q = i * 2.4, r * .80 * math.sqrt((i + .5) / 16)
        m.ball(c + k * (h + .006) + f * math.cos(a) * q + l * math.sin(a) * q, .019, cols[i % len(cols)], 7, 5)


def sack_on(m, c, u, r=.070, ore=None):
    M = basis(u)
    f, l, k = M[:, 0], M[:, 1], M[:, 2]
    loft(m, [(c - k * r * .9, f, l, r * .35, r * .35), (c - k * r * .62, f, l, r * .88, r * .85, .03), (c, f, l, r * 1.04, r, .04), (c + k * r * .6, f, l, r * .78, r * .76, .05), (c + k * r * .95, f, l, r * .38, r * .36), (c + k * r * 1.25, f, l, r * .50, r * .48, .10)], 'fabric:linen', 16)
    if ore:
        for i in range(7):
            a = i * 2.4
            m.ball(c + k * r * 1.2 + f * math.cos(a) * r * .28 + l * math.sin(a) * r * .28, r * .20, 'gold' if ore == 'g' else 'rock', 7, 5, noise=.2)


# ---------------------------------------------------------------- chevaux et animaux
def quad_leg(m, top, foot, l1, l2, back, mt, hoof, r=(.045, .030, .018, .020)):
    k, f2 = ik(np.asarray(top, float), np.asarray(foot, float) + A3(0, 0, .035), l1, l2, A3(-1.0 if back else 1.0, 0, 0))
    m.tube([top, top * .5 + k * .5, k, k * .45 + f2 * .55, f2], [r[0], r[0] * .82, r[1], r[2], r[3]], mt, 8)
    m.tube([f2 + A3(0, 0, .006), f2 - A3(-.008, 0, .035)], [r[3] * 1.05, r[3] * 1.45], hoof, 8)


def gait(ph, off, stride, lift, st=.55):
    q = (ph + off) % 1.0
    if q < st:
        u = q / st
        return stride * (1 - 2 * u), 0.0
    u = (q - st) / (1 - st)
    e = u * u * (3 - 2 * u)
    return -stride + 2 * stride * e, lift * math.sin(math.pi * u)


def horse(m, ph=None, coat='flat:#7a4c2a', mane='flat:#2a1a10', sock=None, saddle='cloth', barding=False, gallop=True, rear=0.0, sc=1.0):
    """cheval monté ; renvoie la position de selle et le repère du corps. ph = phase du galop ou None (arrêt)"""
    m.push((0, 0, 0), None, sc)
    if ph is None:
        z, pit = .56, 0.0
        feet = [(.27, .070, 0), (.23, -.070, 0), (-.27, .075, 0), (-.23, -.075, 0)]
        nod = 0.0
    else:
        s, lf = (.30, .14) if gallop else (.17, .08)
        z = .56 + (.028 if gallop else .010) * math.sin(2 * math.pi * ph * (1 if gallop else 2))
        pit = (.10 if gallop else .02) * math.cos(2 * math.pi * ph)
        o = (.0, .12, .55, .67) if gallop else (.0, .5, .75, .25)
        feet = []
        for (bx, by), of in zip(((.25, .065), (.25, -.065), (-.25, .070), (-.25, -.070)), o):
            dx, dz = gait(ph, of, s, lf, .42 if gallop else .6)
            feet.append((bx + dx, by, dz))
        nod = .06 * math.sin(2 * math.pi * ph + .6)
    pit -= rear
    R = roty(pit)
    c = A3(0, 0, z + .10 * rear)

    def W(x, y, zz):
        return c + R @ A3(x, y, zz)
    f, l, u = R[:, 0], R[:, 1], R[:, 2]
    # corps
    loft(m, [(W(-.345, 0, .035), u, l, .035, .030), (W(-.325, 0, .040), u, l, .105, .080), (W(-.24, 0, .045), u, l, .140, .115), (W(-.10, 0, .022), u, l, .135, .118), (W(.06, 0, .012), u, l, .138, .118), (W(.20, 0, .030), u, l, .145, .110), (W(.30, 0, .055), u, l, .115, .080), (W(.35, 0, .060), u, l, .050, .040)], coat, 16)
    # encolure et tête
    n0 = W(.265, 0, .085)
    n1 = W(.40, 0, .255 + nod * .5)
    n2 = W(.475, 0, .375 + nod)
    d1 = (n1 - n0) / np.linalg.norm(n1 - n0)
    s1 = np.cross(d1, l)
    loft(m, [(n0, s1, l, .115, .070), ((n0 + n1) / 2, s1, l, .088, .052), (n1, s1, l, .068, .042), (n2, s1, l, .055, .038)], coat, 12)
    hd = R @ A3(.80, 0, -.60)
    hd /= np.linalg.norm(hd)
    hu = np.cross(hd, l)
    h0 = n2 + A3(0, 0, .012)
    loft(m, [(h0 - hd * .030, hu, l, .048, .036), (h0 + hd * .03, hu, l, .058, .042), (h0 + hd * .10, hu, l, .046, .034), (h0 + hd * .17, hu, l, .033, .027), (h0 + hd * .215, hu, l, .028, .026), (h0 + hd * .232, hu, l, .012, .014)], coat, 12)
    for s in (-1, 1):
        m.tube([h0 - hd * .012 + hu * .040 + l * s * .022, h0 - hd * .030 + hu * .098 + l * s * .026], [.014, .003], coat, 6)
        m.ball(h0 + hd * .065 + l * s * .039 + hu * .012, (.009, .006, .009), 'flat:#120c08', 6, 5)
        m.ball(h0 + hd * .212 + l * s * .018 + hu * .006, (.006, .005, .006), 'flat:#1d130d', 5, 4)
    if sock == 'blaze':
        m.tube([h0 + hd * .02 + hu * .052, h0 + hd * .17 + hu * .030], [.010, .008], 'flat:#e8e2d6', 5)
    # crinière et queue
    for i in range(22):
        t = i / 21
        p = (n0 + (n1 - n0) * (t * 2)) if t < .5 else (n1 + (n2 - n1) * (t * 2 - 1))
        w = .105 * (1 - t) + .058 * t
        k = p + s1 * w
        ln = m.rng.uniform(.75, 1.15)
        m.tube([k - s1 * .010, k + s1 * .014 + l * .022 - d1 * .010, k - s1 * .030 * ln + l * .050 - d1 * .030, k - s1 * .085 * ln + l * .050 - d1 * .055], [.012, .015, .012, .002], mane, 5, m.rng.random())
    sw = .06 * math.sin(2 * math.pi * (ph or 0))
    b = W(-.335, 0, .115)
    bk = .13 if ph is not None else .03
    m.tube([b, b + A3(-.045 - bk * .4, sw * .3, -.03), b + A3(-.070 - bk, sw * .7, -.16), b + A3(-.055 - bk * 1.3, sw, -.33)], [.018, .030, .034, .006], mane, 7)
    # membres
    hoof = 'flat:#241a14'
    lm = coat
    for i, ft in enumerate(feet):
        back = i >= 2
        s = 1 if i % 2 == 0 else -1
        top = W(-.235 if back else .235, s * .062, -.030)
        ft = A3(*ft)
        if rear and not back:
            ft = W(.40, s * .065, -.18 + .06 * s)
        quad_leg(m, top, ft, .30 if back else .28, .29 if back else .30, back, lm, hoof, (.058, .033, .019, .021) if back else (.050, .031, .019, .021))
        if back:
            m.ball(top + A3(-.01, 0, .02), (.080, .048, .090), coat, 9, 7)
        if sock:
            k = ft + A3(0, 0, .055)
            m.tube([k + A3(0, 0, .055), k], [.021, .023], 'flat:#e6dfd2', 7, cap=False)
    # harnachement
    if barding:
        # housse aux couleurs du joueur : ample et plissée, elle tombe jusqu'aux genoux
        for (x0, x1, dr, fl, nw) in ((-.365, -.045, .31, .060, 5.0), (.070, .350, .29, .050, 4.4)):
            back = x0 < 0

            def g(a, v, x0=x0, x1=x1, dr=dr, fl=fl, nw=nw, back=back):
                t = (a - .5) * 2
                k = max(0, abs(t) - .46) / .54
                x = x0 + (x1 - x0) * v
                x += (-.030 if back else .030) * k * ((1 - v) if back else v)
                s_ = 1 if t > 0 else -1
                ang = min(1.0, abs(t) / .46) * 1.45 * s_
                r = .150
                e = (1 - v) if back else v
                pinch = 1 - .28 * max(0, e - .72) / .28
                wave = math.sin(v * nw * 2 * math.pi + s_ * .7) * .020 * k ** .8 + math.sin(v * nw * 4.2 + 1) * .008 * k
                y = math.sin(ang) * r * .92 * pinch + s_ * (k * fl + wave)
                zz = math.cos(ang) * r + .035 - k * dr * (1 + .05 * math.sin(v * nw * 2 * math.pi + 1.2))
                zz += .004 * math.sin(v * 19 + a * 13)
                return W(x, y, zz)
            m.grid(g, 34, 30, 'cloth')
            for t in (0, 1):
                m.tube([g(t, i / 24) + A3(0, 0, .004) for i in range(25)], .0085, 'metal:gold', 5)
            # bord du poitrail / de la croupe
            e = 0 if back else 1
            m.tube([g(i / 24, e) for i in range(25)], .0070, 'metal:gold', 5)
        # chanfrein
        loft(m, [(h0 - hd * .02 + hu * .006, hu, l, .056, .041), (h0 + hd * .05 + hu * .006, hu, l, .058, .044), (h0 + hd * .14 + hu * .006, hu, l, .042, .034)], 'metal:steel', 12)
        # encolure bardée
        loft(m, [(n0 + d1 * .02, s1, l, .124, .080), ((n0 + n1) / 2, s1, l, .097, .062), (n1, s1, l, .076, .051)], 'cloth', 14, cap=(False, False))
    elif saddle:
        def g(a, v):
            t = (a - .5) * 2
            ang = t * 1.45
            return W(-.115 + .235 * v, math.sin(ang) * .128, .012 + math.cos(ang) * .146 - max(0, abs(t) - .7) * .06)
        m.grid(g, 16, 3, saddle)
    if saddle is None:
        m.pop()
        return W(0, 0, .175) * sc, R
    loft(m, [(W(-.10, 0, .165), f, l, .030, .058), (W(-.10, 0, .205), f, l, .018, .050)], 'flat:#4a2c18', 12)
    loft(m, [(W(.0, 0, .152), f, l, .115, .058), (W(.0, 0, .172), f, l, .100, .046)], 'flat:#5d3a20', 12)
    loft(m, [(W(.105, 0, .165), f, l, .022, .045), (W(.112, 0, .205), f, l, .014, .022)], 'flat:#4a2c18', 10)
    # bride et rênes
    for q in (.055, .165):
        r = .058 if q < .1 else .036
        loft(m, [(h0 + hd * (q - .006), hu, l, r * 1.02, r * .80), (h0 + hd * (q + .006), hu, l, r * 1.02, r * .80)], 'flat:#3a2213', 12, cap=(False, False))
    for s in (-1, 1):
        m.tube([h0 + hd * .165 + l * s * .028, W(.26, s * .065, .22), W(.125, s * .02, .235)], .005, 'flat:#3a2213', 4)
        # étriers
        m.tube([W(.02, s * .122, .10), W(.055, s * .142, -.115)], .006, 'flat:#3a2213', 4)
        m.box(W(.058, s * .142, -.125), (.050, .034, .010), 'metal:dark', R=R)
    seat = W(.0, 0, .175)
    m.pop()
    return seat * sc, R


def rider_pose(seat, R, lean=.05, sc=1.0):
    p = stand()
    p['hip'] = seat + A3(0, 0, .035)
    p['lean'] = lean
    f, l, u = R[:, 0], R[:, 1], R[:, 2]
    p['footL'] = (seat + (f * .075 + l * .135 - u * .305) * sc, .15)
    p['footR'] = (seat + (f * .075 - l * .135 - u * .305) * sc, .15)
    p['toeL'], p['toeR'] = .2, -.2
    p['handL'] = seat + (f * .135 + l * .030 + u * .105) * sc
    p['handR'] = seat + (f * .100 - l * .060 + u * .105) * sc
    return p


def sheep(m, ph=None, graze=0.0):
    z = .235
    st = (.06, .035)
    for i, (bx, by) in enumerate(((.095, .050), (.095, -.050), (-.105, .052), (-.105, -.052))):
        dx, dz = gait(ph, (0, .5, .75, .25)[i], *st, .6) if ph is not None else (0, 0)
        m.tube([A3(bx, by, z - .03), A3(bx + dx * .5, by, .095), A3(bx + dx, by, dz + .010)], [.024, .014, .013], 'flat:#2e2722', 6)
    rng = random.Random(4)
    wool = 'wool'
    m.ball((0, 0, z), (.185, .115, .108), wool, 14, 10, noise=.05)
    for _ in range(85):
        d = A3(rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(.1, .9))
        d /= np.linalg.norm(d)
        c = A3(0, 0, z) + d * A3(.170, .100, .092)
        m.ball(c, rng.uniform(.030, .046), wool, 7, 5, noise=.12)
    hz = z + .070 - graze * .165
    hx = .215 + graze * .02
    nd = A3(hx, 0, hz)
    m.tube([A3(.13, 0, z + .03), nd], [.060, .042], wool, 9)
    d = A3(.75, 0, -.55 - graze * .5)
    d /= np.linalg.norm(d)
    hu = np.cross(d, A3(0, 1, 0))
    loft(m, [(nd - d * .02, hu, A3(0, 1, 0), .038, .034), (nd + d * .03, hu, A3(0, 1, 0), .042, .036), (nd + d * .085, hu, A3(0, 1, 0), .028, .024), (nd + d * .110, hu, A3(0, 1, 0), .014, .014)], 'flat:#332a24', 10)
    for s in (-1, 1):
        m.tube([nd + A3(0, s * .030, .010), nd + A3(-.012, s * .078, -.004)], [.014, .006], 'flat:#332a24', 6)
        m.ball(nd + d * .035 + A3(0, s * .033, .012), .006, 'flat:#0c0806', 5, 4)
    m.ball(nd + A3(-.018, 0, .034), (.038, .036, .026), wool, 8, 6, noise=.15)
    m.ball((-.185, 0, z + .01), (.026, .024, .034), wool, 7, 5)


@recipe
def m_wool(arg):
    n = N('wool')
    p = n.obj()
    a = n.noise(p, 34, 4, .65)
    c = n.mix(a, lin('#8f8268'), lin('#cfc3a8'))
    c = _grime_w(n, c)
    return n.done(n.bsdf(c, .96, n.bump(a, .9, .014), spec=.05))


def _grime_w(n, c):
    a = n.ao(.05, 6)
    return n.mix(n.m('MULTIPLY', n.m('SUBTRACT', 1.0, n.ramp(a, [(.2, 0.), (.9, 1.)])), .55), c, lin('#6b5f4a'))


def deer(m, ph=None, graze=0.0, run=True):
    coat = 'fur:#8a5a34'
    if ph is None:
        z = .40
        feet = [(.155, .036, 0), (.125, -.036, 0), (-.165, .038, 0), (-.140, -.038, 0)]
        pit = 0
    else:
        s, lf = (.20, .11)
        z = .40 + .030 * math.sin(2 * math.pi * ph)
        pit = .09 * math.cos(2 * math.pi * ph)
        feet = []
        for (bx, by), of in zip(((.145, .034), (.145, -.034), (-.150, .036), (-.150, -.036)), (0, .1, .52, .62)):
            dx, dz = gait(ph, of, s, lf, .42)
            feet.append((bx + dx, by, dz))
    R = roty(pit)
    c = A3(0, 0, z)
    W = lambda x, y, zz: c + R @ A3(x, y, zz)
    u, l = R[:, 2], A3(0, 1, 0)
    loft(m, [(W(-.215, 0, .030), u, l, .020, .018), (W(-.200, 0, .030), u, l, .062, .048), (W(-.13, 0, .024), u, l, .080, .064), (W(-.02, 0, .008), u, l, .074, .062), (W(.09, 0, .012), u, l, .080, .060), (W(.165, 0, .030), u, l, .064, .044), (W(.195, 0, .036), u, l, .028, .022)], coat, 14)
    loft(m, [(W(-.12, 0, -.040), u, l, .034, .050), (W(.06, 0, -.052), u, l, .030, .046)], 'fur:#c9ab84', 10)
    n0 = W(.150, 0, .060)
    n1 = n0 + A3(.105, 0, .175 - graze * .33)
    d1 = (n1 - n0) / np.linalg.norm(n1 - n0)
    s1 = np.cross(d1, l)
    loft(m, [(n0, s1, l, .056, .036), ((n0 + n1) / 2, s1, l, .036, .026), (n1, s1, l, .030, .022)], coat, 10)
    hd = A3(.86, 0, -.42 - graze * .5)
    hd /= np.linalg.norm(hd)
    hu = np.cross(hd, l)
    loft(m, [(n1 - hd * .025, hu, l, .028, .024), (n1 + hd * .020, hu, l, .034, .027), (n1 + hd * .075, hu, l, .022, .018), (n1 + hd * .110, hu, l, .014, .013), (n1 + hd * .118, hu, l, .006, .006)], coat, 10)
    m.ball(n1 + hd * .114, .009, 'flat:#17100c', 6, 4)
    for s in (-1, 1):
        m.tube([n1 + hu * .020 + l * s * .018, n1 + hu * .042 + l * s * .056], [.012, .004], coat, 6)
        m.ball(n1 + hd * .030 + l * s * .025 + hu * .010, .006, 'flat:#0c0806', 5, 4)
        # bois
        am = 'flat:#d6c29a'
        b0 = n1 + hu * .026 + l * s * .012
        b1 = b0 + hu * .085 + l * s * .075 - hd * .055
        b2 = b1 + hu * .095 + l * s * .030 + hd * .005
        b3 = b2 + hu * .050 - l * s * .030 + hd * .040
        m.tube([b0, (b0 + b1) / 2 + l * s * .016, b1, b2, b3], [.0125, .0115, .0105, .0085, .003], am, 6)
        for (q, v) in ((b0 * .75 + b1 * .25, hd * .085 + hu * .030), (b1, hd * .075 + hu * .040 + l * s * .015), (b2, l * s * .045 + hu * .045), (b2, -hd * .045 + hu * .055)):
            m.tube([q, q + v * .6 + hu * .004, q + v], [.0085, .006, .002], am, 5)
    for i, ft in enumerate(feet):
        back = i >= 2
        s = 1 if i % 2 == 0 else -1
        quad_leg(m, W(-.150 if back else .140, s * .034, -.020), A3(*ft), .20, .20, back, coat, 'flat:#1d1510', (.036 if back else .028, .017, .010, .011))
    m.ball(W(-.212, 0, .040), (.026, .024, .040), 'fur:#e8dcc6', 8, 6)


@recipe
def m_fur(arg):
    n = N('fur')
    p = n.obj()
    c = lin(arg)
    a = n.noise(p, 18, 4, .6)
    b = n.noise(p, 90, 3, .6)
    z = n.sep(n.normal())[2]
    col = n.mix(a, c, tuple(x * .62 for x in c))
    col = n.mix(n.m('MULTIPLY', n.ramp(z, [(0.0, 1.0), (.5, 0.0)]), .25), col, tuple(min(1, x * 1.5) for x in c))
    return n.done(n.bsdf(col, .85, n.bump(b, .5, .006), spec=.12, Sheen_Weight=.15))


def boar(m, ph=None, att=0.0):
    coat = 'fur:#3b2a1e'
    z = .215
    feet = [(.115, .050, 0), (.095, -.050, 0), (-.120, .052, 0), (-.105, -.052, 0)]
    if ph is not None:
        feet = []
        for (bx, by), of in zip(((.110, .048), (.110, -.048), (-.115, .050), (-.115, -.050)), (0, .5, .62, .12)):
            dx, dz = gait(ph, of, .095, .050, .55)
            feet.append((bx + dx, by, dz))
        z += .010 * math.sin(4 * math.pi * ph)
    c = A3(0, 0, z)
    W = lambda x, y, zz: c + A3(x, y, zz)
    u, l, f = A3(0, 0, 1), A3(0, 1, 0), A3(1, 0, 0)
    loft(m, [(W(-.205, 0, .010), u, l, .030, .028), (W(-.180, 0, .012), u, l, .078, .062), (W(-.08, 0, .014), u, l, .104, .084), (W(.04, 0, .026), u, l, .118, .088), (W(.12, 0, .032), u, l, .108, .078), (W(.175, 0, .022), u, l, .080, .062)], coat, 14)
    dz = -.065 * att
    h = W(.185, 0, .010 + dz)
    d = A3(.90, 0, -.42)
    d /= np.linalg.norm(d)
    hu = np.cross(d, l)
    loft(m, [(h - d * .05, hu, l, .082, .062), (h + d * .02, hu, l, .066, .052), (h + d * .08, hu, l, .042, .034), (h + d * .135, hu, l, .030, .026), (h + d * .150, hu, l, .024, .022)], coat, 12)
    m.cyl(h + d * .148, h + d * .160, .024, .022, 'flat:#8a5f50', 9)
    for s in (-1, 1):
        m.tube([h + hu * .045 + l * s * .034 - d * .02, h + hu * .108 + l * s * .056 - d * .035], [.021, .004], coat, 6)
        m.tube([h + d * .105 + l * s * .026 - hu * .018, h + d * .125 + l * s * .046 + hu * .004, h + d * .110 + l * s * .050 + hu * .036], [.008, .007, .002], 'flat:#ece2c8', 6)
        m.ball(h + d * .030 + l * s * .043 + hu * .022, .007, 'flat:#0c0806', 5, 4)
    # crinière hérissée
    rng = random.Random(8)
    for i in range(46):
        t = i / 45
        p = W(.150 - .30 * t, rng.uniform(-.020, .020), .125 + .022 * math.sin(math.pi * (1 - t)) - .018 * t)
        m.tube([p - u * .02, p + u * rng.uniform(.030, .052) - f * .022 + l * rng.uniform(-.012, .012)], [.0085, .001], 'flat:#1c130d', 4)
    m.tube([W(-.205, 0, .040), W(-.235, .012, .010), W(-.232, .020, -.035)], [.007, .005, .008], coat, 5)
    for i, ft in enumerate(feet):
        back = i >= 2
        s = 1 if i % 2 == 0 else -1
        quad_leg(m, W(-.115 if back else .105, s * .048, -.030), A3(*ft), .11, .105, back, coat, 'flat:#120c08', (.040, .024, .015, .016))
