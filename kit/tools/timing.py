# Phrase timing.  python3 timing.py voice.mp3 script.txt [--align alignment.json] --out work
# Writes work/phrases.json {phrases:[{text,start,end}], frames, duration} and work/env.json (voice energy per frame 0..1).
import sys, re, json, subprocess, numpy as np, os
voice, script = sys.argv[1], open(sys.argv[2], encoding='utf-8').read().strip()
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'work'; os.makedirs(out, exist_ok=True)
al = json.load(open(sys.argv[sys.argv.index('--align') + 1])) if '--align' in sys.argv else None
SR = 16000
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', voice, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.int16).astype(float) / 32768; dur = len(x) / SR; frames = round(dur * 30)
# phrases: split after . ! ? : ; and after commas that follow >= 4 words
parts = [p.strip() for p in re.split(r'(?<=[.!?:;])\s+', script) if p.strip()]
phr = []
for p in parts:
    sub = re.split(r'(?<=,)\s+', p); cur = ''
    for s in sub:
        cur = (cur + ' ' + s).strip()
        if len(cur.split()) >= 4 or s is sub[-1]: phr.append(cur); cur = ''
    if cur: phr.append(cur)
def syl(w):
    w = re.sub(r'[^\wäöüÄÖÜß]', '', w.lower())
    if re.fullmatch(r'\d+', w): return max(2, len(w))
    return max(1, len(re.findall(r'[aeiouyäöü]+', w)))
res = []
if al:  # exact: character timestamps from ElevenLabs, text == script
    chars, st, en = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    txt = ''.join(chars); pos = 0
    for p in phr:
        i = txt.find(p[:12], pos); i = pos if i < 0 else i; j = min(len(chars) - 1, i + len(p) - 1)
        res.append({'text': p, 'start': round(st[i], 3), 'end': round(en[j], 3)}); pos = j + 1
else:   # silence alignment: DP that maps phrase boundaries to pauses
    w = int(0.02 * SR); n = len(x) // w; r = np.sqrt((x[: n * w].reshape(n, w) ** 2).mean(1) + 1e-12); db = 20 * np.log10(r)
    sp = db > max(db.max() - 38, -50); runs = []; i = 0
    while i < n:
        if sp[i]: i += 1; continue
        j = i
        while j < n and not sp[j]: j += 1
        if (j - i) * 0.02 >= 0.16 and i > 0 and j < n: runs.append((i * 0.02, j * 0.02))
        i = j
    on = np.where(sp)[0]; t0, t1 = on[0] * 0.02, (on[-1] + 1) * 0.02
    speech = lambda t: sp[: int(t / 0.02)].sum() * 0.02
    tot = speech(t1); cs = np.cumsum([sum(syl(w) for w in p.split()) for p in phr]); frac = cs / cs[-1]
    G = [(a, b, speech(a) / tot) for a, b in runs]; B = len(phr) - 1; K = len(G)
    INF = 1e9; D = np.full((B + 1, K + 1), INF); D[0, :] = 0; C = {}
    # D[b][k]: best cost assigning first b boundaries using gaps < k
    for b in range(1, B + 1):
        for k in range(1, K + 1):
            best = D[b - 1][k] + 0.08, ('skip', k)   # boundary inside speech (no pause)
            gap = G[k - 1]; c = D[b - 1][k - 1] + abs(frac[b - 1] - gap[2]) * 3 - min(0.3, gap[1] - gap[0]) * 0.3
            if c < best[0]: best = (c, ('gap', k - 1))
            c2 = D[b][k - 1] + 0.02 * (G[k - 1][1] - G[k - 1][0])  # unused pause
            if c2 < best[0]: best = (c2, ('unused', k - 1))
            D[b][k] = best[0]; C[(b, k)] = best[1]
    bnd = [None] * B; b, k = B, K
    while b > 0 and k > 0:
        kind, kk = C[(b, k)]
        if kind == 'gap': bnd[b - 1] = G[kk]; b -= 1; k = kk
        elif kind == 'skip': b -= 1
        else: k = kk
    starts, ends = [t0], []
    for bi in range(B):
        if bnd[bi]: ends.append(bnd[bi][0]); starts.append(bnd[bi][1])
        else:  # interpolate inside speech by syllables between known anchors
            ends.append(None); starts.append(None)
    ends.append(t1)
    # fill unknowns linearly by syllable fraction between anchors
    anc = [(0, t0)] + [(bi + 1, starts[bi + 1]) for bi in range(B) if starts[bi + 1] is not None] + [(len(phr), t1)]
    for (ia, ta), (ib, tb) in zip(anc, anc[1:]):
        s0 = cs[ia - 1] if ia else 0
        for m in range(ia + 1, ib):
            t = ta + (tb - ta) * (cs[m - 1] - s0) / (cs[ib - 1] - s0); starts[m] = t; ends[m - 1] = t
    res = [{'text': p, 'start': round(starts[i], 3), 'end': round(ends[i], 3)} for i, p in enumerate(phr)]
# voice energy per video frame (for talk bob)
hop = SR // 30; m = len(x) // hop; e = np.sqrt((x[: m * hop].reshape(m, hop) ** 2).mean(1)); e = np.convolve(e, np.ones(3) / 3, 'same')
e = (e / (np.percentile(e, 95) + 1e-9)).clip(0, 1); e = np.pad(e, (0, max(0, frames - len(e))))[:frames]
json.dump({'phrases': res, 'frames': frames, 'duration': round(dur, 3)}, open(f'{out}/phrases.json', 'w'), ensure_ascii=False, indent=1)
json.dump([round(float(v), 3) for v in e], open(f'{out}/env.json', 'w'))
for i, p in enumerate(res): print(f"{i:2d} {p['start']:6.2f}-{p['end']:6.2f}  {p['text']}")
print('frames', frames)
