#!/usr/bin/env python3
"""totkmap -> korok-extra.json（我们的克洛格：编号/谜题类型/运送路线）+ quests.json（任务点）
用法: build_totkmap_more.py <repo> <我们的 markers.json> <输出目录>"""
import json, re, sys, os, math
repo, ours, out = sys.argv[1:4]
D = os.path.join(repo, 'app/data')
def js(fn, start='['):
    t = open(os.path.join(D, fn), encoding='utf-8').read(); i = t.index(start, t.find('=') if start == '{' else 0)
    return json.loads(t[i:t.rindex(']' if start == '[' else '}') + 1])
LAYER = {18: 'surface', 19: 'depths', 20: 'sky'}
KT = {'lift_rock': '搬起石头', 'carry': '搬运', 'ascend_plate': '升降/踏板', 'shoot': '射击', 'block_puzzle': '方块谜题', 'flower': '花朵', 'pinwheel': '风车',
      'break_pot': '打破罐子', 'dandelion': '蒲公英', 'burn_ivy': '烧荆棘', 'stone_circle': '石圈', 'race': '赛跑', 'other': '其他'}
# ---- 克洛格
mk = js('markers.js'); info = js('korok_info.js', '{'); paths = {i['id']: i for i in js('korok_paths.js', '{')['items']} if False else {}
t = open(os.path.join(D, 'korok_paths.js'), encoding='utf-8').read(); pj = json.loads(t[t.index('{', t.index('=')):t.rindex('}') + 1]); paths = {i['id']: i for i in pj['items']}
theirs = [m for m in mk if m['cat'] in (73, 130, 118, 160)]
mine = [p for p in json.load(open(ours)) if p['type'] == 'korok']
used = set(); res = {}; miss = 0
for p in mine:
    best, bd = None, 1e9
    for m in theirs:
        if m['id'] in used or LAYER.get(m['layer']) != p['layer']: continue
        d = math.hypot(-m['x'] - p['lat'], m['y'] - p['lng'])
        if d < bd: bd, best = d, m
    if not best or bd > 6: miss += 1; continue
    used.add(best['id']); i = info.get(str(best['id']))
    e = {'no': i['no'], 'kt': KT.get(i['type'], i['type'])} if i else {}
    if (best.get('desc') or '').strip(): e['d'] = best['desc'].strip()
    pa = paths.get(best['id'])
    if pa: e['path'] = [[round(-a, 1), round(b, 1)] for a, b in pa['path']]; e['dist'] = pa['dist']
    if e: res[p['id']] = e
for pa in paths.values():
    c = min((p for p in mine if p['layer'] == LAYER.get(pa['layer'])), key=lambda p: math.hypot(-pa['goal'][0] - p['lat'], pa['goal'][1] - p['lng']))
    if math.hypot(-pa['goal'][0] - c['lat'], pa['goal'][1] - c['lng']) <= 20:
        e = res.setdefault(c['id'], {}); e['path'] = [[round(-a, 1), round(b, 1)] for a, b in pa['path']]; e['dist'] = pa['dist']
json.dump(res, open(os.path.join(out, 'korok-extra.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('korok matched', len(res), 'unmatched ours', miss, 'with path', sum(1 for v in res.values() if 'path' in v))
# ---- 任务
t = open(os.path.join(D, 'tasks.js'), encoding='utf-8').read(); tasks = json.loads(t[t.index('window.TOTK_TASKS=') + 18:t.rindex(']') + 1])
qen = {}
for f in ('main', 'side', 'adventure', 'shrine'):
    for k, v in json.load(open(os.path.join(D, 'guides', f'quests_{f}.json'), encoding='utf-8')).items(): qen[k] = v
clean = lambda s: re.sub(r'[\x00-\x08\x0b-\x1f]', '', (s or '')).replace('　', ' ').strip()
LN = lambda y: 'depths' if y < -250 else 'sky' if y >= 700 else 'surface'
qs = []
for x in tasks:
    if x.get('gx') is None or not x.get('posValid'): continue
    x['key'] = x.get('key') or 'n%d' % abs(hash(x['name']) % 100000)
    g = qen.get(x['key'], {}); zh = clean(g.get('name_zh') or x['name'])
    if not zh or zh == x['key'] or re.fullmatch(r'[A-Za-z0-9_]+', zh): continue
    steps = [clean(s['text']).replace('\n', '') for s in x['steps'] if clean(s['text'])]
    notes = []
    if g.get('start_zh'): notes.append('开启：' + clean(g['start_zh']))
    if g.get('note_zh'): notes.append('注意：' + clean(g['note_zh']))
    if g.get('reward_zh'): notes.append('奖励：' + '、'.join(g['reward_zh']))
    if g.get('start_en'): notes.append('English: ' + clean(g['start_en']) + (' ' + clean(g.get('note_en')) if g.get('note_en') else ''))
    qs.append({'id': 'tq-' + x['key'], 'type': 'quest', 'cat': (x['catCn'] or '任务') + ('·' + {'story': '剧情', 'side': '支线', 'quest': '任务', 'minigame': '小游戏', 'tutorial': '教程'}.get(x['kind'], '')), 'layer': (LN(x['gy']) if x.get('hasHeight') and x.get('gy') is not None else LAYER.get(x['layer'], 'surface')),
               'lat': round(-x['gz'], 2), 'lng': round(x['gx'], 2), 'elv': round(x['gy'], 1) if x.get('hasHeight') and x.get('gy') is not None else None,
               'zh': zh, 'name': clean(g.get('name_en')) or zh, 'summary': (clean(x.get('npcCn')) + ' · ' if x.get('npcCn') and not x['npcCn'].startswith(('Npc', 'Unknown')) else '') + (clean(g.get('start_zh')) or '任务地点（来自游戏数据）'),
               'steps': steps[:12], 'notes': notes, 'src': 'yalincc/totkmap（游戏 RomFS 数据与玩家攻略）'})
for q in qs:
    if q['elv'] is None: del q['elv']
json.dump(qs, open(os.path.join(out, 'quests.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
import collections; print('quests', len(qs), collections.Counter(q['cat'] for q in qs))
