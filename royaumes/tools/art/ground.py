"""Royaumes — sols du jeu : herbe, sous-bois, sable, terre (rendus 3D) et eau animée (calculée).
Chaque texture est un pavé sans raccord de n x n cases (n = 8), vu dans la perspective du jeu."""
import math, sys
import numpy as np
import bpy
from kit import *

PER = 8


def spec_noise(N, lo, hi, beta, seed):
    """bruit périodique (synthèse de Fourier) : fréquences lo..hi cycles par pavé, spectre en 1/f^beta. Moyenne 0, écart-type 1."""
    rg = np.random.RandomState(seed)
    w = np.fft.fft2(rg.normal(size=(N, N)))
    fx = np.fft.fftfreq(N) * N
    f = np.sqrt(fx[None, :] ** 2 + fx[:, None] ** 2)
    a = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-6) ** (-beta / 2), 0)
    z = np.real(np.fft.ifft2(w * a))
    return ((z - z.mean()) / (z.std() + 1e-9)).astype(np.float32)


def sstep(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp3(a, b, t):
    return a + (b - a) * t[..., None]


def img_from(arr, name):
    """tableau H x W x (3|1) linéaire -> image Blender ; ligne 0 = BY 0 (bas de l'image)"""
    H, W = arr.shape[:2]
    if arr.ndim == 2:
        arr = np.repeat(arr[..., None], 3, -1)
    px = np.ones((H, W, 4), np.float32)
    px[..., :3] = arr
    im = bpy.data.images.new(name, W, H, float_buffer=True, is_data=True)
    im.pixels.foreach_set(px.ravel())
    im.update()
    return im


def img_node(n, im):
    t = n.node('ShaderNodeTexImage')
    t.image = im
    t.extension = 'REPEAT'
    t.interpolation = 'Cubic'
    n.set(t.inputs[0], n.vm('SCALE', n.pos(), 1.0 / PER))
    return t.outputs[0]


def plane(albedo, height, dist, rough=0.95, strength=1.0):
    n = N('sol_tex')
    c = img_node(n, img_from(albedo, 'alb'))
    h = img_node(n, img_from(height * 0.5 + 0.5, 'hgt'))
    m = n.done(n.bsdf(c, rough, n.bump(h, strength, dist), spec=0.1))
    L = 40
    me = bpy.data.meshes.new('plan')
    me.from_pydata([(-L, -L, 0), (L, -L, 0), (L, L, 0), (-L, L, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(m)
    o = bpy.data.objects.new('plan', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def fast_mesh(name, V, F, rnd, mt):
    """maillage rapide ; F = tableau K x 3 ou K x 4 (liste de tableaux)"""
    me = bpy.data.meshes.new(name)
    nl = sum(f.size for f in F)
    nf = sum(len(f) for f in F)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.loops.add(nl)
    me.loops.foreach_set('vertex_index', np.concatenate([f.ravel() for f in F]).astype(np.int32))
    me.polygons.add(nf)
    st = np.concatenate([np.full(len(f), f.shape[1]) for f in F])
    ls = np.concatenate([[0], np.cumsum(st)[:-1]]).astype(np.int32)
    me.polygons.foreach_set('loop_start', ls)
    at = me.attributes.new('rnd', 'FLOAT', 'FACE')
    at.data.foreach_set('value', np.concatenate(rnd).astype(np.float32))
    me.update(calc_edges=True)
    me.validate()
    me.materials.append(mt)
    return me


def tile_copies(me, rng=range(-1, 3)):
    """copies du pavé pour couvrir tout le cadre et ses bords"""
    c = bpy.context.scene.collection
    for i in rng:
        for j in rng:
            # cadre : BX 0..16, BY -8..8
            x, y = i * PER, (j - 1) * PER
            if x + PER < -1 or x > 17 or y + PER < -9 or y > 9:
                continue
            # ne garder que les pavés qui croisent le losange affiché
            cx, cy = x + PER / 2 - 8, y + PER / 2
            if abs(cx) + abs(cy) > 8 + PER + 1:
                continue
            o = bpy.data.objects.new(me.name, me)
            o.location = (x, y, 0)
            c.objects.link(o)


def blades(rg, n, h, w, lean, dens=None, hmap=None, tone=None, tone_amt=0.6, curl=0.35):
    """brins d'herbe : (V, F, rnd). dens/hmap/tone = cartes périodiques 0..1"""
    S = 0 if dens is None else dens.shape[0]
    P = rg.rand(int(n), 2) * PER
    if dens is not None:
        ix = (P / PER * S).astype(int) % S
        keep = rg.rand(len(P)) < dens[ix[:, 1], ix[:, 0]]
        P = P[keep]
    k = len(P)
    a = rg.rand(k) * 2 * math.pi
    hh = h * (0.55 + 0.75 * rg.rand(k))
    if hmap is not None:
        ix = (P / PER * hmap.shape[0]).astype(int) % hmap.shape[0]
        hh = hh * hmap[ix[:, 1], ix[:, 0]]
    ln = hh * lean * (0.4 + 0.9 * rg.rand(k))
    ww = w * (0.6 + 0.8 * rg.rand(k))
    dx, dy = np.cos(a), np.sin(a)
    # largeur face à la caméra le plus souvent
    b = a + math.pi / 2 + rg.normal(size=k) * .5
    px, py = np.cos(b) * ww, np.sin(b) * ww
    z0 = np.full(k, -0.004)
    V = np.stack([
        np.stack([P[:, 0] - px, P[:, 1] - py, z0], 1),
        np.stack([P[:, 0] + px, P[:, 1] + py, z0], 1),
        np.stack([P[:, 0] + dx * ln * curl + px * .8, P[:, 1] + dy * ln * curl + py * .8, hh * .62], 1),
        np.stack([P[:, 0] + dx * ln * curl - px * .8, P[:, 1] + dy * ln * curl - py * .8, hh * .62], 1),
        np.stack([P[:, 0] + dx * ln, P[:, 1] + dy * ln, hh], 1)], 1).reshape(-1, 3)
    o = np.arange(k) * 5
    Q = np.stack([o, o + 1, o + 2, o + 3], 1)
    T = np.stack([o + 3, o + 2, o + 4], 1)
    r = rg.rand(k)
    if tone is not None:
        ix = (P / PER * tone.shape[0]).astype(int) % tone.shape[0]
        r = np.clip(r * (1 - tone_amt) + tone[ix[:, 1], ix[:, 0]] * tone_amt, 0, 1)
    return V, [Q, T], [r, r]


def flakes(rg, n, size, z=0.012, dens=None, aspect=.6, tilt=.35):
    """feuilles mortes couchées"""
    P = rg.rand(int(n), 2) * PER
    if dens is not None:
        S = dens.shape[0]
        ix = (P / PER * S).astype(int) % S
        P = P[rg.rand(len(P)) < dens[ix[:, 1], ix[:, 0]]]
    k = len(P)
    a = rg.rand(k) * 2 * math.pi
    s = size * (.55 + .9 * rg.rand(k))
    u = np.stack([np.cos(a), np.sin(a), rg.normal(size=k) * tilt], 1) * s[:, None]
    v = np.stack([-np.sin(a), np.cos(a), rg.normal(size=k) * tilt], 1) * (s * aspect)[:, None]
    c = np.stack([P[:, 0], P[:, 1], z * (.6 + 1.2 * rg.rand(k))], 1)
    V = np.stack([c - u, c - v * .9, c + u, c + v * .9], 1).reshape(-1, 3)
    o = np.arange(k) * 4
    return V, [np.stack([o, o + 1, o + 2, o + 3], 1)], [rg.rand(k)]


def ramp_mat(name, stops, transl=0.25, rough=.9):
    n = N(name)
    c = n.ramp(n.rnd(), [(p, lin(h)) for p, h in stops])
    d = n.node('ShaderNodeBsdfDiffuse')
    n.set(d.inputs[0], c)
    if not transl:
        return n.done(d.outputs[0])
    t = n.node('ShaderNodeBsdfTranslucent')
    n.set(t.inputs[0], c)
    mx = n.node('ShaderNodeMixShader')
    mx.inputs[0].default_value = transl
    n.nt.links.new(d.outputs[0], mx.inputs[1])
    n.nt.links.new(t.outputs[0], mx.inputs[2])
    return n.done(mx.outputs[0])


def pebbles(rg, n, r0, r1, mt='rock', dens=None):
    """petits cailloux posés sur le pavé (géométrie périodique car répétée par tile_copies)"""
    m = Mesh(random.Random(int(rg.randint(1 << 30))))
    P = rg.rand(int(n), 2) * PER
    if dens is not None:
        S = dens.shape[0]
        ix = (P / PER * S).astype(int) % S
        P = P[rg.rand(len(P)) < dens[ix[:, 1], ix[:, 0]]]
    for x, y in P:
        r = r0 + (r1 - r0) * rg.rand() ** 2.2
        m.ball((x, y, r * .15), (r * rg.uniform(.8, 1.3), r * rg.uniform(.8, 1.3), r * rg.uniform(.45, .75)), mt, 8, 5, noise=.22, R=rotz(rg.rand() * 6))
    if not m.v:
        return
    o = m.build('cailloux')
    me = o.data
    bpy.data.objects.remove(o)
    tile_copies(me)


def rock_mat(name, a, b, c):
    n = N(name)
    col = n.ramp(n.rnd(), [(0, lin(a)), (.5, lin(b)), (1, lin(c))])
    return n.done(n.bsdf(col, .9, spec=.15))


def g_grass(var='a'):
    S = 1024
    seed = {'a': 11, 'b': 47}[var]
    big = spec_noise(S, 1, 6, 2.0, seed)
    mid = spec_noise(S, 5, 40, 2.0, seed + 1)
    fine = spec_noise(S, 60, 420, 1.0, seed + 2)
    tone = np.clip(.5 + .20 * big + .16 * mid, 0, 1)
    bare = sstep(big * .5 + mid * .7, 1.05, 1.7)
    g0, g1 = np.array(lin('#4c5a26')), np.array(lin('#6a7a35'))
    if var == 'b':
        g0, g1 = np.array(lin('#6b6a33')), np.array(lin('#8d8746'))
    soil = np.array(lin('#6b5636'))
    alb = lerp3(g0[None, None], g1[None, None], np.clip(tone + fine * .10, 0, 1))
    alb = alb * (1 + fine * .12)[..., None]
    alb = lerp3(alb, soil[None, None] * (1 + fine * .22)[..., None], bare * .75)
    plane(np.clip(alb, 0, 1), fine * .22 + mid * .3, .05)
    rg = np.random.RandomState(seed + 5)
    stops = {'a': [(0, '#3d4f1e'), (.3, '#53692a'), (.55, '#6b8234'), (.8, '#83984a'), (1, '#a3a75c')],
             'b': [(0, '#5a5e2a'), (.3, '#777a3b'), (.6, '#969049'), (.85, '#b0a45c'), (1, '#c9b878')]}[var]
    mt = ramp_mat('herbe', stops)
    dens = np.clip(.98 - bare * .85, 0, 1)
    hm = np.clip(.85 + .30 * mid + .2 * big, .45, 1.7)
    V, F, r = blades(rg, 150000, .052, .0065, .75, dens, hm, tone, .62)
    tile_copies(fast_mesh('brins', V, F, r, mt))
    # touffes plus hautes, clairsemées
    clump = sstep(spec_noise(S, 14, 60, 1.6, seed + 9), 1.45, 2.3)
    V, F, r = blades(rg, 60000, .100, .0085, .65, np.clip(clump * .9, 0, 1), None, tone, .4)
    tile_copies(fast_mesh('touffes', V, F, r, mt))
    # trèfles et petites feuilles rondes
    V, F, r = flakes(rg, 26000, .016, .03, np.clip(sstep(spec_noise(S, 4, 22, 1.6, seed + 12), .5, 1.6), 0, 1) * .8, .9, .3)
    tile_copies(fast_mesh('trefles', V, F, r, ramp_mat('trefle', [(0, '#3f5f24'), (.5, '#55772f'), (1, '#7d9a4a')] if var == 'a' else [(0, '#68702f'), (1, '#8f9250')])))
    # feuilles sèches éparses, cailloux
    V, F, r = flakes(rg, 900, .017, .03)
    tile_copies(fast_mesh('feuilles', V, F, r, ramp_mat('sec', [(0, '#7a5a2c'), (.5, '#a0803f'), (1, '#c0a766')])))
    rock_mat('gr', '#7d786a', '#98917f', '#b3ab98')
    MATS['gr'] = bpy.data.materials['gr']
    pebbles(rg, 150, .008, .028, 'gr')


def g_forest(_=None):
    S = 1024
    big = spec_noise(S, 1, 6, 2.0, 21)
    mid = spec_noise(S, 5, 40, 2.0, 22)
    fine = spec_noise(S, 60, 420, 1.0, 23)
    t = np.clip(.5 + .22 * big + .2 * mid + fine * .08, 0, 1)
    alb = lerp3(np.array(lin('#3a2d1b'))[None, None], np.array(lin('#5c4729'))[None, None], t) * (1 + fine * .2)[..., None]
    moss = sstep(big * .7 + mid * .8, .5, 1.5)
    alb = lerp3(alb, np.array(lin('#4d5a26'))[None, None] * (1 + fine * .2)[..., None], moss * .85)
    plane(np.clip(alb, 0, 1), fine * .25 + mid * .35, .06)
    rg = np.random.RandomState(25)
    V, F, r = flakes(rg, 42000, .024, .014, np.clip(1 - moss * .8, 0, 1))
    tile_copies(fast_mesh('litiere', V, F, r, ramp_mat('litiere', [(0, '#3f2c18'), (.25, '#5c4022'), (.5, '#7a5630'), (.75, '#94703c'), (.92, '#a88a50'), (1, '#8a4a26')])))
    mt = ramp_mat('herbe', [(0, '#34481d'), (.4, '#486027'), (.75, '#5f7a33'), (1, '#7f9148')])
    dens = np.clip(sstep(spec_noise(S, 6, 40, 1.8, 27), .2, 1.6) * .9 + moss * .35, 0, 1)
    V, F, r = blades(rg, 80000, .070, .0075, .85, dens, None, t, .3)
    tile_copies(fast_mesh('brins', V, F, r, mt))
    # brindilles
    m = Mesh(random.Random(3))
    for _k in range(420):
        x, y, a, L = rg.rand() * PER, rg.rand() * PER, rg.rand() * 6.28, rg.uniform(.05, .20)
        m.tube([(x, y, .012), (x + math.cos(a) * L * .5, y + math.sin(a) * L * .5, .020), (x + math.cos(a + .2) * L, y + math.sin(a + .2) * L, .012)], [.006, .005, .003], 'brin', 5)
    MATS['brin'] = ramp_mat('brin', [(0, '#3b2a1a'), (.6, '#5d4630'), (1, '#8a745a')], 0)
    o = m.build('brindilles')
    me = o.data
    bpy.data.objects.remove(o)
    tile_copies(me)
    MATS['gr'] = rock_mat('gr', '#5f5b50', '#7a7566', '#918b7a')
    pebbles(rg, 120, .010, .035, 'gr')


def g_sand(_=None):
    S = 1024
    big = spec_noise(S, 1, 6, 2.0, 31)
    mid = spec_noise(S, 5, 40, 2.0, 32)
    fine = spec_noise(S, 90, 500, .4, 33)
    # rides de vent, périodiques
    y, x = np.mgrid[0:S, 0:S] / S * 2 * math.pi
    warp = spec_noise(S, 1, 8, 2.4, 34) * 1.5
    rip = np.sin(x * 17 + y * 29 + warp * 3.0) * sstep(big + mid * .4, -.6, 1.0)
    t = np.clip(.5 + .16 * big + .12 * mid + fine * .05 + rip * .05, 0, 1)
    alb = lerp3(np.array(lin('#b89b68'))[None, None], np.array(lin('#d9c08d'))[None, None], t) * (1 + fine * .09)[..., None]
    plane(np.clip(alb, 0, 1), fine * .10 + mid * .16 + rip * .22, .035)
    rg = np.random.RandomState(35)
    MATS['gr'] = rock_mat('gr', '#8d8270', '#b0a58e', '#d8cdb4')
    pebbles(rg, 420, .006, .026, 'gr')
    MATS['coq'] = rock_mat('coq', '#e2d6c0', '#f0e6d4', '#d8a78c')
    pebbles(rg, 60, .006, .013, 'coq')
    mt = ramp_mat('herbe', [(0, '#8a8445'), (.6, '#a89d58'), (1, '#c2b373')])
    V, F, r = blades(rg, 9000, .075, .007, .8, np.clip(sstep(spec_noise(S, 8, 40, 1.6, 36), 1.7, 2.4), 0, 1))
    tile_copies(fast_mesh('brins', V, F, r, mt))


def g_dirt(_=None):
    S = 1024
    big = spec_noise(S, 1, 6, 2.0, 41)
    mid = spec_noise(S, 5, 40, 2.0, 42)
    fine = spec_noise(S, 70, 460, .8, 43)
    t = np.clip(.5 + .2 * big + .2 * mid + fine * .08, 0, 1)
    alb = lerp3(np.array(lin('#6a5030'))[None, None], np.array(lin('#967650'))[None, None], t) * (1 + fine * .15)[..., None]
    plane(np.clip(alb, 0, 1), fine * .22 + mid * .5 + big * .2, .055)
    rg = np.random.RandomState(45)
    MATS['gr'] = rock_mat('gr', '#6f6452', '#8f8470', '#b1a68f')
    pebbles(rg, 900, .006, .030, 'gr')
    mt = ramp_mat('herbe', [(0, '#596528'), (.5, '#7b8439'), (1, '#a39d57')])
    V, F, r = blades(rg, 46000, .055, .007, .8, np.clip(sstep(spec_noise(S, 8, 46, 1.6, 46), .75, 2.0), 0, 1) * .9)
    tile_copies(fast_mesh('brins', V, F, r, mt))
    V, F, r = flakes(rg, 1600, .015, .012)
    tile_copies(fast_mesh('feuilles', V, F, r, ramp_mat('sec', [(0, '#6a4f2a'), (.5, '#94783f'), (1, '#b89e62')])))


KINDS = {'grass': lambda: g_grass('a'), 'dry': lambda: g_grass('b'), 'forest': g_forest, 'sand': g_sand, 'dirt': g_dirt}


def render_ground(kind, scale=2, samples=48):
    s = reset()
    bpy.data.objects.remove(bpy.data.objects['sol'])
    KINDS[kind]()
    s.render.film_transparent = False
    aim(scale, 0, 0, 64 * PER, 32 * PER)
    import kit
    path = os.path.join(TMP, 'g_%s.exr' % kind)
    kit._render(path, samples)
    ch = read_exr(path)
    os.remove(path)
    rgb = np.stack([ch['ViewLayer.Combined.' + c] for c in 'RGB'], -1)
    return rgb


# ---------------------------------------------------------------- eau
def water_frames(scale=1.25, frames=16, per=PER, loop=3.2, seed=5):
    """eau calme et vive : somme d'ondes périodiques dans l'espace (pavé) et dans le temps (boucle),
    puis reflets du ciel et du soleil calculés sur la pente des vagues"""
    W, H = int(64 * per * scale), int(32 * per * scale)
    sy, sx = np.mgrid[0:H, 0:W].astype(np.float64)
    sx = (sx + .5) / scale
    sy = (sy + .5) / scale
    gx = (sx / 32 + sy / 16) / 2
    gy = (sy / 16 - sx / 32) / 2
    rg = np.random.RandomState(seed)
    g = 2 * math.pi / per
    ws = []
    for i in range(130):
        k = 5 * (70 / 5) ** (rg.rand() ** 1.15)     # 5 à 70 ondes par pavé
        a = math.radians(20) + rg.normal() * 0.9
        ix, iy = int(round(math.cos(a) * k)), int(round(math.sin(a) * k))
        kk = math.hypot(ix, iy)
        if kk < 3:
            continue
        amp = kk ** -1.12 * rg.uniform(.5, 1.2)
        cyc = max(1, int(round(math.sqrt(kk) * .34 * loop)))
        ws.append((ix * g, iy * g, amp, cyc * 2 * math.pi, rg.uniform(0, 6.28)))
    V = np.array([0.6123724, 0.6123724, 0.5])
    s2 = sun_vec()
    Lv = np.array([s2.x, -s2.y, s2.z])
    deep, mid_, crest = np.array(lin('#1d4f68')), np.array(lin('#2b6a80')), np.array(lin('#4d929c'))
    big = None
    out = []
    sg = math.sqrt(sum((w[2] ** 2) / 2 for w in ws))
    ss = math.sqrt(sum((w[2] ** 2) * (w[0] ** 2 + w[1] ** 2) / 2 for w in ws))
    for f in range(frames):
        t = f / frames
        h = np.zeros((H, W))
        hx = np.zeros((H, W))
        hy = np.zeros((H, W))
        for kx, ky, am, om, ph in ws:
            p = kx * gx + ky * gy - om * t + ph
            c, s = np.cos(p), np.sin(p)
            h += am * c
            hx -= am * kx * s
            hy -= am * ky * s
        h /= sg
        sl = 0.20 / ss
        N_ = np.stack([-hx * sl, -hy * sl, np.ones_like(h)], -1)
        N_ /= np.linalg.norm(N_, axis=-1, keepdims=True)
        nv = np.clip(N_ @ V, 0, 1)
        R_ = 2 * nv[..., None] * N_ - V
        fr = 0.02 + 0.98 * (1 - nv) ** 5
        sky = lerp3(np.array([.86, .90, .92])[None, None], np.array([.30, .50, .80])[None, None], np.clip(R_[..., 2] * 1.5, 0, 1))
        hh = sstep(h, -2.2, 2.6)
        body = np.where((hh < .5)[..., None], lerp3(deep[None, None], mid_[None, None], hh / .5), lerp3(mid_[None, None], crest[None, None], (hh - .5) / .5))
        dif = np.clip(N_ @ Lv, 0, 1)
        body = body * (.35 + 1.0 * dif)[..., None]
        sp = np.clip(R_ @ Lv, 0, 1)
        glint = np.clip(sp ** 420 * 3.0 + sp ** 60 * .06, 0, 3)
        out.append(body * (1 - fr)[..., None] + sky * fr[..., None] * .95 + glint[..., None] * np.array([1.0, .97, .88]))
    return out
