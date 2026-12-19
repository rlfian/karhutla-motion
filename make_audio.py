import numpy as np
import json
import wave
import subprocess
import os
from scipy.signal import butter, sosfilt

np.random.seed(42)
SR = 44100

with open('src/cues.json') as f:
    cues = json.load(f)

DUR = cues['dur']
M = cues['music']
BEAT = 60.0 / M['bpm']
BAR = BEAT * 4
N = int(DUR * SR) + SR

music = np.zeros((N, 2))
drums = np.zeros((N, 2))
sfx = np.zeros((N, 2))
vo_track = np.zeros((N, 2))

def tt(d):
    return np.arange(int(d * SR)) / SR

def place(buf, sig, t, pan=0.0, gain=1.0):
    i = int(t * SR)
    if i < 0 or i >= N:
        return
    n = min(len(sig), N - i)
    l = np.cos((pan + 1) * np.pi / 4) * 1.4142
    r = np.sin((pan + 1) * np.pi / 4) * 1.4142
    if sig.ndim == 1:
        buf[i:i+n, 0] += sig[:n] * gain * l
        buf[i:i+n, 1] += sig[:n] * gain * r
    else:
        buf[i:i+n, 0] += sig[:n, 0] * gain * l
        buf[i:i+n, 1] += sig[:n, 1] * gain * r

def filt(x, kind, f, order=3):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output='sos'), x)

def noise(d):
    return np.random.randn(int(d * SR))

def sweep_tone(d, f0, f1, curve=1.0):
    t = tt(d)
    f = f0 + (f1 - f0) * (t / d) ** curve
    return np.sin(2 * np.pi * np.cumsum(f) / SR)

def sweep_noise(d, f0, f1, q=1.6):
    x = noise(d)
    out = np.zeros_like(x)
    W = 2048
    H = 1024
    win = np.hanning(W)
    nch = max(1, len(x) // H - 1)
    for k in range(nch):
        s = k * H
        fc = f0 * (f1 / f0) ** (k / max(1, nch - 1))
        seg = x[s:s+W]
        if len(seg) < W:
            break
        out[s:s+W] += filt(seg, 'band', [max(60, fc / q), min(SR / 2 - 500, fc * q)], 2) * win
    return out / (np.max(np.abs(out)) + 1e-9)

# ---- Bunyi Dasar SFX
def kick():
    t = tt(.5)
    s = np.sin(2 * np.pi * np.cumsum(48 + 130 * np.exp(-t * 30)) / SR) * np.exp(-t * 8)
    s[:150] += np.random.randn(150) * 0.4 * np.linspace(1, 0, 150)
    return s

def clap():
    t = tt(.25)
    n = filt(noise(.25), 'band', [900, 3500], 2)
    e = np.exp(-t * 20) * 0.5
    for o in (0, .011, .022):
        e += np.exp(-np.clip(t - o, 0, None) * 120) * (t >= o)
    return n * e * 0.7

def hat(o=False):
    d = .22 if o else .07
    return filt(noise(d), 'high', 7000, 2) * np.exp(-tt(d) * (18 if o else 70)) * 0.5

def impact():
    t = tt(1.6)
    return np.sin(2 * np.pi * np.cumsum(28 + 70 * np.exp(-t * 5)) / SR) * np.exp(-t * 2.6) + filt(noise(1.6), 'low', 500, 2) * np.exp(-t * 3.2) * 0.7

def thud():
    t = tt(.35)
    return np.sin(2 * np.pi * np.cumsum(50 + 70 * np.exp(-t * 25)) / SR) * np.exp(-t * 12) + filt(noise(.35), 'low', 700, 2) * np.exp(-t * 45) * 0.6

def pop():
    t = tt(.16)
    return np.sin(2 * np.pi * np.cumsum(350 + 800 * np.exp(-t * 30)) / SR) * np.exp(-t * 30)

def plink():
    t = tt(.3)
    f = 700 + 900 * np.exp(-t * 25)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + .3 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 16)

def tick():
    return filt(noise(.03), 'high', 3000, 2) * np.exp(-tt(.03) * 160)

def bell(f, d=1.4):
    t = tt(d)
    s = 0
    for m, a, k in [(1, 1, 3), (2.76, .5, 5), (5.4, .3, 8), (8.93, .15, 12)]:
        s = s + a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k)
    return s * 0.6

