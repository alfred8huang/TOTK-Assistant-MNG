#!/usr/bin/env python3
"""新增点位类型的原创图标（纯几何绘制，与 build_icons.py 同一套底板与配色）。
用法：python3 build_extra_icons.py <web/assets/icons 目录>   （与 build_icons.py 放在同一文件夹）"""
import math, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_icons import badge, SIZE, INK

DARK = (14, 30, 36, 255)
RIMS = {
    "chest": (190, 150, 70), "lynel": (178, 84, 70), "hinox": (170, 96, 84), "talus": (128, 112, 96),
    "gleeok": (120, 90, 170), "molduga": (160, 120, 80), "octorok": (84, 140, 150), "construct": (110, 120, 170),
    "colgera": (112, 100, 150), "camp": (150, 100, 76), "blueprint": (86, 140, 190), "sign": (150, 120, 70),
    "glider": (96, 160, 150), "upgrade": (196, 170, 74), "mine": (120, 110, 100), "npc": (96, 150, 120),
    "map": (170, 150, 100), "frog": (110, 170, 90), "sage": (150, 130, 200), "lost": (180, 110, 150), "statue": (200, 180, 120),
    "weapon": (170, 100, 90), "bow": (150, 130, 80), "shield": (100, 130, 170), "armor": (130, 120, 160), "cook": (200, 130, 70), "quest": (230, 190, 70),
}

