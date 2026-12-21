"""Royaumes — boîte à outils 3D pour fabriquer les images du jeu.

Chaque élément est modélisé ici en vraie 3D (tuiles, poutres, pierres, feuilles une par une),
éclairé par un soleil et un ciel, calculé par lancer de rayons (Cycles, module Python « bpy »),
puis enregistré en image. Le téléphone n'affiche que des images : le réalisme est payé ici.

Repère : BX = x du jeu, BY = -y du jeu, Z vers le haut, 1 unité = 1 case.
Projection : 64 x 32 px par case à l'échelle 1 (caméra orthographique, 30° au-dessus de l'horizon).
"""
import math, os, random, sys, time
import numpy as np
import bpy, addon_utils
from mathutils import Vector

PX = 32 * math.sqrt(2)              # px (échelle 1) par unité, dans le plan de l'image
HZ = PX * math.cos(math.radians(30))  # px (échelle 1) par unité de hauteur
TMP = os.environ.get('ROY_TMP', '/tmp')

addon_utils.enable('cycles', default_set=True)

# ---------------------------------------------------------------- scène
SUN_AZ, SUN_EL = 25.0, 50.0  # le soleil vient de la gauche, un peu devant : ombres à droite


def sun_vec():
    a, e = math.radians(SUN_AZ), math.radians(SUN_EL)
    s2 = math.sqrt(.5)
    lx = math.cos(a) * -s2 + math.sin(a) * s2
    ly = math.cos(a) * -s2 - math.sin(a) * s2
    return Vector((lx * math.cos(e), ly * math.cos(e), math.sin(e)))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('cycles', default_set=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.denoising_prefilter = 'ACCURATE'
    c.max_bounces = 6
    c.diffuse_bounces = 3
    c.glossy_bounces = 2
    c.transmission_bounces = 4
    c.transparent_max_bounces = 16
    c.filter_width = 1.15
    c.sample_clamp_indirect = 4
    c.seed = 7
    s.render.film_transparent = True
    s.render.use_persistent_data = False
    s.view_settings.view_transform = 'Standard'
    MATS.clear()
    # monde : ciel bleuté en haut, horizon chaud
    w = bpy.data.worlds.new('ciel')
    s.world = w
    nt = w.node_tree
    if nt is None:
        w.use_nodes = True
        nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    bg = nt.nodes.new('ShaderNodeBackground')
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs[2], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position = 0.0
    e[0].color = (0.80, 0.74, 0.62, 1)
    e[1].position = 0.75
    e[1].color = (0.50, 0.68, 1.0, 1)
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 1.05
    nt.links.new(bg.outputs[0], out.inputs[0])
    # soleil
    sd = bpy.data.lights.new('soleil', 'SUN')
    sd.energy = 4.3
    sd.color = (1.0, 0.93, 0.80)
    sd.angle = math.radians(2.0)
    so = bpy.data.objects.new('soleil', sd)
    s.collection.objects.link(so)
    so.rotation_euler = sun_vec().to_track_quat('Z', 'Y').to_euler()
    # débouchage léger depuis la droite, sans ombre : la face à l'ombre garde sa texture
    fd = bpy.data.lights.new('debouche', 'SUN')
    fd.energy = 0.55
    fd.color = (0.80, 0.90, 1.0)
    fd.use_shadow = False
    fd.angle = math.radians(40)
    fo = bpy.data.objects.new('debouche', fd)
    s.collection.objects.link(fo)
    fo.rotation_euler = Vector((0.9, -0.25, 0.75)).to_track_quat('Z', 'Y').to_euler()
    # sol de rebond (invisible à la caméra)
    me = bpy.data.meshes.new('sol')
    L = 60
    me.from_pydata([(-L, -L, 0), (L, -L, 0), (L, L, 0), (-L, L, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new('sol', me)
    s.collection.objects.link(g)
    g.visible_camera = False
    gm = bpy.data.materials.new('sol')
    _nt(gm)
    gm.node_tree.nodes.clear()
    o = gm.node_tree.nodes.new('ShaderNodeOutputMaterial')
    d = gm.node_tree.nodes.new('ShaderNodeBsdfDiffuse')
    d.inputs[0].default_value = (0.13, 0.15, 0.06, 1)
    gm.node_tree.links.new(d.outputs[0], o.inputs[0])
    me.materials.append(gm)
    # caméra
    cd = bpy.data.cameras.new('cam')
    cd.type = 'ORTHO'
    cd.clip_end = 400
    co = bpy.data.objects.new('cam', cd)
    s.collection.objects.link(co)
    co.rotation_euler = (math.radians(60), 0, math.radians(45))
    s.camera = co
    vl = s.view_layers[0]
    a = vl.aovs.add()
    a.name = 'team'
    a.type = 'VALUE'
    vl.cycles.denoising_store_passes = False
    random.seed(1)
    np.random.seed(1)
    return s


CAM_RIGHT = np.array([math.sqrt(.5), math.sqrt(.5), 0])
CAM_UP = np.array([-0.5 * math.sqrt(.5), 0.5 * math.sqrt(.5), math.cos(math.radians(30))])
CAM_BACK = np.array([math.cos(math.radians(30)) * math.sqrt(.5), -math.cos(math.radians(30)) * math.sqrt(.5), 0.5])


def aim(scale, x0, y0, w, h):
    """Cadre l'image : (x0,y0) = coin haut-gauche en px à l'échelle 1 par rapport à l'origine du monde ; w,h idem."""
    s = bpy.context.scene
    W, H = int(round(w * scale)), int(round(h * scale))
    s.render.resolution_x = W
    s.render.resolution_y = H
    s.render.resolution_percentage = 100
    cam = s.camera
    cam.data.ortho_scale = max(W, H) / scale / PX
    cx = (x0 + W / scale / 2) / PX
    cy = -(y0 + H / scale / 2) / PX
    p = CAM_RIGHT * cx + CAM_UP * cy + CAM_BACK * 120
    cam.location = p
    return W, H


def _render(path, samples):
    s = bpy.context.scene
    s.cycles.samples = samples
    im = s.render.image_settings
    try:
        im.media_type = 'MULTI_LAYER_IMAGE'
    except Exception:
        pass
    im.file_format = 'OPEN_EXR_MULTILAYER'
    im.color_depth = '16'
    im.exr_codec = 'ZIP'
    s.render.filepath = path
    s.render.use_file_extension = False
    bpy.ops.render.render(write_still=True)


def read_exr(path):
    import OpenEXR
    f = OpenEXR.File(path, separate_channels=True)
    out = {}
    for part in f.parts:
        for k, c in part.channels.items():
            out[k] = np.asarray(c.pixels, dtype=np.float32)
    return out


def _pick(ch, *tails):
    for t in tails:
        for k in ch:
            if k.endswith(t):
                return ch[k]
    return None


def render_asset(scale, box, samples=96, shadow=True, shadow_samples=32, shadow_scale=0.5, extra=None):
    """Rend l'objet puis son ombre au sol. Renvoie (rgb linéaire non prémultiplié, alpha, equipe, ombre)."""
    s = bpy.context.scene
    path = os.path.join(TMP, 'r_%d.exr' % os.getpid())
    aim(scale, *box)
    g = bpy.data.objects['sol']
    g.visible_camera = False
    s.render.film_transparent = True
    _render(path, samples)
    ch = read_exr(path)
    R, G, B, A = _pick(ch, 'Combined.R'), _pick(ch, 'Combined.G'), _pick(ch, 'Combined.B'), _pick(ch, 'Combined.A')
    team = _pick(ch, 'team.R', 'team.X', 'team.V', 'team')
    A = np.clip(A, 0, 1)
    a = np.maximum(A, 1e-4)
    rgb = np.stack([R, G, B], -1) / a[..., None]
    team = np.zeros_like(A) if team is None else np.clip(team, 0, 1)
    sh = None
    if shadow:
        sh = render_shadow(scale, box, shadow_samples, shadow_scale)
        H, W = A.shape
        sh = resize(sh, W, H)
    try:
        os.remove(path)
    except OSError:
        pass
    return rgb, A, team, sh


_E0 = None


def render_shadow(scale, box, samples=32, k=0.5):
    """Ombre portée : sol blanc vu seul, objets invisibles à la caméra. Renvoie la densité 0..1."""
    global _E0
    s = bpy.context.scene
    g = bpy.data.objects['sol']
    old = g.data.materials[0]
    wm = bpy.data.materials.get('blanc')
    if not wm:
        wm = bpy.data.materials.new('blanc')
        _nt(wm)
        wm.node_tree.nodes.clear()
        o = wm.node_tree.nodes.new('ShaderNodeOutputMaterial')
        d = wm.node_tree.nodes.new('ShaderNodeBsdfDiffuse')
        d.inputs[0].default_value = (0.5, 0.5, 0.5, 1)
        wm.node_tree.links.new(d.outputs[0], o.inputs[0])
    hid = []
    for ob in s.objects:
        if ob.type == 'MESH' and ob is not g and ob.visible_camera:
            ob.visible_camera = False
            hid.append(ob)
    g.visible_camera = True
    g.data.materials[0] = wm
    aim(scale * k, *box)
    path = os.path.join(TMP, 's_%d.exr' % os.getpid())
    _render(path, samples)
    ch = read_exr(path)
    E = (_pick(ch, 'Combined.R') * 0.3 + _pick(ch, 'Combined.G') * 0.6 + _pick(ch, 'Combined.B') * 0.1)
    e0 = float(np.percentile(E, 99.0))
    if _E0 is None or e0 > _E0 * 1.02:
        _E0 = e0 if _E0 is None else max(_E0, e0)
    d = 1 - np.clip(E / _E0, 0, 1)
    g.data.materials[0] = old
    g.visible_camera = False
    for ob in hid:
        ob.visible_camera = True
    try:
        os.remove(path)
    except OSError:
        pass
    return d


def resize(a, W, H):
    from PIL import Image
    im = Image.fromarray(a.astype(np.float32), mode='F')
    return np.asarray(im.resize((W, H), Image.BICUBIC))


# ---------------------------------------------------------------- développement de l'image
def tone(rgb, exposure=1.0, contrast=1.0, sat=1.08):
    """Courbe douce : noirs un peu soutenus, hautes lumières compressées, saturation légèrement relevée."""
    x = np.maximum(rgb, 0) * exposure
    lum = x[..., 0] * .2126 + x[..., 1] * .7152 + x[..., 2] * .0722
    x = lum[..., None] + (x - lum[..., None]) * sat
    x = np.maximum(x, 0)
    # épaule filmique (Hable simplifié)
    y = x * (1 + x / 3.2) / (1 + x * 0.62)
    y = np.clip(y, 0, 1)
    s = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(np.maximum(y, 1e-6), 1 / 2.4) - 0.055)
    if contrast != 1.0:
        s = np.clip(0.46 + (s - 0.46) * contrast, 0, 1)
    return np.clip(s, 0, 1)


def sharpen(img, a, amt=0.35):
    """Accentuation légère, pondérée par l'alpha (pas de halo aux bords)."""
    from scipy.ndimage import gaussian_filter
    w = gaussian_filter(a, 0.8) + 1e-4
    out = np.empty_like(img)
    for i in range(3):
        b = gaussian_filter(img[..., i] * a, 0.8) / w
        out[..., i] = img[..., i] + (img[..., i] - b) * amt
    return np.clip(out, 0, 1)


SHADOW_COL = np.array([0.045, 0.05, 0.075])


def compose(rgb, A, team, sh, shadow_gain=0.86, amt=0.35, exposure=1.18, contrast=1.06, sat=1.1, team_gain=1.50):
    """Renvoie (base RGBA, equipe RGBA) en flottants sRGB non prémultipliés."""
    img = sharpen(tone(rgb, exposure, contrast, sat), A, amt)
    # couche équipe : tissu gris clair, multiplié par la couleur du joueur dans le jeu
    lum = img[..., 0] * .3 + img[..., 1] * .59 + img[..., 2] * .11
    lum = np.clip((lum * team_gain) ** 1.45, 0, 1)
    tm = np.stack([lum, lum, lum], -1)
    ta = np.clip(team, 0, 1) * A
    if sh is None:
        base = np.dstack([img, A])
    else:
        d = np.clip(sh * shadow_gain, 0, 1)
        d = np.where(d < 0.02, 0, d)
        oa = A + d * (1 - A)
        col = (img * A[..., None] + SHADOW_COL * (d * (1 - A))[..., None]) / np.maximum(oa, 1e-4)[..., None]
        base = np.dstack([col, oa])
    return base, np.dstack([tm, ta])


def to8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def save_png(a, path):
    from PIL import Image
    Image.fromarray(to8(a), 'RGBA').save(path)


# ---------------------------------------------------------------- noeuds
def _nt(mat):
    if mat.node_tree is None:
        mat.use_nodes = True
    return mat.node_tree


class N:
    """Petit langage pour écrire les matières."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.nt = _nt(self.mat)
        self.nt.nodes.clear()
        self.out = self.nt.nodes.new('ShaderNodeOutputMaterial')

    def node(self, t, **kw):
        n = self.nt.nodes.new(t)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def set(self, sock, v):
        if hasattr(v, 'node'):
            self.nt.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA':
            sock.default_value = (v[0], v[1], v[2], 1)
        else:
            sock.default_value = v

    def obj(self):
        return self.node('ShaderNodeTexCoord').outputs['Object']

    def uv(self):
        return self.node('ShaderNodeTexCoord').outputs['UV']

    def pos(self):
        return self.node('ShaderNodeNewGeometry').outputs['Position']

    def normal(self):
        return self.node('ShaderNodeNewGeometry').outputs['Normal']

    def rnd(self):
        a = self.node('ShaderNodeAttribute', attribute_name='rnd')
        return a.outputs['Fac']

    def attr(self, name, out='Color'):
        return self.node('ShaderNodeAttribute', attribute_name=name).outputs[out]

    def sep(self, v):
        n = self.node('ShaderNodeSeparateXYZ')
        self.set(n.inputs[0], v)
        return n.outputs

    def comb(self, x, y, z):
        n = self.node('ShaderNodeCombineXYZ')
        self.set(n.inputs[0], x)
        self.set(n.inputs[1], y)
        self.set(n.inputs[2], z)
        return n.outputs[0]

    def m(self, op, a, b=None, c=None, clamp=False):
        n = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.set(n.inputs[0], a)
        if b is not None:
            self.set(n.inputs[1], b)
        if c is not None:
            self.set(n.inputs[2], c)
        return n.outputs[0]

    def vm(self, op, a, b=None):
        n = self.node('ShaderNodeVectorMath', operation=op)
        self.set(n.inputs[0], a)
        if b is not None:
            if op == 'SCALE':
                self.set(n.inputs['Scale'], b)
            else:
                self.set(n.inputs[1], b)
        return n.outputs[0]

    def noise(self, vec, scale=5, detail=3, rough=0.55, dist=0.0, w=None, out=0):
        n = self.node('ShaderNodeTexNoise')
        if w is not None:
            n.noise_dimensions = '4D'
            self.set(n.inputs['W'], w)
        self.set(n.inputs['Vector'], vec)
        self.set(n.inputs['Scale'], scale)
        self.set(n.inputs['Detail'], detail)
        self.set(n.inputs['Roughness'], rough)
        self.set(n.inputs['Distortion'], dist)
        return n.outputs[out]

    def voronoi(self, vec, scale=5, feature='F1', out='Distance', rand=1.0):
        n = self.node('ShaderNodeTexVoronoi', feature=feature)
        self.set(n.inputs['Vector'], vec)
        self.set(n.inputs['Scale'], scale)
        self.set(n.inputs['Randomness'], rand)
        return n.outputs[out]

    def ramp(self, fac, stops, mode='LINEAR'):
        n = self.node('ShaderNodeValToRGB')
        cr = n.color_ramp
        cr.interpolation = mode
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p
            e.color = (c, c, c, 1) if isinstance(c, (int, float)) else (c[0], c[1], c[2], 1)
        self.set(n.inputs[0], fac)
        return n.outputs[0]

    def mix(self, f, a, b, mode='MIX'):
        n = self.node('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        n.clamp_factor = True
        ins = [i for i in n.inputs if i.enabled]
        self.set(ins[0], f)
        cs = [i for i in ins if i.type == 'RGBA']
        self.set(cs[0], a if hasattr(a, 'node') else tuple(a))
        self.set(cs[1], b if hasattr(b, 'node') else tuple(b))
        return [o for o in n.outputs if o.enabled][0]

    def hsv(self, col, h=0.5, s=1.0, v=1.0):
        n = self.node('ShaderNodeHueSaturation')
        self.set(n.inputs['Hue'], h)
        self.set(n.inputs['Saturation'], s)
        self.set(n.inputs['Value'], v)
        self.set(n.inputs['Color'], col)
        return n.outputs[0]

    def ao(self, dist=0.2, samples=6, inside=False):
        n = self.node('ShaderNodeAmbientOcclusion', samples=samples, inside=inside)
        n.inputs['Distance'].default_value = dist
        return n.outputs['AO']

    def bump(self, h, strength=0.4, dist=0.02, normal=None):
        n = self.node('ShaderNodeBump')
        self.set(n.inputs['Strength'], strength)
        self.set(n.inputs['Distance'], dist)
        self.set(n.inputs['Height'], h)
        if normal is not None:
            self.set(n.inputs['Normal'], normal)
        return n.outputs[0]

    def bsdf(self, col, rough=0.8, normal=None, metal=0.0, spec=0.3, **kw):
        n = self.node('ShaderNodeBsdfPrincipled')
        self.set(n.inputs['Base Color'], col)
        self.set(n.inputs['Roughness'], rough)
        self.set(n.inputs['Metallic'], metal)
        self.set(n.inputs['Specular IOR Level'], spec)
        if normal is not None:
            self.set(n.inputs['Normal'], normal)
        for k, v in kw.items():
            self.set(n.inputs[k.replace('_', ' ')], v)
        return n.outputs[0]

    def team(self, v=1.0):
        n = self.node('ShaderNodeOutputAOV', aov_name='team')
        self.set(n.inputs['Value'], v)

    def done(self, sh, disp=None):
        self.nt.links.new(sh, self.out.inputs[0])
        return self.mat


def lin(h):
    """couleur hexadécimale sRGB -> linéaire"""
    h = h.lstrip('#')
    r = []
    for i in range(0, 6, 2):
        c = int(h[i:i + 2], 16) / 255
        r.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(r)


MATS = {}
RECIPES = {}


def recipe(fn):
    RECIPES[fn.__name__[2:]] = fn
    return fn


def mat(name):
    if name in MATS:
        return MATS[name]
    base, _, arg = name.partition(':')
    m = RECIPES[base](arg) if base in RECIPES else None
    if m is None:
        raise KeyError(name)
    m.name = name
    MATS[name] = m
    return m


def _grime(n, col, amount=0.5, dist=0.12, tint='#3a3022'):
    """salissure dans les creux"""
    a = n.ao(dist, 6)
    f = n.m('MULTIPLY', n.m('SUBTRACT', 1.0, n.ramp(a, [(0.25, 0.0), (0.95, 1.0)])), amount)
    return n.mix(f, col, lin(tint), 'MIX')


def _ground_dirt(n, col, h=0.16, amount=0.55, tint='#4b3f2b'):
    """bas des murs sali par la terre"""
    z = n.sep(n.pos())[2]
    ns = n.noise(n.pos(), 9, 3)
    f = n.m('SUBTRACT', 1.0, n.m('DIVIDE', z, n.m('MULTIPLY_ADD', ns, h * 1.4, h * 0.3)), clamp=True)
    return n.mix(n.m('MULTIPLY', f, amount), col, lin(tint))


@recipe
def m_stone(arg):
    pal = {
        '': ('#a89a80', '#c9bda2', '#7d715c'), 'light': ('#c6bca2', '#ddd4bd', '#9b8f76'),
        'grey': ('#8f8d86', '#b1afa6', '#696761'), 'dark': ('#6d6455', '#8d8371', '#4a4338'),
        'warm': ('#c9b287', '#e2d0a8', '#a08a62'), 'white': ('#d8cfbb', '#efe8d8', '#b0a58d'),
    }[arg]
    n = N('stone')
    p = n.obj()
    r = n.rnd()
    off = n.vm('ADD', p, n.comb(n.m('MULTIPLY', r, 37.0), n.m('MULTIPLY', r, 91.0), n.m('MULTIPLY', r, 13.0)))
    base = n.ramp(r, [(0.0, lin(pal[2])), (0.22, lin(pal[0])), (0.75, lin(pal[1])), (1.0, lin(pal[0]))])
    n1 = n.noise(off, 14, 5, 0.65)
    n2 = n.noise(off, 60, 3, 0.6)
    col = n.mix(n.m('MULTIPLY', n.ramp(n1, [(0.35, 0.0), (0.75, 1.0)]), 0.5), base, lin(pal[2]))
    col = n.mix(0.35, col, n.ramp(n2, [(0.3, 0.25), (0.7, 0.85)]), 'OVERLAY')
    # lichens
    ml = n.noise(p, 5, 4, 0.6)
    col = n.mix(n.m('MULTIPLY', n.ramp(ml, [(0.60, 0.0), (0.74, 1.0)]), 0.28), col, lin('#77794a'))
    col = _grime(n, col, 0.55, 0.10)
    col = _ground_dirt(n, col, 0.18, 0.5)
    h = n.m('ADD', n.m('MULTIPLY', n1, 0.7), n.m('MULTIPLY', n2, 0.3))
    return n.done(n.bsdf(col, 0.92, n.bump(h, 0.55, 0.018), spec=0.18))


@recipe
def m_mortar(arg):
    n = N('mortar')
    p = n.obj()
    c = n.mix(n.noise(p, 30, 4), lin('#6b604e'), lin('#8d816b'))
    c = _ground_dirt(n, c, 0.16, 0.5)
    return n.done(n.bsdf(c, 0.95, n.bump(n.noise(p, 90, 3), 0.4, 0.008), spec=0.1))


@recipe
def m_plaster(arg):
    c0, c1, c2 = {'': ('#d9c8a4', '#e9dcbf', '#b59f77'), 'white': ('#e0d6c0', '#efe8d6', '#bfb092'), 'ochre': ('#cfa969', '#dfc089', '#a27e45'), 'clay': ('#b89468', '#cbab80', '#8d6c45')}[arg]
    n = N('plaster')
    p = n.obj()
    a = n.noise(p, 4, 5, 0.6)
    b = n.noise(p, 26, 4, 0.6)
    col = n.mix(a, lin(c0), lin(c1))
    # coulures verticales
    s = n.sep(p)
    st = n.noise(n.comb(n.m('MULTIPLY', s[0], 14), n.m('MULTIPLY', s[1], 14), n.m('MULTIPLY', s[2], 1.6)), 1.0, 4, 0.6)
    col = n.mix(n.m('MULTIPLY', n.ramp(st, [(0.48, 0.0), (0.78, 1.0)]), 0.42), col, lin(c2))
    col = n.mix(n.m('MULTIPLY', n.ramp(b, [(0.55, 0.0), (0.8, 1.0)]), 0.3), col, lin(c2))
    col = _grime(n, col, 0.75, 0.13, '#5c4a30')
    col = _ground_dirt(n, col, 0.13, 0.55, '#6b5638')
    h = n.m('ADD', n.m('MULTIPLY', b, 0.7), n.m('MULTIPLY', a, 0.5))
    return n.done(n.bsdf(col, 0.93, n.bump(h, 0.35, 0.014), spec=0.12))


def _wood(n, c0, c1, c2, wear=0.35, grain=1.0):
    u = n.sep(n.uv())
    r = n.rnd()
    gv = n.comb(n.m('ADD', n.m('MULTIPLY', u[0], 3.0), n.m('MULTIPLY', r, 57.0)), n.m('MULTIPLY', u[1], 46.0), n.m('MULTIPLY', r, 23.0))
    g = n.noise(gv, 1.0, 5, 0.62, 0.6)
    g2 = n.noise(n.vm('SCALE', gv, 2.7), 1.0, 3, 0.6)
    base = n.mix(n.ramp(r, [(0.0, 0.0), (1.0, 1.0)]), lin(c0), lin(c1))
    col = n.mix(n.m('MULTIPLY', n.ramp(g, [(0.38, 0.0), (0.66, 1.0)]), 0.75 * grain), base, lin(c2))
    col = n.mix(n.m('MULTIPLY', n.ramp(g2, [(0.45, 0.0), (0.7, 1.0)]), wear), col, lin('#a89a80'))
    return col, g


@recipe
def m_wood(arg):
    pal = {'': ('#7a5534', '#94693f', '#3f2817'), 'beam': ('#4b321d', '#5f4227', '#25160c'), 'light': ('#a57d4e', '#bd9361', '#6a482a'),
           'grey': ('#7e705c', '#978871', '#4c4132'), 'dark': ('#3a2616', '#4c331d', '#1d120a'), 'red': ('#7a4329', '#8f5434', '#3f2013')}[arg]
    n = N('wood')
    col, g = _wood(n, *pal)
    col = _grime(n, col, 0.6, 0.07, '#1d130a')
    if arg != 'dark':
        col = _ground_dirt(n, col, 0.10, 0.45)
    return n.done(n.bsdf(col, 0.82, n.bump(g, 0.45, 0.008), spec=0.2))


@recipe
def m_paint(arg):
    """bois peint aux couleurs du joueur"""
    n = N('paint')
    u = n.sep(n.uv())
    r = n.rnd()
    gv = n.comb(n.m('ADD', n.m('MULTIPLY', u[0], 3.0), n.m('MULTIPLY', r, 57.0)), n.m('MULTIPLY', u[1], 46.0), r)
    g = n.noise(gv, 1.0, 5, 0.62, 0.5)
    wear = n.ramp(n.noise(n.obj(), 34, 4, 0.7), [(0.60, 0.0), (0.70, 1.0)])
    col = n.mix(n.m('MULTIPLY', g, 0.6), (0.44, 0.44, 0.44), (0.22, 0.22, 0.22))
    col = n.mix(wear, col, lin('#7a5534'))
    n.team(n.m('SUBTRACT', 1.0, wear))
    return n.done(n.bsdf(col, 0.6, n.bump(g, 0.3, 0.006), spec=0.3))


@recipe
def m_cloth(arg):
    """tissu aux couleurs du joueur (gris clair ici, teinté dans le jeu)"""
    n = N('cloth')
    p = n.obj()
    w = n.noise(p, 220, 2, 0.6)
    v = n.noise(p, 7, 4, 0.6)
    d = n.noise(p, 24, 4, 0.65)
    k = {'': 0.40, 'dark': 0.20, 'mid': 0.29}[arg]
    col = n.mix(v, (k * 1.12,) * 3, (k * 0.78,) * 3)
    col = n.mix(n.m('MULTIPLY', w, 0.25), col, (k * 0.6,) * 3)
    col = n.mix(n.m('MULTIPLY', n.ramp(d, [(0.52, 0.0), (0.76, 1.0)]), 0.35), col, (k * 0.45,) * 3)
    col = _grime(n, col, 0.75, 0.05, '#141414')
    n.team(1.0)
    # froissures : longs plis obliques
    s = n.sep(p)
    fr = n.noise(n.comb(n.m('MULTIPLY', s[0], 20), n.m('MULTIPLY', s[1], 20), n.m('MULTIPLY', s[2], 7)), 1.0, 3, 0.5, 0.8)
    col = n.mix(n.m('MULTIPLY', n.ramp(fr, [(0.40, 1.0), (0.56, 0.0)]), 0.42), col, (k * 0.42,) * 3)
    h = n.m('ADD', n.m('MULTIPLY', w, 0.10), n.m('ADD', n.m('MULTIPLY', d, 0.25), n.m('MULTIPLY', fr, 0.9)))
    return n.done(n.bsdf(col, 0.88, n.bump(h, 0.85, 0.030), spec=0.12, Sheen_Weight=0.2))


@recipe
def m_fabric(arg):
    c = {'': '#d8cbb0', 'white': '#ece6d8', 'red': '#9c3527', 'yellow': '#c99a3a', 'green': '#5d7340', 'brown': '#76552f', 'blue': '#3f587a', 'linen': '#b5a582', 'grey': '#77736b', 'dark': '#3b3129', 'robe': '#6e5236', 'trim': '#a8925f'}[arg]
    n = N('fabric')
    p = n.obj()
    v = n.noise(p, 11, 4, 0.6)
    w = n.noise(p, 200, 2, 0.6)
    col = n.mix(n.m('MULTIPLY', v, 0.55), lin(c), tuple(x * 0.55 for x in lin(c)))
    col = _grime(n, col, 0.7, 0.05, '#1c150e')
    return n.done(n.bsdf(col, 0.9, n.bump(n.m('ADD', n.m('MULTIPLY', w, 0.3), n.m('MULTIPLY', v, 0.7)), 0.4, 0.010), spec=0.12, Sheen_Weight=0.15))


@recipe
def m_tile(arg):
    """tuiles de terre cuite, une teinte par tuile"""
    n = N('tile')
    r = n.rnd()
    p = n.obj()
    c = n.ramp(r, [(0.0, lin('#57301f')), (0.16, lin('#7a412b')), (0.40, lin('#8f4e35')), (0.62, lin('#9c5b3e')), (0.82, lin('#83462f')), (0.94, lin('#ac7a55')), (1.0, lin('#4d3226'))])
    a = n.noise(p, 3.2, 5, 0.62)
    b = n.noise(p, 42, 4, 0.65)
    c = n.mix(n.m('MULTIPLY', n.ramp(a, [(0.5, 0.0), (0.74, 1.0)]), 0.5), c, lin('#4d3528'))
    c = n.mix(n.m('MULTIPLY', n.ramp(b, [(0.52, 0.0), (0.72, 1.0)]), 0.35), c, lin('#c9a27c'))
    moss = n.noise(p, 6.5, 5, 0.7)
    c = n.mix(n.m('MULTIPLY', n.ramp(moss, [(0.60, 0.0), (0.70, 1.0)]), 0.42), c, lin('#6c6b38'))
    c = _grime(n, c, 0.55, 0.05, '#2a1a10')
    return n.done(n.bsdf(c, 0.86, n.bump(b, 0.45, 0.010), spec=0.2))


@recipe
def m_slate(arg):
    n = N('slate')
    r = n.rnd()
    p = n.obj()
    c = n.ramp(r, [(0.0, lin('#3c4147')), (0.3, lin('#525961')), (0.6, lin('#646c76')), (0.85, lin('#4a4f59')), (1.0, lin('#7b8087'))])
    a = n.noise(p, 3.0, 5, 0.62)
    b = n.noise(p, 40, 4, 0.65)
    c = n.mix(n.m('MULTIPLY', n.ramp(a, [(0.5, 0.0), (0.76, 1.0)]), 0.45), c, lin('#343027'))
    moss = n.noise(p, 6.0, 5, 0.7)
    c = n.mix(n.m('MULTIPLY', n.ramp(moss, [(0.60, 0.0), (0.72, 1.0)]), 0.38), c, lin('#6b7043'))
    c = n.mix(n.m('MULTIPLY', n.ramp(b, [(0.55, 0.0), (0.74, 1.0)]), 0.3), c, lin('#9a9a92'))
    c = _grime(n, c, 0.5, 0.05, '#17191c')
    return n.done(n.bsdf(c, 0.62, n.bump(b, 0.4, 0.008), spec=0.4))


@recipe
def m_shingle(arg):
    """bardeaux de bois"""
    n = N('shingle')
    u = n.sep(n.uv())
    r = n.rnd()
    p = n.obj()
    gv = n.comb(n.m('ADD', n.m('MULTIPLY', u[0], 4.0), n.m('MULTIPLY', r, 57.0)), n.m('MULTIPLY', u[1], 60.0), r)
    g = n.noise(gv, 1.0, 4, 0.6, 0.4)
    c = n.ramp(r, [(0.0, lin('#5a4a38')), (0.35, lin('#7b6349')), (0.65, lin('#8f7a60')), (0.85, lin('#6a5038')), (1.0, lin('#a3937b'))])
    c = n.mix(n.m('MULTIPLY', n.ramp(g, [(0.4, 0.0), (0.68, 1.0)]), 0.6), c, lin('#34271a'))
    moss = n.noise(p, 5.5, 5, 0.7)
    c = n.mix(n.m('MULTIPLY', n.ramp(moss, [(0.57, 0.0), (0.70, 1.0)]), 0.45), c, lin('#66683a'))
    c = _grime(n, c, 0.55, 0.05, '#1a130b')
    return n.done(n.bsdf(c, 0.88, n.bump(g, 0.5, 0.008), spec=0.15))


@recipe
def m_thatch(arg):
    n = N('thatch')
    r = n.rnd()
    p = n.obj()
    pal = {'': ('#7f683e', '#a38b57', '#bfa772', '#5d4c30'), 'old': ('#6f6043', '#8b7a54', '#a6956c', '#4d4230'), 'hay': ('#a08242', '#bfa05a', '#d6bb78', '#7c6233')}[arg]
    c = n.ramp(r, [(0.0, lin(pal[3])), (0.3, lin(pal[0])), (0.65, lin(pal[1])), (1.0, lin(pal[2]))])
    a = n.noise(p, 3.5, 5, 0.65)
    c = n.mix(n.m('MULTIPLY', n.ramp(a, [(0.48, 0.0), (0.74, 1.0)]), 0.5), c, lin('#5a4a2a'))
    c = _grime(n, c, 0.55, 0.06, '#2b2010')
    return n.done(n.bsdf(c, 0.9, spec=0.15))


@recipe
def m_metal(arg):
    c, rg = {'': ('#8d9298', 0.38), 'dark': ('#3f4146', 0.55), 'gold': ('#d9a332', 0.3), 'steel': ('#b9bec4', 0.27), 'rust': ('#6d4a36', 0.7), 'mail': ('#7d8288', 0.5), 'bronze': ('#96703c', 0.4)}[arg]
    n = N('metal')
    p = n.obj()
    a = n.noise(p, 26, 4, 0.6)
    col = n.mix(n.m('MULTIPLY', n.ramp(a, [(0.45, 0.0), (0.75, 1.0)]), 0.45), lin(c), tuple(x * 0.45 for x in lin(c)))
    col = _grime(n, col, 0.5, 0.04, '#1a1712')
    h = n.voronoi(p, 150) if arg == 'mail' else a
    return n.done(n.bsdf(col, rg, n.bump(h, 0.6 if arg == 'mail' else 0.15, 0.006), metal=0.85 if arg != 'rust' else 0.4, spec=0.5))


@recipe
def m_flat(arg):
    """couleur simple : flat:#rrggbb"""
    n = N('flat')
    p = n.obj()
    v = n.noise(p, 24, 3, 0.6)
    c = lin(arg)
    col = n.mix(n.m('MULTIPLY', v, 0.5), c, tuple(x * 0.62 for x in c))
    return n.done(n.bsdf(col, 0.85, n.bump(v, 0.2, 0.006), spec=0.15))


@recipe
def m_black(arg):
    n = N('black')
    return n.done(n.bsdf((0.006, 0.005, 0.004), 1.0, spec=0.0))


@recipe
def m_glass(arg):
    n = N('glass')
    p = n.obj()
    v = n.noise(p, 30, 2)
    col = n.mix(v, (0.012, 0.014, 0.018), (0.03, 0.035, 0.045))
    if arg == 'lit':
        e = n.node('ShaderNodeEmission')
        n.set(e.inputs[0], n.mix(n.noise(p, 9, 2), lin('#ffb44a'), lin('#ff8a2a')))
        e.inputs[1].default_value = 1.6
        return n.done(e.outputs[0])
    if arg.startswith('#'):
        col = n.mix(n.voronoi(p, 26, out='Color'), lin(arg), tuple(x * 0.3 for x in lin(arg)))
    return n.done(n.bsdf(col, 0.18, spec=0.5))


def _soft_edge(n, sh):
    """fondu irrégulier vers la transparence, piloté par l'attribut « edge »"""
    e = n.attr('edge', 'Fac')
    al = n.ramp(n.m('ADD', e, n.m('MULTIPLY', n.m('SUBTRACT', n.noise(n.obj(), 7, 5, 0.7), 0.5), 0.9)), [(0.18, 0.0), (0.62, 1.0)])
    t = n.node('ShaderNodeBsdfTransparent')
    mx = n.node('ShaderNodeMixShader')
    n.set(mx.inputs[0], al)
    n.nt.links.new(t.outputs[0], mx.inputs[1])
    n.nt.links.new(sh, mx.inputs[2])
    return mx.outputs[0]


@recipe
def m_dirt(arg):
    """plaque de terre battue irrégulière autour des bâtiments (bord fondu)"""
    n = N('dirt')
    p = n.obj()
    a = n.noise(p, 3.5, 5, 0.6)
    b = n.noise(p, 38, 4, 0.65)
    c = n.mix(a, lin('#6f5a3a'), lin('#957c55'))
    c = n.mix(n.m('MULTIPLY', n.ramp(b, [(0.5, 0.0), (0.72, 1.0)]), 0.5), c, lin('#4d3d27'))
    return n.done(_soft_edge(n, n.bsdf(c, 0.95, n.bump(b, 0.5, 0.012), spec=0.1)))


@recipe
def m_leaf(arg):
    pal = {
        '': ('#4a6426', '#6b8432', '#93a448'), 'shade': ('#2b3d17', '#3b5220', '#4f6c2b'), 'grass': ('#4c6a26', '#6d8a35', '#93a54c'), 'dark': ('#24401d', '#355426', '#4b6a30'),
        'pine': ('#233a22', '#3a562c', '#5f7a40'), 'olive': ('#59652b', '#78823a', '#9da04e'), 'birch': ('#66802f', '#8a9f40', '#b4bc60'), 'oak': ('#3e5521', '#5c742c', '#84913f'),
        'dry': ('#7d7038', '#9c8a48', '#b9a75f'), 'berry': ('#2c4a22', '#41632c', '#5c7d38'), 'wheat': ('#a8853c', '#c6a452', '#dfc57c'), 'wheatg': ('#6f8433', '#8f9a40', '#b3b255'), 'autumn': ('#6b4a24', '#8a6a30', '#a58b45'),
    }[arg]
    n = N('leaf')
    r = n.rnd()
    p = n.obj()
    c = n.ramp(r, [(0.0, lin(pal[0])), (0.55, lin(pal[1])), (1.0, lin(pal[2]))])
    c = n.mix(n.m('MULTIPLY', n.noise(p, 2.2, 3), 0.5), c, lin(pal[0]))
    d = n.node('ShaderNodeBsdfDiffuse')
    n.set(d.inputs[0], c)
    t = n.node('ShaderNodeBsdfTranslucent')
    n.set(t.inputs[0], n.mix(0.5, c, lin(pal[2])))
    mx = n.node('ShaderNodeMixShader')
    mx.inputs[0].default_value = 0.32
    n.nt.links.new(d.outputs[0], mx.inputs[1])
    n.nt.links.new(t.outputs[0], mx.inputs[2])
    return n.done(mx.outputs[0])


@recipe
def m_bark(arg):
    c0, c1 = {'': ('#4f3d2a', '#7a6349'), 'pine': ('#553a26', '#80583c'), 'birch': ('#b5ae9f', '#d3ccbe')}[arg]
    n = N('bark')
    u = n.sep(n.uv())
    p = n.obj()
    if arg == 'birch':
        s = n.sep(p)
        g = n.noise(n.comb(n.m('MULTIPLY', s[0], 9), n.m('MULTIPLY', s[1], 9), n.m('MULTIPLY', s[2], 60)), 1.0, 3, 0.6)
        c = n.mix(n.ramp(g, [(0.60, 0.0), (0.66, 1.0)]), n.mix(n.noise(p, 8), lin(c0), lin(c1)), lin('#2e2822'))
    else:
        s = n.sep(p)
        g = n.noise(n.comb(n.m('MULTIPLY', s[0], 40), n.m('MULTIPLY', s[1], 40), n.m('MULTIPLY', s[2], 7)), 1.0, 5, 0.65, 0.6)
        c = n.mix(n.ramp(g, [(0.32, 0.0), (0.7, 1.0)]), lin(c0), lin(c1))
    c = _grime(n, c, 0.5, 0.08)
    return n.done(n.bsdf(c, 0.92, n.bump(g, 0.7, 0.02), spec=0.12))


@recipe
def m_soil(arg):
    n = N('soil')
    p = n.obj()
    a = n.noise(p, 5, 5, 0.65)
    b = n.noise(p, 46, 4, 0.7)
    c0, c1, c2 = {'': ('#4a341f', '#6d5031', '#8a6a45'), 'wet': ('#38281a', '#523a25', '#6d5036')}[arg]
    c = n.mix(a, lin(c0), lin(c1))
    c = n.mix(n.m('MULTIPLY', n.ramp(b, [(0.5, 0.0), (0.72, 1.0)]), 0.55), c, lin(c2))
    c = _grime(n, c, 0.5, 0.06, '#1f150b')
    h = n.m('ADD', n.m('MULTIPLY', b, 0.6), n.m('MULTIPLY', a, 0.6))
    return n.done(_soft_edge(n, n.bsdf(c, 0.96, n.bump(h, 0.8, 0.03), spec=0.08)))


@recipe
def m_rock(arg):
    pal = {'': ('#74726c', '#96938a', '#4c4a45'), 'ore': ('#5f5445', '#7d705d', '#3a3228'), 'brown': ('#857660', '#a89a82', '#574b3a'), 'pale': ('#87847a', '#a8a499', '#5a574f')}[arg]
    n = N('rock')
    p = n.obj()
    r = n.rnd()
    off = n.vm('ADD', p, n.comb(n.m('MULTIPLY', r, 37.0), n.m('MULTIPLY', r, 91.0), 0.0))
    a = n.noise(off, 5, 6, 0.65)
    b = n.noise(off, 34, 4, 0.65)
    c = n.mix(n.ramp(a, [(0.3, 0.0), (0.7, 1.0)]), lin(pal[0]), lin(pal[1]))
    c = n.mix(n.m('MULTIPLY', n.ramp(b, [(0.5, 0.0), (0.7, 1.0)]), 0.5), c, lin(pal[2]))
    moss = n.noise(p, 6.5, 5, 0.7)
    z = n.sep(n.normal())[2]
    c = n.mix(n.m('MULTIPLY', n.m('MULTIPLY', n.ramp(moss, [(0.54, 0.0), (0.66, 1.0)]), n.ramp(z, [(0.35, 0.0), (0.9, 1.0)])), 0.45), c, lin('#6c7440'))
    c = _grime(n, c, 0.6, 0.10, '#262019')
    h = n.m('ADD', n.m('MULTIPLY', a, 0.8), n.m('MULTIPLY', b, 0.35))
    return n.done(n.bsdf(c, 0.86, n.bump(h, 0.75, 0.035), spec=0.25))


@recipe
def m_berry(arg):
    n = N('berry')
    c = n.ramp(n.rnd(), [(0.0, lin('#8e1226')), (0.6, lin('#c4213a')), (1.0, lin('#d8465a'))])
    return n.done(n.bsdf(c, 0.25, None, spec=0.6))


@recipe
def m_plain(arg):
    """couleur unie mate, légèrement nuancée"""
    n = N('plain')
    c = n.mix(n.m('MULTIPLY', n.noise(n.obj(), 30, 3), 0.35), lin(arg), lin('#4a4032'))
    return n.done(n.bsdf(c, 0.75, None, spec=0.2))


@recipe
def m_gold(arg):
    n = N('gold')
    p = n.obj()
    a = n.noise(p, 22, 4, 0.6)
    c = n.mix(a, lin('#f7c93a'), lin('#c98d1a'))
    return n.done(n.bsdf(c, 0.30, n.bump(a, 0.5, 0.012), metal=0.55, spec=0.8))


@recipe
def m_fire(arg):
    n = N('fire')
    p = n.obj()
    e = n.node('ShaderNodeEmission')
    n.set(e.inputs[0], n.ramp(n.noise(p, 12, 3), [(0.3, lin('#c83a0a')), (0.5, lin('#ff8a1e')), (0.7, lin('#ffd45a'))]))
    e.inputs[1].default_value = 5.0
    return n.done(e.outputs[0])


# ---------------------------------------------------------------- géométrie
def rotz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def roty(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])


def rotx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1.0, 0, 0], [0, c, -s], [0, s, c]])


