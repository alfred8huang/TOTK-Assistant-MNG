#!/usr/bin/env python3
"""从 yalincc/totkmap 的数据生成 web/assets/markers-extra.json（宝箱、怪物、收集物）。
用法: python3 build_totkmap_extra.py <totkmap 仓库目录> <输出 markers-extra.json>
坐标: lat=-游戏z, lng=游戏x。markers.js 里 x=游戏z, y=游戏x, z=海拔(含 -105 偏移)。"""
import json, re, sys, os
repo, out = sys.argv[1], sys.argv[2]
D = os.path.join(repo, 'app', 'data')
LAYER = {18: 'surface', 19: 'depths', 20: 'sky'}

def load(fn):
    t = open(os.path.join(D, fn), encoding='utf-8').read()
    i = min(x for x in (t.find('['), ) if x >= 0)
    return json.loads(t[i:t.rindex(']') + 1])

CAT = {  # totkmap cat id -> (我们的 type, 中文名)
    81: ('lynel', '莱尼尔'), 104: ('lynel', '莱尼尔'),
    85: ('hinox', '独眼巨人'), 107: ('hinox', '独眼巨人'),
    178: ('talus', '岩石巨人'), 199: ('talus', '岩石巨人'),
    182: ('gleeok', '古栗欧克'), 195: ('gleeok', '古栗欧克'), 209: ('gleeok', '古栗欧克'), 226: ('gleeok', '急冻盖拉'),
    180: ('molduga', '莫尔德拉吉克'), 217: ('octorok', '八爪怪'),
    198: ('construct', '方块魔像'), 212: ('construct', '方块魔像'),
    196: ('colgera', '巨霸伽马'), 80: ('camp', '怪物营地'),
    187: ('blueprint', '设计图石板'), 190: ('blueprint', '设计图石板'),
    220: ('sign', '卡邦达立牌'), 144: ('glider', '滑翔伞布料'), 174: ('glider', '滑翔伞布料'),
    175: ('upgrade', '升级素材'), 216: ('upgrade', '升级素材'),
    189: ('mine', '矿场'), 203: ('mine', '矿场'),
    79: ('npc', '特殊NPC'), 102: ('npc', '特殊NPC'),
    173: ('map', '残旧的地图'), 167: ('frog', '发光青蛙'), 205: ('sage', '贤者的遗志'), 137: ('lost', '魔犹伊遗失物'),
    72: ('statue', '女神雕像'), 117: ('statue', '女神雕像'),
    76: ('weapon', '武器'), 99: ('weapon', '武器'), 121: ('weapon', '武器'), 77: ('bow', '弓与箭'), 100: ('bow', '弓与箭'),
    78: ('shield', '盾牌'), 101: ('shield', '盾牌'), 176: ('armor', '防具'), 201: ('armor', '防具'), 215: ('armor', '防具'), 228: ('cook', '烹饪点'),
}
CHEST_CAT = {'Material': '材料', 'Weapon': '武器', 'Zonai': '左纳乌', 'Bow': '弓', 'KeyItem': '重要物品',
             'Armor': '防具', 'Rupee': '卢比', 'Shield': '盾', 'Empty': '空箱', 'Other': '其他'}

def clean(s):
    s = re.sub(r'\b[A-Za-z]+(?:_[A-Za-z0-9]+)+\b', '', s or '')  # 去掉 Xxx_Yyy_01 这类内部 id
    s = re.sub(r'\s+', ' ', s).strip(' _-')
    return s

res = []
for m in load('markers.js'):
    c = CAT.get(m['cat'])
    if not c or m['layer'] not in LAYER: continue
    nm = (m.get('name') or '').strip()
    if not nm or nm == '未命名': nm = c[1]
    p = {'id': f"tm-{m['cat']}-{m['id']}", 'type': c[0], 'layer': LAYER[m['layer']],
         'lat': round(-m['x'], 2), 'lng': round(m['y'], 2), 'zh': nm, 'name': nm, 'elv': round(m['z'] + 105, 1)}
    d = (m.get('desc') or '').strip()
    if d: p['desc'] = d
    res.append(p)
nm_n = len(res)
bad = 0
for c in load('chests_official.js'):
    if c['layer'] not in LAYER: continue
    z = clean(c.get('drop_zh'))
    if not z or re.search(r'[A-Za-z]{4,}_', z): z = '宝箱'; bad += 1
    cat = CHEST_CAT.get(c.get('category'), c.get('category') or '')
    p = {'id': 'tm-' + c['id'], 'type': 'chest', 'layer': LAYER[c['layer']], 'lat': round(-c['z'], 2), 'lng': round(c['x'], 2),
         'zh': z, 'name': z, 'elv': round(c['altitude_y'], 1),
         'desc': f"分类：{cat}；位置：{c.get('location_type_zh', '')}" + ('（洞窟内）' if c.get('is_cave') else '')}
    res.append(p)
json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('markers', nm_n, 'chests', len(res) - nm_n, 'unnamed chests', bad)
import collections; print(collections.Counter(p['type'] for p in res))
