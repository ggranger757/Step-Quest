"""Step Quest battle music generator (3.14.2): 10 original instrumentals, synthesized from scratch.
5 dark synthwave tracks and 5 cyberpunk chiptune RPG tracks. Every note is composed and synthesized here
(no samples). Usage: python3 gen.py OUTDIR"""
import sys, os, subprocess, json
import numpy as np
from scipy import signal as sg

SR = 44100
mtof = lambda m: 440.0 * 2 ** ((m - 69) / 12)
MODES = {
    'minor': [0, 2, 3, 5, 7, 8, 10], 'harm': [0, 2, 3, 5, 7, 8, 11], 'dorian': [0, 2, 3, 5, 7, 9, 10],
    'phryg': [0, 1, 3, 5, 7, 8, 10],
    'major': [0, 2, 4, 5, 7, 9, 11], 'lyd': [0, 2, 4, 6, 7, 9, 11],
}

# ---------- oscillators ----------
def _blep(ph, dt):
    out = np.zeros_like(ph)
    m = ph < dt; t = ph[m] / dt[m] if np.ndim(dt) else ph[m] / dt; out[m] = t + t - t * t - 1
    m2 = ph > 1 - (dt if not np.ndim(dt) else dt); t = (ph[m2] - 1) / (dt[m2] if np.ndim(dt) else dt); out[m2] = t * t + t + t + 1
    return out

def phase(freq, n, ph0=0.0):
    f = np.broadcast_to(np.asarray(freq, float), (n,)) if np.ndim(freq) else np.full(n, float(freq))
    return (ph0 + np.cumsum(f) / SR) % 1.0, f / SR

def saw(freq, n, ph0=0.0):
    ph, dt = phase(freq, n, ph0)
    return 2 * ph - 1 - _blep(ph, dt)

def pulse(freq, n, duty=0.5, ph0=0.0, blep=True):
    ph, dt = phase(freq, n, ph0)
    if not blep: return np.where(ph < duty, 1.0, -1.0)
    s1 = 2 * ph - 1 - _blep(ph, dt)
    ph2 = (ph + 1 - duty) % 1.0
    s2 = 2 * ph2 - 1 - _blep(ph2, dt)
    return (s1 - s2) * 0.5

def tri4(freq, n):   # NES-style 4-bit stepped triangle
    ph, _ = phase(freq, n)
    tri = 1 - 4 * np.abs(ph - 0.5)
    return np.round((tri + 1) * 7.5) / 7.5 - 1

def lp(x, fc, order=2):
    fc = min(max(fc, 30), SR * 0.45)
    b, a = sg.butter(order, fc / (SR / 2))
    return sg.lfilter(b, a, x)

def hp(x, fc, order=2):
    b, a = sg.butter(order, fc / (SR / 2), 'high')
    return sg.lfilter(b, a, x)

def bp(x, lo, hi):
    b, a = sg.butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band')
    return sg.lfilter(b, a, x)

def adsr(n, a=0.005, d=0.1, s=0.7, r=0.1, gate=None):
    gate = n if gate is None else min(gate, n)
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-6), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-6)))
    g = gate / SR
    rel = np.exp(-np.maximum(0, t - g) / max(r, 1e-6))
    eg = (s + (1 - s) * np.exp(-(g - a) / max(d, 1e-6))) if g > a else g / max(a, 1e-6)
    return np.where(t < g, e, eg * rel)

# ---------- effects ----------
def make_ir(sec, decay, seed, bright=6000):
    r = np.random.default_rng(seed); n = int(sec * SR)
    t = np.arange(n) / SR
    ir = np.stack([r.standard_normal(n), r.standard_normal(n)]) * np.exp(-t / decay)
    ir = np.stack([lp(ir[0], bright), lp(ir[1], bright)]); ir[:, : int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))

def reverb(x, ir, wet):   # x: (2, n)
    out = np.stack([sg.fftconvolve(x[i], ir[i])[: x.shape[1]] for i in range(2)])
    return x + wet * out

