"""Royaumes — unités : tenues, armes, animations, puis planches d'images sous 8 directions."""
import math, random, sys
import numpy as np
from kit import *
from people import *

SCALE = .88          # taille d'un personnage en cases (hauteur)
DIRS = 8
STOUT = dict((k, 1.13) for k in ('villager', 'villager_c', 'villager_t', 'militia', 'spear', 'archer', 'skirm', 'guard', 'monk'))
WALK, ATT = 8, 6


def _dead_pose(p):
    p['handL'], p['handR'] = A3(.03, .34, .74), A3(.02, -.30, .52)
    p['elL'], p['elR'] = A3(.0, .3, -1), A3(0, -.3, 1)
    p['footL'], p['footR'] = (A3(-.01, .135, 0), .9), (A3(.05, -.075, .03), .9)
    p['toeL'], p['toeR'] = .7, -.8
    p['head_yaw'] = .5
    p['tool'] = dict(d=A3(.0, -.62, .78), u=A3(0, .78, .62))
    return p


# ---------------------------------------------------------------- piétons
def villager(kind='', u=None, carry=''):
    """kind: '' (repos), 'm' marche, 'w' bûcheron, 'g' mineur, 'b' bâtisseur, 'f' cueillette, 'h' champ, 'r' pêche"""
    def go(m):
        tool = None
        if kind == 'm':
            p = walk(u)
        elif kind == 'w':
            k0 = P(hip=A3(-.01, 0, .485), lean=.05, twist=-.75, side=-.05, handR=A3(-.13, -.16, .80), handL=A3(-.04, -.13, .74), footL=(A3(.13, .07, 0), 0.), footR=(A3(-.12, -.08, 0), 0.), elR=A3(-.5, -.6, -.5), elL=A3(.3, .5, -.6))
            k0['tool'] = dict(d=A3(-.62, -.42, .62), u=A3(.3, -.8, 0.))
            k1 = P(hip=A3(.03, 0, .47), lean=.30, twist=.35, side=.04, handR=A3(.24, -.01, .50), handL=A3(.17, .05, .46), footL=(A3(.13, .07, 0), 0.), footR=(A3(-.12, -.08, 0), 0.), elR=A3(-.5, -.8, -.2), elL=A3(-.3, .8, -.3))
            k1['tool'] = dict(d=A3(.86, .46, -.05), u=A3(-.3, .95, .1))
            p = keyed([(0, k0), (.34, k1), (.50, k1), (1.0, k0)], u)
        elif kind == 'g':
            k0 = P(hip=A3(-.02, 0, .49), lean=-.12, twist=-.10, handR=A3(-.02, -.055, .97), handL=A3(.05, .040, .92), footL=(A3(.12, .08, 0), 0.), footR=(A3(-.11, -.08, 0), 0.), elR=A3(.4, -.9, .1), elL=A3(.4, .9, .1))
            k0['tool'] = dict(d=A3(-.80, 0, .55), u=A3(-.55, 0, -.80))
            k1 = P(hip=A3(.0, 0, .44), lean=.62, twist=.05, handR=A3(.30, -.035, .36), handL=A3(.22, .040, .42), footL=(A3(.12, .08, 0), 0.), footR=(A3(-.11, -.08, 0), 0.), elR=A3(-.3, -.9, -.1), elL=A3(-.3, .9, -.1))
            k1['tool'] = dict(d=A3(.80, 0, -.52), u=A3(.52, 0, .80))
            p = keyed([(0, k0), (.36, k1), (.52, k1), (1.0, k0)], u)
        elif kind == 'b':
            k0 = P(lean=.10, twist=-.35, handR=A3(.02, -.19, .86), handL=A3(.21, .07, .50), footL=(A3(.10, .07, 0), 0.), footR=(A3(-.08, -.08, 0), 0.), elR=A3(-.6, -.8, 0), head_pitch=.15)
            k0['tool'] = dict(d=A3(-.35, -.05, .92), u=A3(.92, 0, .35))
            k1 = P(lean=.26, twist=.10, handR=A3(.23, -.06, .55), handL=A3(.21, .07, .48), footL=(A3(.10, .07, 0), 0.), footR=(A3(-.08, -.08, 0), 0.), elR=A3(-.6, -.8, 0), head_pitch=.25)
            k1['tool'] = dict(d=A3(.90, .30, -.12), u=A3(.1, .2, -1.))
            p = keyed([(0, k0), (.36, k1), (.50, k1), (1.0, k0)], u)
        elif kind == 'f':
            k0 = P(hip=A3(-.05, 0, .40), lean=.92, twist=-.12, handR=A3(.25, -.10, .17), handL=A3(.19, .12, .26), footL=(A3(.10, .08, 0), 0.), footR=(A3(-.10, -.08, 0), 0.), elR=A3(-.2, -.9, .2), elL=A3(-.2, .9, .2), head_pitch=-.25)
            k1 = P(hip=A3(-.05, 0, .41), lean=.82, twist=.14, handR=A3(.20, -.12, .27), handL=A3(.25, .10, .16), footL=(A3(.10, .08, 0), 0.), footR=(A3(-.10, -.08, 0), 0.), elR=A3(-.2, -.9, .2), elL=A3(-.2, .9, .2), head_pitch=-.25)
            p = keyed([(0, k0), (.5, k1), (1.0, k0)], u)
        elif kind == 'h':
            k0 = P(hip=A3(-.01, 0, .49), lean=.12, twist=-.10, handR=A3(.12, -.10, .54), handL=A3(.24, .07, .66), footL=(A3(.14, .07, 0), 0.), footR=(A3(-.10, -.08, 0), 0.), elR=A3(-.5, -.8, 0), elL=A3(-.4, .8, -.2), head_pitch=.2)
            k0['tool'] = dict(d=A3(.72, .25, .52), u=A3(.45, 0, -.8))
            k1 = P(hip=A3(-.01, 0, .46), lean=.42, twist=.10, handR=A3(.13, -.09, .46), handL=A3(.27, .05, .35), footL=(A3(.14, .07, 0), 0.), footR=(A3(-.10, -.08, 0), 0.), elR=A3(-.5, -.8, 0), elL=A3(-.4, .8, -.2), head_pitch=.1)
            k1['tool'] = dict(d=A3(.80, .14, -.58), u=A3(-.55, 0, -.8))
            p = keyed([(0, k0), (.40, k1), (.58, k1), (1.0, k0)], u)
        elif kind == 'r':
            q = .5 - .5 * math.cos(2 * math.pi * u)
            p = P(lean=.02 - .05 * q, handR=A3(.16, -.09, .52 + .02 * q), handL=A3(.24, -.01, .57 + .03 * q), footL=(A3(.09, .08, 0), 0.), footR=(A3(-.07, -.08, 0), 0.), head_pitch=.15)
            p['tool'] = dict(d=A3(.84, .04, .48 + .10 * q), u=A3(0, 0, 1))
        else:
            p = stand()
        if carry:
            s = math.sin(2 * math.pi * (u or 0))
            if carry == 'w':
                p['handR'] = A3(.13, -.105, .80)
                p['elR'] = A3(.5, -.9, -.3)
                p['side'] = .05
            elif carry in 'gs':
                p['handR'] = A3(.045, -.085, .80)
                p['elR'] = A3(.6, -.7, -.3)
                p['lean'] = .20
            else:
                p['handL'], p['handR'] = A3(.175, .070, .52), A3(.175, -.070, .52)
                p['lean'] = -.02
                p['elL'], p['elR'] = A3(-.7, .6, -.2), A3(-.7, -.6, -.2)
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.34))
        B.leg('fabric:brown', 'flat:#4a3220', .52)
        B.torso('cloth', 1.0, folds=.07, trim='fabric:trim')
        B.arm('fabric:linen', cuff=None)
        B.belt()
        B.pouch(-1)
        B.headgear('straw', '#5a3c22')
        # foulard clair au col
        loft(m, [(B.sh + B.u * .012, B.f, B.l, .046, .058), (B.neck + B.u * .012, B.f, B.l, .038, .040)], 'fabric:linen', 14, cap=(False, False))
        t = p.get('tool')
        if t:
            g = B.arms[1][2]
            if kind == 'w':
                axe(m, g, t['d'], t['u'], L=.40)
            elif kind == 'g':
                pick(m, g, t['d'], t['u'])
            elif kind == 'b':
                hammer(m, g, t['d'], t['u'])
            elif kind == 'h':
                hoe(m, g, t['d'], t['u'])
            elif kind == 'r':
                d = t['d'] / np.linalg.norm(t['d'])
                tip = g + d * .80 - A3(0, 0, .05)
                m.tube([g - d * .16, g + d * .40, tip], [.011, .007, .003], 'wood:light', 5)
                fl = A3(tip[0] + .05, tip[1], -.02)
                m.tube([tip, (tip + fl) / 2 + A3(-.03, 0, -.03), fl], .0022, 'fabric:white', 4)
                m.ball(fl + A3(0, 0, .015), .014, 'flat:#c23a2a', 6, 5)
        if kind == 'f' and u is not None:
            basket(m, A3(.10, .24, 0), A3(0, 0, 1), .060, .070)
        if carry == 'w':
            bundle(m, A3(.0, -.115, .875) + p['hip'] - A3(0, 0, .505), A3(1, .05, .06), 6, .46, .021)
        elif carry in ('g', 's'):
            sack_on(m, B.sh - B.f * .125 - B.u * .075 - B.l * .020, A3(.35, 0, .94), .078, carry)
        elif carry == 'f':
            basket(m, A3(.185, 0, .475) + (p['hip'] - A3(0, 0, .505)), A3(0, 0, 1), .070, .080)
    return go


