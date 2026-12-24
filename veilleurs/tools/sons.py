"""Fabrique les bruitages et ambiances du jeu par synthèse (numpy + scipy + ffmpeg). Usage : python3 tools/sons.py [nom…], puis node tools/paquets.mjs"""
import sys, subprocess, os, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; OUT = os.path.join(os.path.dirname(__file__), 'sons'); R = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: R.standard_normal(int(d * SR))
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
env = lambda d, a, k: (1 - np.exp(-T(d) / a)) * np.exp(-T(d) * k)
def modes(d, l, a=.001): # résonances (fréquence, amplitude, amortissement)
    t = T(d); return sum(g * np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t * k) for f, g, k in l) * (1 - np.exp(-t / a))
def mix(d, *p): # (instant, son, gain)
    o = np.zeros(int(d * SR));
    for at, s, g in p:
        i = int(at * SR); n = min(len(s), len(o) - i)
        if n > 0: o[i:i + n] += s[:n] * g
    return o
def slow(d, f, lo=0., hi=1.): # courbe lente aléatoire
    n = max(4, int(d * f) + 3); k = R.random(n); x = np.linspace(0, n - 1, int(d * SR)); i = np.minimum(x.astype(int), n - 2); u = x - i; u = u * u * (3 - 2 * u); return lo + (hi - lo) * (k[i] * (1 - u) + k[i + 1] * u)
def room(x, d=1.2, w=.3, f=3000): ir = lp(noise(d) * np.exp(-T(d) * 5 / d), f); ir /= np.sqrt((ir ** 2).sum()); y = fftconvolve(x, ir)[:len(x) + int(d * SR * .8)]; y[:len(x)] = y[:len(x)] * w + x * (1 - w * .5); y[len(x):] *= w; return y
def bois(d=.4, f=150, h=1.): return modes(d, [(f * r * (1 + R.normal() * .03), g * h, k) for r, g, k in [(1, 1, 26), (1.62, .6, 34), (2.4, .4, 45), (3.7, .25, 60), (5.3, .12, 80)]])
def grince(d, f0, f1, g=1.): # charnière : impulsions frottées dans des résonances
    t = T(d); f = f0 + (f1 - f0) * np.sin(np.pi * t / d) + slow(d, 9, -f0 * .12, f0 * .12); ph = np.cumsum(f) / SR; imp = np.diff(np.floor(ph), prepend=0) * (.5 + R.random(len(t)) * .5); return (bp(imp, 420, 900) * 1. + bp(imp, 1100, 1700) * .8 + bp(imp, 2300, 3000) * .35) * np.sin(np.pi * t / d) ** .6 * slow(d, 7, .3, 1) * g * 9
def pas(m, i):
    if m == 'bois': return mix(.42, (0, lp(noise(.05) * env(.05, .001, 70), 900), 1.4), (0, bois(.3, 92 + i * 9), .55), (.07 + i * .008, bp(noise(.12) * env(.12, .01, 40), 500, 2600), .22), (.075, bois(.2, 160 + i * 14), .16), (.09, grince(.24, 130 + i * 22, 175), .10 if i % 2 else 0))
    if m == 'pierre': return mix(.34, (0, lp(noise(.05) * env(.05, .0008, 80), 1500), 1.2), (0, modes(.1, [(170 + i * 12, .5, 60), (410, .2, 90)]), .7), (.055 + i * .006, bp(noise(.16) * env(.16, .012, 34), 1400, 5200), .24))
    g = noise(.4) * env(.4, .02, 13) * (slow(.4, 60) ** 3) * 3; return mix(.42, (0, bp(g, 900, 5200), .8), (0, lp(noise(.08) * env(.08, .002, 45), 400), 1.), *[(R.random() * .24, bp(noise(.02) * env(.02, .0004, 260), 1500, 7500), .8) for _ in range(16)])
def cloche(d, f, k=2.): return modes(d, [(f, 1, k), (f * 2.0, .45, k * 1.6), (f * 2.76, .35, k * 2.2), (f * 5.4, .12, k * 4)], .003)
def souffle(d, a, b, at=.4, k=1.): t = T(d) / d; e = np.where(t < at, t / at, (1 - t) / (1 - at)) ** 1.6; return bp(noise(d), a, b) * e * k
def voixfant(d, f, v): # voyelle soufflée, lointaine
    t = T(d); ph = 2 * np.pi * np.cumsum(f * (1 + .012 * np.sin(2 * np.pi * 5 * t) + slow(d, 3, -.02, .02))) / SR; s = sum(np.sin(ph * n) / n ** 1.2 for n in range(1, 18)) + noise(d) * .5; return sum(bp(s, x * .9, x * 1.1) * g for x, g in v) * np.sin(np.pi * np.minimum(1, t / d)) ** 1.2
