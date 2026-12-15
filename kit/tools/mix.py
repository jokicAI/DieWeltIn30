# Level lock. python3 mix.py voice.mp3 bed.mp3 sfx.wav
# Music bed (looped/trimmed to the voice, 1 s fade-out) at exactly 50 % of the voice's gated RMS (-6 dB);
# SFX at <= 50 % with peaks capped at 0.7x the voice peak. One linear gain only.
import sys, subprocess, numpy as np, wave
SR = 48000
def load(fn):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', fn, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float64) / 32768
def grms(x, rel=-30):
    w = int(0.05 * SR); n = len(x) // w; r = np.sqrt((x[: n * w].reshape(n, w) ** 2).mean(1) + 1e-12)
    g = r > r.max() * 10 ** (rel / 20); return np.sqrt((r[g] ** 2).mean())
db = lambda a, b: 20 * np.log10(a / b)
v, m, s = (load(f) for f in sys.argv[1:4]); N = len(v)
while len(m) < N: m = np.concatenate([m, m])
m = m[:N].copy(); fo = int(1.0 * SR); m[-fo:] *= np.linspace(1, 0, fo) ** 2; m[: int(0.05 * SR)] *= np.linspace(0, 1, int(0.05 * SR))
s = np.pad(s, (0, max(0, N - len(s))))[:N]
vr = grms(v); m *= 0.5 * vr / grms(m)
if np.abs(s).max() > 0: s *= 0.5 * vr / grms(s)
cap = 0.7 * np.abs(v).max()
if np.abs(s).max() > cap: s *= cap / np.abs(s).max()
print(f"voice {20*np.log10(vr):.1f} dBFS | music {db(grms(m), vr):+.1f} dB vs voice | sfx {db(grms(s)+1e-12, vr):+.1f} dB | sfx peak {np.abs(s).max()/np.abs(v).max():.2f}x voice peak")
mix = v + m + s; pk = np.abs(mix).max(); mix = mix / pk * 0.89 if pk > 0.89 else mix
with wave.open('mix.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('mix.wav', round(N / SR, 2), 's')
