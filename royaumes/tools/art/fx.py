"""Royaumes — effets calculés (feu, fumée, poissons) : images de bruit, sans modèle 3D.
Usage : python fx.py      (écrit set_fx.npz dans ROY_WORK ; ensuite pack.py)"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WORK = os.environ.get('ROY_WORK', '/tmp/royaumes-art')
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
out = {}


def put(k, rgb, a, ax, ay, sc):
    out['b_' + k] = np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255]).round().astype(np.uint8)
    out['a_' + k] = np.array([ax, ay, sc], float)


def noise(x, y, py, seed):
    """bruit continu, périodique en y (py cases)"""
    g = np.random.RandomState(seed).rand(py, 64)
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    q = lambda a, b: g[(yi + b) % py, (xi + a) % 64]
    return (q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fy) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fy


def fire(n=16, sc=2.5, W=40, H=52):
    """grand feu en boucle : trois langues, cœur clair, pointes rouges qui se détachent"""
    w, h = int(W * sc), int(H * sc)
    X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h)
    stops = [(0, (120, 20, 6)), (.22, (206, 52, 10)), (.45, (250, 122, 18)), (.68, (255, 190, 52)), (.88, (255, 236, 138)), (1, (255, 250, 214))]
    for i in range(n):
        t, heat = i / n, np.zeros((h, w))
        for k, (cx, hw, top, sd) in enumerate(((.02, .36, .97, 3), (-.36, .24, .66, 11), (.38, .23, .60, 23))):
            y = Y / top
            n1 = noise((X - cx) * 1.7 + 20 + k * 9, Y * 2.6 - t * 3, 3, sd)
            n2 = noise((X - cx) * 4.2 + 31 + k * 5, Y * 5.5 - t * 6 * 2, 6, sd + 1)
            n3 = noise((X - cx) * 9 + 7, Y * 10 - t * 12 * 2, 12, sd + 2)
            sway = (n1 - .5) * 1.25 * np.clip(y, 0, 1) ** .8 + (n2 - .5) * .42 * np.clip(y, 0, 1)
            half = hw * (np.clip(1.02 - y, 0, 1) ** .72) * (.50 + .50 * st(0, .20, y)) + 1e-3
            d = np.abs(X - cx + sway) / half
            b = 1.05 - d ** 1.7 + (n2 - .5) * .85 + (n3 - .5) * .5 - .42 * y ** 1.4
            b = np.where(Y > top * 1.03, 0, b) * st(-.03 + .10 * ((X - cx) / hw) ** 2, .13, Y)
            heat = np.maximum(heat, np.clip(b, 0, 1.15))
        a = st(.04, .34, heat)
        c = np.stack([np.interp(heat * .95, [s[0] for s in stops], [s[1][j] for s in stops]) for j in range(3)], -1)
        # lueur autour des flammes
        r = np.sqrt((X * .92) ** 2 + ((Y - .30) * 1.15) ** 2)
        g = .30 * st(1.0, .1, r) * (.9 + .1 * np.cos(t * 6.283))
        A = a + g * (1 - a)
        rgb = (c * a[..., None] + np.array([255, 116, 24]) * (g * (1 - a))[..., None]) / np.maximum(A, 1e-3)[..., None]
        # bords de l'image : tout s'éteint
        A *= st(0, .10, 1 - np.abs(X)) * st(0, .06, 1 - Y) * st(-.005, .03, Y)
        put('fire.%d' % i, rgb, A, w / 2, h * .955, sc)


def fbm(w, h, f, seed):
    X, Y = np.meshgrid(np.arange(w) / w, np.arange(h) / h)
    return sum(noise(X * f * 2 ** o + 5 * o, Y * f * 2 ** o + 3 * o, 64, seed + o) / 2 ** o for o in range(4)) / 1.875


def puffs(sc=2, S=26):
    n = int(S * sc)
    X, Y = np.meshgrid((np.arange(n) + .5) / n * 2 - 1, (np.arange(n) + .5) / n * 2 - 1)
    # fumée noire d'incendie, fumée claire de cheminée, poussière
    for k, (lo, hi, al, sd) in enumerate((((34, 31, 30), (104, 98, 92), .80, 5), ((150, 150, 152), (232, 230, 226), .66, 17), ((128, 104, 74), (196, 172, 134), .72, 29))):
        f, g = fbm(n, n, 3.2, sd), fbm(n, n, 5.5, sd + 50)
        r = np.sqrt(X * X + Y * Y) + (f - .5) * 1.05
        a = st(.96, .14, r) * st(1, .80, np.sqrt(X * X + Y * Y)) * (.62 + .5 * g)
        lit = np.clip(.5 - .38 * (X + Y) + (g - .5) * 1.5, 0, 1)[..., None]
        put('puff.%d' % k, np.array(lo) * (1 - lit) + np.array(hi) * lit, a * al, n / 2, n / 2, sc)


def fish(sc=4, W=20, H=9, n=6, SS=4):
    """poisson vu de dessus, sous l'eau : dos sombre, flancs plus clairs, contour flou"""
    w, h, q = W * sc, H * sc, sc * SS
    for i in range(n):
        ph = i / n * 6.283
        bend = lambda u: np.sin(ph - u * 2.6) * .95 * u ** 1.6       # u : 0 tête, 1 queue ; en px monde
        im = Image.new('L', (w * SS, h * SS)); d = ImageDraw.Draw(im)
        at = lambda u, s: ((W - 3.2 - u * 11.5) * q, (H / 2 + bend(u) + s) * q)
        us = np.linspace(0, 1, 40)
        rad = 1.75 * np.sin(np.clip(us * 1.02 + .045, 0, 1) ** .62 * np.pi) ** .8 + .12
        d.polygon([at(u, -r) for u, r in zip(us, rad)] + [at(u, r) for u, r in reversed(list(zip(us, rad)))], fill=255)
        e = bend(1.28)
        tail = ((W - 3.2 - 1.30 * 11.5) * q, (H / 2 + e) * q)
        d.polygon([at(.93, 0), (tail[0] - .3 * q, tail[1] - 1.7 * q), (tail[0] + 1.0 * q, tail[1]), (tail[0] - .3 * q, tail[1] + 1.7 * q)], fill=225)
        for s in (-1, 1):      # nageoires
            d.polygon([at(.30, s * 1.4), at(.52, s * 2.7), at(.50, s * 1.3)], fill=190)
        a = np.asarray(im.filter(ImageFilter.GaussianBlur(.17 * q)).resize((w, h), Image.LANCZOS)).astype(float) / 255
        bk = Image.new('L', (w * SS, h * SS)); d = ImageDraw.Draw(bk)
        d.polygon([at(u, -r * .42) for u, r in zip(us, rad)] + [at(u, r * .42) for u, r in reversed(list(zip(us, rad)))], fill=255)
        s = np.asarray(bk.filter(ImageFilter.GaussianBlur(.26 * q)).resize((w, h), Image.LANCZOS)).astype(float)[..., None] / 255
        put('fish.%d' % i, np.array([62, 92, 100]) * (1 - s) + np.array([14, 34, 46]) * s, a * .74, w / 2, h / 2, sc)
    # saut hors de l'eau : vu de côté, ventre argenté
    W, H = 18, 12
    w, h = W * sc, H * sc
    Y, X = np.mgrid[0:h * SS, 0:w * SS] / q
    u = (X - 2.6) / 12.4                              # 0 queue, 1 tête
    mid = H / 2 + .4 - 1.9 * np.sin(np.clip(u, 0, 1) * np.pi)
    hw = np.where((u > 0) & (u < 1), 2.05 * np.sin(np.clip(u, 0, 1) ** .8 * np.pi) ** .75 + .18, 0)
    v = (Y - mid) / np.maximum(hw, 1e-3)
    body = (np.abs(v) < 1) & (hw > 0)
    tl = (X > .3) & (X < 3.4) & (np.abs(Y - H / 2 - .4 - (X - 3) * .1) < .25 + (3.4 - X) * .62) & (np.abs(Y - H / 2 - .4) > (1.6 - X) * .9)
    fin = (np.abs(u - .55) < .13) & (v < -.9) & (Y > mid - hw - 1.1 * np.clip(1 - np.abs(u - .5) / .16, 0, 1))
    k = np.clip(v * .5 + .5, 0, 1)[..., None]
    col = np.where(body[..., None], np.array([66, 92, 98]) * (1 - st(.18, .5, k)) + np.array([214, 224, 226]) * st(.18, .5, k), np.array([92, 112, 114]))
    col = col * (.86 + .26 * np.exp(-((v + .1) / .18) ** 2))[..., None]
    eye = np.hypot(X - 13.3, Y - (H / 2 - .2)) < .38
    col[eye] = (16, 18, 20)
    m = (body | tl | fin).astype(float)
    big = np.dstack([np.clip(col, 0, 255) * m[..., None], m * 255])
    sm = big.reshape(h, SS, w, SS, 4).mean((1, 3))
    put('jump.0', sm[..., :3] / np.maximum(sm[..., 3:] / 255, 1e-3), sm[..., 3] / 255, w / 2, h / 2, sc)


fire()
puffs()
fish()
np.savez_compressed(os.path.join(WORK, 'set_fx.npz'), **out)
print(len(out) // 2, 'images')
