"""Read-only structural probe. A match never authorizes a Progress route."""
import json
import math
from pathlib import Path
import struct

ROOT = Path.home() / "Library/Application Support/MacNativeGames/TOTK2"
WEB = Path(__file__).resolve().parents[1] / "王国之泪/助手源码/web"
MASK = 0xffffffff


def murmur(name):
    data = name.encode()
    h = 0
    for i in range(0, len(data), 4):
        block = data[i:i+4]
        k = int.from_bytes(block, "little") * 0xcc9e2d51 & MASK
        k = ((k << 15 | k >> 17) * 0x1b873593) & MASK
        h ^= k
        if len(block) == 4:
            h = ((h << 13 | h >> 19) * 5 + 0xe6546b64) & MASK
    h ^= len(data)
    h = (h ^ (h >> 16)) * 0x85ebca6b & MASK
    h = (h ^ (h >> 13)) * 0xc2b2ae35 & MASK
    return h ^ (h >> 16)


markers = json.loads((WEB / "assets/markers.json").read_text())
shrines = {murmur("DungeonState." + m["id"]) for m in markers if m["type"] == "shrine"}
towers = {murmur("IsActivateCannon." + m["id"]) for m in markers if m["type"] == "tower"}


def probe(data):
    if data[:4] != b"\x04\x03\x02\x01":
        return None
    table = {}
    for off in range(0x28, len(data)-7, 8):
        key, value = struct.unpack_from("<II", data, off)
        if key == 0xa3db7114:
            break
        if key in table:
            return None
        table[key] = value
    else:
        return None
    pos = table.get(0xc884818d, 0)
    if pos % 4 or not off + 8 <= pos <= len(data)-12:
        return None
    xyz = struct.unpack_from("<fff", data, pos)
    if not all(math.isfinite(v) and abs(v) < 20000 for v in xyz):
        return None
    dungeon, cannon = shrines & table.keys(), towers & table.keys()
    if not dungeon or not cannon or any(table[k] not in (0, 1) for k in cannon):
        return None
    return dict(DungeonState=len(dungeon), IsActivateCannon=len(cannon), xyz=xyz)


if __name__ == "__main__":
    print("Progress disabled. Structural matches do not identify the save version.")
    samples = [p for p in ROOT.rglob("progress.sav") if p.resolve() == p and p.is_file()]
    if not samples:
        print("No NS2 samples")
    for path in samples:
        print(path.relative_to(ROOT), probe(path.read_bytes()) or "unavailable")
