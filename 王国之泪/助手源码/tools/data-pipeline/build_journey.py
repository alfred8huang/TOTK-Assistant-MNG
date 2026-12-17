#!/usr/bin/env python3
"""由书签大纲（outline-book1.json）生成「游玩历程」web/assets/journey.json。
用法: python3 build_journey.py <outline-book1.json> <web/assets 目录>"""
import json, re, sys
outline_path, assets = sys.argv[1], sys.argv[2]
ol = json.load(open(outline_path))
sg = json.load(open(f'{assets}/shrine-guides.json'))
page2id = {}
for k, e in sg.items():
    pg = e.get('pages') or []
    if k.startswith('Dungeon') and pg: page2id.setdefault(pg[0], k)
n2id = {e['n']: k for k, e in sg.items() if k.startswith('Dungeon') and e.get('n')}

def clean(t):
    t = re.sub(r'[△▽【】]', '', t)
    return re.sub(r'\s+', ' ', t).strip(' ，,。')

TEMPLE = {'风': 'LargeDungeonWind', '火': 'LargeDungeonFire', '水': 'LargeDungeonWater1', '雷': 'LargeDungeonThunder', '魂': 'LargeDungeonSoul'}
items = [(x['title'].strip(), x['page'] if x['page'] is not None else 0) for x in ol]
# 书里个别条目页码颠倒（如 159/158），按页稳定排序
items = sorted(enumerate(items), key=lambda a: (a[1][1], a[0]))
items = [a[1] for a in items]

regions = []; cur = None; started = False; temple_seen = set()
for t, p in items:
    m = re.match(r'^区域\s*(\d+)\s*[-—]+\s*Region\s*\d+\s*[,，，]?\s*(.*)$', t) or re.match(r'^区域\s*(0)\s+(.*)$', t)
    if m:
        started = True
        cur = {'r': int(m.group(1)), 'name': clean(m.group(2)), 'p': p, 'items': []}
        regions.append(cur); continue
    if p >= 630 and cur and cur['r'] != 99:
        cur = {'r': 99, 'name': '终章：龙之泪记忆、大师之剑与最终决战', 'p': p, 'items': []}
        regions.append(cur)
        continue            # 「剧透预警」页本身不收
    if p >= 693: break      # 附录：马匹、材料、克洛格等，不属于游玩顺序
    if not started or cur is None: continue
    def top(k, title, **kw):
        cur['items'].append({'k': k, 't': title, 'p': p, 'sub': [], **kw})
    def sub(s):
        if cur['items']: cur['items'][-1]['sub'].append(clean(s))
    c = clean(t)
    m = re.match(r'^(?:地地|地|天)?神庙\s*(\d+)\.(\d+)\s*(.*)$', c)
    if m and cur['r'] != 99:
        n = f'{m.group(1)}.{m.group(2)}'; rest = [x.strip() for x in re.split(r'[，,]', m.group(3)) if x.strip()]
        name = rest[0] if rest else ''
        extra = [x for x in rest[1:] if x != '劳鲁的祝福'][:1]
        sid = page2id.get(p) or n2id.get(n)
        top('shrine', f'神庙{n} {name}' + (f' · {extra[0][:18]}' if extra else ''), id=sid, n=n); continue
    m = re.match(r'^激活鸟望台\s*(\d+)\s*】?\s*(.*)$', c)
    if m:
        k = int(m.group(1)); top('tower', f'鸟望台{k} {clean(m.group(2))}', id=f'Tower{k:02d}'); continue
    m = re.match(r'^(风|火|水|雷)之神殿\s*[一—\-]*\s*大型迷宫的简介', c)
    if m:
        top('temple', f'{m.group(1)}之神殿', id=TEMPLE[m.group(1)]); temple_seen.add(m.group(1)); continue
    if c.startswith('第1个，左脚工坊') and '魂' not in temple_seen:
        temple_seen.add('魂'); top('temple', '魂之神殿（含前置任务：修好魂之魔像）', id=TEMPLE['魂']); sub(c); continue
    if c.startswith('前往浮空的海拉鲁城堡'):
        top('temple', '海拉鲁城堡（寻找塞尔达、幻影加侬）', id='LargeDungeonHyruleCastle'); continue
    if cur['r'] == 99:
        if re.match(r'^记忆\s*\d+', c): top('tear', c); continue
        if re.match(r'^(重要战备|前往最终Boss)', c): top('step', c); continue
        if c.startswith('最终Boss战，自封印'): top('boss', '最终决战：魔王加侬多夫'); sub(c); continue
        if re.match(r'^(请亲自体验的结局|隐藏结局)', c): top('step', c); continue
        if re.match(r'^主线任务[:：]', c): top('quest', c); continue
        sub(c); continue
    if re.match(r'^区域\s*\d+\s*步骤', c): top('step', c); continue
    if re.match(r'^(重要)?(前期重要)?(支线|情节挑战|剧情类情节挑战|主线任务|主剧情挑战|重要情节挑战|重要支线)', c) or re.match(r'^(重要|前期重要)(情节挑战|支线)', c):
        top('quest', c); continue
    if re.match(r'^Boss战|^Bs战', c) or c.startswith('Boss 战'):
        sub(c); continue
    sub(c)

# 书里没有编号对应的神庙：按中文名回填
zn = json.load(open(f'{assets}/zh-names.json'))
used = {i.get('id') for r in regions for i in r['items'] if i['k'] == 'shrine' and i.get('id')}
for r in regions:
    for i in r['items']:
        if i['k'] == 'shrine' and not i.get('id'):
            nm = re.sub(r'^神庙[\d.]+\s*', '', i['t']).split(' · ')[0]
            for k, v in zn.items():
                if k.startswith('Dungeon') and k not in used and v['zh'] == nm + '神庙':
                    i['id'] = k; used.add(k); break
# 书里 15.8 与 2.9 同名（都是奇乌悠悠乌，Dungeon030），属于书中重复，去掉；
# 乔奇伊喜嘎（Dungeon134，一始村东南湖中小岛）书里没有，补在区域 8 的 8.12 之后。
for r in regions:
    r['items'] = [i for i in r['items'] if not (i['k'] == 'shrine' and i['t'].startswith('神庙15.8') and not i.get('id'))]
    if r['r'] == 8:
        pos = max(x for x, i in enumerate(r['items']) if i['k'] == 'shrine') + 1
        r['items'].insert(pos, {'k': 'shrine', 't': '神庙 乔奇伊喜嘎 · 一始村东南湖中小岛（书中未收录）', 'p': 361, 'sub': [], 'id': 'Dungeon134'})
# 去掉没有任何实质内容的区域头
out = [r for r in regions if r['items']]
json.dump(out, open(f'{assets}/journey.json', 'w'), ensure_ascii=False, separators=(',', ':'))
import collections
cnt = collections.Counter(i['k'] for r in out for i in r['items'])
print(dict(cnt), 'regions', len(out))
print('shrines without id:', [i['t'] for r in out for i in r['items'] if i['k']=='shrine' and not i.get('id')])
print('shrine ids unique', len({i['id'] for r in out for i in r['items'] if i['k']=='shrine' and i.get('id')}))