def _sword_attack(u, sh=True):
    k0 = P(hip=A3(-.02, 0, .485), lean=-.02, twist=-.55, handR=A3(-.12, -.17, .93), handL=A3(.14, .13, .60), footL=(A3(.13, .07, 0), 0.), footR=(A3(-.13, -.08, 0), 0.), elR=A3(-.5, -.7, -.3), elL=A3(-.3, .8, -.4))
    k0['tool'] = dict(d=A3(-.55, -.10, .80), u=A3(.8, 0, .55))
    k1 = P(hip=A3(.05, 0, .465), lean=.28, twist=.30, handR=A3(.29, -.03, .58), handL=A3(.02, .17, .56), footL=(A3(.17, .07, 0), 0.), footR=(A3(-.13, -.08, .01), -.15), elR=A3(-.4, -.8, -.2), elL=A3(-.5, .8, -.2))
    k1['tool'] = dict(d=A3(.92, .25, -.10), u=A3(.1, 0, -1.))
    k2 = P(hip=A3(.05, 0, .465), lean=.30, twist=.50, handR=A3(.20, .09, .42), handL=A3(.0, .18, .56), footL=(A3(.17, .07, 0), 0.), footR=(A3(-.13, -.08, .01), -.15), elR=A3(-.2, -.8, .2), elL=A3(-.5, .8, -.2))
    k2['tool'] = dict(d=A3(.55, .60, -.50), u=A3(.1, .3, -1.))
    return keyed([(0, k0), (.36, k1), (.55, k2), (1.0, k0)], u)


def militia(kind='', u=None):
    def go(m):
        if kind == 'm':
            p = walk(u, arm=.09)
            p['handL'] = A3(.13, .125, .56)
            p['elL'] = A3(-.5, .8, -.4)
            p['tool'] = dict(d=A3(.50, 0, .80), u=A3(.8, 0, -.5))
            p['handR'] = p['handR'] + A3(.05, -.01, .05)
        elif kind == 'a':
            p = _sword_attack(u)
        else:
            p = P(handL=A3(.12, .135, .55), handR=A3(.09, -.165, .50), elL=A3(-.5, .8, -.4))
            p['tool'] = dict(d=A3(.42, -.02, .88), u=A3(.88, 0, -.42))
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.35))
        B.leg('fabric:dark', 'flat:#3b281a', .60)
        B.torso('cloth', 1.05, folds=.05, trim='fabric:trim')
        B.arm('metal:mail', glove='flat:#4a3220', thick=1.02)
        B.belt('flat:#33211a')
        B.headgear('kettle', '#4a3020')
        g = B.arms[1][2]
        sword(m, g, p['tool']['d'], p['tool']['u'], .36)
        h = B.arms[0][2]
        n = A3(.80, .52, .10)
        round_shield(m, h + n * .025, n, A3(0, 0, 1), .118, face='paint')
        m.box(B.waist - B.u * .10 + B.l * .100 - B.f * .01, (.020, .014, .20), 'flat:#3b2517', R=B.R @ roty(.35))
    return go


def spearman(kind='', u=None):
    def go(m):
        if kind == 'm':
            p = walk(u, arm=.07)
            p['handR'] = A3(.10, -.150, .58) + (p['hip'] - A3(0, 0, .495))
            p['tool'] = dict(d=A3(.16, .02, 1.0))
        elif kind == 'a':
            k0 = P(hip=A3(-.05, 0, .475), lean=.04, twist=-.75, handR=A3(-.17, -.10, .60), handL=A3(.13, .02, .62), footL=(A3(.15, .06, 0), 0.), footR=(A3(-.16, -.08, 0), 0.), elR=A3(-.4, -.8, .1), elL=A3(-.1, .8, -.6))
            k0['tool'] = dict(d=A3(1, .12, .03))
            k1 = P(hip=A3(.06, 0, .455), lean=.26, twist=-.20, handR=A3(.09, -.08, .57), handL=A3(.32, .02, .58), footL=(A3(.20, .06, 0), 0.), footR=(A3(-.16, -.08, .01), -.2), elR=A3(-.4, -.8, .1), elL=A3(-.1, .8, -.6))
            k1['tool'] = dict(d=A3(1, .10, .01))
            p = keyed([(0, k0), (.33, k1), (.50, k1), (1.0, k0)], u)
        else:
            p = P(handR=A3(.10, -.165, .60))
            p['tool'] = dict(d=A3(.04, .0, 1.0))
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.33))
        B.leg('fabric:brown', 'flat:#4a3220', .55)
        B.torso('cloth', 1.02, folds=.07)
        B.arm('fabric:grey', cuff='flat:#5a3a22')
        # plastron de cuir
        f, l, uu = B.f, B.l, B.u
        loft(m, [(B.waist, f, l, .059, .082), (B.waist * .55 + B.chest * .45, f, l, .066, .092), (B.chest, f, l, .073, .104), (B.sh - uu * .040, f, l, .068, .100)], 'flat:#5b3b22', 16, cap=(False, False))
        B.belt()
        B.headgear('helm', '#4a3020', beard='#6b4526')
        g = B.arms[1][2]
        spear(m, g, p['tool']['d'], 1.16, .52 if kind != 'a' else .30)
        if kind != 'a':
            # targe dans le dos
            round_shield(m, B.chest - B.f * .100 + B.u * .01, -B.f + B.u * .15, B.u, .100, face='paint')
    return go