def sparkle(t0, pan=0):
    for i, fq in enumerate([880, 1318, 1760, 2637, 3520]):
        place(sfx, bell(fq, .9) * 0.5, t0 + i * .055, pan + (i - 2) * .2, 0.5)

def whoosh(t0, d, f0, f1, gain=.8, pan=0):
    x = sweep_noise(d, f0, f1)
    place(sfx, x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2, t0, pan, gain)

def riser(t0, d, gain=.8):
    x = sweep_noise(d, 250, 7000, 1.8)
    e = np.linspace(0, 1, len(x)) ** 2.2
    place(sfx, (x + sweep_tone(d, 180, 1500, 2.0) * .25) * e, t0, 0, gain)

# ---- Harmoni Musik
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def chord(name):
    r = NOTE[name[0]]
    rest = name[1:]
    if rest[:1] == '#':
        r += 1
        rest = rest[1:]
    elif rest[:1] == 'b':
        r -= 1
        rest = rest[1:]
    minor = rest.startswith('m') and not rest.startswith('maj')
    root = 36 + r
    while root < 38:
        root += 12
    return [440 * 2 ** ((m - 69) / 12) for m in (root, root + (3 if minor else 4), root + 7)]

def pluck(f, d=.3):
    t = tt(d)
    return sum((1 / n**1.4) * np.sin(2 * np.pi * f * n * t) * np.exp(-t * (9 + 4 * n)) for n in range(1, 7))

def bass(f, d=.24):
    t = tt(d)
    s = np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 10) + .3 * np.sin(6 * np.pi * f * t) * np.exp(-t * 14)
    return s * np.minimum(1, t / .004) * np.exp(-t * 4)

def pad(freqs, d, det):
    t = tt(d)
    s = sum(np.sin(2 * np.pi * f * det * n * t) / n**1.5 for f in freqs for n in range(1, 9))
    return s * np.minimum(1, t / .7) * np.minimum(1, (d - t) / .7) / len(freqs)

breaks = M.get('breaks', [])
FINAL = M['final']
def on(t):
    return t < FINAL and not any(a <= t < b for a, b in breaks)

# Drum track
t = 0.0
kicks = []
while t < FINAL:
    if on(t):
        place(drums, kick(), t, 0, .88)
        kicks.append(t)
    t += BEAT

for a, b in breaks:
    for tb in (a, b - 2 * BEAT, b - BEAT):
        if tb < FINAL:
            place(drums, kick(), tb, 0, .45)

t = 0.0
while t < FINAL:
    if on(t):
        beat_in_bar = round((t % BAR) / BEAT)
        if t >= M.get('clap_from', 8.0) and beat_in_bar in (1, 3):
            place(drums, clap(), t, 0, .75)
        if t >= M.get('hat_from', 4.0):
            place(drums, hat(), t + BEAT / 2, .3, .7)
            place(drums, hat(), t + BEAT / 4, -.3, .35)
    t += BEAT

if M.get('build'):
    x, gap, a = M['build'][0], .25, M['build'][0]
    while x < M['build'][1]:
        place(drums, clap(), x, 0, .5 + .5 * (x - a) / (M['build'][1] - a))
        gap = max(.0625, gap * .85)
        x += gap
    riser(M['build'][0] - 1.0, M['build'][1] - M['build'][0] + 1.0, .7)

# Sidechain ducking dari kick
duck = np.ones(N)
for k in kicks:
    i = int(k * SR)
    n_duck = int(.38 * SR)
    e = 1 - .65 * np.exp(-np.arange(n_duck) / SR * 10)
    seg = duck[i:i+n_duck]
    duck[i:i+len(seg)] = np.minimum(seg, e[:len(seg)])

