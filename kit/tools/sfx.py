# SFX stem from work/episode.json + work/phrases.json -> sfx.wav (48 kHz mono). Serious tone: soft whooshes only.
import json, numpy as np, wave, sys
SR = 48000; rng = np.random.default_rng(3)
ep = json.load(open('work/episode.json')); ph = json.load(open('work/phrases.json')); P = ph['phrases']; N = int(ph['duration'] * SR)
serious = ep.get('tone', 'neutral') == 'serious'
sfx = np.zeros(N)
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def lpf(x, w): return np.convolve(x, np.ones(w) / w, 'same')
def tone(f, d): t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * f * t)
def place(x, at, g):
    i = int(at * SR)
    if 0 <= i < N: x = x[: N - i]; sfx[i:i + len(x)] += g * x
def whoosh(d=0.4): n = int(d * SR); t = np.arange(n) / SR; return lpf(rng.standard_normal(n), 30) * 2.5 * np.sin(np.pi * t / d) ** 2
def ting(f=1760, d=0.5): n = int(d * SR); return (tone(f, d) + 0.4 * tone(f * 2.76, d)) * env(n, 0.001, 0.15)
def thunk(): n = int(0.3 * SR); t = np.arange(n) / SR; f = 70 + 110 * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.09)
def click(): n = int(0.09 * SR); return lpf(rng.standard_normal(n), 3) * env(n, 0.0005, 0.012) + 0.6 * lpf(rng.standard_normal(n), 2) * np.roll(env(n, 0.0005, 0.01), int(0.045 * SR))
def pop(): n = int(0.12 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(500 + 900 * t / 0.12) / SR) * env(n, 0.001, 0.04)
def norm(s):  # design v2 scene names -> sound roles
    sc, sh = s['scene'], s.get('show')
    if sc == 'screen': return {'map': 'globe', 'number': 'number', 'photo': 'photo'}.get(sh, 'screen')
    if sc == 'location': return 'market' if s.get('value') else 'location:' + s.get('bg', '')
    return sc
for s in ep['shots']: s['scene'] = norm(s)
prev = 0; last = None
if ep.get('opener') and not serious:  # catchphrase hit + pop when the hook text lands
    place(thunk(), 0.0, 0.9); place(ting(1175, 0.4), 0.02, 0.4)
    if len(P) > 1: place(pop(), max(0, P[1]['start'] - 0.05), 0.5)
for i, s in enumerate(ep['shots']):
    a = 0 if i == 0 else max(0, P[min(prev, len(P) - 1)]['start'] - 0.1); prev = s['until']
    if i and s['scene'] != last: place(whoosh(0.35), a - 0.12, 0.6)
    if i and s['scene'] == last == 'studio' and s.get('emotion') != ep['shots'][i - 1].get('emotion') and not serious: place(pop(), a + 0.03, 0.5)
    if s['scene'] == 'photo' and not serious: place(click(), a + 0.25, 0.6)
    if s['scene'] == 'globe': place(ting(1568), a + 0.9, 0.5)
    if s['scene'] in ('number', 'market'): place(thunk(), a + 0.7, 0.8)
    last = s['scene']
with wave.open('sfx.wav', 'wb') as w:
    pk = max(1e-9, np.abs(sfx).max()); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((sfx / pk * 0.9 * 32767).astype(np.int16).tobytes())
print('sfx.wav ok')
