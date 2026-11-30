"""The Technomancers (3.16.0): four Children of Zyxth walkers whose battle move is the OmniBox (js/05t-omnibox.js).

Usage: python3 -I tools/add_technomancers.py [<app_dir>]
Reads  tools/art/technomancers/<class>_sheet.png + .json (128 px cells, one animation per row, facing right, feet
       on y = 124; from the artist's techno-mancer-sprites pack).
Writes assets/av/<class>.png (the same sheet) and each walker's entry in js/assets.js. The sheets have no attack or
       hurt rows, so 'attack' (a plain Strike) points at the class's sharpest ability row and 'hurt' at the first two
       idle frames. Every ability keeps its own row name, so the OmniBox plays it by name.
"""
import sys, os, json, re, shutil
from PIL import Image

APP = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(APP, 'tools', 'art', 'technomancers')
ATTACK = {'chronomancer': 'temporal_lag', 'holoillusionist': 'neural_hotwire', 'nanomancer': 'forge', 'voidwalker': 'portal_slice'}
SCALE = 1   # drawn 1:1 so the pixel art stays crisp (the figures are 66-90 px with staffs and hats)


def bbox(img, r, n, fs):
    box = None
    for c in range(n):
        b = img.crop((c * fs, r * fs, c * fs + fs, r * fs + fs)).getbbox()
        if b: box = b if not box else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    return [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, fs, fs]


def main():
    path = os.path.join(APP, 'js', 'assets.js'); js = open(path, encoding='utf-8').read()
    m = re.match(r'(.*?\(window\.WB = window\.WB \|\| \{\}\)\.ASSETS = )(.*?)(;?\s*)$', js, re.S)
    data = json.loads(m.group(2))
    for cls in ATTACK:
        meta = json.load(open(os.path.join(SRC, cls + '_sheet.json')))
        fs = meta['frame_width']; img = Image.open(os.path.join(SRC, cls + '_sheet.png')).convert('RGBA')
        shutil.copyfile(os.path.join(SRC, cls + '_sheet.png'), os.path.join(APP, 'assets', 'av', cls + '.png'))
        anims = {}
        for a in meta['animations']:
            anims[a['name']] = {'r': a['row'], 'n': a['frames'], 'b': bbox(img, a['row'], 1, fs), 'fps': a['fps'], 'loop': a['loop']}
        idle = anims['idle']
        anims['attack'] = dict(anims[ATTACK[cls]]); anims['hurt'] = {'r': idle['r'], 'n': 2, 'b': idle['b']}
        scale = SCALE
        data['avatars'][cls] = {'fs': fs, 'anims': anims, 'scale': scale}
        print(cls, 'figure', idle['b'], 'scale', scale, 'anims', list(anims))
    open(path, 'w', encoding='utf-8').write(m.group(1) + json.dumps(data, separators=(',', ':')) + m.group(3))


if __name__ == '__main__':
    main()
