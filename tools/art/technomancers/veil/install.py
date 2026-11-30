"""Adds 4 extra Reality Veil scenes (city, aurora, space, sakura) as rows 9-16 of
assets/av/holoillusionist.png and registers reality_veil_s1..4 / reality_veil_hold_s1..4."""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from build import rows, Image, np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../..'))
src = np.array(Image.open(os.path.join(ROOT, 'tools/art/technomancers/holoillusionist_sheet.png')).convert('RGBA'))
R = rows()
out = np.zeros((128 * (9 + 8), src.shape[1], 4), np.uint8); out[:128 * 9] = src[:128 * 9]
for k, (cast, hold) in enumerate(R):
    rc, rh = 9 + 2 * k, 10 + 2 * k
    for i, f in enumerate(cast): out[rc * 128:(rc + 1) * 128, i * 128:(i + 1) * 128] = f
    for i, f in enumerate(hold): out[rh * 128:(rh + 1) * 128, i * 128:(i + 1) * 128] = f
Image.fromarray(out).save(os.path.join(ROOT, 'assets/av/holoillusionist.png'), optimize=True)
p = os.path.join(ROOT, 'js/assets.js'); s = open(p).read()
head = s.index('"holoillusionist":{'); i = s.index('"anims":{', head) + len('"anims":{')
s = re.sub(r'"reality_veil_(hold_)?s\d":\{[^}]*\},', '', s)
add = ''.join('"reality_veil_s%d":{"r":%d,"n":20,"b":[44,43,35,83],"fps":12,"loop":false},"reality_veil_hold_s%d":{"r":%d,"n":12,"b":[10,37,95,91],"fps":10,"loop":true},' % (k + 1, 9 + 2 * k, k + 1, 10 + 2 * k) for k in range(4))
s = s[:i] + add + s[i:]; open(p, 'w').write(s); print('ok', out.shape)