def glyph(name, d, n):
    c = n / 2; u = n / 52
    W = lambda k: max(1, int(k * u))
    if name == "chest":            # 宝箱：箱身 + 弧形箱盖 + 锁
        d.rectangle([c - 14 * u, c - 2 * u, c + 14 * u, c + 13 * u], fill=INK)
        d.pieslice([c - 14 * u, c - 14 * u, c + 14 * u, c + 10 * u], 180, 360, fill=INK)
        d.line([(c - 14 * u, c - 2 * u), (c + 14 * u, c - 2 * u)], fill=DARK, width=W(2))
        d.rectangle([c - 3 * u, c - 5 * u, c + 3 * u, c + 4 * u], fill=DARK)
    elif name == "lynel":          # 兽首：脸 + 两只弯角
        d.polygon([(c - 8 * u, c - 4 * u), (c + 8 * u, c - 4 * u), (c + 5 * u, c + 14 * u), (c - 5 * u, c + 14 * u)], fill=INK)
        d.arc([c - 17 * u, c - 17 * u, c - 3 * u, c + 1 * u], 180, 300, fill=INK, width=W(4))
        d.arc([c + 3 * u, c - 17 * u, c + 17 * u, c + 1 * u], 240, 360, fill=INK, width=W(4))
        for x in (-4, 4): d.ellipse([c + (x - 1.5) * u, c + 1 * u, c + (x + 1.5) * u, c + 4 * u], fill=DARK)
    elif name == "hinox":          # 独眼
        d.ellipse([c - 15 * u, c - 10 * u, c + 15 * u, c + 10 * u], fill=INK)
        d.ellipse([c - 7 * u, c - 7 * u, c + 7 * u, c + 7 * u], fill=DARK)
        d.ellipse([c - 3 * u, c - 3 * u, c + 3 * u, c + 3 * u], fill=INK)
    elif name == "talus":          # 岩块
        d.polygon([(c - 14 * u, c + 4 * u), (c - 8 * u, c - 10 * u), (c + 2 * u, c - 14 * u), (c + 13 * u, c - 6 * u),
                   (c + 14 * u, c + 8 * u), (c + 3 * u, c + 14 * u), (c - 9 * u, c + 13 * u)], fill=INK)
        d.line([(c - 8 * u, c - 10 * u), (c - 2 * u, c + 2 * u), (c + 13 * u, c - 6 * u)], fill=DARK, width=W(2))
    elif name == "gleeok":         # 三头
        for dx, top in ((-9, -8), (0, -14), (9, -8)):
            d.line([(c + dx * u, c + 13 * u), (c + dx * u * 0.4, c + 2 * u), (c + dx * u, c + top * u)], fill=INK, width=W(3))
            d.ellipse([c + (dx - 3.5) * u, c + (top - 4) * u, c + (dx + 3.5) * u, c + (top + 3) * u], fill=INK)
        d.rectangle([c - 10 * u, c + 11 * u, c + 10 * u, c + 14 * u], fill=INK)
    elif name == "molduga":        # 张口圆环 + 齿
        d.ellipse([c - 14 * u, c - 14 * u, c + 14 * u, c + 14 * u], fill=INK)
        d.ellipse([c - 8 * u, c - 8 * u, c + 8 * u, c + 8 * u], fill=DARK)
        for a in range(0, 360, 60):
            r = math.radians(a)
            d.polygon([(c + math.cos(r - .22) * 8 * u, c + math.sin(r - .22) * 8 * u), (c + math.cos(r + .22) * 8 * u, c + math.sin(r + .22) * 8 * u),
                       (c + math.cos(r) * 3 * u, c + math.sin(r) * 3 * u)], fill=INK)
    elif name == "octorok":        # 圆头 + 触手
        d.pieslice([c - 14 * u, c - 14 * u, c + 14 * u, c + 12 * u], 180, 360, fill=INK)
        d.rectangle([c - 14 * u, c - 1 * u, c + 14 * u, c + 4 * u], fill=INK)
        for x in (-11, -4, 4, 11): d.line([(c + x * u, c + 3 * u), (c + (x + 1) * u, c + 14 * u)], fill=INK, width=W(3))
        for x in (-5, 5): d.ellipse([c + (x - 2) * u, c - 6 * u, c + (x + 2) * u, c - 2 * u], fill=DARK)
    elif name == "construct":      # 齿轮方块
        d.rectangle([c - 11 * u, c - 11 * u, c + 11 * u, c + 11 * u], fill=INK)
        for k in (-14, 14):
            d.rectangle([c + k * u - 3 * u, c - 4 * u, c + k * u + 3 * u, c + 4 * u], fill=INK)
            d.rectangle([c - 4 * u, c + k * u - 3 * u, c + 4 * u, c + k * u + 3 * u], fill=INK)
        d.ellipse([c - 5 * u, c - 5 * u, c + 5 * u, c + 5 * u], fill=DARK)
    elif name == "colgera":        # 展翅
        d.polygon([(c, c - 4 * u), (c - 16 * u, c - 12 * u), (c - 11 * u, c + 2 * u), (c - 5 * u, c - 1 * u), (c - 3 * u, c + 10 * u), (c, c + 4 * u),
                   (c + 3 * u, c + 10 * u), (c + 5 * u, c - 1 * u), (c + 11 * u, c + 2 * u), (c + 16 * u, c - 12 * u)], fill=INK)
    elif name == "camp":           # 帐篷 + 旗
        d.polygon([(c - 15 * u, c + 13 * u), (c, c - 8 * u), (c + 15 * u, c + 13 * u)], fill=INK)
        d.polygon([(c - 4 * u, c + 13 * u), (c, c + 3 * u), (c + 4 * u, c + 13 * u)], fill=DARK)
        d.line([(c, c - 8 * u), (c, c - 16 * u)], fill=INK, width=W(2))
        d.polygon([(c, c - 16 * u), (c + 8 * u, c - 13 * u), (c, c - 10 * u)], fill=INK)
    elif name == "blueprint":      # 图纸卷
        d.rectangle([c - 13 * u, c - 12 * u, c + 13 * u, c + 12 * u], fill=INK)
        for k in (-6, 0, 6): d.line([(c - 13 * u, c + k * u), (c + 13 * u, c + k * u)], fill=DARK, width=W(1.5))
        for k in (-6, 0, 6): d.line([(c + k * u, c - 12 * u), (c + k * u, c + 12 * u)], fill=DARK, width=W(1.5))
    elif name == "sign":           # 立牌
        d.rectangle([c - 2 * u, c - 2 * u, c + 2 * u, c + 15 * u], fill=INK)
        d.rectangle([c - 13 * u, c - 14 * u, c + 13 * u, c + 2 * u], fill=INK)
        for k in (-6, 0, 6): d.line([(c - 9 * u, c + (k * .5 - 6) * u), (c + 9 * u, c + (k * .5 - 6) * u)], fill=DARK, width=W(1.5))
    elif name == "glider":         # 滑翔伞
        d.pieslice([c - 15 * u, c - 14 * u, c + 15 * u, c + 8 * u], 180, 360, fill=INK)
        for x in (-12, 0, 12): d.line([(c + x * u, c - 3 * u), (c, c + 12 * u)], fill=INK, width=W(1.8))
        d.ellipse([c - 3 * u, c + 10 * u, c + 3 * u, c + 16 * u], fill=INK)
    elif name == "upgrade":        # 上升箭头 + 横条
        d.polygon([(c, c - 15 * u), (c - 12 * u, c - 1 * u), (c - 5 * u, c - 1 * u), (c - 5 * u, c + 8 * u), (c + 5 * u, c + 8 * u), (c + 5 * u, c - 1 * u), (c + 12 * u, c - 1 * u)], fill=INK)
        d.rectangle([c - 10 * u, c + 11 * u, c + 10 * u, c + 14 * u], fill=INK)
    elif name == "mine":           # 镐
        d.line([(c - 10 * u, c + 14 * u), (c + 6 * u, c - 6 * u)], fill=INK, width=W(4))
        d.arc([c - 16 * u, c - 16 * u, c + 16 * u, c + 8 * u], 200, 330, fill=INK, width=W(5))
    elif name == "npc":            # 人像
        d.ellipse([c - 6 * u, c - 14 * u, c + 6 * u, c - 2 * u], fill=INK)
        d.pieslice([c - 14 * u, c, c + 14 * u, c + 28 * u], 180, 360, fill=INK)
    elif name == "map":            # 折叠地图
        d.polygon([(c - 15 * u, c - 10 * u), (c - 5 * u, c - 13 * u), (c + 5 * u, c - 10 * u), (c + 15 * u, c - 13 * u), (c + 15 * u, c + 10 * u), (c + 5 * u, c + 13 * u), (c - 5 * u, c + 10 * u), (c - 15 * u, c + 13 * u)], fill=INK)
        d.line([(c - 5 * u, c - 13 * u), (c - 5 * u, c + 10 * u)], fill=DARK, width=W(1.5)); d.line([(c + 5 * u, c - 10 * u), (c + 5 * u, c + 13 * u)], fill=DARK, width=W(1.5))
    elif name == "frog":           # 青蛙
        d.ellipse([c - 14 * u, c - 4 * u, c + 14 * u, c + 13 * u], fill=INK)
        for x in (-7, 7):
            d.ellipse([c + (x - 5) * u, c - 13 * u, c + (x + 5) * u, c - 3 * u], fill=INK); d.ellipse([c + (x - 2) * u, c - 10 * u, c + (x + 2) * u, c - 6 * u], fill=DARK)
    elif name == "sage":           # 光环 + 点
        d.ellipse([c - 14 * u, c - 14 * u, c + 14 * u, c + 14 * u], outline=INK, width=W(3)); d.ellipse([c - 5 * u, c - 5 * u, c + 5 * u, c + 5 * u], fill=INK)
        for a in range(0, 360, 90):
            r = math.radians(a); d.line([(c + math.cos(r) * 8 * u, c + math.sin(r) * 8 * u), (c + math.cos(r) * 17 * u, c + math.sin(r) * 17 * u)], fill=INK, width=W(2))
    elif name == "lost":           # 小袋
        d.ellipse([c - 12 * u, c - 6 * u, c + 12 * u, c + 15 * u], fill=INK); d.polygon([(c - 6 * u, c - 4 * u), (c - 4 * u, c - 13 * u), (c + 4 * u, c - 13 * u), (c + 6 * u, c - 4 * u)], fill=INK)
        d.line([(c - 5 * u, c - 8 * u), (c + 5 * u, c - 8 * u)], fill=DARK, width=W(2))
    elif name == "statue":         # 女神像：人形 + 举手
        d.ellipse([c - 4 * u, c - 14 * u, c + 4 * u, c - 6 * u], fill=INK); d.polygon([(c - 7 * u, c - 4 * u), (c + 7 * u, c - 4 * u), (c + 9 * u, c + 14 * u), (c - 9 * u, c + 14 * u)], fill=INK)
        d.line([(c - 7 * u, c - 2 * u), (c - 15 * u, c - 10 * u)], fill=INK, width=W(3)); d.line([(c + 7 * u, c - 2 * u), (c + 15 * u, c - 10 * u)], fill=INK, width=W(3))
    elif name == "weapon":         # 剑
        d.polygon([(c, c - 16 * u), (c + 3 * u, c - 4 * u), (c - 3 * u, c - 4 * u)], fill=INK); d.rectangle([c - 3 * u, c - 6 * u, c + 3 * u, c + 6 * u], fill=INK)
        d.rectangle([c - 9 * u, c + 4 * u, c + 9 * u, c + 7 * u], fill=INK); d.rectangle([c - 2 * u, c + 7 * u, c + 2 * u, c + 15 * u], fill=INK)
    elif name == "bow":            # 弓
        d.arc([c - 8 * u, c - 15 * u, c + 20 * u, c + 15 * u], 100, 260, fill=INK, width=W(3)); d.line([(c + 1 * u, c - 14 * u), (c + 1 * u, c + 14 * u)], fill=INK, width=W(1.5))
        d.line([(c - 12 * u, c), (c + 8 * u, c)], fill=INK, width=W(2))
    elif name == "shield":         # 盾
        d.polygon([(c - 12 * u, c - 12 * u), (c + 12 * u, c - 12 * u), (c + 12 * u, c + 2 * u), (c, c + 15 * u), (c - 12 * u, c + 2 * u)], fill=INK)
        d.line([(c, c - 12 * u), (c, c + 15 * u)], fill=DARK, width=W(2))
    elif name == "armor":          # 胸甲
        d.polygon([(c - 15 * u, c - 10 * u), (c - 6 * u, c - 14 * u), (c + 6 * u, c - 14 * u), (c + 15 * u, c - 10 * u), (c + 10 * u, c - 2 * u), (c + 9 * u, c + 14 * u), (c - 9 * u, c + 14 * u), (c - 10 * u, c - 2 * u)], fill=INK)
        d.arc([c - 6 * u, c - 17 * u, c + 6 * u, c - 5 * u], 0, 180, fill=DARK, width=W(2))
    elif name == "cook":           # 锅
        d.pieslice([c - 14 * u, c - 8 * u, c + 14 * u, c + 16 * u], 0, 180, fill=INK); d.rectangle([c - 16 * u, c - 3 * u, c + 16 * u, c + 2 * u], fill=INK)
        for x in (-6, 0, 6): d.line([(c + x * u, c - 6 * u), (c + (x + 2) * u, c - 14 * u)], fill=INK, width=W(2))
    elif name == "quest":          # 感叹号
        d.polygon([(c - 5 * u, c - 15 * u), (c + 5 * u, c - 15 * u), (c + 3 * u, c + 5 * u), (c - 3 * u, c + 5 * u)], fill=INK); d.ellipse([c - 3.5 * u, c + 8 * u, c + 3.5 * u, c + 15 * u], fill=INK)

def render(out: Path):
    out.mkdir(parents=True, exist_ok=True)
    for name, rim in RIMS.items():
        im, d, n = badge(rim)
        glyph(name, d, n)
        im.resize((SIZE, SIZE), Image.LANCZOS).save(out / f"{name}.png", optimize=True)
    print("extra icons ok:", len(RIMS))

if __name__ == "__main__":
    render(Path(sys.argv[1]))