def archer(kind='', u=None):
    def go(m):
        pull, arrow = 0.0, False
        bu, bf = A3(.10, .18, 1.0), A3(1, 0, 0)
        if kind == 'm':
            p = walk(u, arm=.10)
            p['handL'] = A3(.08, .165, .47) + (p['hip'] - A3(0, 0, .495))
            bu, bf = A3(.55, .05, .85), A3(.85, 0, -.5)
        elif kind == 'a':
            stance = dict(footL=(A3(.12, .05, 0), 0.), footR=(A3(-.12, -.07, 0), 0.), toeL=.3, toeR=-.9)
            aim_ = P(hip=A3(0, 0, .49), lean=-.02, twist=-1.05, head_yaw=.85, handL=A3(.285, .02, .775), handR=A3(-.02, -.070, .790), elL=A3(0, .3, -1), elR=A3(-.7, -.6, .25), **stance)
            nock = P(hip=A3(0, 0, .49), lean=.02, twist=-.80, head_yaw=.65, handL=A3(.260, .03, .700), handR=A3(.170, -.010, .715), elL=A3(0, .3, -1), elR=A3(-.5, -.8, -.2), **stance)
            back = P(hip=A3(0, 0, .49), lean=.0, twist=-.70, head_yaw=.55, handL=A3(.215, .07, .600), handR=A3(-.045, -.10, .900), elL=A3(0, .3, -1), elR=A3(-.3, -.8, .4), **stance)
            seq = [(0, nock), (.20, aim_), (.45, aim_), (.62, back), (1.0, nock)]
            p = keyed(seq, u)
            if u < .02:
                arrow, pull = True, .02
            elif u < .46:
                arrow = True
                pull = .20 if u > .15 else .1
            bu, bf = A3(.04, -.12, 1.0), A3(1, 0, .02)
        else:
            p = P(handL=A3(.09, .165, .50))
            bu = A3(.12, .04, 1.0)
        if kind == 'x':
            bu, bf = A3(0, .5, .85), A3(0, .85, -.5)
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.36))
        B.leg('fabric:brown', 'flat:#54371f', .55)
        B.torso('cloth', .98, folds=.07)
        B.arm('fabric:linen', cuff='flat:#5d3a20')
        f, l, uu = B.f, B.l, B.u
        loft(m, [(B.waist - uu * .01, f, l, .060, .083), (B.waist * .55 + B.chest * .45, f, l, .066, .092), (B.chest, f, l, .072, .103), (B.sh - uu * .040, f, l, .067, .098)], 'flat:#6e4a2a', 16, cap=(False, False))
        B.belt()
        B.headgear('hood', '#4a3020')
        quiver(m, B)
        hl = B.arms[0][2]
        bow(m, hl, bu, bf, .66, pull, arrow)
    return go


def skirmisher(kind='', u=None):
    def go(m):
        jav = True
        if kind == 'm':
            p = walk(u, arm=.05)
            p['handL'] = A3(.12, .13, .55)
            p['elL'] = A3(-.5, .8, -.4)
            p['handR'] = A3(.03, -.17, .66) + (p['hip'] - A3(0, 0, .495))
            p['tool'] = dict(d=A3(.95, .06, .22))
        elif kind == 'a':
            st = dict(footL=(A3(.15, .06, 0), 0.), footR=(A3(-.14, -.08, 0), 0.))
            k0 = P(hip=A3(-.05, 0, .48), lean=-.14, twist=-.75, handR=A3(-.20, -.17, .90), handL=A3(.20, .10, .70), elR=A3(-.6, -.6, -.2), elL=A3(-.2, .8, -.4), **st)
            k0['tool'] = dict(d=A3(1, .05, .16))
            k1 = P(hip=A3(.05, 0, .47), lean=.28, twist=.35, handR=A3(.30, -.04, .82), handL=A3(.02, .18, .56), elR=A3(-.3, -.8, .1), elL=A3(-.5, .8, -.4), **st)
            k1['tool'] = dict(d=A3(1, .0, -.04))
            k2 = P(hip=A3(.03, 0, .475), lean=.20, twist=.30, handR=A3(.22, .02, .50), handL=A3(.03, .18, .56), elR=A3(-.3, -.8, .1), elL=A3(-.5, .8, -.4), **st)
            k2['tool'] = dict(d=A3(1, .0, -.04))
            p = keyed([(0, k0), (.32, k1), (.55, k2), (1.0, k0)], u)
            jav = u < .25 or u > .80
        else:
            p = P(handL=A3(.12, .135, .55), handR=A3(.07, -.165, .56), elL=A3(-.5, .8, -.4))
            p['tool'] = dict(d=A3(.22, 0, .97))
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.35))
        B.leg('fabric:linen', 'flat:#5b3d24', .60)
        B.torso('fabric:brown', 1.0, folds=.07, mat_low='cloth')
        B.arm('cloth', fore='fabric:linen', cuff='flat:#5d3a20')
        B.belt()
        B.headgear('cap', '#3a2618', mt='flat:#5d3f25')
        g = B.arms[1][2]
        if jav:
            spear(m, g, p['tool']['d'], .74, .34, .060)
        h = B.arms[0][2]
        n = A3(.80, .52, .10)
        round_shield(m, h + n * .025, n, A3(0, 0, 1), .110, face='paint')
        # javelines de réserve dans le dos
        for i in range(3):
            a = B.chest - B.f * .085 + B.l * (.030 - .022 * i) - B.u * .13
            spear(m, a + B.u * .2, B.u + B.l * (.35 - .06 * i), .52, .24, .050)
    return go


