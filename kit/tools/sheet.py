import sys, glob, os
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 5
fs = sorted(glob.glob(os.path.join(src, '*.jpg')))
tw, th = 324, 576; rows = (len(fs) + cols - 1) // cols
S = Image.new('RGB', (cols * tw, rows * th), 'black'); d = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    im = Image.open(f).resize((tw, th)); x, y = (i % cols) * tw, (i // cols) * th; S.paste(im, (x, y))
    d.rectangle([x, y, x + 64, y + 22], fill='black'); d.text((x + 4, y + 4), os.path.basename(f)[1:5], fill='white')
S.save(out, quality=88)
