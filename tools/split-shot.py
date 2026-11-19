"""Lays the pages of a --do=split shot over the window picture: python tools/split-shot.py out.png"""
import json
import sys

from PIL import Image

shot = sys.argv[1]
base = Image.open(shot).convert("RGBA")
for p in json.load(open(shot[:-4] + "-split.json")):
    img = Image.open(p["file"]).convert("RGBA")
    if img.size != (p["width"], p["height"]):
        img = img.resize((p["width"], p["height"]), Image.LANCZOS)
    base.alpha_composite(img, (p["x"], p["y"]))
out = shot[:-4] + "-composite.png"
base.save(out)
print(out)