def basis(z, x=None):
    """matrice dont la 3e colonne est z ; x approché"""
    z = np.asarray(z, float)
    z = z / np.linalg.norm(z)
    if x is None:
        x = np.array([1.0, 0, 0]) if abs(z[0]) < 0.9 else np.array([0, 1.0, 0])
    x = np.asarray(x, float)
    x = x - z * np.dot(x, z)
    if np.linalg.norm(x) < 1e-6:
        x = np.array([0, 1.0, 0]) - z * z[1]
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    return np.stack([x, y, z], 1)


class Mesh:
    """Accumulateur de morceaux ; un seul objet Blender à la fin."""

    def __init__(self, rng=None):
        self.v, self.f, self.mi, self.rn, self.uv, self.sm, self.ed = [], [], [], [], [], [], []
        self.n = 0
        self.mats = []
        self.st = [(np.eye(3), np.zeros(3))]
        self.rng = rng or random.Random(5)

    # repère local
    def push(self, t=(0, 0, 0), R=None, s=1.0):
        R0, t0 = self.st[-1]
        R1 = (np.eye(3) if R is None else np.asarray(R, float)) * s
        self.st.append((R0 @ R1, R0 @ np.asarray(t, float) + t0))
        return self

    def pop(self):
        self.st.pop()

    def m(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def add(self, v, faces, mt, rnd=None, uv=None, smooth=False, edge=None):
        R, t = self.st[-1]
        v = np.asarray(v, float) @ R.T + t
        self.v.append(v)
        mi = self.m(mt)
        r = self.rng.random() if rnd is None else rnd
        flip = np.linalg.det(R) < 0
        for k, fc in enumerate(faces):
            u = uv[k] if uv is not None else [(0.0, 0.0)] * len(fc)
            if flip:
                fc = fc[::-1]
                u = u[::-1]
            self.f.append(tuple(i + self.n for i in fc))
            self.mi.append(mi)
            self.rn.append(r)
            self.uv.extend(u)
            self.sm.append(smooth)
        self.ed.extend([1.0] * len(v) if edge is None else edge)
        self.n += len(v)

    def quads(self, V, mt, rnd):
        """ajout rapide de n quadrilatères indépendants : V (n,4,3), rnd (n,)"""
        R, t = self.st[-1]
        V = np.asarray(V, float)
        k = len(V)
        if not k:
            return
        self.v.append(V.reshape(-1, 3) @ R.T + t)
        i = (np.arange(k * 4) + self.n).reshape(k, 4)
        self.f.extend(map(tuple, i.tolist()))
        self.mi.extend([self.m(mt)] * k)
        self.rn.extend(np.clip(rnd, 0, 1).tolist())
        self.uv.extend([(0.0, 0.0)] * (k * 4))
        self.sm.extend([False] * k)
        self.ed.extend([1.0] * (k * 4))
        self.n += k * 4

    # ---- primitives
    BF = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]

    def box(self, c, size, mt, R=None, rnd=None, jit=0.0, taper=0.0, tx=None, ty=None):
        """boîte centrée en c ; taper rétrécit le haut"""
        sx, sy, sz = [k / 2 for k in size]
        kx = 1 - (taper if tx is None else tx)
        ky = 1 - (taper if ty is None else ty)
        v = np.array([(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
                      (-sx * kx, -sy * ky, sz), (sx * kx, -sy * ky, sz), (sx * kx, sy * ky, sz), (-sx * kx, sy * ky, sz)], float)
        if jit:
            v = v + np.array([[self.rng.uniform(-jit, jit) for _ in range(3)] for _ in range(8)])
        L = int(np.argmax(size))
        uvs = []
        o = self.rng.random() * 7
        for fc in self.BF:
            pts = v[list(fc)]
            ex = pts.max(0) - pts.min(0)
            ax = [0, 1, 2]
            flat = int(np.argmin(ex))
            ax.remove(flat)
            if L in ax:
                a, b = L, [q for q in ax if q != L][0]
            else:
                a, b = ax
            uvs.append([(p[a] + o, p[b] + o) for p in pts])
        if R is not None:
            v = v @ np.asarray(R).T
        self.add(v + np.asarray(c, float), self.BF, mt, rnd, uvs)

    def bx(self, x0, y0, z0, x1, y1, z1, mt, **k):
        self.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mt, **k)

    def beam(self, a, b, w, h, mt, up=(0, 0, 1), rnd=None, jit=0.0, ext=0.0):
        """poutre de a à b, section w (horizontale) x h (selon up)"""
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = b - a
        L = np.linalg.norm(d)
        x = d / L
        z = np.asarray(up, float)
        z = z - x * np.dot(x, z)
        if np.linalg.norm(z) < 1e-6:
            z = np.array([1.0, 0, 0]) - x * x[0]
        z /= np.linalg.norm(z)
        y = np.cross(z, x)
        self.box((a + b) / 2, (L + ext * 2, w, h), mt, R=np.stack([x, y, z], 1), rnd=rnd, jit=jit)

    def tube(self, pts, rad, mt, n=8, rnd=None, cap=True, smooth=True, squash=None, up=None):
        """tube le long de pts, rayon par point ; squash = (kx, ky)"""
        pts = [np.asarray(p, float) for p in pts]
        if not hasattr(rad, '__len__'):
            rad = [rad] * len(pts)
        V, UV = [], []
        x = None
        L = 0
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            M = basis(d, x if x is not None else up)
            x = M[:, 0]
            if i:
                L += np.linalg.norm(p - pts[i - 1])
            kx, ky = squash if squash else (1, 1)
            for k in range(n):
                a = 2 * math.pi * k / n
                V.append(p + (M[:, 0] * math.cos(a) * kx + M[:, 1] * math.sin(a) * ky) * rad[i])
                UV.append((L, k / n * 2 * math.pi * rad[0]))
        F, U = [], []
        for i in range(len(pts) - 1):
            for k in range(n):
                k2 = (k + 1) % n
                q = (i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k)
                F.append(q)
                U.append([UV[j] for j in q])
        if cap:
            F.append(tuple(range(n))[::-1])
            U.append([(0, 0)] * n)
            F.append(tuple((len(pts) - 1) * n + k for k in range(n)))
            U.append([(0, 0)] * n)
        self.add(V, F, mt, rnd, U, smooth)

    def cyl(self, a, b, r0, r1, mt, n=12, rnd=None, smooth=True, cap=True):
        self.tube([a, b], [r0, r1], mt, n, rnd, cap, smooth)

    def ball(self, c, r, mt, n=12, m=8, rnd=None, R=None, noise=0.0, smooth=True, seed=None):
        """ellipsoïde ; r = (rx, ry, rz) ou nombre ; noise = bosses"""
        if not hasattr(r, '__len__'):
            r = (r, r, r)
        V = [(0, 0, 1.0)]
        for i in range(1, m):
            t = math.pi * i / m
            for k in range(n):
                a = 2 * math.pi * (k + (i % 2) * 0.5) / n
                V.append((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
        V.append((0, 0, -1.0))
        V = np.array(V)
        if noise:
            rg = np.random.RandomState(seed if seed is not None else self.rng.randrange(1 << 30))
            f = np.ones(len(V))
            for _ in range(7):
                d = rg.normal(size=3)
                d /= np.linalg.norm(d)
                f += noise * rg.uniform(-1, 1) * np.maximum(0, V @ d) ** rg.uniform(1, 5)
            V = V * f[:, None]
        V = V * np.asarray(r, float)
        F = []
        for k in range(n):
            F.append((0, 1 + k, 1 + (k + 1) % n))
        for i in range(m - 2):
            o0, o1 = 1 + i * n, 1 + (i + 1) * n
            for k in range(n):
                k2 = (k + 1) % n
                if i % 2 == 0:
                    F.append((o0 + k, o1 + k, o0 + k2))
                    F.append((o0 + k2, o1 + k, o1 + k2))
                else:
                    F.append((o0 + k, o1 + k, o1 + k2))
                    F.append((o0 + k, o1 + k2, o0 + k2))
        o = 1 + (m - 2) * n
        for k in range(n):
            F.append((o + k, len(V) - 1, o + (k + 1) % n))
        if R is not None:
            V = V @ np.asarray(R).T
        self.add(V + np.asarray(c, float), F, mt, rnd, None, smooth)

    def rock(self, c, r, mt='rock', n=14, m=9, cuts=11, R=None, seed=None, rnd=None):
        """rocher : sphère bosselée puis taillée par des plans (arêtes franches)"""
        if not hasattr(r, '__len__'):
            r = (r, r, r)
        rg = np.random.RandomState(seed if seed is not None else self.rng.randrange(1 << 30))
        V = [(0, 0, 1.0)]
        for i in range(1, m):
            t = math.pi * i / m
            for k in range(n):
                a = 2 * math.pi * (k + (i % 2) * 0.5) / n
                V.append((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
        V.append((0, 0, -1.0))
        V = np.array(V) * 1.12
        for _ in range(cuts):
            d = rg.normal(size=3)
            d /= np.linalg.norm(d)
            o = V @ d - rg.uniform(.52, .88)
            V -= d[None, :] * np.maximum(o, 0)[:, None]
        V *= 1 + rg.uniform(-.035, .035, size=(len(V), 1))
        F = []
        for k in range(n):
            F.append((0, 1 + k, 1 + (k + 1) % n))
        for i in range(m - 2):
            o0, o1 = 1 + i * n, 1 + (i + 1) * n
            for k in range(n):
                k2 = (k + 1) % n
                if i % 2 == 0:
                    F += [(o0 + k, o1 + k, o0 + k2), (o0 + k2, o1 + k, o1 + k2)]
                else:
                    F += [(o0 + k, o1 + k, o1 + k2), (o0 + k, o1 + k2, o0 + k2)]
        o = 1 + (m - 2) * n
        for k in range(n):
            F.append((o + k, len(V) - 1, o + (k + 1) % n))
        V = V * np.asarray(r, float)
        if R is None:
            R = rotz(rg.uniform(0, 6.28)) @ rotx(rg.uniform(-.35, .35))
        V = V @ np.asarray(R).T
        self.add(V + np.asarray(c, float), F, mt, rnd, None, False)

    def poly(self, pts, mt, rnd=None, uv=None, edge=None):
        self.add(pts, [tuple(range(len(pts)))], mt, rnd, [uv] if uv else None, False, edge)

    def grid(self, fn, nu, nv, mt, rnd=None, smooth=True, edge=None):
        """surface paramétrée fn(u, v) -> point, u,v dans 0..1"""
        V, E = [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                V.append(fn(i / nu, j / nv))
                E.append(edge(i / nu, j / nv) if edge else 1.0)
        F, U = [], []
        for j in range(nv):
            for i in range(nu):
                a = j * (nu + 1) + i
                F.append((a, a + 1, a + nu + 2, a + nu + 1))
                U.append([(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)])
        self.add(V, F, mt, rnd, U, smooth, E)

    def verts(self):
        return np.concatenate(self.v) if self.v else np.zeros((0, 3))

    def build(self, name='obj', bevel=0.0, seg=1, angle=35, subsurf=0):
        me = bpy.data.meshes.new(name)
        V = self.verts()
        lt = np.array([len(f) for f in self.f], dtype=np.int32)
        li = np.fromiter((i for f in self.f for i in f), dtype=np.int32, count=int(lt.sum()))
        me.vertices.add(len(V))
        me.vertices.foreach_set('co', V.astype(np.float32).ravel())
        me.loops.add(len(li))
        me.loops.foreach_set('vertex_index', li)
        me.polygons.add(len(lt))
        me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(lt)[:-1]]).astype(np.int32))
        for k in self.mats:
            me.materials.append(mat(k))
        me.update(calc_edges=True)
        me.polygons.foreach_set('material_index', np.array(self.mi, dtype=np.int32))
        me.polygons.foreach_set('use_smooth', np.array(self.sm, dtype=bool))
        at = me.attributes.new('rnd', 'FLOAT', 'FACE')
        at.data.foreach_set('value', np.array(self.rn, dtype=np.float32))
        at = me.attributes.new('edge', 'FLOAT', 'POINT')
        at.data.foreach_set('value', np.array(self.ed, dtype=np.float32))
        ul = me.uv_layers.new(name='uv')
        ul.data.foreach_set('uv', np.array(self.uv, dtype=np.float32).ravel())
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if bevel:
            b = ob.modifiers.new('bevel', 'BEVEL')
            b.width = bevel
            b.segments = seg
            b.limit_method = 'ANGLE'
            b.angle_limit = math.radians(angle)
        if subsurf:
            b = ob.modifiers.new('sub', 'SUBSURF')
            b.levels = b.render_levels = subsurf
        return ob


def instance(ob, t=(0, 0, 0), rz=0.0):
    """copie légère (même géométrie) déplacée et tournée"""
    o = bpy.data.objects.new(ob.name + '.i', ob.data)
    o.location = t
    o.rotation_euler = (0, 0, rz)
    bpy.context.scene.collection.objects.link(o)
    return o


def bounds(V):
    """emprise à l'écran (px, échelle 1) : objet seul, puis objet et son ombre : (x0, y0, x1, y1)"""
    s = np.array(sun_vec())
    def pj(P):
        X, Y = (P[:, 0] + P[:, 1]) * 32, (P[:, 0] - P[:, 1]) * 16 - P[:, 2] * HZ
        return X.min(), Y.min(), X.max(), Y.max()
    z = np.maximum(V[:, 2:3], 0)
    G = V - s[None, :] * (z / s[2])
    a, b = pj(V), pj(G)
    return a, (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


# ---------------------------------------------------------------- pièces d'architecture
# Une paroi est décrite par un repère (o, ux, n) : origine au sol, direction horizontale, normale vers l'extérieur.
def wall_frame(side, h0, h1=None):
    """side: 'L' = face avant gauche (y du jeu = +h), 'R' = face avant droite (x = +h), 'B' et 'K' = faces arrière.
    Repère : u = le long du mur (coordonnée du jeu), w = vers l'extérieur."""
    if side == 'L':
        return np.array([0, -h0, 0.0]), np.array([1.0, 0, 0]), np.array([0, -1.0, 0])
    if side == 'R':
        return np.array([h0, 0, 0.0]), np.array([0, -1.0, 0]), np.array([1.0, 0, 0])
    if side == 'K':  # y du jeu = -h0
        return np.array([0, h0, 0.0]), np.array([1.0, 0, 0]), np.array([0, 1.0, 0])
    return np.array([-h0, 0, 0.0]), np.array([0, -1.0, 0]), np.array([-1.0, 0, 0])


class Wall:
    """accès (u, z, w) à une face de mur"""

    def __init__(self, m, side, h):
        self.m = m
        self.o, self.u, self.w = wall_frame(side, h)

    def p(self, u, z, w=0.0):
        return self.o + self.u * u + self.w * w + np.array([0, 0, z])

    def box(self, u0, u1, z0, z1, w0, w1, mt, **k):
        c = self.p((u0 + u1) / 2, (z0 + z1) / 2, (w0 + w1) / 2)
        R = np.stack([self.u, self.w, np.array([0, 0, 1.0])], 1)
        self.m.box(c, (abs(u1 - u0), abs(w1 - w0), abs(z1 - z0)), mt, R=R, **k)

    def beam(self, u0, z0, u1, z1, t, d, mt, w=0.0, **k):
        """poutre dans le plan du mur, largeur t, dépassant de d"""
        self.m.beam(self.p(u0, z0, w), self.p(u1, z1, w), t, d * 2, mt, up=self.w, **k)

    def stones(self, u0, u1, z0, z1, row=0.11, mt='stone', holes=(), depth=0.03, rng=None, jit=0.006, w=0.0, lmin=1.1, lmax=2.3, gap=0.010):
        """appareil de pierres taillées, une boîte par pierre ; holes = [(u0,u1,z0,z1)]"""
        rng = rng or self.m.rng
        z = z0
        while z < z1 - 1e-4:
            h = min(row * rng.uniform(0.82, 1.18), z1 - z)
            if z1 - (z + h) < row * 0.4:
                h = z1 - z
            u = u0
            while u < u1 - 1e-4:
                l = row * rng.uniform(lmin, lmax)
                e = min(u + l, u1)
                if u1 - e < row * 0.6:
                    e = u1
                segs = [(u, e)]
                for (a, b, c, d) in holes:
                    if z + h * 0.5 > c and z + h * 0.5 < d:
                        ns = []
                        for (p, q) in segs:
                            if q <= a or p >= b:
                                ns.append((p, q))
                            else:
                                if a - p > 0.02:
                                    ns.append((p, a))
                                if q - b > 0.02:
                                    ns.append((b, q))
                        segs = ns
                for (p, q) in segs:
                    d = depth * rng.uniform(0.55, 1.25)
                    self.box(p + gap / 2, q - gap / 2, z + gap / 2, z + h - gap / 2, w - 0.03, w + d, mt, jit=jit)
                u = e
            z += h


def stone_block(m, x0, y0, x1, y1, z0, z1, row=0.11, mt='stone', holesL=(), holesR=(), depth=0.028, all_sides=False, core='mortar'):
    """volume en pierre (coordonnées du jeu) : coeur en mortier + pierres sur les faces visibles"""
    m.bx(x0, -y1, z0, x1, -y0, z1 - 0.002, core)
    for side, hh in (('L', y1), ('R', x1)) + ((('K', -y0), ('B', -x0)) if all_sides else ()):
        W = Wall(m, side, hh)
        if side in 'LK':
            W.stones(x0, x1, z0, z1, row, mt, holesL if side == 'L' else (), depth)
        else:
            W.stones(y0, y1, z0, z1, row, mt, holesR if side == 'R' else (), depth)


def quoins(m, x, y, z0, z1, mt='stone:light', row=0.13, s=0.11, d=0.035, sx=1, sy=1):
    """chaînage d'angle (coin du jeu x,y ; sx,sy = sens vers l'extérieur)"""
    z = z0
    i = 0
    while z < z1 - 0.02:
        h = min(row, z1 - z)
        a, b = (s * 1.5, s) if i % 2 else (s, s * 1.5)
        cx = x + sx * d - sx * a / 2
        cy = y + sy * d - sy * b / 2
        m.box((cx, -cy, z + h / 2), (a, b, h - 0.012), mt, jit=0.004)
        z += h
        i += 1


def tile_roof(m, a, b, c, d, mt='tile', row=0.075, wid=0.085, thick=0.014, over=1.75, jit=0.5, rounded=False, sag=0.0, skip=None, lift=0.0):
    """couvre le quadrilatère (a,b = bas gauche/droite, d,c = haut gauche/droite) de tuiles posées une à une.
    a->b = largeur en bas ; d->c = largeur en haut (toits en croupe : plus étroit)."""
    a, b, c, d = [np.asarray(p, float) for p in (a, b, c, d)]
    rng = m.rng
    mid0, mid1 = (a + b) / 2, (d + c) / 2
    S = np.linalg.norm(mid1 - mid0)
    up = (mid1 - mid0) / S
    wx = b - a
    wx /= np.linalg.norm(wx)
    nrm = np.cross(wx, up)
    nrm /= np.linalg.norm(nrm)
    if nrm[2] < 0:
        nrm = -nrm
    R0 = np.stack([wx, up, nrm], 1)
    rows = max(2, int(round(S / row)))
    rs = S / rows
    tilt = math.atan2(thick * 1.1, rs)
    for i in range(rows):
        t0 = i / rows
        L0 = a + (d - a) * t0
        L1 = b + (c - b) * t0
        W = np.linalg.norm(L1 - L0)
        if W < wid * 0.3:
            continue
        n = max(1, int(round(W / wid)))
        ws = W / n
        off = 0.5 if i % 2 else 0.0
        for k in range(-1 if off else 0, n):
            u0, u1 = (k + off) * ws, (k + 1 + off) * ws
            u0, u1 = max(0, u0), min(W, u1)
            if u1 - u0 < ws * 0.25:
                continue
            uc = (u0 + u1) / 2
            base = L0 + wx * uc
            ln = rs * over
            if i == rows - 1:
                ln = rs * 1.05
            sg = -sag * math.sin(math.pi * uc / max(W, 1e-6)) * (0.35 + 0.65 * t0)
            cpt = base + up * (ln / 2 - rs * 0.12) + nrm * (thick * 0.9 + lift) + np.array([0, 0, sg])
            if skip and skip(cpt):
                continue
            Rj = R0 @ rotx(-tilt + rng.uniform(-.02, .02) * jit) @ rotz(rng.uniform(-.045, .045) * jit) @ roty(rng.uniform(-.05, .05) * jit)
            m.box(cpt + nrm * rng.uniform(-.0015, .003) * jit, ((u1 - u0) * 0.965, ln, thick * rng.uniform(0.85, 1.25)), mt, R=Rj, jit=0.0018)


def ridge_tiles(m, a, b, r=0.045, mt='tile', step=0.10, n=7):
    """faîtière en demi-tuiles rondes"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    k = max(1, int(round(L / step)))
    d = (b - a) / L
    M = basis(d, (0, 0, 1))  # x = haut
    for i in range(k):
        p0 = a + d * (L * i / k - 0.012)
        p1 = a + d * (L * (i + 1) / k + 0.010)
        rr = [r * 1.10, r * 0.94]
        V, F = [], []
        for j, p in enumerate((p0, p1)):
            for q in range(n):
                an = math.pi * (q / (n - 1) - 0.5) * 1.15
                V.append(p + (M[:, 0] * math.cos(an) + M[:, 1] * math.sin(an)) * rr[j] - np.array([0, 0, r * 0.35]))
        for q in range(n - 1):
            F.append((q, q + 1, n + q + 1, n + q))
        F.append(tuple(range(n))[::-1])
        F.append(tuple(range(n, 2 * n)))
        m.add(V, F, mt, None, None, False)


def gable_roof(m, x0, y0, x1, y1, z, rise, axis='x', mt='tile', row=0.075, wid=0.085, over=0.10, eave=0.08, thick=0.014, sag=0.012, barge='wood:beam', ridge=True, under='wood:dark', hip=0.0, ridge_mt=None):
    """toit à deux pans (coordonnées du jeu). axis = direction du faîte. over = débord aux pignons, eave = débord aux gouttières."""
    if axis == 'y':
        # on tourne le repère : le faîte suit y du jeu
        m.push((0, 0, 0), np.array([[0, -1.0, 0], [1.0, 0, 0], [0, 0, 1.0]]))
        # (X,Y) local -> (-Y, X) monde ; x_jeu = -Yl, y_jeu = -Xl
        gable_roof(m, -y1, x0, -y0, x1, z, rise, 'x', mt, row, wid, over, eave, thick, sag, barge, ridge, under, hip, ridge_mt)
        m.pop()
        return
    ym = (y0 + y1) / 2
    hw = (y1 - y0) / 2
    k = rise / hw
    ex = eave
    zb = z - k * ex
    X0, X1 = x0 - over, x1 + over
    xr0, xr1 = X0 + hip, X1 - hip
    top = z + rise
    # sous-face (planches) puis tuiles
    for sgn in (1, -1):
        yb = ym + sgn * (hw + ex)
        A = (X0, -yb, zb) if sgn > 0 else (X1, -yb, zb)
        B = (X1, -yb, zb) if sgn > 0 else (X0, -yb, zb)
        C = (xr1, -ym, top) if sgn > 0 else (xr0, -ym, top)
        D = (xr0, -ym, top) if sgn > 0 else (xr1, -ym, top)
        nn = np.cross(np.subtract(B, A), np.subtract(D, A))
        nn /= np.linalg.norm(nn)
        th = 0.022
        A1, B1, C1, D1 = [np.asarray(q) - nn * th for q in (A, B, C, D)]
        m.add([A, B, C, D, A1, B1, C1, D1], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], under)
        tile_roof(m, A, B, C, D, mt, row, wid, thick, sag=sag)
    if hip:
        for xe, xr, s2 in ((X1, xr1, 1), (X0, xr0, -1)):
            A = (xe, -(ym + hw + ex), zb) if s2 > 0 else (xe, -(ym - hw - ex), zb)
            B = (xe, -(ym - hw - ex), zb) if s2 > 0 else (xe, -(ym + hw + ex), zb)
            C = D = (xr, -ym, top)
            tile_roof(m, A, B, C, D, mt, row, wid, thick)
            for q in (A, B):
                ridge_tiles(m, q, C, 0.032, ridge_mt or mt, 0.085)
    elif barge:
        for xe in (X0, X1):
            for sgn in (1, -1):
                yb = ym + sgn * (hw + ex + 0.012)
                m.beam((xe, -yb, zb - 0.02), (xe, -ym, top + 0.012), 0.032, 0.062, barge)
    if ridge:
        ridge_tiles(m, (xr0, -ym, top + 0.012), (xr1, -ym, top + 0.012), 0.043, ridge_mt or mt)


def pyramid_roof(m, x0, y0, x1, y1, z, rise, mt='slate', row=0.07, wid=0.08, top=0.0, ridge_mt=None, thick=0.012, under='wood:dark'):
    """toit en pavillon (4 pans) ; top = demi-largeur du plateau au sommet"""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    lo = [(x0, -y1, z), (x1, -y1, z), (x1, -y0, z), (x0, -y0, z)]
    hi = [(cx - top, -(cy + top), z + rise), (cx + top, -(cy + top), z + rise), (cx + top, -(cy - top), z + rise), (cx - top, -(cy - top), z + rise)]
    m.add(lo + hi, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0)] + ([(4, 5, 6, 7)] if top else []), under)
    for i in range(4):
        j = (i + 1) % 4
        tile_roof(m, lo[i], lo[j], hi[j], hi[i], mt, row, wid, thick)
    for i in range(4):
        ridge_tiles(m, np.array(lo[i]) + (0, 0, 0.012), np.array(hi[i]) + (0, 0, 0.012), 0.030, ridge_mt or mt, 0.09)


def thatch_slope(m, a, b, c, d, mt='thatch', layers=7, thick=0.075, density=190, length=0.24):
    """chaume : couches de brins couchés le long de la pente"""
    a, b, c, d = [np.asarray(p, float) for p in (a, b, c, d)]
    rng = m.rng
    mid0, mid1 = (a + b) / 2, (d + c) / 2
    S = np.linalg.norm(mid1 - mid0)
    up = (mid1 - mid0) / S
    wx = (b - a) / np.linalg.norm(b - a)
    nrm = np.cross(wx, up)
    nrm /= np.linalg.norm(nrm)
    if nrm[2] < 0:
        nrm = -nrm
    # corps
    e = nrm * thick
    A, B, C, D = a + e, b + e, c + e * 0.9, d + e * 0.9
    m.add([a, b, c, d, A, B, C, D], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt, 0.25)
    for i in range(layers):
        t = i / layers
        L0, L1 = A + (D - A) * t, B + (C - B) * t
        W = np.linalg.norm(L1 - L0)
        n = int(W * density)
        for k in range(n):
            u = (k + rng.uniform(-.8, 1.8)) / max(n, 1) * W
            u = min(max(u, 0.0), W)
            ln = length * rng.uniform(0.75, 1.25)
            o = L0 + wx * u - up * rng.uniform(0.0, 0.05) + nrm * rng.uniform(0.004, 0.020)
            dirv = up + wx * rng.uniform(-.07, .07) + nrm * (-0.06 + rng.uniform(-.03, .03))
            dirv /= np.linalg.norm(dirv)
            e1 = o + dirv * ln
            if t + ln / S > 1.05:
                e1 = o + dirv * max(0.05, S * (1.03 - t))
            wd = rng.uniform(0.0045, 0.0090)
            m.beam(o, e1, wd, wd * 0.8, mt, up=nrm)


def flagpole(m, x, y, z0, z1, r=0.013, mt='wood:grey', knob=True):
    m.cyl((x, -y, z0), (x, -y, z1), r, r * 0.75, mt, 8)
    if knob:
        m.ball((x, -y, z1 + r * 1.2), r * 1.9, 'metal:gold', 8, 6)


def flag(m, x, y, ztop, w=0.42, h=0.26, mt='cloth', phase=0.0, ang=None):
    """drapeau flottant vers la droite de l'écran"""
    d = np.array([math.cos(ang), math.sin(ang), 0]) if ang is not None else np.array([.80, .60, 0])
    s = np.array([-d[1], d[0], 0])

    def f(u, v):
        wv = math.sin(u * 7.5 + phase) * 0.055 * u ** 0.7 * (w / 0.42)
        dr = -0.10 * u * u * (w / 0.42) + math.sin(u * 7.5 + phase + 1) * 0.012
        return np.array([x, -y, ztop]) + d * (u * w * 0.97) + s * wv + np.array([0, 0, dr - h * v * (1 - 0.10 * u)])
    m.grid(f, 14, 6, mt)


def banner(m, W, u, z1, w=0.16, h=0.40, mt='cloth', off=0.05, tail=True):
    """bannière pendue à un mur (W = Wall)"""
    W.m.cyl(W.p(u - w * 0.62, z1, off), W.p(u + w * 0.62, z1, off), 0.010, 0.010, 'wood:beam', 6)

    def f(a, v):
        tl = 0.0
        if tail:
            tl = (abs(a - 0.5) * 2) * 0.16 * h * max(0, v - 0.0)
        wv = math.sin(a * 9 + v * 2) * 0.007 * (0.3 + v)
        return W.p(u + (a - 0.5) * w * (1 - 0.05 * v), z1 - v * h * (1 - (0.16 if tail else 0)) - (tl if v > 0.99 else tl * v * v), off + wv + 0.012 * v)
    m.grid(f, 8, 8, mt)


def door(m, W, u0, u1, z0, z1, arch=False, mt='wood:red', frame='wood:beam', depth=0.05, iron=True):
    """porte en planches avec encadrement"""
    w = u1 - u0
    n = max(3, int(round(w / 0.055)))
    um = (u0 + u1) / 2
    W.box(u0 - 0.01, u1 + 0.01, z0, z1, -0.06, 0.004, 'black')
    for i in range(n):
        a, b = u0 + w * i / n, u0 + w * (i + 1) / n
        zt = z1
        if arch:
            c = ((a + b) / 2 - um) / (w / 2)
            zt = z1 - w * 0.5 + math.sqrt(max(0, 1 - c * c)) * w * 0.5
        W.box(a + 0.003, b - 0.003, z0, zt - 0.004, 0.0, 0.016, mt, jit=0.002)
    if iron:
        for z in (z0 + (z1 - z0) * 0.24, z0 + (z1 - z0) * 0.68):
            W.box(u0 + 0.01, u1 - 0.03, z - 0.009, z + 0.009, 0.014, 0.024, 'metal:dark')
        m.ball(W.p(u1 - w * 0.18, z0 + (z1 - z0) * 0.46, 0.028), 0.012, 'metal:dark', 8, 5)
    if frame:
        t = 0.040
        if arch:
            r = w / 2 + t / 2
            z_s = z1 - w * 0.5
            for s in (u0 - t / 2, u1 + t / 2):
                W.box(s - t / 2, s + t / 2, z0, z_s, 0, depth, frame, jit=0.003)
            k = 9
            for i in range(k):
                a0, a1 = math.pi * i / k, math.pi * (i + 1) / k
                p0 = W.p(um - math.cos(a0) * r, z_s + math.sin(a0) * r, depth / 2 - 0.005)
                p1 = W.p(um - math.cos(a1) * r, z_s + math.sin(a1) * r, depth / 2 - 0.005)
                m.beam(p0, p1, t * 1.15, depth, frame, up=W.w, ext=0.001)
        else:
            W.box(u0 - t, u0, z0, z1 + t, 0, depth, frame, jit=0.003)
            W.box(u1, u1 + t, z0, z1 + t, 0, depth, frame, jit=0.003)
            W.box(u0 - t * 1.3, u1 + t * 1.3, z1, z1 + t, 0, depth * 1.15, frame, jit=0.003)


def window(m, W, u0, u1, z0, z1, shutters=None, glass='glass', frame='wood:beam', sill='wood:beam', mull=True, arch=False, depth=0.035, open_ang=0.12):
    w, h = u1 - u0, z1 - z0
    W.box(u0, u1, z0, z1, -0.05, 0.004, glass)
    t = 0.024
    if arch:
        um = (u0 + u1) / 2
        m.cyl(W.p(um, z1, -0.05), W.p(um, z1, 0.004), w / 2, w / 2, glass, 14)
        r = w / 2 + t / 2
        k = 8
        for i in range(k):
            a0, a1 = math.pi * i / k, math.pi * (i + 1) / k
            m.beam(W.p(um - math.cos(a0) * r, z1 + math.sin(a0) * r, depth / 2), W.p(um - math.cos(a1) * r, z1 + math.sin(a1) * r, depth / 2), t * 1.3, depth, frame, up=W.w)
    else:
        W.box(u0 - t, u1 + t, z1, z1 + t, 0, depth, frame)
    W.box(u0 - t, u0, z0, z1, 0, depth, frame)
    W.box(u1, u1 + t, z0, z1, 0, depth, frame)
    W.box(u0 - t * 1.4, u1 + t * 1.4, z0 - t, z0, 0, depth * 1.5, sill)
    if mull:
        W.box((u0 + u1) / 2 - 0.006, (u0 + u1) / 2 + 0.006, z0, z1, 0.0, 0.014, frame)
        W.box(u0, u1, (z0 + z1) / 2 - 0.006, (z0 + z1) / 2 + 0.006, 0.0, 0.014, frame)
    if shutters:
        sw = w * 0.56
        for s, uu in ((-1, u0 - t), (1, u1 + t)):
            for i in range(3):
                a = uu + s * sw * i / 3
                b = uu + s * sw * (i + 1) / 3
                W.box(min(a, b) + 0.002, max(a, b) - 0.002, z0 - 0.008, z1 + 0.008, 0.012 + abs(i) * 0.004, 0.030 + abs(i) * 0.004, shutters)
            for zz in (z0 + h * 0.2, z0 + h * 0.8):
                W.box(min(uu, uu + s * sw) + 0.004, max(uu, uu + s * sw) - 0.004, zz - 0.011, zz + 0.011, 0.030, 0.043, shutters)


def barrel(m, x, y, r=0.075, h=0.19, z=0.0, mt='wood:light', tilt=None):
    k = 14
    m.push((x, -y, z), tilt)
    for i in range(k):
        a0, a1 = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k - 0.02
        V = []
        for t in (0, .25, .5, .75, 1):
            rr = r * (0.82 + 0.18 * math.sin(math.pi * t))
            for a in (a0, a1):
                V.append((math.cos(a) * rr, math.sin(a) * rr, h * t))
        F = [(q * 2, q * 2 + 1, q * 2 + 3, q * 2 + 2) for q in range(4)]
        U = [[(q * .05, 0), (q * .05, .03), (q * .05 + .05, .03), (q * .05 + .05, 0)] for q in range(4)]
        m.add(V, F, mt, None, U)
    m.cyl((0, 0, h * 0.95), (0, 0, h * 0.965), r * 0.8, r * 0.8, 'wood', 14, smooth=False)
    for t in (0.14, 0.86):
        rr = r * (0.82 + 0.18 * math.sin(math.pi * t)) + 0.003
        m.tube([(0, 0, h * t - 0.010), (0, 0, h * t + 0.010)], rr, 'metal:rust', 14, cap=False, smooth=False)
    m.pop()


def crate(m, x, y, s=0.16, z=0.0, rot=0.0, mt='wood:light'):
    m.push((x, -y, z), rotz(rot))
    m.box((0, 0, s / 2), (s * 0.94, s * 0.94, s * 0.94), 'wood')
    t = s * 0.14
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.box((sx * (s - t) / 2, sy * (s - t) / 2, s / 2), (t, t, s), mt)
    for z0 in (t / 2, s - t / 2):
        for q in (-1, 1):
            m.box((0, q * (s - t) / 2, z0), (s, t, t), mt)
            m.box((q * (s - t) / 2, 0, z0), (t, s, t), mt)
    m.beam((-s * .4, -(s - t * .4) / 2, t), (s * .4, -(s - t * .4) / 2, s - t), t * .8, t * .5, mt, up=(0, -1, 0))
    m.beam(((s - t * .4) / 2, -s * .4, t), ((s - t * .4) / 2, s * .4, s - t), t * .8, t * .5, mt, up=(1, 0, 0))
    m.pop()


def sack(m, x, y, z=0.0, r=0.07, mt='fabric:linen', rot=0.0, lie=False):
    rng = m.rng
    m.push((x, -y, z), rotz(rot) @ (rotx(1.35) if lie else np.eye(3)))
    zz = r * 0.55 if lie else 0
    prof = [(0.0, .72), (.12, .98), (.45, 1.05), (.8, .92), (1.1, .60), (1.28, .30), (1.36, .22), (1.55, .42)]
    n = 12
    V, F = [], []
    for (h, k) in prof:
        for i in range(n):
            a = 2 * math.pi * i / n
            kk = k * r * (1 + 0.05 * math.sin(a * 3 + h * 4) + rng.uniform(-.02, .02))
            V.append((math.cos(a) * kk, math.sin(a) * kk * 0.85, h * r * 1.25 + zz * 0))
    for j in range(len(prof) - 1):
        for i in range(n):
            i2 = (i + 1) % n
            F.append((j * n + i, j * n + i2, (j + 1) * n + i2, (j + 1) * n + i))
    F.append(tuple(range(n))[::-1])
    F.append(tuple((len(prof) - 1) * n + i for i in range(n)))
    m.add(V, F, mt, None, None, True)
    m.pop()


def logs(m, x, y, n=3, r=0.055, L=0.62, axis='y', z=0.0, mt='bark'):
    """tas de rondins"""
    rng = m.rng
    k = n
    zz = z + r
    row = 0
    while k > 0:
        for i in range(k):
            o = (i - (k - 1) / 2) * r * 2.02
            l = L * rng.uniform(0.92, 1.06)
            rr = r * rng.uniform(0.88, 1.08)
            if axis == 'y':
                a, b = (x + o, -y - l / 2, zz), (x + o, -y + l / 2, zz)
            else:
                a, b = (x - l / 2, -y + o, zz), (x + l / 2, -y + o, zz)
            m.tube([a, b], rr, mt, 10, cap=False)
            for q, w in ((a, b), (b, a)):
                q, w = np.array(q), np.array(w)
                d = (q - w) / np.linalg.norm(q - w)
                m.cyl(q - d * 0.004, q + d * 0.002, rr * 0.96, rr * 0.96, 'wood:light', 10, smooth=False)
        zz += r * 1.74
        k -= 1
        row += 1


def tuft(m, x, y, n=9, h=0.075, spread=0.035, mt='leaf:grass', z=0.0):
    """touffe d'herbe : brins fins recourbés"""
    rng = m.rng
    for _ in range(n):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, spread)
        bx, by = x + math.cos(a) * r, -y + math.sin(a) * r
        hh = h * rng.uniform(0.55, 1.2)
        lean = rng.uniform(0.15, 0.6) * hh
        la = a + rng.uniform(-.6, .6)
        dx, dy = math.cos(la), math.sin(la)
        w = rng.uniform(0.0045, 0.0085)
        px, py = -dy * w, dx * w
        p1 = (bx + dx * lean * 0.3, by + dy * lean * 0.3, z + hh * 0.6)
        p2 = (bx + dx * lean, by + dy * lean, z + hh)
        V = [(bx - px, by - py, z - 0.005), (bx + px, by + py, z - 0.005), (p1[0] + px * .8, p1[1] + py * .8, p1[2]), (p1[0] - px * .8, p1[1] - py * .8, p1[2]), p2]
        m.add(V, [(0, 1, 2, 3), (3, 2, 4)], mt)


def pebble(m, x, y, r=0.03, mt='rock', z=0.0):
    rng = m.rng
    m.rock((x, -y, z + r * 0.25), (r * rng.uniform(.8, 1.25), r * rng.uniform(.8, 1.25), r * rng.uniform(.5, .8)), mt, 9, 6, 7)


def around(m, x0, y0, x1, y1, n=26, weeds=True, seed=3, pmt='rock', gap=0.02):
    """herbes folles et cailloux au pied des murs visibles"""
    rng = random.Random(seed)
    for _ in range(n):
        s = rng.random()
        if s < 0.5:
            x, y = rng.uniform(x0, x1), y1 + gap + rng.uniform(0, 0.05)
        else:
            x, y = x1 + gap + rng.uniform(0, 0.05), rng.uniform(y0, y1)
        if weeds and rng.random() < 0.72:
            tuft(m, x, y, rng.randint(5, 10), rng.uniform(0.045, 0.095))
        else:
            pebble(m, x, y, rng.uniform(0.012, 0.030), pmt)


def yard(m, h, inset=0.0, mt='dirt', z=0.003, soft=0.42):
    """sol battu sous et autour du bâtiment, limité à son emprise (h = demi-taille en cases)"""
    H = h - inset

    def e(u, v):
        d = min(u, 1 - u, v, 1 - v) * 2 * H
        return min(1.0, d / soft)
    m.grid(lambda u, v: np.array([-H + 2 * H * u, -H + 2 * H * v, z]), 28, 28, mt, 0.5, False, e)
