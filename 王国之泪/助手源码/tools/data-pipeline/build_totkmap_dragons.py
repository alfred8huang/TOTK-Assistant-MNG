#!/usr/bin/env python3
"""totkmap dragon_paths_rom.js -> web/assets/dragons.json。 用法: build_totkmap_dragons.py <repo> <out>
坐标: 原数据 (a,b)=(游戏z,游戏x) -> lat=-a, lng=b"""
import json, sys, os
repo, out = sys.argv[1:3]
t = open(os.path.join(repo, 'app/data/dragon_paths_rom.js'), encoding='utf-8').read()
d = json.loads(t[t.index('window.TOTK_DRAGON_PATHS_ROM =') + 30:].strip().rstrip(';'))
ll = lambda pl: [[round(-a, 1), round(b, 1)] for a, b in pl]
res = []
for it in d['items']:
    parts = []
    gs, ds = it.get('groundSegs') or [], it.get('depthSegs') or []
    layer = 'sky' if it['layer'] == 20 else 'surface'
    if layer == 'sky' or not gs: gs = [it['segments']]; ds = [] if layer == 'sky' else ds
    for s in gs:
        if len(s) > 1: parts.append({'layer': layer, 'pts': ll(s)})
    for s in ds:
        if len(s) > 1: parts.append({'layer': 'depths', 'pts': ll(s)})
    res.append({'id': it['id'], 'zh': it['name'], 'en': it['en'], 'color': it['color'], 'desc': it['desc'],
                'lenKm': round(it['totalLengthM'] / 1000, 1), 'alt': it['altRange'], 'parts': parts})
json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for r in res: print(r['id'], [(p['layer'], len(p['pts'])) for p in r['parts']][:8], r['color'])