def guard(kind='', u=None):
    def go(m):
        if kind == 'm':
            p = walk(u, arm=.05)
            p['handR'] = A3(.12, -.10, .56) + (p['hip'] - A3(0, 0, .495))
            p['handL'] = p['handR'] + A3(-.02, .07, -.045)
            p['elL'], p['elR'] = A3(-.4, .9, -.2), A3(-.4, -.9, -.2)
            p['tool'] = dict(d=A3(-.10, -.25, 1.0), u=A3(0, 1, 0))
            p['twist'] *= .5
        elif kind == 'a':
            st = dict(footL=(A3(.15, .07, 0), 0.), footR=(A3(-.14, -.08, 0), 0.))
            k0 = P(hip=A3(-.03, 0, .48), lean=-.08, twist=-.65, handR=A3(-.09, -.14, .95), handL=A3(-.06, -.09, .89), elR=A3(-.4, -.8, -.1), elL=A3(.6, .5, -.2), **st)
            k0['tool'] = dict(d=A3(-.70, -.10, .55), u=A3(.5, 0, .7))
            k1 = P(hip=A3(.05, 0, .465), lean=.32, twist=.25, handR=A3(.29, -.01, .56), handL=A3(.21, .03, .53), elR=A3(-.4, -.8, -.1), elL=A3(-.3, .8, -.2), **st)
            k1['tool'] = dict(d=A3(.95, .12, -.10), u=A3(.1, 0, -1))
            k2 = P(hip=A3(.05, 0, .465), lean=.36, twist=.50, handR=A3(.20, .08, .40), handL=A3(.12, .11, .42), elR=A3(-.2, -.8, .1), elL=A3(-.3, .8, -.2), **st)
            k2['tool'] = dict(d=A3(.60, .52, -.52), u=A3(.1, .2, -1))
            p = keyed([(0, k0), (.36, k1), (.55, k2), (1.0, k0)], u)
        else:
            p = P(handR=A3(.155, -.028, .555), handL=A3(.155, .028, .525), elR=A3(-.3, -1, 0), elL=A3(-.3, 1, 0), footL=(A3(.0, .085, 0), 0.), footR=(A3(0, -.085, 0), 0.))
            p['tool'] = dict(d=A3(.02, 0, -1.0), u=A3(0, 1, 0))
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.27, sw=.118))
        B.leg('metal:mail', 'metal:steel', .92, 1.05)
        B.torso('cloth', 1.10, folds=.05)
        B.arm('metal:mail', fore='metal:steel', glove='metal:dark', thick=1.10, shoulder=1.15)
        f, l, uu = B.f, B.l, B.u
        # cuirasse et épaulières
        loft(m, [(B.waist + uu * .010, f, l, .066, .088), (B.waist * .5 + B.chest * .5, f, l, .075, .100), (B.chest, f, l, .082, .110), (B.sh - uu * .040, f, l, .074, .108), (B.sh - uu * .012, f, l, .058, .094)], 'metal:steel', 18, cap=(False, False))
        for (S, E, H) in B.arms:
            m.ball(S + uu * .008, (.052, .050, .040), 'metal:steel', 10, 7, R=B.R)
        # tabard : bande centrale
        m.grid(lambda a, v: B.chest + uu * (.045 - .16 * v) + f * (.090 - .006 * abs(a - .5)) + l * ((a - .5) * .075), 4, 5, 'cloth')
        B.belt('flat:#2e1d12', .024)
        B.headgear('great', '#4a3020')
        # plumet
        c = B.head + B.Rh[:, 2] * .070
        for i in range(16):
            t = i / 15
            q = c + B.Rh[:, 2] * (.055 * math.sin(math.pi * t * .8)) - B.Rh[:, 0] * (.015 + .10 * t) - A3(0, 0, .07 * t * t)
            m.ball(q, .017 * (1 - .4 * t), 'cloth', 7, 5, noise=.2)
        B.cape('cloth', .64, .110, .02 if kind == 'm' else 0)
        sword(m, B.arms[1][2], p['tool']['d'], p['tool']['u'], .52, .020)
    return go


def monk(kind='', u=None):
    def go(m):
        if kind == 'm':
            p = walk(u, stride=.10, lift=.03, arm=.02)
            p['handR'] = A3(.13, -.16, .56 + .015 * math.sin(4 * math.pi * u))
            p['handL'] = A3(.10, .045, .55)
            p['elL'] = A3(-.4, .9, -.3)
        elif kind == 'a':
            q = .5 - .5 * math.cos(2 * math.pi * u)
            p = P(lean=-.06 * q, handR=A3(.14, -.20, .62 + .16 * q), handL=A3(.17 + .05 * q, .15, .62 + .20 * q), elL=A3(-.2, .7, -.8), elR=A3(-.4, -.8, -.4), head_pitch=-.22 * q)
        else:
            p = P(handR=A3(.13, -.165, .58), handL=A3(.10, .045, .55), elL=A3(-.4, .9, -.3))
        if kind == 'x':
            p = _dead_pose(stand())
        B = Body(m, p, dict(hem=.075))
        rb = 'fabric:robe'
        B.leg('fabric:robe', 'flat:#5b3d24', .20)
        B.torso(rb, 1.06, folds=.09, flare=1.16)
        B.arm(rb, thick=1.18)
        for (S, E, H) in B.arms:
            d = (H - E) / np.linalg.norm(H - E)
            m.tube([E + d * .04, H - d * .012], [.036, .052], rb, 10, cap=False)
        # scapulaire aux couleurs du joueur, devant et derrière
        f, l, uu = B.f, B.l, B.u
        hz = .16
        for s in (1, -1):
            pf = B.pf * s
            top = B.sh + uu * .018 + f * s * .040
            low = A3(B.hip[0], B.hip[1], hz) + pf * .100

            def g(a, v, s=s, top=top, low=low):
                mid = B.waist + f * s * .074
                if v < .45:
                    c = top + (mid - top) * (v / .45) + f * s * .022 * math.sin(math.pi * v / .45)
                else:
                    c = mid + (low - mid) * ((v - .45) / .55)
                return c + l * ((a - .5) * .098)
            m.grid(g, 4, 10, 'cloth')
        B.belt('thatch:hay', .014, False, 1.16)
        # capuche rabattue
        loft(m, [(B.sh - uu * .020, f, l, .066, .106), (B.sh + uu * .022, f, l, .060, .074), (B.neck + uu * .020, f, l, .054, .056)], rb, 16, cap=(False, False))
        m.ball(B.neck - f * .058 - uu * .006, (.036, .058, .046), rb, 10, 7, R=B.R)
        B.headgear('monk', '#6b4a2c', beard='#7a5836')
        # bâton
        g0 = B.arms[1][2]
        z1 = 1.10 + (g0[2] - .58)
        m.tube([A3(g0[0], g0[1], max(0, g0[2] - .58)), A3(g0[0], g0[1], z1)], [.011, .011], 'wood:light', 7)
        k = 12
        c = A3(g0[0], g0[1], z1 + .038)
        side = A3(0, 1, 0)
        pts = [c + side * math.cos(2 * math.pi * i / k) * .036 + A3(0, 0, math.sin(2 * math.pi * i / k) * .036) for i in range(k + 1)]
        m.tube(pts, .0095, 'metal:gold', 6)
        m.box(c, (.010, .012, .060), 'metal:gold')
        m.box(c, (.010, .060, .012), 'metal:gold')
    return go


