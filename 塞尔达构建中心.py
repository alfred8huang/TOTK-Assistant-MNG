#!/usr/bin/env python3
"""海拉鲁构建中心 · 塞尔达系列编译与更新 Terminal GUI (共享 MacNativeGames 方案 A)"""

import curses
import json
import selectors
import signal
from contextlib import contextmanager
import time
from collections import deque
import locale
import os
import platform
import re
import shutil
import subprocess
import sys
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from scripts import zelda

locale.setlocale(locale.LC_ALL, "")

BASE_DIR = Path(__file__).resolve().parent
MNG_REPO = zelda.state_path() / "source.git"

# 优先使用当前目录下的项目文件夹
OOT_ROOT = BASE_DIR / "时之笛"
BOTW_ROOT = BASE_DIR / "荒野之息"
TOTK_ROOT = BASE_DIR / "王国之泪"


@dataclass
class GameConfig:
    key: str
    title: str
    subtitle: str
    root: Path
    marker_rel: str
    patch_dirs: List[str]
    log_names: List[str]
    uses_mng: bool = True


@dataclass
class GameState:
    apps: List[Path] = field(default_factory=list)
    patches: List[str] = field(default_factory=list)
    log_path: Optional[Path] = None
    log_summary: str = "无日志"

    @property
    def active_app(self) -> Optional[Path]:
        return self.apps[0] if self.apps else None


GAMES = [
    GameConfig(
        key="oot",
        title="时之笛",
        subtitle="Ocarina of Time",
        root=OOT_ROOT,
        marker_rel="Contents/Resources/totk/extracted/oot",
        patch_dirs=["补丁", "游戏端/补丁"],
        log_names=["更新并编译.log", "首次构建.log", "助手构建.log"],
        uses_mng=True,
    ),
    GameConfig(
        key="botw",
        title="荒野之息",
        subtitle="Breath of the Wild",
        root=BOTW_ROOT,
        marker_rel="Contents/MacOS/BotW",
        patch_dirs=["补丁"],
        log_names=["一键部署.log", "一键编译并打包.log", "更新并编译.log"],
        uses_mng=True,
    ),
    GameConfig(
        key="totk",
        title="王国之泪",
        subtitle="Tears of the Kingdom",
        root=TOTK_ROOT,
        marker_rel="Contents/Resources/totk/extracted/v143",
        patch_dirs=["补丁"],
        log_names=["更新并部署.log", "一键编译并部署.log", "更新助手.log", "重做着色器种子.log"],
        uses_mng=True,
    ),
    GameConfig(
        key="totk_ns2",
        title="王国之泪 NS2",
        subtitle="Tears of the Kingdom NS2",
        root=TOTK_ROOT,
        marker_rel="Contents/Resources/totk/extracted/tk2",
        patch_dirs=["NS2补丁"],
        log_names=["更新并部署.log", "一键编译并部署.log", "更新助手.log", "重做着色器种子.log"],
        uses_mng=True,
    ),
]

ACTIONS = [
    ("1", "首次安装", "1-首次安装.command"),
    ("2", "更新并编译", "2-更新并编译.command"),
    ("3", "只更新助手", "3-只更新助手.command"),
    ("4", "同步 MacNativeGames", "__sync_upstream__"),
    ("5", "环境与依赖诊断 (App / romfs / Git / Brew)", "__diag__"),
    ("6", "查看最近构建日志", "__logs__"),
    ("7", "自动扫描并保存游戏 .app 路径", "__scan_app__"),
    ("8", "一键回滚上一版 App", "__rollback__"),
]


def char_width(ch: str) -> int:
    if ch in ("\ufe0e", "\ufe0f", "\u200d") or unicodedata.combining(ch) != 0:
        return 0
    return 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1


def disp_width(s: str) -> int:
    return sum(char_width(ch) for ch in s)