A = [(700, 1), (1150, .6), (2500, .2)]; O = [(430, 1), (820, .6), (2500, .1)]; U = [(320, 1), (700, .3), (2300, .06)]
S = {
 'cran': lambda: mix(.12, (0, modes(.1, [(1900, .5, 90), (3300, .4, 120), (720, .5, 70)]), 1), (0, hp(noise(.01) * env(.01, .0003, 500), 2000), .8)),
 'prise': lambda: mix(.4, (0, bp(noise(.2) * env(.2, .03, 22), 600, 3000), .5), (.05, bois(.2, 240), .5), (.14, bp(noise(.16) * env(.16, .03, 26), 900, 4000), .25)),
 'refus': lambda: mix(.4, (0, bois(.25, 110), .9), (.10, bois(.25, 98), .7), (.1, modes(.12, [(900, .2, 60)]), .5)),
 'papier': lambda: mix(.7, *[(R.random() * .42, bp(noise(.09) * env(.09, .006, 50), 1600 + R.random() * 900, 8500), .25 + R.random() * .5) for _ in range(20)], (0, bp(noise(.6) * np.sin(np.pi * T(.6) / .6) ** 2 * slow(.6, 25) ** 2, 1500, 7500), .5)),
 'poignee': lambda: mix(1.1, (0, modes(.2, [(640, .4, 40), (1480, .3, 55), (2650, .2, 70)]), .8), (.08, grince(.55, 95, 150), .5), (.6, modes(.25, [(420, .7, 40), (1130, .4, 50), (2100, .2, 60)]), 1), (.61, bois(.3, 120), .6)),
 'porte': lambda: room(mix(2.1, (0, modes(.2, [(520, .5, 40), (1300, .3, 55)]), .8), (.18, grince(1.5, 58, 118), .75), (.5, lp(noise(1.2) * np.sin(np.pi * T(1.2) / 1.2), 260), .25), (1.72, bois(.36, 74), 1.)), 1.1, .3, 1800),
 'cordon': lambda: mix(.9, (0, bp(noise(.4) * np.sin(np.pi * T(.4) / .4) * slow(.4, 40), 500, 2200), .5), (.3, modes(.2, [(700, .5, 45), (1650, .3, 60)]), .8), (.42, cloche(.48, 1240, 7), .25)),
 'levier': lambda: room(mix(1.2, (0, grince(.5, 62, 90), .5), (.42, modes(.7, [(148, 1, 9), (391, .6, 12), (873, .35, 16), (1710, .2, 25)]), 1), (.42, lp(noise(.06) * env(.06, .001, 60), 1200), 1.2)), 1.2, .25, 2200),
 'metal': lambda: room(modes(1.4, [(212, .8, 5), (540, .7, 6), (921, .5, 7), (1580, .35, 9), (2790, .2, 13)]) + mix(1.4, (0, noise(.02) * env(.02, .0005, 200), .8)), 1.4, .3, 2600),
 'souffle': lambda: mix(1.3, (0, souffle(1.2, 300, 1800, .3), 1), (0, souffle(1.2, 1800, 5200, .25), .15)),
 'ping': lambda: room(cloche(1.3, 880, 4) + mix(1.3, (.11, cloche(1.1, 1318.5, 4.5), .8)), 1.2, .35, 5000),
 'etape': lambda: room(mix(2.8, (0, cloche(2.6, 293.7, 1.7), .8), (.16, cloche(2.5, 440, 1.8), .55), (.34, cloche(2.4, 587.3, 2), .4), (0, souffle(2.2, 200, 900, .2), .3)), 1.8, .4, 4500),
 'plouf': lambda: room(mix(1.5, (0, bp(noise(.7) * env(.7, .01, 8), 300, 2600), 1), (.03, lp(noise(.4) * env(.4, .01, 12), 220), 1.6), *[(.25 + R.random() * .8, (lambda f, d: np.sin(2 * np.pi * f * T(d) * (1 + T(d) * 6)) * env(d, .004, 40))(420 + R.random() * 700, .09), .25) for _ in range(11)]), 1.1, .3, 3000),
 'libere': lambda: room(mix(2.4, (0, bp(noise(.5) * env(.5, .01, 12) * slow(.5, 50), 900, 5200), .6), *[(.05 + i * .07, cloche(1.6, 523.25 * 2 ** (n / 12), 2.6), .3) for i, n in enumerate([0, 3, 7, 12, 15, 19])]), 1.6, .4, 5000),
 'pouvoir0': lambda: room(mix(1.9, (0, souffle(1.5, 120, 700, .12), 1.6), (0, souffle(1.2, 900, 4200, .10), .35), (0, modes(1.6, [(98, .7, 2.6), (196, .45, 3), (294, .25, 3.6), (588, .12, 4.4)], .05), .7), *[(R.random() * .8, bp(noise(.02) * env(.02, .0005, 250), 1500, 6000), .5) for _ in range(14)]), 1.3, .3, 3500),
 'pouvoir1': lambda: room(modes(2.4, [(440, 1, 1.6), (441.6, .7, 1.6), (880, .12, 3), (2756, .12, 9), (220, .35, 1.9)], .004) + mix(2.4, (0, noise(.01) * env(.01, .0004, 400), .4)), 1.6, .35, 6000),
 'vibre': lambda: modes(1.5, [(440, .8, 2.6), (442, .6, 2.6), (2756, .05, 12)], .02),
 'apaise': lambda: room(mix(2.6, (0, souffle(1.9, 500, 2600, .15), .5), (0, voixfant(1.5, 392, A), .5), *[(.1 + i * .13, cloche(1.6, 659.3 * 2 ** (n / 12), 2.4), .18) for i, n in enumerate([0, 5, 9, 12])]), 2., .5, 5000),
 'petit': lambda: room(voixfant(1.7, 330, O) + voixfant(1.7, 392, U) * .5, 2., .6, 3000),
 'suie': lambda: room(mix(1.6, (0, souffle(1.4, 180, 900, .5) * slow(1.4, 14, .2, 1), 1.2), (0, lp(noise(1.5) * slow(1.5, 26) ** 2, 160), 1.), *[(R.random() * 1.2, bois(.06, 700 + R.random() * 500), .16) for _ in range(12)]), 1.2, .35, 1800),
 'poussiere': lambda: mix(1.5, (0, souffle(1.4, 1200, 6500, .12) * slow(1.4, 40, .4, 1), .8), (0, souffle(1.2, 200, 700, .15), .5)),
 'elan': lambda: room(mix(1.3, (0, souffle(1.1, 160, 1000, .75), 1.4), (.1, voixfant(1., np.linspace(120, 175, SR), O), .35)), 1.1, .35, 1800),
 'prend': lambda: room(mix(1.5, (0, lp(noise(.5) * env(.5, .01, 9), 240), 1.6), (0, bp(noise(1.) * env(1., .03, 5) * slow(1., 18), 300, 1500), .7), (.05, bois(.4, 70), .6)), 1.3, .35, 1500),
 'figure': lambda: room(mix(4.6, (0, modes(4.4, [(55, 1, .8), (82.4, .7, .9), (110.6, .5, 1.), (164, .25, 1.4)], .5), 1), (0, voixfant(3.8, 98, O), .5), (.2, souffle(3.6, 150, 900, .4), .7)), 2.6, .5, 1600),
 'murmure': lambda: room(sum(bp(noise(2.4), a, b) * slow(2.4, 9, 0, 1) ** 3 * g for a, b, g in [(700, 1300, .8), (1700, 2700, .7), (3500, 6500, .4)]) * np.sin(np.pi * T(2.4) / 2.4), 1.4, .45, 4500),
}
for m in ('bois', 'pierre', 'gravier'):
    for i in range(4): S[f'pas_{m}{i + 1}'] = (lambda m=m, i=i: pas(m, i))