# ---------------------------------------------------------------- cavaliers
def scout(kind='', u=None):
    def go(m):
        s = 1.12
        if kind == 'm':
            seat, R = horse(m, u, 'fur:#84512c', 'flat:#24160d', 'blaze', 'cloth', False, True, sc=s)
        elif kind == 'a':
            q = math.sin(math.pi * u)
            seat, R = horse(m, None, 'fur:#84512c', 'flat:#24160d', 'blaze', 'cloth', False, rear=.10 * q, sc=s)
        else:
            seat, R = horse(m, None, 'fur:#84512c', 'flat:#24160d', 'blaze', 'cloth', False, sc=s)
        p = rider_pose(seat, R, .18 if kind == 'm' else .04)
        t = dict(d=A3(.10, 0, 1.0), u=A3(1, 0, 0))
        f, l, uu = R[:, 0], R[:, 1], R[:, 2]
        if kind == 'a':
            hi = p['hip']
            k0 = dict(p)
            k0.update(handR=hi + A3(-.10, -.20, .42), twist=-.45, elR=A3(-.5, -.7, -.2), tool=dict(d=A3(-.5, -.1, .82), u=A3(.8, 0, .5)))
            k1 = dict(p)
            k1.update(handR=hi + A3(.24, -.18, .10), twist=.25, lean=.30, elR=A3(-.4, -.8, 0), tool=dict(d=A3(.80, -.20, -.48), u=A3(-.4, 0, -.8)))
            p = keyed([(0, k0), (.36, k1), (.52, k1), (1.0, k0)], u)
            t = p['tool']
        else:
            p['handR'] = p['hip'] + A3(.10, -.20, .10)
            t = dict(d=A3(.22, -.05, .96), u=A3(.96, 0, -.2))
        B = Body(m, p, {})
        B.leg('fabric:linen', 'flat:#4a2f1c', .62)
        B.torso('cloth', 1.0, folds=.06)
        B.arm('fabric:linen', cuff='flat:#5d3a20')
        B.belt()
        B.headgear('cap', '#4a3020', mt='cloth')
        c = B.head + B.Rh[:, 2] * .055 - B.Rh[:, 0] * .010
        m.tube([c, c - B.Rh[:, 0] * .060 + A3(0, 0, .050), c - B.Rh[:, 0] * .13 + A3(0, 0, .035)], [.010, .014, .003], 'fabric:white', 6)
        B.cape('cloth', .46, .100, .16 if kind == 'm' else .02)
        sword(m, B.arms[1][2], t['d'], t['u'], .42, .017)
    return go


def knight(kind='', u=None):
    def go(m):
        s = 1.18
        a = ('fur:#b9b2a6', 'flat:#d8d2c4', None, 'cloth', True)
        if kind == 'm':
            seat, R = horse(m, u, *a, gallop=True, sc=s)
        elif kind == 'a':
            seat, R = horse(m, None, *a, rear=.12 * math.sin(math.pi * u), sc=s)
        else:
            seat, R = horse(m, None, *a, sc=s)
        p = rider_pose(seat, R, .12 if kind == 'm' else .03)
        hi = p['hip']
        if kind == 'a':
            k0 = dict(p)
            k0.update(handR=hi + A3(-.06, -.17, .22), twist=-.35, tool=dict(d=A3(.96, .02, .12)))
            k1 = dict(p)
            k1.update(handR=hi + A3(.16, -.14, .16), twist=.15, lean=.28, tool=dict(d=A3(.98, .05, -.16)))
            p = keyed([(0, k0), (.36, k1), (.52, k1), (1.0, k0)], u)
            t = p['tool']
            grip = .40
        else:
            p['handR'] = hi + A3(.12, -.185, .06)
            t = dict(d=A3(.16, -.02, 1.0))
            grip = .34
        p['handL'] = hi + A3(.13, .120, .13)
        p['elL'] = A3(-.5, .8, -.4)
        B = Body(m, p, dict(sw=.118))
        B.leg('metal:mail', 'metal:steel', .92, 1.06)
        B.torso('cloth', 1.10, folds=.05)
        B.arm('metal:mail', fore='metal:steel', glove='metal:dark', thick=1.10, shoulder=1.15)
        for (S, E, H) in B.arms:
            m.ball(S + B.u * .008, (.052, .050, .040), 'metal:steel', 10, 7, R=B.R)
        B.belt('flat:#2e1d12', .024)
        B.headgear('great', '#4a3020')
        spear(m, B.arms[1][2], t['d'], 1.42, grip, .075, 'wood:red', pennon=(A3(-.75, -.45, 0) if kind != 'a' else A3(-.2, -.6, .3)))
        n = A3(.55, .82, .05)
        round_shield(m, B.arms[0][2] + n * .030, n, A3(0, 0, 1), .120, face='paint', kite=True, rim='metal:gold', boss=False)
    return go


# ---------------------------------------------------------------- engins de siège
def wheel(m, c, ax, r=.13, w=.045, spokes=6, a0=0.0, mt='wood', hub='wood:dark'):
    ax = np.asarray(ax, float)
    ax /= np.linalg.norm(ax)
    M = basis(ax, (0, 0, 1))
    x, y = M[:, 0], M[:, 1]
    n = 16
    V, F = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        d = x * math.cos(a) + y * math.sin(a)
        for (rr, t) in ((r, -.5), (r, .5), (r * .80, .5), (r * .80, -.5)):
            V.append(c + d * rr + ax * w * t)
    for i in range(n):
        j = (i + 1) % n
        for q in range(4):
            F.append((i * 4 + q, i * 4 + (q + 1) % 4, j * 4 + (q + 1) % 4, j * 4 + q))
    m.add(V, F, mt)
    for i in range(spokes):
        a = a0 + math.pi * i / spokes
        d = x * math.cos(a) + y * math.sin(a)
        m.beam(c - d * r * .84, c + d * r * .84, w * .55, w * .5, mt, up=ax)
    m.cyl(c - ax * w * .8, c + ax * w * .8, r * .22, r * .22, hub, 10, smooth=False)
    m.tube([c + ax * w * .5, c + ax * w * .56], r * 1.01, 'metal:dark', 16, cap=False, smooth=False)


