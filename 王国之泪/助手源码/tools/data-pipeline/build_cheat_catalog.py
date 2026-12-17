#!/usr/bin/env python3
"""从 1.2.1 大气层金手指文件生成助手的“原包清单”（只取条目名称，不含地址代码）。
用法：python3 build_cheat_catalog.py <金手指.txt> <输出 cheat-catalog.json>"""
import json, re, sys

def group(sid, name):
    n = int(re.match(r"\d+", sid).group())
    if n in (1, 2, 3, 4, 8, 9, 13, 14, 15, 16): return "数值与数量"
    if n in (5, 6, 7, 10, 11, 12, 58) or n == 57: return "装备与槽位"
    if 17 <= n <= 27 or n in (31,): return "能力与移动"
    if n in (28, 29): return "左纳乌能源"
    if 32 <= n <= 56: return "添加 / 移除道具"
    return "地图与其他"

src, out = sys.argv[1], sys.argv[2]
entries = []
for line in open(src, encoding="utf-8"):
    m = re.match(r"^\[№\s*(\d+[a-z]?)\.?\s*(.+?)\s*\]\s*$", line.strip())
    if m:
        entries.append({"source_id": m.group(1), "name": f"№ {m.group(1)} {m.group(2)}", "group": group(m.group(1), m.group(2)), "note": "1.2.1 地址，需逐条移植到 1.4.3 并实测" + ("；慎用：会大量改动背包" if "慎用" in m.group(2) else "")})
json.dump({"source": "Switch 1.2.1 大气层金手指（Eiffel2018 制作）", "version": "1.2.1", "entries": entries},
          open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(entries), "entries")
