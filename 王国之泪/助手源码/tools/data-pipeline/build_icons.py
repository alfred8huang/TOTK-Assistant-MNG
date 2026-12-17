#!/usr/bin/env python3
"""原创地图图标与 App 图标（纯几何绘制，不取自任何游戏或第三方素材）。

用法：python3 build_icons.py <web/assets/icons 目录> <resources 目录>
"""
import math, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

S = 4          # 超采样倍数
SIZE = 52      # 输出 52px，页面按 26px 显示（2x 清晰）
INK = (246, 238, 214, 255)
RIMS = {
    "shrine": (63, 151, 168), "tower": (63, 151, 168), "lightroot": (196, 170, 74), "cave": (120, 104, 86),
    "well": (90, 128, 160), "chasm": (122, 70, 98), "village": (96, 140, 84), "stable": (150, 108, 64),
    "tear": (86, 160, 190), "lab": (110, 120, 170), "fountain": (190, 110, 160), "castle": (168, 82, 70),
    "bargainer": (122, 70, 98), "general": (150, 108, 64), "inn": (96, 140, 84), "dispenser": (160, 132, 64),
    "korok": (96, 150, 70), "square": (110, 120, 128),
}


def badge(rim):
    n = SIZE * S
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    pad = 3 * S
    d.ellipse([pad, pad + S, n - pad, n - pad + S], fill=(0, 0, 0, 110))           # 投影
    d.ellipse([pad, pad, n - pad, n - pad], fill=(14, 30, 36, 240), outline=rim + (255,), width=3 * S)
    return im, d, n


