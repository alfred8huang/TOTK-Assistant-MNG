#!/usr/bin/env python3
"""从 Zelda Dungeon 公开地图仓库（github.com/zeldadungeon/maps）的标记数据中，
只提取地点名称、坐标和类别，生成 web/assets/markers.json 与 labels.json。
不复制对方的图标或其他素材；图标由 build_icons.py 原创绘制。

用法：python3 build_markers.py <maps 仓库>/public/totk/markers <输出目录>
"""
import json, sys
from pathlib import Path

GROUPS = {
    "Shrine of Light": "shrine", "Skyview Tower": "tower", "Lightroot": "lightroot",
    "Cave": "cave", "Well": "well", "Chasm": "chasm", "Village": "village", "Stable": "stable",
    "Dragon's Tear": "tear", "Tech Lab": "lab", "Great Fairy": "fountain", "Dungeon": "temple",
    "Bargainer Statue": "bargainer", "General Store": "shop", "Armor Shop": "shop", "Other Shops": "shop",
    "Inn": "inn", "Device Dispenser": "dispenser", "Korok Seed": "korok",
}


def main(src: Path, out: Path):
    points, labels, seen = [], [], set()
    for layer in ("surface", "sky", "depths"):
        for f in sorted((src / layer).glob("*.json")):
            for group in json.loads(f.read_text(encoding="utf-8")):
                gname = group.get("name")
                for sub in group.get("layers", []):
                    for m in sub.get("markers", []):
                        c = m.get("coords")
                        if not c or len(c) < 2:
                            continue
                        lat, lng = round(float(c[0]), 2), round(float(c[1]), 2)
                        name = (m.get("name") or "").strip()
                        if gname == "Location":
                            labels.append({"name": name, "layer": layer, "lat": lat, "lng": lng,
                                           "minZoom": sub.get("minZoom", 0), "maxZoom": sub.get("maxZoom", 6)})
                            continue
                        kind = GROUPS.get(gname)
                        if not kind:
                            continue
                        pid = m.get("id") or f"{kind}-{layer}-{lat}-{lng}"
                        key = (layer, kind, pid, lat, lng)
                        if key in seen:
                            continue
                        seen.add(key)
                        p = {"id": pid, "type": kind, "layer": layer, "lat": lat, "lng": lng, "name": name}
                        if m.get("link"):
                            p["wiki"] = m["link"]
                        if m.get("elv") is not None:
                            p["elv"] = round(float(m["elv"]), 1)
                        points.append(p)
    out.mkdir(parents=True, exist_ok=True)
    (out / "markers.json").write_text(json.dumps(points, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (out / "labels.json").write_text(json.dumps(labels, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    counts = {}
    for p in points:
        counts[p["type"]] = counts.get(p["type"], 0) + 1
    print(f"markers {len(points)}, labels {len(labels)}", counts)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
