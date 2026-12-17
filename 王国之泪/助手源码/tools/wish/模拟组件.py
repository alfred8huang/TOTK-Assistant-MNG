#!/usr/bin/env python3
"""冒充游戏注入组件，用来在不开游戏的情况下测试“向女神许愿”。

用法（先退出真正的游戏）：
    python3 tools/wish/模拟组件.py                 正常：受理后 0.4 秒确认生成
    python3 tools/wish/模拟组件.py --reject        游戏拒绝创建
    python3 tools/wish/模拟组件.py --never-create  受理但始终不确认
    python3 tools/wish/模拟组件.py --silent        收到许愿不回 ack（测“未确认”）
    python3 tools/wish/模拟组件.py --stale-catalog 目录哈希不一致
    python3 tools/wish/模拟组件.py --no-spawn      组件不支持许愿
    python3 tools/wish/模拟组件.py --console       模拟控制台：卢比/体力上限/锁定、天气、金手指列表（含启动时生效项）
Ctrl+C 或关闭窗口退出，退出时会把状态写成“未连接”。
"""
import argparse, hashlib, json, os, pathlib, signal, time

HERE = pathlib.Path(__file__).resolve().parent
CATALOG = HERE.parent.parent / "web" / "assets" / "wish-catalog.json"
RUNTIME = pathlib.Path.home() / "Library/Application Support/HyruleCompanion/runtime"
STATE, REQUEST = RUNTIME / "position.json", RUNTIME / "request.txt"


