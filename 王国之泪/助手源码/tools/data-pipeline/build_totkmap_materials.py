#!/usr/bin/env python3
"""totkmap materials.js -> web/assets/materials.json + 缩小的图标 web/assets/materials/*.png
用法: build_totkmap_materials.py <repo> <web/assets>   坐标: lat=-z, lng=x, 层 18/19/20=s/d/k"""
import json, sys, os
from PIL import Image
repo, assets = sys.argv[1:3]
t = open(os.path.join(repo, 'app/data/materials.js'), encoding='utf-8').read()
d = json.loads(t[t.index('{'):t.rindex('}') + 1])
L = {18: 's', 19: 'd', 20: 'k'}
pts = {}
p = d['points']
for i in range(0, len(p), 5):
    mid, ly, x, z, h = p[i:i + 5]
    pts.setdefault(mid, []).append([round(-z, 1), round(x, 1), round(h), L[ly]])
mats = [{'id': m['id'], 'cat': m['cat'], 'cn': m['cn'], 'entry': m['entry'], 'n': len(pts.get(m['id'], []))} for m in d['materials']]
json.dump({'mats': mats, 'pts': {str(k): v for k, v in pts.items()}}, open(os.path.join(assets, 'materials.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
od = os.path.join(assets, 'materials'); os.makedirs(od, exist_ok=True)
src = os.path.join(repo, 'app/assets/materials')
for m in mats:
    im = Image.open(os.path.join(src, m['entry'] + '.png')).convert('RGBA'); im.thumbnail((48, 48), Image.LANCZOS)
    im.save(os.path.join(od, m['entry'] + '.png'), optimize=True)
print(len(mats), sum(m['n'] for m in mats))