# ambiances : 40 s, relues à des vitesses différentes et fondues entre elles
def vent(d, a, b, g=1, f=.35): return (bp(noise(d), a, b, 1) * slow(d, f, .15, 1) ** 2 + bp(noise(d), a * 1.6, a * 2.1, 2) * slow(d, f * 1.4, 0, 1) ** 4 * 1.8) * g
def goutte(): f = 700 + R.random() * 1100; return room(np.sin(2 * np.pi * f * (T(.12) + T(.12) ** 2 * 2.4)) * env(.12, .002, 42), 1.8, .6, 4000)
def craque(): return room(mix(.8, (0, grince(.3 + R.random() * .3, 40 + R.random() * 50, 70 + R.random() * 60), .6), (R.random() * .3, bois(.3, 90 + R.random() * 90), .4)), 1.4, .6, 1400)
def sem(d, n, f, g): return [(R.random() * (d - 4), f(), g * (.35 + R.random() * .65)) for _ in range(n)]
D = 40
def vague(d): t = T(d) / d; return (lp(noise(d), 700) * 1.6 + bp(noise(d), 700, 3800) * .5 * t) * np.where(t < .35, (t / .35) ** 2, ((1 - t) / .65) ** 1.7)
AMB = {
 'vent': lambda: vent(D, 140, 620) + lp(noise(D), 110) * .5 + mix(D, *sem(D, 4, craque, .10)),
 'maison': lambda: lp(noise(D), 170) * .55 + vent(D, 180, 480, .22) + mix(D, *sem(D, 9, craque, .22)),
 'horloge': lambda: lp(noise(D), 170) * .5 + vent(D, 180, 420, .14) + mix(D, *[(i * 1. + (.02 if i % 2 else 0), room(modes(.09, [((1250 if i % 2 else 1010), .5, 70), (430, .5, 55), (2700, .2, 90)]), .9, .45, 2500), .16) for i in range(39)], *sem(D, 4, craque, .16)),
 'hotel': lambda: lp(noise(D), 140) * .55 + modes(D, [(50, .05, 0), (100, .035, 0), (150, .012, 0)]) * slow(D, .4, .3, 1) + vent(D, 260, 700, .12) + mix(D, *sem(D, 6, craque, .14), *sem(D, 3, lambda: room(voixfant(2.4, 220 + R.random() * 60, U), 2.6, .8, 900), .10)),
 'tempete': lambda: vent(D, 160, 900, 1.) + lp(noise(D), 160) * .6 + mix(D, *[(i * 6.2 + R.random() * 1.6, vague(6.5), .75) for i in range(6)]) + hp(noise(D), 3500) * .035 * slow(D, .5, .3, 1),
 'maisonmer': lambda: lp(vent(D, 160, 700, .7), 420) + lp(noise(D), 150) * .5 + mix(D, *[(i * 7. + R.random() * 1.5, lp(vague(6.5), 420), .5) for i in range(5)], *sem(D, 8, craque, .2)),
 'grotte': lambda: lp(noise(D), 150) * .6 + vent(D, 110, 300, .3) + mix(D, *sem(D, 26, goutte, .22), *[(i * 7. + R.random() * 1.5, lp(vague(6.5), 500), .3) for i in range(5)]),
 'mine': lambda: lp(noise(D), 95) * .9 + vent(D, 90, 260, .3) + mix(D, *sem(D, 12, goutte, .16), *sem(D, 6, craque, .20), *[(8 + 15 * k + j * .55 + (j // 3) * .7, room(lp(bois(.3, 120), 500), 2., .8, 700), .14) for k in range(2) for j in range(9)]),
 'theatre': lambda: lp(noise(D), 130) * .6 + vent(D, 200, 520, .12) + mix(D, *sem(D, 12, craque, .22), *sem(D, 14, lambda: room(modes(.08, [(900 + R.random() * 700, .5, 80), (2100, .3, 100)]), 1.4, .6, 3000), .10)),
}
def make(k):
    global R; R = np.random.default_rng(zlib.crc32(k.encode())); a = k.startswith('amb_'); x = (AMB[k[4:]] if a else S[k])(); x = hp(x, 28); x = x / np.abs(x).max() * (.5 if a else .85)
    if not a: n = int(.012 * SR); x[-n:] *= np.linspace(1, 0, n); 
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '56k' if a else '72k', f'{OUT}/{k}.mp3'], input=(np.clip(x, -1, 1) * 32000).astype('<i2').tobytes(), check=True); return k, round(float(np.sqrt((x ** 2).mean())), 3), round(len(x) / SR, 2)
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: print(*ex.map(make, sys.argv[1:] or [*S, *('amb_' + a for a in AMB)]))