def ram(kind='', u=None):
    """bélier couvert : charpente sur roues, toit de peaux et de planches, tronc ferré suspendu"""
    def go(m):
        roll = (u or 0) * 2 * math.pi / 3 if kind == 'm' else 0
        k = 0.0
        if kind == 'a':
            k = [-.20, -.08, .20, .12, -.02, -.14][int(round(u * 6)) % 6]
        L, W, H = .56, .27, .46
        for sx in (-1, 0, 1):
            for sy in (-1, 1):
                wheel(m, A3(sx * L * .72, sy * (W + .03), .135), (0, 1, 0), .135, .05, 4, roll)
        for sy in (-1, 1):
            m.beam((-L, sy * W, .17), (L, sy * W, .17), .06, .07, 'wood:beam')
            for sx in (-1, -.33, .33, 1):
                m.beam((sx * L * .97, sy * W, .17), (sx * L * .97, sy * W, H + .02), .045, .045, 'wood:beam')
            m.beam((-L, sy * W, H), (L, sy * W, H), .05, .05, 'wood:beam')
            for i in range(3):
                z = .27 + i * .065
                m.beam((-L * .96, sy * (W + .012), z), (L * .96, sy * (W + .012), z), .018, .058, 'wood:grey', jit=.004)
        top = H + .30
        for sx in (-1, 1):
            for sy in (-1, 1):
                m.beam((sx * L, sy * (W + .05), H - .03), (sx * L, 0, top), .045, .05, 'wood:beam')
        for sy in (-1, 1):
            a, b = A3(-sy * -1 * (L + .06), sy * (W + .09), H - .06), A3(sy * -1 * (L + .06), sy * (W + .09), H - .06)
            c, d = A3(sy * -1 * (L + .06), 0, top + .01), A3(-sy * -1 * (L + .06), 0, top + .01)
            tile_roof(m, a, b, c, d, 'shingle', .082, .10, .020, jit=.9)
        m.beam((-L - .08, 0, top + .035), (L + .08, 0, top + .035), .055, .045, 'wood:beam')
        # peaux aux couleurs du joueur sur le toit
        for sy in (-1, 1):
            def g(a, v, sy=sy):
                x = -.26 + .52 * a
                t = v
                y = sy * (.012 + (W + .085) * t)
                z = top + .088 - (top - H + .05) * t + .006 * math.sin(a * 9 + v * 3)
                return A3(x, y, z)
            m.grid(g, 10, 8, 'cloth')
        # tronc
        z = .32
        a, b = A3(-.50 + k, 0, z), A3(.72 + k, 0, z)
        m.tube([a, b], [.068, .074], 'bark', 12)
        m.tube([b - A3(.10, 0, 0), b, b + A3(.055, 0, 0), b + A3(.12, 0, 0)], [.082, .086, .080, .030], 'metal:dark', 12)
        for x in (-.30, .30):
            for sy in (-1, 1):
                m.tube([A3(x + k * .8, sy * .07, z), A3(x, sy * .05, top - .05)], .010, 'fabric:linen', 5)
            m.tube([A3(x + k - .014, 0, z), A3(x + k + .014, 0, z)], .078, 'metal:rust', 12, cap=False)
    return go


def mangonel(kind='', u=None):
    """mangonneau : bras à cuillère sur châssis à roues"""
    def go(m):
        roll = (u or 0) * 2 * math.pi / 3 if kind == 'm' else 0
        ang = 2.72   # bras armé, couché vers l'arrière
        load = True
        if kind == 'a':
            ang = [2.72, 1.95, 1.22, 1.30, 1.85, 2.40][int(round(u * 6)) % 6]
            load = int(round(u * 6)) % 6 in (0, 5)
        L, W = .42, .21
        for sx in (-1, 1):
            for sy in (-1, 1):
                wheel(m, A3(sx * L * .70, sy * (W + .05), .125), (0, 1, 0), .125, .05, 4, roll)
            m.beam((sx * L * .70, -W - .05, .125), (sx * L * .70, W + .05, .125), .04, .04, 'wood:dark')
        for sy in (-1, 1):
            m.beam((-L - .06, sy * W, .20), (L + .04, sy * W, .20), .07, .09, 'wood', jit=.004)
            m.beam((.12, sy * W, .22), (.12, sy * W, .60), .06, .06, 'wood:beam')
            m.beam((-.20, sy * W, .24), (.11, sy * W, .55), .045, .045, 'wood:beam')
            m.beam((.36, sy * W, .24), (.13, sy * W, .52), .045, .045, 'wood:beam')
        for x in (-L, -.12, L - .04):
            m.beam((x, -W, .20), (x, W, .20), .06, .07, 'wood')
        m.beam((.12, -W - .03, .61), (.12, W + .03, .61), .075, .065, 'wood:beam')
        def pad(a, v):
            an = a * 2 * math.pi
            return A3(.12 - .045 * math.cos(an), (v - .5) * .26, .615 + .045 * math.sin(an))
        m.grid(pad, 12, 3, 'cloth')
        # torsades
        for i in range(10):
            y = -W + .02 + (2 * W - .04) * i / 9
            m.tube([A3(-.02, y, .20), A3(-.02, y + .02, .235)], .032, 'fabric:linen', 7)
        m.tube([A3(-.02, -W, .215), A3(-.02, W, .215)], .042, 'fabric:linen', 10)
        d = A3(math.cos(ang), 0, math.sin(ang))
        p0 = A3(-.02, 0, .215)
        tip = p0 + d * .60
        m.tube([p0 - d * .04, tip], [.030, .022], 'wood:light', 8)
        up_ = A3(-d[2], 0, d[0]) * -1
        c = tip + d * .055
        m.ball(c - up_ * .010, (.075, .070, .040), 'wood', 12, 7, R=np.stack([d, A3(0, 1, 0), np.cross(d, A3(0, 1, 0))], 1))
        if load:
            m.ball(c + up_ * .040, .056, 'rock', 10, 7, noise=.12)
        # treuil et pierres de réserve
        m.cyl((-L + .06, -W - .04, .28), (-L + .06, W + .04, .28), .026, .026, 'wood:light', 8)
        for sy in (-1, 1):
            m.beam((-L + .06, sy * (W + .05), .21), (-L + .06, sy * (W + .05), .35), .018, .03, 'wood:beam')
        for (x, y) in ((.27, .06), (.30, -.05), (.23, -.03)):
            m.ball((x, y, .255), .045, 'rock', 9, 6, noise=.12)
        for sy in (-1, 1):
            m.grid(lambda a, v, sy=sy: A3(-.32 + .62 * a, sy * (W + .040), .235 - .085 * v - .012 * abs(math.sin(a * 12))), 24, 3, 'cloth')
    return go