def glyph(name, d, n):
    c = n / 2; u = n / 52
    W = lambda k: max(1, int(k * u))
    if name == "shrine":            # 小神殿：三根柱子与山墙
        d.polygon([(c - 13 * u, c - 4 * u), (c, c - 14 * u), (c + 13 * u, c - 4 * u)], fill=INK)
        for x in (-9, 0, 9):
            d.rectangle([c + (x - 2) * u, c - 2 * u, c + (x + 2) * u, c + 10 * u], fill=INK)
        d.rectangle([c - 14 * u, c + 11 * u, c + 14 * u, c + 14 * u], fill=INK)
    elif name == "tower":           # 瞭望塔
        d.polygon([(c - 6 * u, c + 14 * u), (c - 3 * u, c - 8 * u), (c + 3 * u, c - 8 * u), (c + 6 * u, c + 14 * u)], fill=INK)
        d.rectangle([c - 9 * u, c - 14 * u, c + 9 * u, c - 8 * u], fill=INK)
        d.line([(c, c - 14 * u), (c, c - 19 * u)], fill=INK, width=W(2))
    elif name == "lightroot":       # 嫩芽
        d.line([(c, c + 14 * u), (c, c - 4 * u)], fill=INK, width=W(3))
        d.ellipse([c - 14 * u, c - 12 * u, c, c - 2 * u], fill=INK)
        d.ellipse([c, c - 16 * u, c + 14 * u, c - 6 * u], fill=INK)
    elif name == "cave":            # 洞口
        d.pieslice([c - 14 * u, c - 12 * u, c + 14 * u, c + 16 * u], 180, 360, fill=INK)
        d.rectangle([c - 14 * u, c + 2 * u, c + 14 * u, c + 13 * u], fill=INK)
        d.pieslice([c - 7 * u, c - 4 * u, c + 7 * u, c + 10 * u], 180, 360, fill=(14, 30, 36, 255))
        d.rectangle([c - 7 * u, c + 3 * u, c + 7 * u, c + 13 * u], fill=(14, 30, 36, 255))
    elif name == "well":            # 井口与提桶绳
        d.ellipse([c - 13 * u, c, c + 13 * u, c + 12 * u], outline=INK, width=W(3))
        d.line([(c - 11 * u, c + 5 * u), (c - 11 * u, c - 12 * u), (c + 11 * u, c - 12 * u), (c + 11 * u, c + 5 * u)], fill=INK, width=W(3))
        d.line([(c, c - 12 * u), (c, c - 2 * u)], fill=INK, width=W(2))
    elif name == "chasm":           # 同心环
        for r in (14, 9, 4):
            d.ellipse([c - r * u, c - r * u * .7, c + r * u, c + r * u * .7], outline=INK, width=W(2.5))
    elif name == "village":         # 房屋
        d.polygon([(c - 14 * u, c - 1 * u), (c, c - 14 * u), (c + 14 * u, c - 1 * u)], fill=INK)
        d.rectangle([c - 10 * u, c - 1 * u, c + 10 * u, c + 13 * u], fill=INK)
        d.rectangle([c - 3 * u, c + 4 * u, c + 3 * u, c + 13 * u], fill=(14, 30, 36, 255))
    elif name == "stable":          # 马蹄铁
        d.arc([c - 12 * u, c - 13 * u, c + 12 * u, c + 11 * u], 160, 380, fill=INK, width=W(6))
        d.line([(c - 11 * u, c + 2 * u), (c - 9 * u, c + 13 * u)], fill=INK, width=W(6))
        d.line([(c + 11 * u, c + 2 * u), (c + 9 * u, c + 13 * u)], fill=INK, width=W(6))
    elif name == "tear":            # 水滴
        d.polygon([(c, c - 15 * u), (c - 10 * u, c + 2 * u), (c + 10 * u, c + 2 * u)], fill=INK)
        d.ellipse([c - 10 * u, c - 6 * u, c + 10 * u, c + 14 * u], fill=INK)
    elif name == "lab":             # 烧瓶
        d.rectangle([c - 4 * u, c - 15 * u, c + 4 * u, c - 4 * u], fill=INK)
        d.polygon([(c - 4 * u, c - 4 * u), (c + 4 * u, c - 4 * u), (c + 14 * u, c + 13 * u), (c - 14 * u, c + 13 * u)], fill=INK)
        d.rectangle([c - 7 * u, c - 16 * u, c + 7 * u, c - 13 * u], fill=INK)
    elif name == "fountain":        # 四角星
        pts = []
        for i in range(8):
            r = 15 if i % 2 == 0 else 5
            a = -math.pi / 2 + i * math.pi / 4
            pts.append((c + math.cos(a) * r * u, c + math.sin(a) * r * u))
        d.polygon(pts, fill=INK)
    elif name == "castle":          # 城楼
        d.rectangle([c - 13 * u, c - 4 * u, c + 13 * u, c + 13 * u], fill=INK)
        for x in (-13, -5, 3):
            d.rectangle([c + x * u, c - 10 * u, c + (x + 10 * 0.6) * u, c - 4 * u], fill=INK)
        d.pieslice([c - 5 * u, c + 2 * u, c + 5 * u, c + 14 * u], 180, 360, fill=(14, 30, 36, 255))
        d.rectangle([c - 5 * u, c + 8 * u, c + 5 * u, c + 13 * u], fill=(14, 30, 36, 255))
    elif name == "bargainer":       # 宝石
        d.polygon([(c - 13 * u, c - 4 * u), (c - 7 * u, c - 12 * u), (c + 7 * u, c - 12 * u), (c + 13 * u, c - 4 * u), (c, c + 14 * u)], fill=INK)
        d.line([(c - 13 * u, c - 4 * u), (c + 13 * u, c - 4 * u)], fill=(14, 30, 36, 255), width=W(2))
    elif name == "general":         # 购物袋
        d.rectangle([c - 12 * u, c - 6 * u, c + 12 * u, c + 14 * u], fill=INK)
        d.arc([c - 7 * u, c - 15 * u, c + 7 * u, c + 1 * u], 180, 360, fill=INK, width=W(3))
    elif name == "inn":             # 床
        d.rectangle([c - 15 * u, c - 2 * u, c + 15 * u, c + 7 * u], fill=INK)
        d.rectangle([c - 15 * u, c - 12 * u, c - 11 * u, c + 13 * u], fill=INK)
        d.rectangle([c + 11 * u, c + 7 * u, c + 15 * u, c + 13 * u], fill=INK)
        d.ellipse([c - 10 * u, c - 9 * u, c - 3 * u, c - 2 * u], fill=INK)
    elif name == "dispenser":       # 方盒
        d.polygon([(c, c - 15 * u), (c + 13 * u, c - 8 * u), (c, c - 1 * u), (c - 13 * u, c - 8 * u)], fill=INK)
        d.polygon([(c - 13 * u, c - 6 * u), (c - 1 * u, c + 1 * u), (c - 1 * u, c + 15 * u), (c - 13 * u, c + 8 * u)], fill=INK)
        d.polygon([(c + 13 * u, c - 6 * u), (c + 1 * u, c + 1 * u), (c + 1 * u, c + 15 * u), (c + 13 * u, c + 8 * u)], fill=(200, 192, 170, 255))
    elif name == "korok":           # 叶片
        d.ellipse([c - 7 * u, c - 14 * u, c + 7 * u, c + 10 * u], fill=INK)
        d.line([(c, c - 10 * u), (c, c + 15 * u)], fill=(14, 30, 36, 255), width=W(2))
    else:                           # 通用地点
        d.ellipse([c - 6 * u, c - 6 * u, c + 6 * u, c + 6 * u], fill=INK)