def pad_clip(s: str, width: int) -> str:
    if width <= 0:
        return ""
    out = []
    cur = 0
    for ch in s:
        cw = char_width(ch)
        if cur + cw > width:
            break
        out.append(ch)
        cur += cw
    return "".join(out) + (" " * max(0, width - cur))


def safe_addstr(win, y: int, x: int, text: str, attr: int = 0) -> None:
    h, w = win.getmaxyx()
    if y < 0 or y >= h or x >= w:
        return
    avail = w - x - 1
    if avail <= 0:
        return
    clipped = pad_clip(text, avail) if disp_width(text) > avail else text
    try:
        win.addstr(y, x, clipped, attr)
    except curses.error:
        pass


def git_summary(repo: Path) -> str:
    status = "已就绪" if (repo / "HEAD").is_file() else "未初始化"
    return f"受管缓存{status} · 基线 {zelda.selected()[:12]}"


def list_patches(cfg: GameConfig) -> List[str]:
    seen = set()
    patches = []
    for rel in cfg.patch_dirs:
        d = cfg.root / rel
        if d.is_dir():
            for p in sorted(d.glob("*.patch")):
                if p.name not in seen:
                    seen.add(p.name)
                    patches.append(p.name)
    return patches


def latest_log_info(cfg: GameConfig) -> Tuple[Optional[Path], str]:
    latest = zelda.state_path() / "logs" / f"{cfg.key}.log"
    if not latest.is_file():
        return None, "无日志"
    try:
        # 仅读取末尾 64KB，避免超大日志拖慢刷新
        size = latest.stat().st_size
        with latest.open("rb") as f:
            if size > 65536:
                f.seek(size - 65536)
            raw = f.read().decode("utf-8", "replace")
    except OSError:
        return latest, f"{latest.name}: 读取失败"

    raw = re.sub(r"\x1b\[[0-9;]*[a-zA-Z]", "", raw)
    lines = [l.split("\r")[-1].strip() for l in raw.splitlines() if l.strip()]
    result = next((l for l in reversed(lines) if l.startswith("RESULT=")), "")
    summary = result or (lines[-1][:50] if lines else "空日志")
    return latest, f"{latest.name}: {summary}"


def check_deps() -> Dict[str, bool]:
    deps = {
        "git": shutil.which("git") is not None,
        "python3": shutil.which("python3") is not None,
        "xcode-select": subprocess.run(["xcode-select", "-p"], capture_output=True).returncode == 0,
        "metal": subprocess.run(["xcrun", "-find", "metal"], capture_output=True).returncode == 0,
    }
    for pkg in ("opus", "libvpx", "dav1d"):
        deps[pkg] = Path(f"/opt/homebrew/opt/{pkg}").is_dir()
    return deps


def refresh_game_state(cfg: GameConfig) -> GameState:
    log_path, log_sum = latest_log_info(cfg)
    return GameState(
        apps=zelda.find_game_apps(cfg.key),
        patches=list_patches(cfg),
        log_path=log_path,
        log_summary=log_sum,
    )


def refresh_all_states() -> Tuple[Dict[str, GameState], str, Dict[str, bool]]:
    states = {g.key: refresh_game_state(g) for g in GAMES}
    mng_git = git_summary(MNG_REPO)
    deps = check_deps()
    return states, mng_git, deps


def draw_box(win, y: int, x: int, h: int, w: int, title: str = "", attr: int = 0) -> None:
    if h < 2 or w < 4:
        return
    safe_addstr(win, y, x, "┌" + "─" * (w - 2) + "┐", attr)
    for row in range(y + 1, y + h - 1):
        safe_addstr(win, row, x, "│" + " " * (w - 2) + "│", attr)
    safe_addstr(win, y + h - 1, x, "└" + "─" * (w - 2) + "┘", attr)
    if title:
        safe_addstr(win, y, x + 2, f" {title} ", attr | curses.A_BOLD)


def output_label(game):
    try:
        return str(zelda.output_directory(game))
    except (zelda.Error, OSError) as failure:
        return str(failure)