def trebuchet(kind='', u=None, packed=False):
    """trébuchet à contrepoids ; plié pour la route ou déployé"""
    def go(m):
        if packed:
            roll = (u or 0) * 2 * math.pi / 3 if kind == 'm' else 0
            L, W = .62, .22
            for sx in (-1, 1):
                for sy in (-1, 1):
                    wheel(m, A3(sx * L * .72, sy * (W + .05), .145), (0, 1, 0), .145, .05, 5, roll)
                m.beam((sx * L * .72, -W - .05, .145), (sx * L * .72, W + .05, .145), .04, .04, 'wood:dark')
            for sy in (-1, 1):
                m.beam((-L - .05, sy * W, .22), (L + .05, sy * W, .22), .07, .08, 'wood', jit=.004)
                m.beam((-.52, sy * W * .8, .30), (.50, sy * W * .5, .40), .055, .055, 'wood:beam')
                m.beam((-.40, sy * W * .5, .29), (.56, sy * W * .8, .34), .055, .055, 'wood:beam')
            for x in (-L, -.2, .2, L):
                m.beam((x, -W, .22), (x, W, .22), .055, .06, 'wood')
            m.tube([A3(-.72, 0, .40), A3(.80, 0, .50)], [.045, .028], 'wood:light', 10)
            m.box((-.50, 0, .46), (.24, .28, .22), 'wood:grey', jit=.004)
            for sy in (-1, 1):
                for z in (.40, .52):
                    m.box((-.50, sy * .142, z), (.25, .012, .022), 'metal:dark')
            m.grid(lambda a, v: A3(-.10 + .42 * a, (v - .5) * .46, .50 - 1.3 * (abs(v - .5)) ** 2 + .012 * math.sin(a * 14)), 14, 10, 'cloth')
            for x in (-.02, .24):
                m.tube([A3(x, -.23, .30), A3(x, -.12, .47), A3(x, 0, .505), A3(x, .12, .47), A3(x, .23, .30)], .009, 'fabric:linen', 5)
            return
        L, W = .60, .27
        H = 1.10
        for sy in (-1, 1):
            m.beam((-L, sy * W, .05), (L, sy * W, .05), .08, .08, 'wood', jit=.004)
            m.beam((-L * .80, sy * W, .06), (0, sy * W * .62, H), .06, .065, 'wood:beam')
            m.beam((L * .80, sy * W, .06), (0, sy * W * .62, H), .06, .065, 'wood:beam')
            m.beam((-L * .42, sy * W * .84, .55), (L * .42, sy * W * .84, .55), .045, .045, 'wood:beam')
            m.beam((0, sy * (W + .10), .05), (0, sy * W * .66, H * .86), .045, .045, 'wood:beam')
            m.beam((-.10, sy * (W + .12), .04), (.10, sy * (W + .12), .04), .07, .05, 'wood')
        for x in (-L, -L * .5, L * .5, L):
            m.beam((x, -W, .05), (x, W, .05), .065, .065, 'wood')
        m.cyl((0, -W * .74, H), (0, W * .74, H), .034, .034, 'metal:dark', 10)
        ang = 2.50 if kind != 'a' else [2.50, 2.05, 1.35, .75, 1.30, 2.10][int(round(u * 6)) % 6]
        p0 = A3(0, 0, H)
        # direction du bras long : ang mesuré depuis +X ; armé = pointe en bas à l'arrière
        a2 = {2.50: 3.95, 2.05: 3.35, 1.35: 2.45, .75: 1.75, 1.30: 2.10, 2.10: 3.10}[ang]
        dl = A3(math.cos(a2), 0, math.sin(a2))
        tip = p0 + dl * .98
        ct = p0 - dl * .30
        m.tube([ct, p0, tip], [.050, .046, .022], 'wood:light', 10)
        for q in (.12, .3, .5, .7):
            c = p0 + dl * q
            m.tube([c - dl * .012, c + dl * .012], .048 - .022 * q, 'fabric:linen', 9, cap=False)
        # contrepoids
        bc = ct - A3(0, 0, .22)
        for sy in (-1, 1):
            m.beam(ct + A3(0, sy * .09, 0), bc + A3(0, sy * .09, .05), .030, .030, 'wood:beam')
        m.box(bc, (.30, .26, .26), 'wood', jit=.004)
        for z in (-.09, .09):
            m.box(bc + A3(0, 0, z), (.315, .275, .026), 'metal:dark')
        for i in range(9):
            m.ball(bc + A3(m.rng.uniform(-.11, .11), m.rng.uniform(-.09, .09), .145), .045, 'rock', 8, 5, noise=.15)
        # fronde
        if a2 > 3.0:
            e = A3(tip[0] + .22, 0, .07) if a2 > 3.8 else tip + A3(.02, 0, -.30)
        else:
            e = tip + dl * .24 + A3(-.05, 0, .04)
        for sy in (-1, 1):
            m.tube([tip, (tip + e) / 2 + A3(0, sy * .02, -.02), e + A3(0, sy * .03, 0)], .007, 'fabric:linen', 4)
        if a2 > 2.2:
            m.ball(e, .062, 'rock', 10, 7, noise=.10)
        m.box(e - A3(0, 0, .03), (.12, .08, .012), 'flat:#5d3a20')
        # bannières
        for sy in (-1, 1):
            m.grid(lambda a, v, sy=sy: A3(-.15 + .30 * a, sy * (W * .80 + .035 * v + .02), .55 - .26 * v - (.05 * (1 - abs(a - .5) * 2) * v)), 8, 6, 'cloth')
        flagpole(m, 0, 0, H, H + .34, .010)
        flag(m, 0, 0, H + .32, .26, .16)
    return go


# ---------------------------------------------------------------- animaux
def an_sheep(kind='', u=None):
    return lambda m: sheep(m, u if kind == 'm' else None, 1.0 if kind == 'e' else 0.0)


def an_deer(kind='', u=None):
    return lambda m: deer(m, u if kind == 'm' else None, 1.0 if kind == 'e' else 0.0)


def an_boar(kind='', u=None):
    return lambda m: boar(m, u if kind == 'm' else None, math.sin(math.pi * u) * 1.4 - .3 if kind == 'a' else 0.0)


def fallen(kind, B0=None):
    """corps étendu au sol, sur le dos ou le côté, bras écartés"""
    def go(m):
        # le personnage est construit debout, bras ouverts, puis couché
        m.push((.0, 0, .085), rotz(.25) @ roty(-1.49))
        m.push((0, 0, -.50))
        kind(m)
        m.pop()
        m.pop()
    return go


def toppled(fn, z=.12, roll=1.38):
    """cheval et cavalier renversés sur le flanc"""
    def go(m):
        m.push((0, .28, z), rotx(roll))
        fn(m)
        m.pop()
    return go


def wreck(big=False):
    """débris d'un engin de siège"""
    def go(m):
        rng = random.Random(9 if big else 4)
        n = 26 if big else 17
        R = .62 if big else .42
        for i in range(n):
            a, r = rng.uniform(0, 6.28), R * math.sqrt(rng.random()) * .8
            c = A3(math.cos(a) * r, math.sin(a) * r, .03 + .16 * rng.random() * (1 - r / R))
            d = A3(rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, .22))
            d /= np.linalg.norm(d)
            L = rng.uniform(.10, .34) * (1.3 if big else 1)
            m.beam(c - d * L, c + d * L, rng.uniform(.03, .055), rng.uniform(.03, .055), rng.choice(['wood', 'wood:beam', 'wood:grey', 'wood:dark']), jit=.006)
        wheel(m, A3(.30, -.24, .05), (.15, .1, 1), .13, .05, 5)
        wheel(m, A3(-.30, .22, .11), (.5, -.3, 1), .13, .05, 5)
        for i in range(8):
            a, r = rng.uniform(0, 6.28), R * math.sqrt(rng.random())
            m.ball((math.cos(a) * r, math.sin(a) * r, .03), rng.uniform(.03, .055), 'rock', 8, 5, noise=.2)
        m.grid(lambda a, v: A3(-.20 + .42 * a, -.06 + .30 * v, .12 + .05 * math.sin(a * 6) * math.cos(v * 5) - .10 * abs(v - .5)), 12, 10, 'cloth')
    return go


def carcass(fn, z, stage=0):
    """animal abattu, couché sur le flanc ; stage 1 : à moitié dépecé"""
    def go(m):
        m.push((0, .08, z), rotx(1.42))
        fn(m)
        m.pop()
        if stage:
            m.ball((.0, -.02, z * .9), (.12, .085, .055), 'flat:#8f3026', 12, 8, noise=.12)
            for i in range(6):
                x = -.085 + i * .034
                m.tube([A3(x, -.085, z * .5), A3(x, -.055, z * 1.55), A3(x, .02, z * 1.95), A3(x, .06, z * 1.5)], .0085, 'flat:#e3d6bb', 5)
    return go