def delay(x, sec, fb, taps=6, pingpong=True):
    d = int(sec * SR); out = x.copy()
    for k in range(1, taps + 1):
        g = fb ** k; sh = np.zeros_like(x)
        if d * k >= x.shape[1]: break
        src = x if not pingpong else (x[::-1] if k % 2 else x)
        sh[:, d * k:] = src[:, : -d * k] * g
        out += sh
    return out

def pan2(mono, p):   # p -1..1
    a = (p + 1) * np.pi / 4
    return np.stack([mono * np.cos(a), mono * np.sin(a)])

class Bus:
    def __init__(self, n): self.x = np.zeros((2, n))
    def add(self, sig, at, p=0.0, g=1.0):   # at: seconds
        at = int(round(at * SR)); n = min(len(sig), self.x.shape[1] - at)
        if n <= 0: return
        self.x[:, at: at + n] += pan2(sig[:n] * g, p)

# ---------- drums ----------
def kick(rng, punch=1.0, dec=0.32, chip=False):
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 45 + 130 * np.exp(-t / 0.035) * punch
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) if not chip else np.sign(np.sin(ph)) * 0.6) * np.exp(-t / dec)
    x[: 200] += rng.standard_normal(200) * np.linspace(0.6, 0, 200)
    return np.tanh(x * 1.6)