def configure_output(game):
    curses.def_prog_mode()
    curses.endwin()
    try:
        print("\n输出目录 ·", game, "\n当前生效", output_label(game))
        try:
            data = zelda.output_settings()
            print("全局默认", data.get("output_dir", zelda.DISK))
            print("本游戏", data.get("games", {}).get(game, "沿用全局"))
        except zelda.Error as failure:
            print(failure)
        print("1 本游戏目录   2 全局目录   3 本游戏沿用全局   4 全局恢复默认   5 清除全部配置")
        choice = input("选择操作（回车返回）：").strip()
        if choice in ("1", "2"):
            value = input("输入或拖入已有目录（回车取消）：").strip()
            if not value:
                return "未修改输出目录"
            zelda.set_output(game if choice == "1" else None, zelda.dragged_directory(value))
        elif choice in ("3", "4"):
            zelda.set_output(game if choice == "3" else None)
        elif choice == "5" and input("清除所有游戏和全局输出设置？输入 y 确认：").lower() == "y":
            zelda.set_output(reset_all=True)
        else:
            return "未修改输出目录"
        return "输出目录已更新 · " + output_label(game)
    except (EOFError, KeyboardInterrupt):
        return "已取消修改"
    except (zelda.Error, OSError, ValueError) as failure:
        return f"设置失败 · {failure}"
    finally:
        curses.reset_prog_mode()


def duration(seconds):
    minutes, secs = divmod(round(seconds), 60)
    return f"{minutes}:{secs:02d}" if minutes else f"{secs}s"


class ProgressPanel:
    def __init__(self, plan):
        self.start = time.monotonic()
        self.estimates = plan["estimates"]
        self.rows = [("pending", 0)] * len(zelda.STAGES)
        self.result = None
        self.logs = deque(maxlen=100)
        self.error = ""

    def event(self, data):
        kind = data["event"]
        if kind in ("success", "failure"):
            self.result = kind
        elif "stage" in data:
            i = data["stage"]
            self.rows[i] = (kind, time.monotonic() if kind == "start" else data["seconds"])

    def log(self, line):
        line = "".join(ch for ch in line if ch.isprintable())
        if line.strip():
            self.logs.append(line)
            if re.search(r"error:|fatal:|failed:", line, re.I) or (not self.error and "错误：" in line):
                self.error = line

    def metrics(self, now):
        remaining = done = 0
        for (state, value), estimate in zip(self.rows, self.estimates):
            if state == "pending":
                remaining += estimate
            elif state == "start":
                elapsed = max(0, now - value)
                done += elapsed
                remaining += max(1, estimate - elapsed)
            elif state != "skip":
                done += value
        if self.result == "success":
            return 100, 0
        return min(99, int(100 * done / max(.001, done + remaining))), remaining

    def draw(self, title):
        now = time.monotonic()
        percent, eta = self.metrics(now)
        width, height = shutil.get_terminal_size()
        end = time.strftime("%H:%M:%S", time.localtime(time.time() + eta))
        n = percent * 24 // 100
        bar = "█" * n + "░" * (24 - n)
        summary = f"已用 {duration(now-self.start)}   "
        if self.result:
            summary += "构建成功" if self.result == "success" else "构建失败或中断 · 请查看下方日志"
        else:
            summary += f"预计剩余 (ETA) {duration(eta)}   预计完成 {end}"
        lines = [f"{title}  [{bar}] {percent}%", summary, ""]
        for i, (state, value) in enumerate(self.rows):
            estimate = duration(self.estimates[i])
            symbol, detail = {
                "pending": ("·", "预计 " + estimate),
                "start": ("▶", f"{duration(now-value)} / 预计 {estimate}"),
                "skip": ("–", "跳过 (0s)"),
                "failed": ("✗", f"失败 {duration(value)}"),
                "done": ("✓", f"实际 {duration(value)}"),
            }[state]
            lines.append(f" {symbol}  {pad_clip(zelda.STAGES[i], 25)} {detail}")
        lines.append("─ 实时日志 " + "─" * 30)
        tail = list(self.logs)[-max(1, height-len(lines)-3):]
        if self.result == "failure" and self.error and self.error not in tail:
            lines.append(self.error)
        lines.extend(tail)
        print("\033[H" + "\n".join(pad_clip(line, width-1).rstrip() + "\033[K"
                                     for line in lines[:max(1, height-1)]) + "\033[J", end="", flush=True)