# clé : (constructeur, images de marche, images d'action, échelle, cadre (gauche, haut, droite, bas) en px à l'échelle 1)
def frames_of(build, walk_n=WALK, att_n=ATT, dead=None):
    fr = [('i', build('', None))]
    for i in range(walk_n):
        fr.append(('m%d' % i, build('m', i / walk_n)))
    for i in range(att_n):
        fr.append(('a%d' % i, build('a', i / att_n)))
    return fr + [('x', dead or fallen(build('x', None)))]


FOOT = (30, 58, 48, 16)
UNITS = {
    'militia': (lambda: frames_of(militia), SCALE, (32, 58, 48, 18)),
    'spear': (lambda: frames_of(spearman), SCALE, (40, 74, 50, 22)),
    'archer': (lambda: frames_of(archer), SCALE, (32, 58, 48, 18)),
    'skirm': (lambda: frames_of(skirmisher), SCALE, (32, 62, 48, 18)),
    'guard': (lambda: frames_of(guard), SCALE, (36, 64, 50, 22)),
    'monk': (lambda: frames_of(monk), SCALE, (30, 60, 50, 18)),
    'scout': (lambda: frames_of(scout, dead=toppled(scout('', None))), .84, (46, 74, 66, 30)),
    'knight': (lambda: frames_of(knight, dead=toppled(knight('', None))), .84, (52, 92, 76, 36)),
    'villager': (lambda: [('i', villager('', None)), ('x', fallen(villager('x', None)))] + [('m%d' % i, villager('m', i / WALK)) for i in range(WALK)], SCALE, FOOT),
    'villager_c': (lambda: [('c%s%d' % (c, i), villager('m', i / WALK, c)) for c in 'wgsf' for i in range(WALK)], SCALE, (34, 60, 50, 18)),
    'villager_t': (lambda: [('%s%d' % (k, i), villager(k, i / ATT)) for k in 'wgbfh' for i in range(ATT)] + [('r%d' % i, villager('r', i / 4)) for i in range(4)], SCALE, (44, 62, 52, 26)),
    'ram': (lambda: frames_of(ram, 3, 6, wreck()), .92, (60, 52, 78, 34)),
    'mangonel': (lambda: frames_of(mangonel, 3, 6, wreck()), .92, (48, 62, 68, 30)),
    'treb': (lambda: [('i', trebuchet('', None, True))] + [('m%d' % i, trebuchet('m', i / 3, True)) for i in range(3)], .92, (60, 52, 78, 36)),
    'trebU': (lambda: [('i', trebuchet('', None))] + [('a%d' % i, trebuchet('a', i / 6)) for i in range(6)] + [('x', wreck(True))], .95, (62, 104, 100, 34)),
    'sheep': (lambda: [('i', an_sheep()), ('e', an_sheep('e')), ('x', carcass(an_sheep(), .10)), ('y', carcass(an_sheep(), .10, 1))] + [('m%d' % i, an_sheep('m', i / 6)) for i in range(6)], .92, (22, 26, 32, 14)),
    'deer': (lambda: [('i', an_deer()), ('e', an_deer('e')), ('x', carcass(an_deer(), .06)), ('y', carcass(an_deer(), .06, 1))] + [('m%d' % i, an_deer('m', i / 6)) for i in range(6)], 1.0, (28, 44, 44, 18)),
    'boar': (lambda: [('i', an_boar()), ('x', carcass(an_boar(), .08)), ('y', carcass(an_boar(), .08, 1))] + [('m%d' % i, an_boar('m', i / 6)) for i in range(6)] + [('a%d' % i, an_boar('a', i / 4)) for i in range(4)], 1.10, (26, 30, 38, 16)),
}


def dir_angle(d):
    """direction d (0..7) : angle du jeu d*45° (x vers la droite-bas, y vers la gauche-bas) -> angle Blender"""
    return -d * math.pi / 4


def place(X, Y):
    """décalage écran (px, échelle 1) -> translation au sol dans Blender"""
    gx, gy = (X / 32 + Y / 16) / 2, (Y / 16 - X / 32) / 2
    return (gx, -gy, 0)


BODY = (1, 2, 3, 4, 5)       # directions rendues ; 0, 7 et 6 sont les miroirs de 2, 3 et 4
ONE = {'x', 'y'}             # poses au sol : une seule direction (sauf fantassins)
FOOTMEN = set(STOUT)


def shelves(sizes, W, y0=0):
    """range des rectangles en étagères ; renvoie les positions et la hauteur atteinte"""
    pos, x, y, h = [], 0, y0, 0
    for (w, hh) in sizes:
        if x + w > W and x:
            x, y, h = 0, y + h, 0
        pos.append((x, y))
        x += w
        h = max(h, hh)
    return pos, y + h


def build_sheet(name, only=None, dirs=None, part=None):
    """place toutes les images d'une unité côte à côte ; chaque pose est modélisée une fois puis instanciée.
    Les directions 1 à 5 d'abord (corps + ombre), puis 0, 6, 7 (ombre seulement).
    cellule = (image, direction, X, Y, largeur, hauteur, ancre x, ancre y, corps ?) en px à l'échelle 1."""
    fn, sc, _ = UNITS[name]
    fr = [f for f in fn() if only is None or f[0] in only]
    if part:
        fr = fr[part[0]::part[1]]
    st = np.diag([STOUT.get(name, 1.0)] * 2 + [1.0])
    reset()
    todo = ([], [])
    for (k, g) in fr:
        m = Mesh(random.Random(3))
        m.push((0, 0, 0), st, sc)
        g(m)
        m.pop()
        V = m.verts()
        ob = m.build(name + k)
        ob.location = (0, 0, -900)
        ob.hide_render = True
        one = k in ONE and name not in FOOTMEN
        for lst, ds in ((todo[0], dirs or BODY), (todo[1], () if dirs else (0, 6, 7))):
            for d in ds:
                if one and d != 1:
                    continue
                _, (x0, y0, x1, y1) = bounds(V @ rotz(dir_angle(d)).T)
                l, t = math.ceil(-x0) + 4, math.ceil(-y0) + 4
                lst.append((k, d, ob, l + math.ceil(x1) + 5, t + math.ceil(y1) + 4, l, t))
    area = sum(c[3] * c[4] for q in todo for c in q)
    W = int(max(math.sqrt(area * 1.15), max(c[3] for q in todo for c in q)))
    cells, Hb, H = [], 0, 0
    for lst in todo:
        lst.sort(key=lambda c: -c[4])
        pos, H = shelves([(c[3], c[4]) for c in lst], W, H)
        for (k, d, ob, w, h, l, t), (X, Y) in zip(lst, pos):
            instance(ob, place(X + l, Y + t), dir_angle(d))
            cells.append((k, d, X, Y, w, h, l, t, lst is todo[0]))
        if lst is todo[0]:
            Hb = H
    return cells, W, Hb, H