def snare(rng, tone=185, dec=0.16, chip=False):
    n = int(0.4 * SR); t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    if chip:   # NES-ish noise: held random values
        hold = 6; nz = np.repeat(rng.choice([-1.0, 1.0], n // hold + 1), hold)[:n]
    x = bp(nz, 900, 7000) * np.exp(-t / dec) * 0.9 + np.sin(2 * np.pi * tone * t) * np.exp(-t / 0.05) * 0.6
    return x

def clap(rng):
    n = int(0.3 * SR); t = np.arange(n) / SR; nz = bp(rng.standard_normal(n), 1000, 5000)
    env = sum(np.exp(-np.maximum(0, t - o) / 0.008) * (t >= o) for o in (0, 0.011, 0.022)) + np.exp(-np.maximum(0, t - 0.03) / 0.09) * (t >= 0.03)
    return nz * env * 0.6

def hat(rng, open_=False, chip=False):
    n = int((0.25 if open_ else 0.06) * SR); t = np.arange(n) / SR
    nz = rng.standard_normal(n) if not chip else np.repeat(rng.choice([-1.0, 1.0], n // 2 + 1), 2)[:n]
    return hp(nz, 7000) * np.exp(-t / (0.09 if open_ else 0.018)) * 0.5

# ---------- music theory ----------
def scale_notes(root, mode):
    st = MODES[mode]; return sorted({root + 12 * o + s for o in range(-3, 4) for s in st})

def chord(root, mode, deg, n=3, oct_=0):
    st = MODES[mode]
    return [root + 12 * oct_ + st[(deg + 2 * k) % 7] + 12 * ((deg + 2 * k) // 7) for k in range(n)]

def nearest(notes, target): return min(notes, key=lambda m: (abs(m - target), m))

def make_hook(rng, root, mode, prog, rhythms, lo, hi):
    """A catchy 4-bar phrase: a 1-bar motif, its answer, the motif over the 3rd chord, and a cadence. Returns
    [(bar, step16, len16, midi)]"""
    sc = [m for m in scale_notes(root, mode) if lo <= m <= hi]
    rh = rhythms[rng.integers(len(rhythms))]
    # contour of the motif: steps in scale degrees
    shape = [0] + list(rng.choice([-2, -1, 1, 2, 3, -3], len(rh) - 1, p=[.15, .25, .25, .15, .1, .1]))
    def motif(bar, deg, var=0):
        ct = chord(root, mode, deg, 3, 1)
        start = nearest([m for m in sc if (m - root) % 12 in [(c - root) % 12 for c in ct]], (lo + hi) // 2 + 2)
        i = sc.index(start); out = []
        for k, (st, ln) in enumerate(rh):
            i = max(0, min(len(sc) - 1, i + int(shape[k]) + (var if k == len(rh) - 1 else 0)))
            m = sc[i]
            if st % 4 == 0:   # strong beats land on chord tones
                m = nearest([x for x in sc if (x - root) % 12 in [(c - root) % 12 for c in ct]], m)
            out.append((bar, st, ln, m))
        return out
    ph = motif(0, prog[0]) + motif(1, prog[1], var=-1) + motif(2, prog[2])
    cad = nearest([m for m in sc if (m - root) % 12 == 0], (lo + hi) // 2)
    ph += [(3, 0, 4, nearest(sc, cad + 4)), (3, 4, 4, nearest(sc, cad + 2)), (3, 8, 8, cad)]
    return ph

def lufs(pcm):
    r = subprocess.run(['ffmpeg', '-nostats', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=pcm, capture_output=True)
    import re; m = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr.decode()); return float(m[-1])

def write_mp3(x, path, title, kbps=128, target=-14.0):
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.5
    pcm = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes()
    gain = target - lufs(pcm)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-af', f'volume={gain:.2f}dB,alimiter=limit=0.89:level=false',
                    '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', '-metadata', f'title={title}', '-metadata', 'artist=Step Quest',
                    path], input=pcm, check=True)

def master(x, drive=1.4):
    x = x - x.mean(axis=1, keepdims=True)
    x = np.tanh(x / (np.percentile(np.abs(x), 99.7) + 1e-9) * drive) / np.tanh(drive)
    return x

# ---------- dark synthwave ----------
def darkwave(spec, seed):
    rng = np.random.default_rng(seed)
    bpm, root, mode, prog = spec['bpm'], spec['root'], spec['mode'], spec['prog']
    bar = 4 * 60 / bpm; s16 = bar / 16
    plan = spec['plan']   # list of section names, 4 bars each
    nb = 4 * len(plan); N = int((nb * bar + 0.05) * SR)
    drums, bass, pads, lead, arp = Bus(N), Bus(N), Bus(N), Bus(N), Bus(N)
    K, S, C = kick(rng, 1.0, 0.3), snare(rng, 170, 0.18), clap(rng)
    HC, HO = hat(rng), hat(rng, True)
    hook = make_hook(rng, root, mode, prog, spec['rhythms'], root + 12, root + 26)
    cache = {}
    def pad_chord(deg, ln):
        key = (deg, round(ln, 3))
        if key not in cache:
            n = int(ln * SR); sig = np.zeros(n)
            for m in chord(root, mode, deg, 4 if spec.get('sev') else 3, 0):
                for dt in (-0.09, 0.0, 0.11):
                    sig += saw(mtof(m + 12) * 2 ** (dt / 12), n, rng.random())
            sig = lp(sig, spec.get('padcut', 1400)) * adsr(n, 0.4, 1.0, 0.85, 0.6, int(n * 0.92)) * 0.07
            cache[key] = sig
        return cache[key]
    kicks = []
    for b in range(nb):
        sec = plan[b // 4]; t0 = b * bar; deg = prog[b % len(prog)]
        full = sec in ('A', 'B', 'C'); has_d = sec != 'intro' or b % 4 >= 2
        # drums: four on the floor (or half-time), snare/clap on 2 and 4 with gated verb
        if has_d:
            for q in range(4):
                if spec['kick'] == 'four' or q in (0, 2) or (q == 3 and b % 2):
                    drums.add(K, t0 + q * bar / 4, 0, 1.0); kicks.append(t0 + q * bar / 4)
            for q in (1, 3):
                if full or sec == 'break': drums.add(S, t0 + q * bar / 4, 0.05, 0.55); drums.add(C, t0 + q * bar / 4, -0.1, 0.4)
            for k in range(16):
                if full and (k % 2 == 0 or spec.get('h16')): drums.add(HC, t0 + k * s16, 0.35, (0.35 + 0.25 * (k % 4 == 2)) * (0.55 if k % 2 else 1))
                if full and k % 8 == 6 and spec.get('ohat'): drums.add(HO, t0 + k * s16, -0.3, 0.25)
        # bass: rolling 16ths (EBM) or 8th-note octaves; filter opens through the bar
        bnotes = chord(root, mode, deg, 1, spec.get('boct', -2))[0]
        steps = range(16) if spec['bass'] == 'ebm' else range(0, 16, 2)
        if sec != 'outro' or b % 4 < 2:
            for k in steps:
                m = bnotes + (12 if spec['bass'] == 'oct' and k % 4 == 2 else 0)
                ln = int(s16 * SR * (0.9 if spec['bass'] == 'ebm' else 1.8))
                acc = 1.0 if k % 4 == 0 else 0.7
                osc = saw(mtof(m), ln) + 0.5 * pulse(mtof(m) * 1.003, ln, 0.5)
                cut = spec['bcut'] * (0.7 + 0.6 * (k / 16)) * acc
                env = adsr(ln, 0.002, 0.08, 0.3, 0.03)
                bright = lp(osc, cut * 2.5) * np.exp(-np.arange(ln) / SR / 0.05)
                sig = (lp(osc, cut) + bright * 0.6) * env * 0.33 * acc
                if spec.get('bdrive'): sig = np.tanh(sig * spec['bdrive']) / np.tanh(spec['bdrive']) * 0.33   # 3.16.13: grit
                bass.add(sig * spec.get('bgain', 1.0), t0 + k * s16, 0, 1)
            # 3.16.13: a sine sub an octave below, one note per beat, for weight on phones and headphones
            if spec.get('sub'):
                for q in range(4):
                    ln = int(bar / 4 * SR * 0.95); tt = np.arange(ln) / SR
                    sub = np.sin(2 * np.pi * mtof(bnotes - (12 if bnotes >= 36 else 0)) * tt) * adsr(ln, 0.004, 0.1, 0.85, 0.05) * spec['sub']
                    bass.add(sub, t0 + q * bar / 4, 0, 1)
        # breath: band-passed noise shaped like a whispered vowel, swelling over each bar (3.16.12)
        if spec.get('breath') and sec in ('A', 'B', 'C', 'drop'):
            n = int(bar * SR * 1.1); nz = rng.standard_normal(n)
            f0 = mtof(chord(root, mode, deg, 1, 1)[0])
            vow = bp(nz, f0 * 1.9, f0 * 2.6) * 0.6 + bp(nz, 900, 1300) * 0.4 + bp(nz, 2300, 2900) * 0.18
            sw = np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5
            pads.add(vow * sw * 0.05, t0, (-0.3 if b % 2 else 0.3), 1)
        # pads: the chord for the whole bar
        if sec != 'drop': pads.add(pad_chord(deg, bar * 1.05), t0, 0, 1)
        # arpeggio (sections B/C): chord tones in 16ths, quiet and delayed
        if sec in ('B', 'C') and spec.get('arp'):
            ct = chord(root, mode, deg, 3, 1)
            for k in range(16):
                m = ct[[0, 1, 2, 1][k % 4]] + (12 if k >= 8 and spec['arp'] == 'up' else 0)
                ln = int(s16 * SR * 0.8)
                sig = lp(pulse(mtof(m), ln, 0.3), 3200) * adsr(ln, 0.002, 0.06, 0.2, 0.04) * 0.10
                arp.add(sig, t0 + k * s16, 0.4 if k % 2 else -0.4, 1)
        # lead: the hook in A and C (an octave down in B, sparser)
        if sec in ('A', 'C', 'B'):
            pb = b % 4
            for (hb, st, ln16, m) in hook:
                if hb != pb: continue
                if spec.get('sparse') and pb % 2: continue
                if sec == 'B' and st % 8: continue
                mm = m - (12 if sec == 'B' else 0)
                ln = int(ln16 * s16 * SR); tail = int(0.35 * SR)
                n = ln + tail; tt = np.arange(n) / SR
                vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * tt) * np.minimum(1, tt / 0.3)
                osc = saw(mtof(mm) * vib, n) + saw(mtof(mm) * vib * 1.004, n, 0.3)
                sig = lp(osc, spec.get('leadcut', 2600)) * adsr(n, 0.01, 0.3, 0.6, 0.25, ln) * 0.12
                lead.add(sig, t0 + st * s16, 0.1, 1)
    # sidechain pump on bass and pads
    t = np.arange(N) / SR; duck = np.ones(N)
    for k in kicks:
        i = int(k * SR); j = min(N, i + int(0.3 * SR)); duck[i:j] = np.minimum(duck[i:j], 1 - 0.55 * np.exp(-(t[i:j] - k) / 0.09))
    bass.x *= 1 - (1 - duck) * spec.get('bduck', 1.0); pads.x *= duck
    irL, irS = make_ir(3.2, 1.1, seed, 5000), make_ir(0.35, 0.6, seed + 1, 7000)
    dr = drums.x.copy()
    mix = (dr + 0.25 * np.stack([sg.fftconvolve(dr[i], irS[i])[:N] for i in range(2)]) + bass.x * 1.0
           + reverb(pads.x, irL, 0.5) + reverb(delay(lead.x, 3 * s16, 0.38), irL, 0.55) + reverb(delay(arp.x, 3 * s16, 0.3), irL, 0.4))
    mix = np.stack([hp(mix[0], 28), hp(mix[1], 28)])
    return master(mix, 0.8)

# ---------- cyberpunk chiptune ----------
def chip(spec, seed):
    rng = np.random.default_rng(seed)
    bpm, root, mode, prog = spec['bpm'], spec['root'], spec['mode'], spec['prog']
    bar = 4 * 60 / bpm; s16 = bar / 16
    plan = spec['plan']; nb = 4 * len(plan); N = int((nb * bar + 0.05) * SR)
    drums, bass, arpb, lead, harm = Bus(N), Bus(N), Bus(N), Bus(N), Bus(N)
    K, S, H = kick(rng, 1.3, 0.12, chip=True), snare(rng, 220, 0.09, chip=True), hat(rng, chip=True)
    hook = make_hook(rng, root, mode, prog, spec['rhythms'], root + 12, root + 28)
    for b in range(nb):
        sec = plan[b // 4]; t0 = b * bar; deg = prog[b % len(prog)]; pb = b % 4
        full = sec in ('A', 'B', 'C')
        # drums: driving kick, backbeat noise snare, 8th/16th hats
        if sec != 'intro' or pb >= 2:
            for k in range(16):
                if k in spec['kpat']: drums.add(K, t0 + k * s16, 0, 0.9)
                if k in (4, 12) and (full or sec == 'break'): drums.add(S, t0 + k * s16, 0, 0.6)
                if full and (k % 2 == 0 or spec.get('h16')): drums.add(H, t0 + k * s16, 0.2, 0.3 if k % 4 else 0.45)
            if pb == 3 and full:   # fill
                for k in (13, 14, 15): drums.add(S, t0 + k * s16, 0, 0.45)
        # triangle bass: 8ths with octave hops
        r = chord(root, mode, deg, 1, -1)[0]
        for k in range(0, 16, 2):
            m = r + (12 if k in spec['bhop'] else 0)
            ln = int(s16 * SR * 1.7)
            bass.add(tri4(mtof(m), ln) * adsr(ln, 0.001, 0.2, 0.8, 0.02) * 0.42, t0 + k * s16, 0, 1)
        # fast arpeggio (32nds) on a thin pulse
        if sec != 'intro' or pb >= 1:
            ct = chord(root, mode, deg, 3, 1)
            seq = [ct[0], ct[1], ct[2], ct[1] + 0, ct[0] + 12, ct[2], ct[1], ct[2]]
            n32 = s16 / 2
            for k in range(32):
                m = seq[k % len(seq)]; ln = int(n32 * SR * 0.95)
                arpb.add(pulse(mtof(m), ln, 0.125) * adsr(ln, 0.0005, 0.03, 0.5, 0.005) * 0.07, t0 + k * n32, -0.25, 1)
        # lead hook (A, C) on a 25%/50% pulse with vibrato; B = counter melody a third up on a second channel
        if sec in ('A', 'C', 'B', 'outro'):
            for (hb, st, ln16, m) in hook:
                if hb != pb: continue
                if sec == 'outro' and hb > 1: continue
                ln = int(ln16 * s16 * SR * 0.92); tt = np.arange(ln) / SR
                vib = 1 + 0.006 * np.sin(2 * np.pi * 6.5 * tt) * (tt > 0.12)
                duty = 0.25 if sec != 'C' else 0.5
                sig = pulse(mtof(m) * vib, ln, duty) * adsr(ln, 0.002, 0.15, 0.7, 0.02) * 0.16
                lead.add(sig, t0 + st * s16, 0.15, 1)
                if sec in ('B', 'C'):
                    sc = scale_notes(root, mode); i = sc.index(nearest(sc, m)); h2 = sc[min(len(sc) - 1, i + 2)]
                    harm.add(pulse(mtof(h2) * vib, ln, 0.25) * adsr(ln, 0.002, 0.15, 0.6, 0.02) * 0.09, t0 + st * s16, -0.35, 1)
    ir = make_ir(1.2, 0.35, seed, 6000)
    mix = drums.x + bass.x + reverb(arpb.x, ir, 0.25) + reverb(delay(lead.x, 3 * s16, 0.3, 3), ir, 0.2) + reverb(harm.x, ir, 0.25)
    # a touch of bit-crush grit for the cyberpunk edge
    mix = np.stack([lp(hp(mix[0], 30), 11000), lp(hp(mix[1], 30), 11000)])
    return master(mix, 0.7)

R1 = [[(0, 3), (4, 2), (6, 2), (8, 4), (12, 4)], [(0, 2), (2, 2), (4, 4), (10, 2), (12, 4)], [(0, 6), (6, 2), (8, 2), (10, 6)]]
R2 = [[(0, 2), (2, 1), (3, 1), (4, 2), (6, 2), (8, 3), (11, 1), (12, 4)], [(0, 1), (1, 1), (2, 2), (4, 2), (6, 1), (7, 3), (10, 2), (12, 2), (14, 2)],
      [(0, 3), (3, 3), (6, 2), (8, 2), (10, 2), (12, 4)]]
SPECS = [
    ('dw_night_shift', 'Night Shift', 'dw', dict(bpm=104, root=45, mode='minor', prog=[0, 5, 2, 6], kick='four', bass='ebm', bcut=520, rhythms=R1, arp='up', ohat=True, plan=['intro', 'A', 'A', 'B', 'C', 'drop', 'C', 'outro'])),
    ('dw_cold_signal', 'Cold Signal', 'dw', dict(bpm=112, root=40, mode='phryg', prog=[0, 1, 0, 6], kick='four', bass='ebm', bcut=420, rhythms=R1, arp='up', plan=['intro', 'A', 'B', 'A', 'C', 'C', 'outro'])),
    ('dw_glass_hours', 'Glass Hours', 'dw', dict(bpm=98, root=50, mode='dorian', prog=[0, 3, 0, 4], kick='half', bass='oct', bcut=700, rhythms=R1, arp='up', sev=True, padcut=1800, plan=['intro', 'A', 'A', 'B', 'B', 'C', 'outro'])),
    ('dw_velvet_static', 'Velvet Static', 'dw', dict(bpm=108, root=43, mode='harm', prog=[0, 5, 3, 4], kick='four', bass='ebm', bcut=600, rhythms=R1, arp='down', ohat=True, leadcut=3200, plan=['intro', 'A', 'B', 'C', 'drop', 'A', 'C', 'outro'])),
    ('dw_afterimage', 'Afterimage', 'dw', dict(bpm=100, root=48, mode='minor', prog=[5, 6, 0, 0], kick='four', bass='oct', bcut=560, rhythms=R1, arp='up', sev=True, plan=['intro', 'A', 'A', 'B', 'C', 'C', 'outro'])),
    ('cp_chrome_district', 'Chrome District', 'cp', dict(bpm=148, root=57, mode='minor', prog=[0, 5, 6, 4], kpat=[0, 6, 8, 10], bhop=[2, 6, 10, 14], rhythms=R2, plan=['intro', 'A', 'A', 'B', 'C', 'break', 'A', 'B', 'C', 'outro'])),
    ('cp_data_heist', 'Data Heist', 'cp', dict(bpm=156, root=52, mode='harm', prog=[0, 0, 5, 4], kpat=[0, 3, 8, 11], bhop=[4, 12], h16=True, rhythms=R2, bits=6, plan=['intro', 'A', 'B', 'A', 'C', 'break', 'C', 'B', 'C', 'C', 'outro'])),
    ('cp_neon_dungeon', 'Neon Dungeon', 'cp', dict(bpm=138, root=50, mode='dorian', prog=[0, 3, 4, 0], kpat=[0, 8, 10], bhop=[2, 10], rhythms=R2, plan=['intro', 'A', 'A', 'B', 'C', 'B', 'C', 'outro'])),
    ('cp_byte_runner', 'Byte Runner', 'cp', dict(bpm=162, root=55, mode='minor', prog=[0, 6, 5, 6], kpat=[0, 4, 8, 12], bhop=[2, 6, 10, 14], h16=True, rhythms=R2, plan=['intro', 'A', 'B', 'A', 'C', 'break', 'A', 'B', 'C', 'C', 'outro'])),
    # 3.16.12: the app's theme (first open and onboarding): an original cold darkwave / EBM piece: a dry four-on-the-floor
    # machine, a dark 16th-note sequenced bass, a slow two-chord minor vamp, a whispered breath layer and a sparse, delayed lead. (Merlin's music is the user's own track, assets/music/merlin.mp3.)
    ('app_theme', 'Step Quest Theme', 'dw', dict(bpm=112, root=41, mode='minor', prog=[0, 0, 5, 5, 0, 0, 6, 6], kick='four', bass='ebm', bcut=520, boct=-1, bgain=1.4, bdrive=2.2, sub=0.3, bduck=0.6, rhythms=R1, h16=True, breath=True, sparse=True, padcut=950, leadcut=2000, plan=['intro', 'A', 'A', 'B', 'C', 'C', 'drop', 'C', 'C', 'outro'])),
    ('cp_overclock', 'Overclock', 'cp', dict(bpm=144, root=53, mode='phryg', prog=[0, 1, 6, 0], kpat=[0, 6, 8, 14], bhop=[6, 14], rhythms=R2, bits=6, plan=['intro', 'A', 'A', 'B', 'C', 'break', 'A', 'B', 'C', 'outro'])),
]

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); only = sys.argv[2:]
    info = []
    for i, (fid, title, kind, spec) in enumerate(SPECS):
        if only and fid not in only: continue
        x = darkwave(spec, 1000 + i) if kind == 'dw' else chip(spec, 2000 + i)
        write_mp3(x, os.path.join(out, fid + '.mp3'), title)
        info.append({'file': fid + '.mp3', 'title': title, 'sec': round(x.shape[1] / SR, 1)})
        print(fid, title, round(x.shape[1] / SR, 1), 's', flush=True)
    json.dump(info, open(os.path.join(out, 'tracks.json'), 'w'), indent=1)
