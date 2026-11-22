"""Screenshots of the Wild scenes plus number checks, headless (never touches Sean's screen).

  python tools/wild-shot.py sea                 sea at t=8,20,40 into shots/wild/
  python tools/wild-shot.py sea reef --t 5 30   pick scenes and times
  python tools/wild-shot.py sea --plain         without the headline on top

Number checks per frame (luminance 0-255 of the scene alone, headline hidden):
  lit%      pixels brighter than 40      -> under 3% the scene reads as empty, over 45% as mush
  black%    pixels darker than 6         -> over 97% = all-black frame (broken)
  blown%    pixels at 250+               -> over 2% = blown-out
  calm      mean brightness behind the headline (top-middle) / whole-frame mean -> over 1.6 fights the text
  spread    90th minus 10th percentile of lit pixels -> under 25 = flat, one-note glow
Also writes a contact sheet (all frames side by side) for the reviewer.
"""
import argparse, json, os, subprocess, sys
import numpy as np
from PIL import Image

CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = os.path.join(ROOT, 'tools', 'wild-shot.html').replace('\\', '/')
OUT = os.path.join(ROOT, 'shots', 'wild')


def shoot(scene, t, plain, path):
    url = f'file:///{HTML}?scene={scene}&t={t}' + ('&plain' if plain else '')
    prof = os.path.join(os.environ.get('TEMP', '.'), 'wild-shot-profile')
    subprocess.run([CHROME, '--headless=new', '--no-first-run', '--hide-scrollbars', f'--user-data-dir={prof}',
                    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files',
                    '--window-size=1920,1080', '--virtual-time-budget=4000', f'--screenshot={path}', url],
                   check=True, capture_output=True, timeout=120)


def stats(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    lum = a @ np.array([.2126, .7152, .0722], np.float32)
    h, w = lum.shape
    calm_zone = lum[int(h * .15):int(h * .45), int(w * .3):int(w * .7)]
    lit = lum[lum > 40]
    s = {
        'lit%': round(float((lum > 40).mean() * 100), 2),
        'black%': round(float((lum < 6).mean() * 100), 2),
        'blown%': round(float((lum >= 250).mean() * 100), 3),
        'mean': round(float(lum.mean()), 1),
        'calm': round(float(calm_zone.mean() / max(lum.mean(), .01)), 2),
        'spread': round(float(np.percentile(lit, 90) - np.percentile(lit, 10)), 1) if lit.size else 0,
    }
    bad = []
    if s['black%'] > 97: bad.append('ALL-BLACK')
    if s['lit%'] < 3: bad.append('empty')
    if s['lit%'] > 45: bad.append('mush')
    if s['blown%'] > 2: bad.append('BLOWN-OUT')
    if s['calm'] > 1.6: bad.append('busy behind headline')
    if s['spread'] < 25: bad.append('flat glow')
    s['flags'] = bad or ['ok']
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('scenes', nargs='*', default=['sea'])
    ap.add_argument('--t', nargs='*', type=float, default=[8, 20, 40])
    ap.add_argument('--plain', action='store_true')
    ap.add_argument('--tag', default='')
    o = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    report, sheet = {}, []
    for sc in o.scenes:
        for t in o.t:
            base = f'{sc}{o.tag}-t{int(t)}'
            raw = os.path.join(OUT, base + '-raw.png')
            shoot(sc, t, True, raw)  # numbers are taken on the scene alone
            report[base] = stats(raw)
            shown = raw
            if not o.plain:
                shown = os.path.join(OUT, base + '.png')
                shoot(sc, t, False, shown)
            sheet.append(shown)
            print(base, json.dumps(report[base]))
    ims = [Image.open(p).convert('RGB').resize((960, 540)) for p in sheet]
    cs = Image.new('RGB', (960 * min(3, len(ims)), 540 * ((len(ims) + 2) // 3)))
    for i, im in enumerate(ims): cs.paste(im, ((i % 3) * 960, (i // 3) * 540))
    cpath = os.path.join(OUT, f'sheet{o.tag}.png')
    cs.save(cpath)
    with open(os.path.join(OUT, f'report{o.tag}.json'), 'w') as f: json.dump(report, f, indent=1)
    print('sheet:', cpath)


if __name__ == '__main__':
    main()