def write_atomic(path, obj):
    tmp = path.with_suffix(".mock-tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def handle_console(kind, rest, sim, cheats, h_rupees, h_maxsta, h_life, h_maxlife):
    try:
        if kind == "set_int" and int(rest[0]) == h_rupees and 0 <= int(rest[1]) <= 999999:
            sim["rupees"] = int(rest[1]); return ""
        if kind == "set_float" and int(rest[0]) == 0x6eecea3a and 0 <= float(rest[1]) <= sim["max_stamina"]:
            sim["stamina"] = float(rest[1]); return ""
        if kind == "set_float" and int(rest[0]) == h_maxsta and 1000 <= float(rest[1]) <= 3000:
            sim["max_stamina"] = float(rest[1]); sim["stamina"] = min(sim["stamina"], sim["max_stamina"]); return ""
        if kind == "set_int" and int(rest[0]) == h_maxlife and 4 <= int(rest[1]) <= 160 and int(rest[1]) % 4 == 0:
            sim["max_life"] = int(rest[1]); sim["life"] = min(sim["life"], sim["max_life"]); return ""
        if kind == "set_int" and int(rest[0]) == h_life and 0 <= int(rest[1]) <= sim["max_life"]:
            sim["life"] = int(rest[1]); return ""
        if kind in ("set_int", "set_float"): return "模拟组件只支持心心、心心上限、卢比、体力和体力上限"
        if kind == "lock":
            i = int(rest[0])
            if i not in sim["locks"]: return "模拟组件只支持锁定心心、心心上限、体力和卢比"
            cur = {0: sim["life"], 1: sim["max_life"], 2: sim["stamina"], 3: sim["rupees"]}[i]
            sim["locks"][i] = cur if rest[1] == "1" else None; return ""
        if kind == "weather":
            if len(rest) != 2 or rest[1] not in ("0", "1") or not (0 <= int(rest[0]) <= 10 or rest == ["99", "0"]):
                return "天气参数无效"
            sim["weather"], sim["weather_lock"] = int(rest[0]), rest[1] == "1"; return ""
        if kind == "cheat":
            c = next((x for x in cheats if x["index"] == int(rest[0])), None)
            if not c: return "没有这个金手指"
            if c.get("problem") or c.get("mode") == "startup": return c.get("problem") or "这一项在启动游戏时生效，不能实时切换"
            c["on"] = rest[1] == "1"
            if c["on"] and c["name"] in ("伤害 2 倍", "伤害 4 倍"):
                for o in cheats:
                    if o is not c and o["name"] in ("伤害 2 倍", "伤害 4 倍"): o["on"] = False
            return ""
    except (ValueError, IndexError):
        return "命令格式无效"
    return "未知命令"


def console_fields(on, sim):
    if not on: return {}
    if sim["locks"][1] is not None: sim["max_life"] = sim["locks"][1]
    if sim["locks"][0] is not None: sim["life"] = sim["locks"][0]
    if sim["locks"][2] is not None: sim["stamina"] = sim["locks"][2]
    if sim["locks"][3] is not None: sim["rupees"] = sim["locks"][3]
    return {"scalar_fields": ["life", "max_life", "rupees", "stamina", "max_stamina"], "lock_fields": ["life", "max_life", "stamina", "rupees"],
            "stats": {"life": sim["life"], "max_life": sim["max_life"], "rupees": sim["rupees"], "stamina": sim["stamina"], "max_stamina": sim["max_stamina"]},
            "locks": [int(sim["locks"][0] is not None), int(sim["locks"][1] is not None), int(sim["locks"][2] is not None), int(sim["locks"][3] is not None), 0],
            "requested_weather": sim["weather"], "weather_locked": sim["weather_lock"]}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for flag in ("reject", "never-create", "silent", "stale-catalog", "no-spawn", "console"):
        ap.add_argument("--" + flag, action="store_true")
    args = ap.parse_args()

    def stop(*_):
        raise KeyboardInterrupt
    for sig in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
        signal.signal(sig, stop)

    items = json.loads(CATALOG.read_text(encoding="utf-8"))["items"]
    digest = hashlib.sha256("\n".join(i["actor"] for i in items).encode()).hexdigest()[:16]
    catalog = "0" * 16 if args.stale_catalog else digest
    RUNTIME.mkdir(parents=True, exist_ok=True)
    last_seen = 0
    if REQUEST.exists():
        try:
            last_seen = int(REQUEST.read_text().split()[0])
        except (ValueError, IndexError):
            pass
    ack, error = last_seen, ""
    spawn = {"catalog": catalog, "serial": 0, "accepted": False, "created": False, "index": -1}
    accepted_at = last_accept = 0.0
    # --console：纯内存模拟，不碰游戏。格式与真实组件一致（scalar_fields / lock_fields / cheats[].note / mode）。
    sim = {"life": 12, "max_life": 20, "rupees": 1234, "max_stamina": 2000.0, "stamina": 1500.0, "locks": {0: None, 1: None, 2: None, 3: None}, "weather": 99, "weather_lock": False}
    cheats = [
        {"index": 2, "name": "无限体力", "on": False, "note": "即时开关（模拟）"},
        {"index": 4, "name": "无限电池", "on": True, "note": "即时开关（模拟）"},
        {"index": 112, "name": "伤害 2 倍", "on": False, "note": "即时开关（模拟）"},
        {"index": 113, "name": "伤害 4 倍", "on": False, "note": "即时开关（模拟）"},
        {"index": 116, "name": "月球跳", "on": False, "note": "即时开关（模拟）"},
        {"index": 600, "name": "装备无限耐久", "on": True, "mode": "startup"},
        {"index": 601, "name": "免费购物", "on": False, "problem": "模拟：此项暂不可用"},
    ]
    H_RUPEES, H_MAXSTA, H_LIFE, H_MAXLIFE = 0xa77921d7, 0xf9212c74, 0x31ab5580, 0xfbe01da1
    print(f"模拟组件已启动：目录 {len(items)} 件，哈希 {digest}{'（故意报错的哈希）' if args.stale_catalog else ''}")

    try:
        while True:
            now = time.time()
            try:
                parts = REQUEST.read_text().split()
            except FileNotFoundError:
                parts = []
            if parts and parts[0].isdigit() and int(parts[0]) > last_seen:
                last_seen, kind, rest = int(parts[0]), parts[1] if len(parts) > 1 else "", parts[2:]
                error = ""
                if kind == "spawn" and args.silent:
                    print("收到许愿，按 --silent 不回应")
                else:
                    if args.console and kind in ("set_int", "set_float", "lock", "weather", "cheat"):
                        error = handle_console(kind, rest, sim, cheats, H_RUPEES, H_MAXSTA, H_LIFE, H_MAXLIFE)
                        print(f"{kind} {' '.join(rest)} → {error or '成功'}")
                    elif kind != "spawn": error = "模拟组件只处理许愿命令"
                    elif args.no_spawn: error = "当前游戏版本暂不支持许愿"
                    elif len(rest) != 2 or not rest[0].isdigit(): error = "命令格式无效"
                    elif rest[1] != catalog: error = "物品目录与游戏组件不一致，请同时更新"
                    elif int(rest[0]) >= len(items): error = "物品序号无效"
                    elif now - last_accept < 1: error = "女神还在准备上一份，稍等一秒"
                    elif args.reject: error = "游戏拒绝了这次许愿"
                    else:
                        idx = int(rest[0]); last_accept = accepted_at = now
                        spawn.update(serial=spawn["serial"] + 1, accepted=True, created=False, index=idx, position=[100.0, 45.25, -300.0])
                        print(f"许愿 #{spawn['serial']}：{items[idx]['name']}")
                    ack = last_seen
                    if error:
                        print("拒绝：" + error)
            if spawn["accepted"] and not spawn["created"] and not args.never_create and now - accepted_at > 0.4:
                spawn.update(created=True, position=[101.25, 42.0, -310.5])
                print("  ↳ 已确认出现")
            write_atomic(STATE, {
                "status": "live", "time": now, "pid": os.getpid(), "version": "1.4.3",
                "x": 100.0, "y": 40.0, "z": -300.0, "heading": 0,
                "ack": ack, "command_error": error,
                "capabilities": {"position": True, "weather": args.console, "scalars": args.console, "cheats": args.console, "arrows": False, "durability": False, "repair": False, "stocks": False, "spawn": not args.no_spawn},
                "cheats": cheats if args.console else [], "spawn": spawn,
                **console_fields(args.console, sim),
            })
            time.sleep(0.1)
    except KeyboardInterrupt:
        write_atomic(STATE, {"status": "waiting", "time": 0, "pid": 0})
        print("\n已退出，状态已复位。")


if __name__ == "__main__":
    main()