# Bass, Arp, Pad per bar
nb = int(np.ceil(FINAL / BAR)) + 1
for bi in range(nb):
    t0 = bi * BAR
    ch = chord(M['bars'][bi % len(M['bars'])])
    inbreak = any(a <= t0 < b for a, b in breaks)
    if on(t0):
        for k in range(8):
            place(music, bass(ch[0]), t0 + k * BEAT / 2, 0, .85)
        # Deep sub
        place(music, np.sin(2 * np.pi * (ch[0] / 2) * tt(BAR * .95)) * np.minimum(1, tt(BAR * .95) / .05) * np.minimum(1, (BAR * .95 - tt(BAR * .95)) / .2), t0, 0, .4)
    if t0 >= M.get('arp_from', 0) and t0 < FINAL:
        if inbreak:
            for k in range(8):
                place(music, pluck(ch[k % 3] * 4, .5), t0 + k * BEAT / 2, ((k % 3) - 1) * .4, .25)
        else:
            notes = [ch[0]*2, ch[1]*2, ch[2]*2, ch[1]*4, ch[2]*2, ch[1]*2, ch[0]*4, ch[2]*4]
            for k in range(16):
                place(music, pluck(notes[k % 8]), t0 + k * BEAT / 4, ((k % 4) - 1.5) * .3, .3)
    if t0 < FINAL:
        g = .45 if inbreak else .3
        pf = [x * 2 for x in ch]
        place(music, pad(pf, BAR, 1.002), t0, -.5, g)
        place(music, pad(pf, BAR, .998), t0, .5, g)

# Final chord
fc = [x * 4 for x in chord(M.get('final_chord', M['bars'][-1]))]
place(music, pad(fc, 2.5, 1.002), FINAL, -.5, .5)
place(music, pad(fc, 2.5, .998), FINAL, .5, .5)
place(drums, impact(), FINAL, 0, .7)

# SFX dari Cues
for e in cues['sfx']:
    t, ty, g, p, d = e['t'], e['type'], e.get('gain', .8), e.get('pan', 0), e.get('d')
    if ty == 'impact':
        place(sfx, impact(), t, p, g)
    elif ty == 'thud':
        place(sfx, thud(), t, p, g)
    elif ty == 'clap':
        place(sfx, clap(), t, p, g)
    elif ty == 'pop':
        place(sfx, pop(), t, p, g)
    elif ty == 'plink':
        place(sfx, plink(), t, p, g)
    elif ty == 'tick':
        place(sfx, tick(), t, p, g)
    elif ty == 'ticks':
        x = t
        while x < t + d:
            place(sfx, tick(), x, p, g)
            x += e.get('step', .1)
    elif ty == 'bell':
        place(sfx, bell(e.get('f', 1318)), t, p, g)
    elif ty == 'sparkle':
        sparkle(t, p)
    elif ty == 'whoosh':
        whoosh(t, d or .5, e.get('f0', 300), e.get('f1', 5200), g, p)
    elif ty == 'riser':
        riser(t, d or 1.2, g)
    elif ty == 'shimmer':
        place(sfx, filt(noise(d), 'high', 4500, 2) * np.sin(np.pi * np.linspace(0, 1, int(d * SR))) * .15, t, p, g)

# Load and place VO cues using ffmpeg
vo_duck = np.ones(N)
for vo in cues.get('vo_cues', []):
    vo_path = os.path.join("public", vo['file'])
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", vo_path,
        "-f", "f32le", "-ar", str(SR), "-ac", "1", "pipe:1"
    ]
    proc = subprocess.run(cmd, capture_output=True)
    vo_sig = np.frombuffer(proc.stdout, dtype=np.float32)
    t_start = vo['t']
    place(vo_track, vo_sig, t_start, 0.0, 1.0)
    
    # Duck music while VO is speaking
    idx_start = max(0, int(t_start * SR) - int(0.15 * SR))
    idx_end = min(N, idx_start + len(vo_sig) + int(0.3 * SR))
    duck_len = idx_end - idx_start
    if duck_len > 0:
        vo_duck[idx_start:idx_end] = np.minimum(vo_duck[idx_start:idx_end], 0.38) # Duck BGM to 38%

# Smooth the duck curve
vo_duck = sosfilt(butter(2, 5.0, btype='low', fs=SR, output='sos'), vo_duck)

# Final Mix
n = int(DUR * SR)
# VO is primary and crystal clear, music/drums ducked under VO
bgm_mix = (music * duck[:, None] * .48 + drums * .65 + sfx * .75) * vo_duck[:, None]
full_mix = bgm_mix + vo_track * 0.98

mix = np.tanh(full_mix)[:n]
fo = int(1.2 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
mix = mix / np.max(np.abs(mix)) * 0.92

with wave.open('raw_mix.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())

print('raw_mix.wav produced, length:', n / SR, 'seconds')
