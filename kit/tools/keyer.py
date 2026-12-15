# Green-screen keyer for the design sheets -> transparent PNG sprites.
# python3 keyer.py <design dir>   (reads <dir>/src/*.jpeg, writes <dir>/sprites/*.png and <dir>/bg/*.jpg)
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage

D = sys.argv[1] if len(sys.argv) > 1 else 'kit/design'
S, OUT, BG = f'{D}/src', f'{D}/sprites', f'{D}/bg'
os.makedirs(OUT, exist_ok=True); os.makedirs(BG, exist_ok=True)

def key(rgb):
    a = rgb.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = g - np.maximum(r, b)                      # how "screen green" a pixel is
    alpha = np.clip(1.0 - (green - 35.0) / 55.0, 0, 1)  # >90 = background, <35 = subject
    # remove specks: keep the solid subject, fill holes
    solid = alpha > 0.5
    solid = ndimage.binary_opening(solid, iterations=1)
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 400])
        keep = ndimage.binary_dilation(keep, iterations=3)
        alpha = alpha * keep
    # despill: pull green down to the max of red/blue on the edges
    spill = np.maximum(r, b)
    g2 = np.where(g > spill, spill + (g - spill) * 0.15, g)
    out = np.dstack([r, g2, b, alpha * 255]).clip(0, 255).astype(np.uint8)
    return out

def crop(rgba, pad=6):
    al = rgba[..., 3] > 8
    ys, xs = np.where(al)
    if not len(xs): return None
    y0, y1, x0, x1 = max(0, ys.min() - pad), ys.max() + pad, max(0, xs.min() - pad), xs.max() + pad
    return Image.fromarray(rgba[y0:y1, x0:x1])

META = {}
def segments(prof, gap=25):
    on = prof > 0; segs = []; start = None; last = -999
    for y, v in enumerate(on):
        if v:
            if start is None or y - last > gap:
                if start is not None: segs.append((start, last + 1))
                start = y
            last = y
    if start is not None: segs.append((start, last + 1))
    return [s for s in segs if s[1] - s[0] > 120]

def sheet(fn, rows, cols, names):
    im = np.array(Image.open(f'{S}/{fn}').convert('RGB'))
    H, W = im.shape[:2]; k = key(im); i = 0
    cells = [[None] * cols for _ in range(rows)]
    for cc in range(cols):
        half = k[:, cc * W // cols:(cc + 1) * W // cols]
        segs = segments((half[..., 3] > 128).sum(1))
        for rr, (a, b) in enumerate(segs[:rows]): cells[rr][cc] = half[max(0, a - 30):b + 10]
    for rr in range(rows):
        for cc in range(cols):
            cell = cells[rr][cc].copy()
            lab, n = ndimage.label(ndimage.binary_dilation(cell[..., 3] > 128, iterations=18))
            if n > 1:  # keep only the biggest figure (drops slivers of the neighbouring row)
                big = 1 + int(np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))))
                cell[..., 3] = np.where(lab == big, cell[..., 3], 0)
            c = crop(cell)
            if c is not None and i < len(names):
                c.save(f'{OUT}/{names[i]}.png'); print(names[i], c.size)
                al = np.array(c)[..., 3] > 128; ys, xs = np.where(al)
                top = ys.min(); head = xs[ys < top + 140]          # hair/head columns near the top
                bot = xs[ys > ys.max() - 25]                        # feet / bottom edge columns
                META[names[i]] = {'w': c.size[0], 'h': c.size[1], 'headX': int((head.min() + head.max()) / 2),
                                  'top': int(top), 'footX': int((bot.min() + bot.max()) / 2)}
            i += 1

# bust sheet: 2 columns x 5 rows, read row by row
sheet('character_expressions.jpeg', 5, 2, ['standard', 'happy', 'sad', 'angry', 'shocked', 'astonished', 'breaking', 'focused', 'pressure', 'unconscious'])
# full body sheet: 2 columns x 4 rows
sheet('full_body_charachter.jpeg', 4, 2, ['body_stand', 'body_present', 'body_point', 'body_walk', 'body_sad', 'body_fist', 'body_present2', 'body_sit'])
import json; json.dump(META, open(f'{OUT}/sprites.json', 'w'), indent=1)
# props
for fn, name in [('studiotisch.jpeg', 'desk'), ('tv_ohne_bg.jpeg', 'tv')]:
    c = crop(key(np.array(Image.open(f'{S}/{fn}').convert('RGB'))), pad=2); c.save(f'{OUT}/{name}.png'); print(name, c.size)
# backgrounds -> 1080x1920 jpg
BGS = {'studio_default_bg.jpeg': 'studio', 'studio_breaking_bg.jpeg': 'studio_breaking', 'studio_tv_on_the_left_bg.jpeg': 'screen',
       'studio_behind_the_camera.jpeg': 'wide', 'bundesgericht_bg.jpeg': 'parlament', 'rathaus_bg.jpeg': 'rathaus',
       'conference_room_bg.jpeg': 'konferenz', 'rede_platz_bg.jpeg': 'rede', 'logistik_hafen_bg.jpeg': 'hafen',
       'Kraftwerk_oder_Fabrik.jpeg': 'kraftwerk', 'Rechenzentrum_bg.jpeg': 'rechenzentrum', 'finance_chart_bg.jpeg': 'boerse',
       'finanzen-geld-tisch.jpeg': 'geld'}
for fn, name in BGS.items():
    Image.open(f'{S}/{fn}').convert('RGB').resize((1188, 2112), Image.LANCZOS).save(f'{BG}/{name}.jpg', quality=92); print('bg', name)
