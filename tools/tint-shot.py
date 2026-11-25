"""Lays tools/tint-shot.js pictures over a stand-in desktop and puts them on one sheet.

python tools/tint-shot.py <dir>  ->  <dir>/sheet.png
The desktop is a blurred, colourful made-up wallpaper; in Clear the window adds a wash of the look's ground over it,
as Windows' acrylic does, so see-through parts of a page show what Kani would show.
"""
import glob
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

d = sys.argv[1]
meta = json.load(open(os.path.join(d, "looks.json")))
files = sorted(glob.glob(os.path.join(d, "[0-9]*.png")))
if not files:
    sys.exit("no pictures in " + d)
w, h = Image.open(files[0]).size


def desktop(size):
    img = Image.new("RGB", size, (40, 52, 70))
    dr = ImageDraw.Draw(img)
    for x, y, r, c in [(0.15, 0.2, 0.35, (230, 150, 60)), (0.7, 0.3, 0.3, (60, 140, 220)), (0.4, 0.85, 0.4, (90, 180, 110)), (0.95, 0.9, 0.25, (220, 220, 230))]:
        dr.ellipse([size[0] * (x - r), size[1] * (y - r), size[0] * (x + r), size[1] * (y + r)], fill=c)
    return img.filter(ImageFilter.GaussianBlur(60))


def ground(look):
    s = look[0]
    return tuple(int(s[i : i + 2], 16) for i in (0, 2, 4))


base = desktop((w, h))
tiles = []
for f in files:
    name = os.path.basename(f)[:-4]
    i = int(name.split("-")[0])
    look = meta["looks"][min(i, len(meta["looks"]) - 1)]
    under = base.copy()
    if meta["see"] == "clear":
        under = Image.blend(under, Image.new("RGB", (w, h), ground(look)), 0.3)
    elif meta["see"] == "none":
        under = Image.new("RGB", (w, h), (255, 255, 255))
    page = Image.open(f).convert("RGBA")
    pic = under.convert("RGBA")
    pic.alpha_composite(page)
    pic = pic.convert("RGB")
    ImageDraw.Draw(pic).rectangle([0, 0, w, 28], fill=(0, 0, 0))
    ImageDraw.Draw(pic).text((8, 6), name, fill=(255, 255, 255), font=ImageFont.load_default(18))
    tiles.append(pic)

cols = 2
scale = 0.5
tw, th = int(w * scale), int(h * scale)
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new("RGB", (tw * cols, th * rows), (0, 0, 0))
for n, t in enumerate(tiles):
    sheet.paste(t.resize((tw, th), Image.LANCZOS), ((n % cols) * tw, (n // cols) * th))
out = os.path.join(d, "sheet.png")
sheet.save(out)
print(out)
