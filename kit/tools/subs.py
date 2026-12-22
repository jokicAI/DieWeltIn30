# Captions (2-3 word chunks) -> subs.ass.  python3 subs.py [--align alignment.json]
import json, re, sys
ph = json.load(open('work/phrases.json')); P = ph['phrases']; D = ph['duration']
al = json.load(open(sys.argv[sys.argv.index('--align') + 1])) if '--align' in sys.argv else None
def syl(w):
    k = re.sub(r"[^\wäöüÄÖÜß]", "", w.lower())
    return max(2, len(k)) if k.isdigit() else max(1, len(re.findall(r"[aeiouyäöü]+", k)))
def ts(t): t = max(0, t); return f"{int(t//3600)}:{int(t%3600//60):02d}:{t%60:05.2f}"
ev = []
wt = None
if al:  # word start times from character alignment
    txt = ''.join(al['characters']); st = al['character_start_times_seconds']; wt = [(m.group(), st[m.start()]) for m in re.finditer(r'\S+', txt)]
wi = 0
opener = json.load(open('work/episode.json')).get('opener', False)  # the opener graphic already shows phrase 0
for n, p in enumerate(P):
    ws = p['text'].split(); chunks = []; cur = []
    for w in ws:
        if cur and len(' '.join(cur + [w]).rstrip(',.:;')) > 22: chunks.append(cur); cur = []  # keep captions inside the frame
        cur.append(w)
        if len(cur) >= 3 or w[-1] in ',.:?!' or (len(cur) == 2 and sum(map(len, cur)) > 14): chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    t = p['start']; tot = sum(syl(w) for w in ws)
    for c in chunks:
        if wt and wi < len(wt): t = wt[wi][1]
        d = (p['end'] - p['start']) * sum(syl(w) for w in c) / tot
        if not (opener and n == 0): ev.append([t, t + d, ' '.join(c).rstrip(',.:;').upper()])
        t += d; wi += len(c)
for i in range(len(ev)): ev[i][1] = min(ev[i + 1][0] if i + 1 < len(ev) else D, ev[i][1] + 0.35)
H = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Archivo Black,84,&H00FFFFFF,&H00FFFFFF,&H00261724,&H80000000,0,0,0,0,100,100,1,0,1,9,4,2,50,50,330,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
with open('subs.ass', 'w') as f:
    f.write(H)
    for s, e, x in ev:
        fs = min(84, int(84 * 19 / max(19, max(len(w) for w in x.split()) * 1.0 + 0.5 * max(0, len(x) - 19))))
        f.write(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{\\fs{fs}\\fscx80\\fscy80\\t(0,90,\\fscx100\\fscy100)}}{x}\n")
print(len(ev), 'captions')
