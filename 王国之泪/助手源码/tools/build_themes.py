#!/usr/bin/env python3
"""由 sheikah.css / botw-look.css 生成三套主题：xika（希卡·荒野之息）、both（两代合一）、zonai（左纳乌·王国之泪）。
做法：把青蓝色系(色相165~215°)整体转到目标色相，金色/中性色不动。用法: build_themes.py <assets 目录>"""
import re, sys, colorsys, os
D = sys.argv[1]
THEMES = {'xika': 0, 'both': -15, 'zonai': -36}   # 色相偏移（度）
HEX = re.compile(r'(?<![0-9a-zA-Z&])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z])|%23([0-9a-fA-F]{6})')
def shift(h, d):
    if len(h) == 3: h = ''.join(x * 2 for x in h)
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; a = h[6:]
    hh, l, s = colorsys.rgb_to_hls(r, g, b)
    if not (165 <= hh * 360 <= 215 and s >= .12): return h
    hh = ((hh * 360 + d) % 360) / 360
    if d < 0: s = min(1, s * (1 + abs(d) / 160))        # 往绿偏时稍微提饱和，发光更有劲
    r, g, b = colorsys.hls_to_rgb(hh, l, s)
    return '%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255)) + a
def conv(t, d):
    return HEX.sub(lambda m: ('%23' + shift(m.group(2), d)) if m.group(2) else ('#' + shift(m.group(1), d)), t)
for f in ('sheikah', 'botw-look'):
    src = open(os.path.join(D, f + '.css'), encoding='utf-8').read()
    for name, d in THEMES.items():
        out = conv(src, d) + (f'\n.hero svg.art{{filter:hue-rotate({d}deg)}}\n' if f == 'botw-look' and d else '')
        open(os.path.join(D, f'{f}-{name}.css'), 'w', encoding='utf-8').write(out)
print('themes ok')