@contextmanager
def drain_on_interrupt():
    # The terminal sends SIGINT to the whole foreground group. Let the child
    # unwind its staging directory before curses takes the terminal back.
    previous = signal.signal(signal.SIGINT, lambda *_: None)
    try:
        yield
    finally:
        signal.signal(signal.SIGINT, previous)


def run_build(cmd, env, title):
    # stdout remains ordinary text, including prompts without a trailing newline.
    reader, writer = os.pipe()
    panel = None
    pending = b""
    events = b""
    with os.fdopen(reader, "rb") as channel, selectors.DefaultSelector() as selector:
        try:
            child = subprocess.Popen([*cmd, "--progress-fd", str(writer)], env=env,
                                     pass_fds=(writer,), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        finally:
            os.close(writer)
        with drain_on_interrupt(), child:
            selector.register(channel, selectors.EVENT_READ)
            selector.register(child.stdout, selectors.EVENT_READ)
            refresh = 0
            while selector.get_map():
                # Consume stage changes before stdout if both arrived together.
                ready = selector.select(.2)
                for key, _ in sorted(ready, key=lambda item: item[0].fileobj is not channel):
                    block = os.read(key.fd, 65536)
                    if not block:
                        selector.unregister(key.fileobj)
                        continue
                    if key.fileobj is channel:
                        events += block
                        while b"\n" in events:
                            raw, events = events.split(b"\n", 1)
                            data = json.loads(raw)
                            if data["event"] == "plan":
                                panel = ProgressPanel(data)
                                print("\033[2J", end="")
                            elif data["event"] == "rebuild":
                                pending = b""
                                panel = None
                                print("\n需要完整构建，请补充安装输入。", flush=True)
                            elif panel:
                                panel.event(data)
                    elif panel is None:
                        if hasattr(sys.stdout, "buffer"):
                            sys.stdout.buffer.write(block)
                            sys.stdout.buffer.flush()
                        else:
                            print(block.decode(errors="replace"), end="", flush=True)
                    else:
                        *lines, pending = (pending + block).split(b"\n")
                        for line in lines:
                            panel.log(line.decode(errors="replace"))
                if panel and time.monotonic() >= refresh:
                    panel.draw(title)
                    refresh = time.monotonic() + .2
            rc = child.wait()
            if panel:
                panel.log(pending.decode(errors="replace"))
                if rc:
                    panel.result = "failure"
                panel.draw(title)
                print()
            return rc


def run_shell_interactive(cmd: List[str], env: dict, title: str, *, progress=False) -> int:
    curses.def_prog_mode()
    curses.endwin()
    os.system("clear")
    print(f"\033[1;32m══ {title} ══\033[0m\n")
    try:
        rc = run_build(cmd, env, title) if progress else subprocess.run(cmd, env=env).returncode
    except KeyboardInterrupt:
        print("\n\033[1;31m[已手动中断执行]\033[0m")
        rc = 130
    print(f"\n\033[1;33m══ 执行结束 (退出码: {rc}) · 按回车返回海拉鲁构建中心 ══\033[0m")
    try:
        input()
    except (EOFError, KeyboardInterrupt):
        pass
    curses.reset_prog_mode()
    return rc


def run_cli(*arguments):
    return subprocess.run([sys.executable, "-B", str(BASE_DIR / "scripts/zelda.py"), *arguments]).returncode


def view_log_modal(stdscr, cfg: GameConfig, state: GameState) -> None:
    log_path = state.log_path
    if not log_path or not log_path.is_file():
        return
    raw = log_path.read_bytes().decode("utf-8", "replace")
    raw = re.sub(r"\x1b\[[0-9;]*[a-zA-Z]", "", raw)
    lines = [l.split("\r")[-1] for l in raw.splitlines()]
    offset = max(0, len(lines) - (curses.LINES - 5))
    while True:
        stdscr.erase()
        h, w = stdscr.getmaxyx()
        draw_box(stdscr, 0, 0, h - 1, w, f"日志查看: {cfg.title} / {log_path.name}", curses.color_pair(2))
        visible = max(1, h - 4)
        for i in range(visible):
            idx = offset + i
            if idx < len(lines):
                safe_addstr(stdscr, 2 + i, 2, pad_clip(lines[idx], w - 4))
        safe_addstr(stdscr, h - 1, 1, " [↑/↓/PgUp/PgDn] 滚动   [g/G] 顶部/底部   [q/Esc] 返回 ", curses.color_pair(3))
        stdscr.refresh()
        ch = stdscr.getch()
        if ch in (ord("q"), ord("Q"), 27):
            break
        elif ch in (curses.KEY_UP, ord("k")):
            offset = max(0, offset - 1)
        elif ch in (curses.KEY_DOWN, ord("j")):
            offset = min(max(0, len(lines) - visible), offset + 1)
        elif ch == curses.KEY_PPAGE:
            offset = max(0, offset - visible)
        elif ch == curses.KEY_NPAGE:
            offset = min(max(0, len(lines) - visible), offset + visible)
        elif ch == ord("g"):
            offset = 0
        elif ch == ord("G"):
            offset = max(0, len(lines) - visible)


def run_diagnostics(cfg: GameConfig, state: GameState, mng_git: str, deps: Dict[str, bool]) -> None:
    curses.def_prog_mode()
    curses.endwin()
    os.system("clear")
    print(f"\033[1;36m══ {cfg.title} ({cfg.subtitle}) 环境与依赖诊断 ══\033[0m\n")
    run_cli("diagnose", cfg.key)
    print("\n系统依赖:")
    for k, ok in deps.items():
        mark = "\033[32m✓\033[0m" if ok else "\033[31m✗ 缺失\033[0m"
        print(f"  - {k:14s}: {mark}")
    print("\n\033[1;33m按回车返回海拉鲁构建中心…\033[0m")
    try:
        input()
    except (EOFError, KeyboardInterrupt):
        pass
    curses.reset_prog_mode()


def tui_main(stdscr) -> None:
    curses.curs_set(0)
    curses.start_color()
    curses.use_default_colors()
    curses.init_pair(1, curses.COLOR_GREEN, -1)
    curses.init_pair(2, curses.COLOR_CYAN, -1)
    curses.init_pair(3, curses.COLOR_YELLOW, -1)
    curses.init_pair(4, curses.COLOR_RED, -1)
    curses.init_pair(5, curses.COLOR_BLACK, curses.COLOR_GREEN)

    game_idx = 2  # 默认选中王国之泪
    act_idx = 1   # 默认选中 2-更新并编译
    status_msg = "就绪"

    # 仅在启动和必要操作后刷新状态，避免按键卡顿
    states, mng_git, deps = refresh_all_states()
    mac_ver = platform.mac_ver()[0]
    arch = platform.machine()

    def execute_action(action_index: int) -> None:
        nonlocal states, mng_git, deps, status_msg
        cfg = GAMES[game_idx]
        state = states[cfg.key]
        _, label, target = ACTIONS[action_index]

        if target in ("__sync_upstream__", "__rollback__"):
            cli = BASE_DIR / "scripts/zelda.py"
            arguments = ["sync"] if target == "__sync_upstream__" else ["rollback", cfg.key]
            rc = run_shell_interactive([sys.executable, "-B", str(cli), *arguments], dict(os.environ), label)
            states[cfg.key] = refresh_game_state(cfg)
            mng_git = git_summary(MNG_REPO)
            status_msg = f"{label}结束（退出码 {rc}）"
        elif target == "__diag__":
            run_diagnostics(cfg, state, mng_git, deps)
            states, mng_git, deps = refresh_all_states()
            status_msg = "诊断完成并已刷新状态"
        elif target == "__logs__":
            if state.log_path:
                view_log_modal(stdscr, cfg, state)
            else:
                status_msg = f"《{cfg.title}》暂无构建日志"
        elif target == "__scan_app__":
            apps = zelda.find_game_apps(cfg.key)
            if apps:
                save_file = zelda.app_path_file(cfg.key)
                save_file.parent.mkdir(parents=True, exist_ok=True)
                zelda.write_state_text(save_file, str(apps[0]))
                states[cfg.key] = refresh_game_state(cfg)
                status_msg = f"已保存 App 路径: {apps[0]}"
            else:
                status_msg = f"未在 /Applications 或 /Volumes/*/Game 找到 {cfg.title}.app"
        else:
            mode = {"1": "install", "2": "update", "3": "helper"}[target[0]]
            cmd = [sys.executable, "-B", str(BASE_DIR / "scripts/zelda.py"), "build", cfg.key, mode]
            rc = run_shell_interactive(cmd, dict(os.environ), f"{cfg.title} · {label}", progress=True)
            states[cfg.key] = refresh_game_state(cfg)
            mng_git = git_summary(MNG_REPO)
            status_msg = f"{label}结束（退出码 {rc}）"

    while True:
        stdscr.erase()
        h, w = stdscr.getmaxyx()
        if h < 22 or w < 74:
            safe_addstr(stdscr, 0, 0, f"终端窗口过小 ({w}x{h})，请放大到至少 74x22。", curses.color_pair(4))
            stdscr.refresh()
            if stdscr.getch() in (ord("q"), ord("Q")):
                break
            continue

        # Header
        dep_ok = all(deps.values())
        dep_txt = "依赖齐全 ✓" if dep_ok else "部分依赖缺失(按5诊断)"
        header = f" ⚔️  海拉鲁构建中心 · 塞尔达系列控制台  |  macOS {mac_ver} ({arch}) · {dep_txt} "
        safe_addstr(stdscr, 0, 0, pad_clip(header, w - 1), curses.color_pair(5) | curses.A_BOLD)

        left_w = max(28, min(36, w // 3))
        right_x = left_w + 1
        right_w = w - right_x
        body_h = h - 3

        # Left column: four profiles
        draw_box(stdscr, 1, 0, body_h, left_w, "塞尔达系列项目", curses.color_pair(2))
        y_cur = 3
        for i, g in enumerate(GAMES):
            selected = (i == game_idx)
            st = states[g.key]
            app = st.active_app
            tag = "▶ " if selected else "  "
            title_attr = (curses.color_pair(1) | curses.A_BOLD) if selected else curses.A_BOLD
            safe_addstr(stdscr, y_cur, 2, pad_clip(f"{tag}{g.title}", left_w - 4), title_attr)
            safe_addstr(stdscr, y_cur + 1, 4, pad_clip(g.subtitle, left_w - 6), curses.color_pair(2))
            app_line = f"App: {'✓ ' + app.name if app else '✗ 未找到'}"
            safe_addstr(
                stdscr,
                y_cur + 2,
                4,
                pad_clip(app_line, left_w - 6),
                curses.color_pair(1) if app else curses.color_pair(3),
            )
            safe_addstr(stdscr, y_cur + 3, 4, pad_clip(st.log_summary, left_w - 6))
            y_cur += 4 if h < 25 else 5

        # Right column: Selected game details & actions
        cfg = GAMES[game_idx]
        st = states[cfg.key]
        app = st.active_app
        draw_box(stdscr, 1, right_x, body_h, right_w, f"{cfg.title} ({cfg.subtitle})", curses.color_pair(1))

        info_y = 3
        safe_addstr(stdscr, info_y, right_x + 2, pad_clip(f"项目目录: {cfg.root}", right_w - 4))
        safe_addstr(
            stdscr,
            info_y + 1,
            right_x + 2,
            pad_clip(f"游戏 App: {app if app else '未检测到 (按 7 扫描或执行时拖入)'}", right_w - 4),
            curses.color_pair(1) if app else curses.color_pair(3),
        )
        safe_addstr(
            stdscr,
            info_y + 2,
            right_x + 2,
            pad_clip(f"共享仓库: {mng_git}", right_w - 4),
            curses.color_pair(2) if "[纯净]" in mng_git else curses.color_pair(3),
        )
        safe_addstr(
            stdscr,
            info_y + 3,
            right_x + 2,
            pad_clip(f"补丁 ({len(st.patches)}): {', '.join(st.patches) if st.patches else '无'}", right_w - 4),
        )
        safe_addstr(stdscr, info_y + 4, right_x + 2, pad_clip(f"最近记录: {st.log_summary}", right_w - 4))

        safe_addstr(stdscr, info_y + 5, right_x + 2,
                    pad_clip(f"输出目录: {output_label(cfg.key)}", right_w - 4), curses.color_pair(2))
        safe_addstr(stdscr, info_y + 6, right_x + 2, "─" * max(4, right_w - 4), curses.color_pair(2))
        safe_addstr(
            stdscr,
            info_y + 7,
            right_x + 2,
            pad_clip("操作菜单", right_w - 4),
            curses.A_BOLD,
        )

        for idx, (num, label, _) in enumerate(ACTIONS):
            ay = info_y + 9 + idx
            if ay >= h - 3:
                break
            sel = (idx == act_idx)
            prefix = "▶ " if sel else "  "
            attr = (curses.color_pair(5) | curses.A_BOLD) if sel else 0
            safe_addstr(stdscr, ay, right_x + 2, pad_clip(f"{prefix}{num}) {label}", right_w - 4), attr)

        # Footer
        safe_addstr(stdscr, h - 2, 1, pad_clip(f"状态: {status_msg}", w - 2), curses.color_pair(3))
        footer = " ←→/Tab 游戏  ↑↓ 菜单  1-8/↵ 执行  o 输出目录  c 助手  r 刷新  q 退出 "
        safe_addstr(stdscr, h - 1, 0, pad_clip(footer, w - 1), curses.color_pair(2))
        stdscr.refresh()

        ch = stdscr.getch()
        if ch in (ord("q"), ord("Q")):
            break
        elif ch in (curses.KEY_LEFT, ord("h")):
            game_idx = (game_idx - 1) % len(GAMES)
            status_msg = f"已切换到《{GAMES[game_idx].title}》"
        elif ch in (curses.KEY_RIGHT, ord("l"), 9):  # 9 = Tab
            game_idx = (game_idx + 1) % len(GAMES)
            status_msg = f"已切换到《{GAMES[game_idx].title}》"
        elif ch in (curses.KEY_UP, ord("k")):
            act_idx = (act_idx - 1) % len(ACTIONS)
        elif ch in (curses.KEY_DOWN, ord("j")):
            act_idx = (act_idx + 1) % len(ACTIONS)
        elif ord("1") <= ch <= ord(str(len(ACTIONS))):
            act_idx = ch - ord("1")
            execute_action(act_idx)
        elif ch in (ord("o"), ord("O")):
            status_msg = configure_output(cfg.key)
            states[cfg.key] = refresh_game_state(cfg)
            stdscr.clear()
        elif ch in (ord("c"), ord("C")):
            status_msg = "已打开助手" if run_cli("connect", GAMES[game_idx].key) == 0 else "助手启动失败"
        elif ch in (ord("r"), ord("R")):
            states, mng_git, deps = refresh_all_states()
            status_msg = "已刷新环境、Git 与项目状态"
        elif ch in (curses.KEY_ENTER, 10, 13):
            execute_action(act_idx)


if __name__ == "__main__":
    curses.wrapper(tui_main)