def map_icons(out: Path):
    out.mkdir(parents=True, exist_ok=True)
    for name, rim in RIMS.items():
        im, d, n = badge(rim)
        glyph(name, d, n)
        im = im.resize((SIZE, SIZE), Image.LANCZOS)
        im.save(out / f"{name}.png", optimize=True)


def app_icon(out: Path):
    """浮空岛 App 图标：1024px 圆角底板 + 漂浮岩岛 + 金色树冠。"""
    n = 1024 * 2
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    bg = Image.new("RGBA", (n, n))
    px = bg.load()
    for y in range(n):
        t = y / n
        r = int(24 + (226 - 24) * t ** 2.2); g = int(52 + (176 - 52) * t ** 2.2); b = int(70 + (110 - 70) * t ** 2.2)
        for x in range(n):
            px[x, y] = (r, g, b, 255)
    mask = Image.new("L", (n, n), 0)
    ImageDraw.Draw(mask).rounded_rectangle([100, 100, n - 100, n - 100], radius=420, fill=255)
    im.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(im)
    c = n / 2
    d.ellipse([c - 260, c - 640, c + 260, c - 120], fill=(255, 236, 190, 70))     # 光晕
    rock = [(c - 520, c + 40), (c + 520, c + 40), (c + 300, c + 300), (c + 120, c + 340), (c + 40, c + 640), (c - 70, c + 360), (c - 280, c + 290)]
    d.polygon(rock, fill=(104, 88, 76, 255))
    d.polygon([(c - 520, c + 40), (c - 40, c + 40), (c - 70, c + 360), (c - 280, c + 290)], fill=(132, 112, 92, 255))
    d.ellipse([c - 540, c - 20, c + 540, c + 100], fill=(118, 160, 84, 255))
    d.ellipse([c - 500, c - 40, c + 420, c + 60], fill=(150, 190, 98, 255))
    d.rectangle([c + 150, c - 300, c + 190, c + 10], fill=(84, 62, 44, 255))       # 树干
    for ox, oy, rr in [(170, -360, 170), (60, -300, 130), (280, -290, 130), (170, -230, 120), (120, -440, 100), (240, -420, 110)]:
        d.ellipse([c + ox - rr, c + oy - rr * .85, c + ox + rr, c + oy + rr * .85], fill=(228, 182, 76, 255))
    for x0 in (-330, -230):                                                        # 遗迹石柱
        d.rectangle([c + x0, c - 230, c + x0 + 60, c + 10], fill=(222, 214, 190, 255))
        d.rectangle([c + x0 - 14, c - 260, c + x0 + 74, c - 230], fill=(236, 230, 210, 255))
    d.line([(c - 30, c + 60), (c - 30, c + 700)], fill=(232, 242, 246, 200), width=28)  # 瀑布
    im = im.resize((1024, 1024), Image.LANCZOS)
    out.mkdir(parents=True, exist_ok=True)
    im.save(out / "AppIcon.png")


if __name__ == "__main__":
    map_icons(Path(sys.argv[1]))
    app_icon(Path(sys.argv[2]))
    print("icons ok")
