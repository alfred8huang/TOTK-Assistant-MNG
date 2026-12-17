#!/usr/bin/env python3
"""Single entry point for the existing Zelda build console and command files."""
import argparse
import ctypes
import fcntl
import hashlib
import json
import os
import plistlib
import re
import shlex
import shutil
import subprocess
from contextlib import contextmanager
import sys
import tempfile
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / ".zelda-build"
DISK = Path("/Volumes/Alfred-T5/Game")
BASELINE = "32e2efa21d37e6713e87c42b7161b8dfa843f009"
EXE = "Contents/MacOS"
RES = "Contents/Resources"
CORE = f"{RES}/totk/build/totk-native"
LAUNCH_CORE = f"{EXE}/TOTK"
CHEATS = f"{RES}/totk/cheats"
SWITCH2_BLUETOOTH_USAGE = "Connect a Nintendo Switch 2 Pro Controller to play."
BUILD_LOG = None
PROFILES = {
    "botw": dict(title="荒野之息", app="荒野之息.app", identifier="org.macnativegames.botw",
                 english_app="Breath of the Wild.app",
                 executable="BotW", version="1.9.0", data="botw190", support="BotW",
                 launcher="BotWLauncher"),
    "totk": dict(title="王国之泪", app="王国之泪.app", identifier="org.macnativegames.totk",
                 english_app="Tears of the Kingdom.app",
                 executable="TOTKLauncher", version="1.4.3", data="v143", support="TOTK",
                 launcher="TOTKLauncher"),
    "totk_ns2": dict(title="王国之泪 NS2", app="王国之泪 NS2.app", identifier="org.macnativegames.totk2",
                     english_app="Tears of the Kingdom NS2.app", executable="TOTK2", version="1.4.3",
                     data="tk2", support="TOTK2", launcher="TOTK2Launcher"),
    "oot": dict(title="时之笛", app="Ocarina of Time.app", identifier="org.macnativegames.oot",
                 english_app="Ocarina of Time.app",
                executable="OcarinaOfTime", version="131072", data="oot", support="OcarinaOfTime",
                launcher="OoTLauncher"),
}


class Error(Exception):
    pass


class RebuildRequired(Error):
    pass


def run(*args, capture=False, env=None):
    command = [str(arg) for arg in args]
    if capture or BUILD_LOG is None:
        return subprocess.run(command, check=True, text=True,
                              stdout=subprocess.PIPE if capture else None, env=env).stdout
    with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          text=True, errors="replace", env=env) as child:
        for line in child.stdout:
            print(line, end="", flush=True)
            print(line, end="", file=BUILD_LOG, flush=True)
        if child.wait():
            raise subprocess.CalledProcessError(child.returncode, command)
    return None


def git(repo, *args, capture=True):
    return run("git", "--no-optional-locks", "-C", repo, *args, capture=capture)


def state_path():
    if STATE.resolve() != STATE:
        raise Error("受管构建目录不能为符号链接。")
    return STATE


def ensure_layout():
    root = checked_directory(state_path())
    for name in ("logs", "state", "sources", "work"):
        parent = checked_directory(root / name)
        if name in ("sources", "work"):
            for game in PROFILES:
                checked_directory(parent / game)


def selected():
    path = state_path() / "selected"
    return path.read_text().strip() if path.is_file() else BASELINE


def app_info(app):
    with (app / "Contents/Info.plist").open("rb") as file:
        return plistlib.load(file)


def has_identity(app, game):
    profile = PROFILES[game]
    try:
        info = app_info(app)
        return (info.get("CFBundleIdentifier") == profile["identifier"]
                and str(info.get("CFBundleShortVersionString")) == profile["version"]
                and info.get("CFBundleExecutable") in (profile["executable"], profile["launcher"])
                and os.access(app / EXE / info["CFBundleExecutable"], os.X_OK))
    except (OSError, ValueError, plistlib.InvalidFileException):
        return False


def managed_file(name):
    folder = checked_directory(state_path() / "state")
    path = folder / name
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise Error(f"状态文件路径无效：{path}")
    return path


@contextmanager
def edit_state(name):
    # Multiple profiles may finish concurrently. Lock across read/merge/replace.
    with managed_file(name + ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield managed_file(name)


def output_settings():
    path = managed_file("output.json")
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text())
    except ValueError as exc:
        raise Error("输出目录配置损坏，请按 o 重置。") from exc
    if not isinstance(data, dict) or not isinstance(data.get("games", {}), dict):
        raise Error("输出目录配置无效，请按 o 重置。")
    return data


def validate_output(value, *, available=True):
    if not isinstance(value, (str, Path)) or not str(value).isprintable():
        raise Error("输出目录格式无效。")
    try:
        path = Path(value).expanduser()
        if not path.is_absolute() or ".." in path.parts or path.resolve() != path or any(
                p.is_symlink() or p.suffix.lower() == ".app" for p in (path, *path.parents)):
            raise Error("请使用绝对目录，不能经过符号链接、上级引用或 App 包。")
        if available and (not path.is_dir() or not os.access(path, os.W_OK | os.X_OK)):
            raise Error(f"安装目录不存在或不可写：{path}")
        return path
    except (RuntimeError, ValueError, OSError) as exc:
        raise Error(f"输出目录无效：{value}") from exc


def dragged_directory(value):
    if not Path(value).exists():
        try:
            words = shlex.split(value)
            if len(words) == 1:
                value = words[0]
        except ValueError:
            pass
    return validate_output(value)


def output_directory(game, override=None):
    if override is not None:
        return validate_output(override)
    config = output_settings()
    return validate_output(config.get("games", {}).get(game, config.get("output_dir", DISK)), available=False)


def set_output(game=None, value=None, *, reset_all=False):
    with edit_state("output.json") as path:
        data = {} if reset_all else output_settings()
        scope = data if game is None else data.setdefault("games", {})
        key = game or "output_dir"
        if value is None:
            scope.pop(key, None)
        else:
            scope[key] = str(validate_output(value))
        write_state_text(path, json.dumps(data, ensure_ascii=False))


STAGES = ("变更规划与上游同步", "源码与补丁校验", "解包或复用 ROMFS", "编译运行时",
          "编译合包助手", "资源与金手指打包", "代码签名与校验", "APFS 原子替换")


def timing_data(path):
    try:
        data = json.loads(path.read_text())
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError, RecursionError):
        return {}


def samples(data, key):
    values = data.get(key)
    if not isinstance(values, dict):
        return {}
    return {name: value for name, value in values.items()
            if name in STAGES and type(value) in (int, float) and 0 < value <= 86400}


def estimates(game, mode):
    unpack, runtime, swift = {"totk": (420, 110, 40), "totk_ns2": (520, 100, 18),
                              "botw": (360, 95, 35), "oot": (240, 65, 25)}[game]
    defaults = [8 if mode == "update" else 2, 5, unpack if mode == "install" else 4,
                runtime, swift, 5, 12, 2]
    try:
        history = samples(timing_data(managed_file("timings.json")), f"{game}:{mode}")
    except (Error, OSError):
        history = {}
    return [0 if mode == "helper" and i in (1, 3) else history.get(name, defaults[i])
            for i, name in enumerate(STAGES)]


def record_times(game, mode, durations):
    key = f"{game}:{mode}"
    with edit_state("timings.json") as path:
        raw = timing_data(path)
        data = {k: samples(raw, k) for k in raw}
        values = samples(data, key)
        for name, seconds in samples({key: durations}, key).items():
            values[name] = round(max(.001, .7 * values.get(name, seconds) + .3 * seconds), 3)
        data[key] = values
        write_state_text(path, json.dumps(data, ensure_ascii=False, allow_nan=False))


class BuildProgress:
    def __init__(self, args):
        self.game, self.mode = args.game, args.mode
        self.fd = getattr(args, "progress_fd", None)
        self.durations = {}
        self.current = None
        self.skipped = set()

    def send(self, event, **fields):
        if self.fd is not None:
            message = dict(event=event, game=self.game, mode=self.mode, **fields)
            try:
                os.write(self.fd, (json.dumps(message) + "\n").encode())
            except OSError:
                self.fd = None

    def finish(self, event="done"):
        if self.current is not None:
            seconds = time.monotonic() - self.started
            self.durations[STAGES[self.current]] = seconds
            self.send(event, stage=self.current, seconds=seconds)
            self.current = None

    def skip(self, *indices):
        for i in indices:
            if i not in self.skipped:
                self.skipped.add(i)
                self.send("skip", stage=i, seconds=0)

    def start(self, i):
        if i not in self.skipped:
            self.finish()
            self.current, self.started = i, time.monotonic()
            self.send("start", stage=i)

    def __enter__(self):
        self.send("plan", estimates=estimates(self.game, self.mode))
        self.start(0)
        return self

    def __exit__(self, kind, exc, tb):
        if kind:
            self.finish("failed")
            self.send("rebuild" if kind is RebuildRequired else "failure")
            return
        self.finish()
        try:
            record_times(self.game, self.mode, self.durations)
        except (Error, OSError, ValueError) as failure:
            print(f"耗时记录未保存：{failure}", file=sys.stderr)
        self.send("success")


def installed(game):
    return output_directory(game) / PROFILES[game]["app"]


def app_path_file(game):
    folder = state_path() / "state"
    if folder.resolve() != folder:
        raise Error("状态目录不能经过符号链接。")
    target = folder / f"{game}.app路径"
    if target.is_symlink():
        raise Error("App 路径记录不能为符号链接。")
    legacy = ROOT / PROFILES[game]["title"] / "日志/.app路径"
    if legacy.is_file() and legacy.resolve() == legacy and not target.exists():
        folder.mkdir(parents=True, exist_ok=True)
        # Never overwrite a newer selection. A concurrent reader may migrate first.
        try:
            os.link(legacy, target)
        except (FileExistsError, FileNotFoundError):
            pass
        else:
            legacy.unlink()
    return target


def find_game_apps(game):
    try:
        default = installed(game)
    except (Error, OSError):
        # A disconnected or damaged install preference must not hide existing apps.
        default = DISK / PROFILES[game]["app"]
    profile = PROFILES[game]
    names = tuple(dict.fromkeys((default.name, profile["title"] + ".app", profile["english_app"])))
    candidates = []
    saved = app_path_file(game)
    if saved.is_file() and (value := saved.read_text(errors="replace").strip()):
        candidates.append(Path(value).expanduser())
    candidates.append(default)
    for parent in (Path("/Applications"), Path.home() / "Applications"):
        candidates.extend(parent / name for name in names)
    try:
        volumes = sorted(Path("/Volumes").iterdir())
    except OSError:
        volumes = []
    for volume in volumes:
        for folder in ("Game", "Games", ""):
            candidates.extend(volume / folder / name for name in names)
    return [path for path in dict.fromkeys(candidates)
            if path.is_absolute() and has_identity(path, game) and path.resolve() == path]


def prompt_line(message):
    try:
        return input(message).strip()
    except EOFError:
        return ""


def locate_update_app(game):
    apps = find_game_apps(game)
    if apps:
        return apps[0]
    if not sys.stdin.isatty():
        raise Error(f"找不到{PROFILES[game]['title']}的现装 App，请在终端执行更新并输入路径。")
    while value := prompt_line("找不到现装游戏。请输入或拖入 .app 路径（回车取消）："):
        path = Path(value).expanduser()
        if not path.is_dir():
            try:
                words = shlex.split(value)
            except ValueError:
                words = []
            if len(words) == 1:
                path = Path(words[0]).expanduser()
        if not path.is_dir() or not has_identity(path, game):
            print("请选择该游戏当前支持版本的 .app。")
            continue
        path = path.absolute()
        if path.resolve() != path:
            print("请选择 App 的实际位置。")
            continue
        saved = app_path_file(game)
        saved.parent.mkdir(parents=True, exist_ok=True)
        write_state_text(saved, str(path))
        return path
    return None


def support(game):
    return Path.home() / "Library/Application Support/MacNativeGames" / PROFILES[game]["support"]


def patch_files(game):
    if game == "totk_ns2":
        return sorted((ROOT / "王国之泪/NS2补丁").glob("*.patch"))
    return sorted((ROOT / PROFILES[game]["title"] / "补丁").glob("*.patch"))


def diagnostic(game):
    profile, app = PROFILES[game], next(iter(find_game_apps(game)), None)
    app = app or installed(game)
    game_data = app / "Contents/Helpers" / f'GameData-{profile["data"]}.bundle/Contents/Resources/romfs.bin'
    return dict(game=game, **profile, app_path=str(app), valid=has_identity(app, game),
                romfs=str(game_data) if game_data.is_file() else None,
                extracted=(app / RES / "totk/extracted" / profile["data"]).is_dir(),
                support_path=str(support(game)), saves=(support(game) / "profile/save").is_dir(),
                patches=[path.name for path in patch_files(game)], source_cache=str(state_path() / "source.git"),
                source_ready=(state_path() / "source.git/HEAD").is_file(), commit=selected())


def emit(value):
    message = json.dumps(value, ensure_ascii=False, indent=2)
    print(message, flush=True)
    if BUILD_LOG is not None:
        print(message, file=BUILD_LOG, flush=True)


def init_cache(source, upstream):
    # --no-local copies object data and never links or writes to the reference.
    cache = state_path() / "source.git"
    state_path().mkdir(parents=True, exist_ok=True)
    if cache.exists():
        raise Error(f"受管缓存已存在：{cache}")
    run("git", "clone", "--no-local", "--bare", "--", source, cache)
    git(cache, "config", "--remove-section", "remote.origin")
    if upstream:
        set_upstream(cache, upstream)
    return cache


def validate_upstream(upstream):
    if not re.fullmatch(r"(?:https://[^/\s]+/|ssh://[^/\s]+/|[a-zA-Z0-9_.-]+@[^:\s]+:)\S+", upstream):
        raise Error("正式上游请使用 HTTPS 或 SSH Git 地址。")


def set_upstream(repo, upstream):
    validate_upstream(upstream)
    operation = "set-url" if "upstream" in git(repo, "remote").splitlines() else "add"
    git(repo, "remote", operation, "upstream", upstream)


def cache():
    path = state_path() / "source.git"
    if not (path / "HEAD").is_file() or path.is_symlink():
        raise Error("受管源码缓存未初始化。请先运行 init-source。")
    return path


@contextmanager
def source_lock():
    with (state_path() / "upstream.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def fetch_upstream(repo, remote, branch=None):
    source, ref = "HEAD", "refs/zelda/upstream-head"
    if branch is not None:
        source = f"refs/heads/{branch}"
        git(repo, "check-ref-format", source)
        ref = f"refs/zelda/branches/{branch}"
    git(repo, "fetch", "--quiet", "--no-tags", "--no-write-fetch-head", "--", remote, f"+{source}:{ref}", capture=False)
    return git(repo, "rev-parse", "--verify", f"{ref}^{{commit}}").strip()


def upstream_commit(branch=None):
    repo = cache()
    with source_lock():
        configured = "upstream" in git(repo, "remote").splitlines()
        if configured:
            return fetch_upstream(repo, "upstream", branch)
        if not sys.stdin.isatty():
            raise Error("请先用 set-upstream 绑定统一上游仓库。")
        while url := prompt_line("请输入统一上游仓库地址（回车取消）："):
            try:
                validate_upstream(url)
            except Error as failure:
                print(failure)
                continue
            commit = fetch_upstream(repo, url, branch)
            set_upstream(repo, url)
            print("已绑定统一上游，跟踪仓库的默认分支。")
            return commit
    return None


def write_state_text(path, value):
    temporary = path.with_name(f".{path.name}-{uuid.uuid4().hex}")
    try:
        temporary.write_text(value + "\n")
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def sync_source(branch=None):
    commit = upstream_commit(branch)
    if commit is None:
        return
    previous = selected()
    if commit == previous:
        print(f"已是最新（{commit[:12]}）。")
    else:
        write_state_text(state_path() / "selected", commit)
        print(f"MacNativeGames 已同步到 {commit[:12]}。")


SOURCE, PATCH, COMPONENT, SWIFT, WEB, CHEATS_KEY, BUILD = (
    "ZeldaSourceCommit", "ZeldaPatchDigest", "ZeldaComponentDigest",
    "ZeldaHelperSwiftDigest", "ZeldaWebDigest", "ZeldaCheatsDigest", "ZeldaBuildScriptDigest")
RUNTIME_KEYS = {SOURCE, PATCH, COMPONENT, BUILD}
DEFAULT_CHEATS = "王国之泪/金手指/cheats.txt"
TK2_CATALOG = ROOT / "王国之泪/金手指/cheats_ns2.txt"
TK2_DEPLOY = f"{RES}/totk/cheats_ns2.txt"
TK2_COMPONENT = ROOT / "王国之泪/助手源码/ns2/component"
TK2_POSTER = ROOT / "王国之泪/助手源码/resources/LoadingWallpaper.png"
TK2_ICON = ROOT / "王国之泪/助手源码/resources/AppIcon.icns"


def ignored_asset(name):
    return name.startswith((".", "._")) or name.endswith(("~", ".tmp", ".bak", ".swift", ".h", ".log")) or name == "_备份"


def files_digest(base, files):
    digest = hashlib.sha256()
    for path in sorted(files):
        if path.resolve() != path:
            raise Error(f"构建输入不能经过符号链接：{path}")
        if path.is_file():
            digest.update(os.fsencode(path.relative_to(base)) + b"\0")
            digest.update(bytes.fromhex(hash_file(path)))
    return digest.hexdigest()


def web_digest(folder):
    return files_digest(folder, (p for p in folder.rglob("*")
                                 if not any(ignored_asset(x) for x in p.relative_to(folder).parts)))


def helper_inputs(game):
    source = ROOT / {"oot": "时之笛/OoTHelper", "botw": "荒野之息/荒野之息助手",
                     "totk_ns2": "王国之泪/助手源码"}[game]
    native = source / ("src/native" if game == "oot" else "src")
    web = source / ("src/web" if game == "oot" else "web")
    files = sorted(native.glob("*.swift"))
    if game == "totk_ns2":
        files = [native / (name + ".swift") for name in ("Util", "Offline", "HTTP", "Journal", "QR")]
        files.append(source / "ns2/Backend.swift")
        files.append(source / "ns2/NS2ControlCenterView.swift")
        files.append(source / "ns2/NS2FloatingOverlay.swift")
        files.append(source / "ns2/NS2HomeView.swift")
        files.append(source / "ns2/main.swift")
    return source, files, web


def fingerprints(game, commit):
    source = ROOT / PROFILES[game]["title"] / "助手源码"
    scripts = ROOT / "scripts"
    tools = [scripts / name for name in ("zelda.py", "game_build_flow.sh", "sign-only.patch")]
    result = {SOURCE: commit, PATCH: files_digest(ROOT, patch_files(game))}
    if game == "totk":
        result.update({
            COMPONENT: files_digest(source, (source / "component").rglob("*")),
            SWIFT: files_digest(source, (source / "src").glob("*.swift")),
            WEB: web_digest(source / "web"),
            CHEATS_KEY: hash_file(ROOT / DEFAULT_CHEATS),
        })
    else:
        source, files, web = helper_inputs(game)
        if game == "botw":
            files.append(source / "resources/wish-catalog.json")
        result.update({SWIFT: files_digest(source, files), WEB: web_digest(web),
                       COMPONENT: "none", CHEATS_KEY: "none"})
    if game == "totk_ns2":
        result[COMPONENT] = files_digest(TK2_COMPONENT, TK2_COMPONENT.glob("*.h"))
        result[CHEATS_KEY] = hash_file(TK2_CATALOG)
        result["ZeldaNS2WallpaperDigest"] = hash_file(TK2_POSTER)
        result["ZeldaNS2IconDigest"] = hash_file(TK2_ICON)
    result[BUILD] = files_digest(scripts, tools)
    return result


def validate_cheats(path):
    # Only the current catalogue's direct writes and pointer/button VM subset.
    names, writes = set(), {}
    current, depth, count = None, 0, 0
    exclusive = [
        {"伤害倍率 2 倍（与 4 倍二选一）", "伤害倍率 4 倍（与 2 倍二选一）"},
        {"去除迷雾", "恢复迷雾（先关去除迷雾）"},
    ]
    lengths = {"040A0000": 3, "080A0000": 4, "580F0000": 2, "580F1000": 2,
               "780F0000": 2, "640F0000": 3, "20000000": 1}
    for line_no, raw in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith(("#", "//")):
            continue
        if re.fullmatch(r"\[[^\[\]]+\]", line):
            name = line[1:-1].strip()
            if not name or name in names or depth or (current and not count):
                raise Error(f"金手指分组错误，第 {line_no} 行")
            current, count = name, 0
            names.add(name)
            continue
        words = line.upper().split()
        op = words[0]
        if (not current or not all(re.fullmatch("[0-9A-F]{8}", w) for w in words)
                or len(words) != (1 if op.startswith("8") else lengths.get(op))):
            raise Error(f"金手指格式或操作码错误，第 {line_no} 行")
        count += 1
        if op.startswith("8"):
            depth += 1
        elif op == "20000000":
            depth -= 1
            if depth < 0:
                raise Error(f"金手指条件未配对，第 {line_no} 行")
        elif op.startswith("0"):
            offset = int(words[1], 16)
            if depth or offset % 4:
                raise Error(f"条件代码或未对齐写入，第 {line_no} 行")
            for index, value in enumerate(reversed(words[2:])):
                address = offset + 4 * index
                for other, previous in writes.setdefault(address, []):
                    if previous != value and {other, current} not in exclusive:
                        raise Error(f"金手指代码冲突 {address:08X}：{other} / {current}，已停止下发")
                writes[address].append((current, value))
    if depth or not count:
        raise Error("金手指为空或条件未结束")


def plan_changes(args, active, commit):
    values = fingerprints(args.game, commit)
    before = app_info(active) if active.exists() else {}
    changed = {k for k in values if before.get(k) != values[k]}
    if args.game != "totk":
        if before and before.get("CFBundleExecutable") != PROFILES[args.game]["launcher"]:
            if args.mode == "helper":
                raise Error("请先执行更新并编译，完成单 App 迁移。")
            changed = set(values)
        if (not (active / RES / "web/launcher.html").is_file()
                or web_digest(active / RES / "web") != values[WEB]):
            changed.add(WEB)
    if args.mode == "helper":
        return values, changed & {SWIFT, WEB}
    if args.game == "totk_ns2":
        for path, key in [(active / TK2_DEPLOY, CHEATS_KEY),
                          (active / RES / "LoadingWallpaper.png", "ZeldaNS2WallpaperDigest"),
                          (active / RES / "AppIcon.icns", "ZeldaNS2IconDigest")]:
            if not path.is_file() or hash_file(path) != values[key]:
                changed.add(key)
        validate_cheats(TK2_CATALOG)
    if args.mode == "install" or args.force or BUILD in changed:
        changed = set(values)
    if args.game == "totk":
        if not (active / RES / "web/launcher.html").is_file():
            changed.add(WEB)
        deployed = active / CHEATS / "cheats.txt"
        if not deployed.is_file() or hash_file(deployed) != values[CHEATS_KEY]:
            changed.add(CHEATS_KEY)
        if CHEATS_KEY in changed:
            validate_cheats(ROOT / DEFAULT_CHEATS)
    return values, changed


def update_game(args):
    active = locate_update_app(args.game)
    if not active:
        return
    try:
        with BuildProgress(args) as progress:
            previous = selected()
            try:
                commit = upstream_commit()
            except subprocess.CalledProcessError:
                commit = candidate(selected())
                print(f"上游同步失败，使用本地已选提交 {commit} 离线更新。", flush=True)
            if not commit:
                raise Error("未选择上游提交，已取消更新。")
            execute_build(args, active, commit, progress)
    except RebuildRequired as failure:
        print(failure)
        args.mode = "install"
        install_game(args, target=active, commit=commit)
    if app_info(active).get(SOURCE) == commit and commit != previous:
        with source_lock():
            if selected() == previous:
                write_state_text(state_path() / "selected", commit)


def candidate(commit):
    if not re.fullmatch(r"[0-9a-f]{7,40}", commit):
        raise Error("请输入检查结果中的提交哈希。")
    return git(cache(), "rev-parse", "--verify", f"{commit}^{{commit}}").strip()


def verify_totk_ssot(tree):
    source = ROOT / "王国之泪/助手源码/component"
    embedded = tree / "games/totk"
    companion = embedded / "companion"
    # cheats.c belongs to the native runtime only. Check shared files in both directions.
    names = {p.name for folder in (source, companion) for p in folder.iterdir()
             if p.suffix in (".c", ".h") or p.name == "LICENSE"}
    if not (source / "cheats.c").exists():
        names.discard("cheats.c")
    pairs = [(source / name, companion / name) for name in sorted(names)]
    pairs.append((ROOT / DEFAULT_CHEATS, embedded / "cheats/cheats.txt"))
    hashes = {}
    for src, dst in pairs:
        if not src.is_file() or not dst.is_file() or hash_file(src) != hash_file(dst):
            raise Error(f"SSOT 不一致：{src} ↔ {dst}")
        hashes[src.name] = hash_file(src)
    validate_cheats(ROOT / DEFAULT_CHEATS)
    return hashes


def checkout(game, commit, *, patch_only=False):
    patches = [*patch_files(game), ROOT / "scripts/sign-only.patch"]
    digest = hashlib.sha256()
    for patch in patches:
        digest.update(patch.name.encode())
        digest.update(hash_file(patch).encode())
    if game == "totk":
        source = ROOT / "王国之泪/助手源码/component"
        digest.update(b"patch-only" if patch_only else b"component")
        digest.update(files_digest(source, source.rglob("*")).encode())
    if game == "totk_ns2":
        digest.update(hash_file(TK2_CATALOG).encode())
        digest.update(files_digest(TK2_COMPONENT, TK2_COMPONENT.glob("*.h")).encode())
    parent = state_path() / "sources" / game
    if parent.resolve() != parent:
        raise Error(f"受管源码目录不能经过符号链接：{parent}")
    parent.mkdir(parents=True, exist_ok=True)
    tag = f"{commit}-{digest.hexdigest()[:16]}"
    tree, ready = parent / tag, parent / (tag + ".ready")
    if tree.is_symlink() or ready.is_symlink():
        raise Error(f"受管检出及就绪标记不能为符号链接：{tree}")
    if tree.exists():
        if not (tree / ".git").is_file() or not ready.is_file():
            raise Error(f"上一次隔离检出未完成：{tree}")
        if git(tree, "rev-parse", "HEAD").strip() != commit:
            raise Error("受管检出的提交与计划不符。")
        return tree

    repo = cache()
    ready.unlink(missing_ok=True)
    with source_lock():
        git(repo, "worktree", "prune", "--expire", "now")
        git(repo, "worktree", "add", "--quiet", "--detach", tree, commit, capture=False)
    try:
        for patch in patches:
            git(tree, "apply", "--check", "--", patch)
            git(tree, "apply", "--", patch)
        if game == "totk_ns2":
            raw = TK2_CATALOG.read_bytes()
            if hashlib.sha256(raw).hexdigest() != "99394febe8f06603a4ac0071cc2322456116e25312c8df3fa094a289c982327e":
                raise Error("NS2 金手指目录已变更，需重新核验")
            rows = [line for line in raw.decode().splitlines() if not line.startswith("#")]
            catalog = "\n".join(rows).replace("[", "[NS2: ")
            (tree / "games/totk/runtime/ns2_catalog.h").write_text(
                "static const char ns2_catalog[] = " + json.dumps(catalog, ensure_ascii=False) + ";\n")
            for header in TK2_COMPONENT.glob("*.h"):
                shutil.copy2(header, tree / "games/totk/runtime" / header.name)
        if game == "totk" and not patch_only:
            # Local component edits must still trigger incremental builds.
            destination = tree / "games/totk/companion"
            shutil.copytree(source, destination, dirs_exist_ok=True)
    except (OSError, subprocess.CalledProcessError, KeyboardInterrupt):
        with source_lock():
            git(repo, "worktree", "remove", "--force", tree, capture=False)
        raise
    ready.touch()
    return tree


def hash_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def runtime_fingerprints(app):
    return {path: hash_file(app / path) for path in (LAUNCH_CORE, CORE)}


def cheats_fingerprint(app):
    cheats = app / CHEATS
    digest = hashlib.sha256()
    if cheats.is_symlink():
        raise Error("包内金手指目录不能为符号链接。")
    if not cheats.is_dir():
        return None
    for entry in sorted(cheats.rglob("*")):
        if entry.is_symlink():
            raise Error(f"包内金手指不能为符号链接：{entry}")
        if entry.is_file():
            digest.update(os.fsencode(entry.relative_to(cheats)) + b"\0")
            digest.update(bytes.fromhex(hash_file(entry)))
    return digest.hexdigest()


def clone_bundle(source, target):
    # clonefile is strict. A cross-volume or unsupported clone stops before copying ROMFS.
    if source.stat().st_dev != target.parent.stat().st_dev:
        raise Error("App 和备份需要在同一 APFS 卷。")
    clone = ctypes.CDLL(None, use_errno=True).clonefile
    clone.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint32]
    clone.restype = ctypes.c_int
    if clone(os.fsencode(source), os.fsencode(target), 0) != 0:
        errno = ctypes.get_errno()
        raise OSError(errno, f"APFS 克隆失败：{os.strerror(errno)}", str(target))


def copy_executable(src, dst):
    if dst.resolve() != dst:
        raise Error(f"构建目标不能经过符号链接：{dst}")
    temporary = dst.with_name(f".zelda-new-{uuid.uuid4().hex}")
    shutil.copy2(src, temporary)
    temporary.replace(dst)


def sign_bundle(app, components=()):
    for relative in components:
        run("/usr/bin/codesign", "--force", "--sign", "-", app / relative)
    bundle_id = app_info(app)["CFBundleIdentifier"]
    run("/usr/bin/codesign", "--force", "--sign", "-", f'-r=designated => identifier "{bundle_id}"', app)


def verify_signature(app):
    run("/usr/bin/codesign", "--verify", "--deep", "--strict", app)


def verify_game_app(app, game):
    if not has_identity(app, game):
        raise Error(f"构建产物身份、版本或入口错误：{app}")
    image = romfs_path(app, game)
    if not image.is_file() or not image.stat().st_size:
        raise Error("构建产物缺少包内的主 ROMFS。")
    if game == "totk":
        if not (app / RES / "totk/rewritten/v143/main.patched.bin").is_file():
            raise Error("王泪构建产物缺少 1.4.3 游戏模块。")
        for path in (app / EXE / "TOTK", app / CORE):
            if not os.access(path, os.X_OK) or b"HC_EMBEDDED_COMPANION_V2" not in path.read_bytes():
                raise Error(f"王泪运行时缺少现有助手协议：{path}")
        verify_resources(app)
        launcher = (app / EXE / "TOTKLauncher").read_bytes()
        if any(marker not in launcher for marker in (b"HC_RUN_GAME", b"Contents/MacOS/TOTK")):
            raise Error("王泪启动器缺少现有游戏交接契约。")
        if not (app / RES / "web/launcher.html").is_file():
            raise Error("王泪合包缺少助手网页。")
    else:
        profile = PROFILES[game]
        info = app_info(app)
        if (info.get("CFBundleExecutable") != profile["launcher"]
                or not os.access(app / EXE / profile["executable"], os.X_OK)
                or b"HC_RUN_GAME" not in (app / EXE / profile["launcher"]).read_bytes()
                or not (app / RES / "web/launcher.html").is_file()
                or web_digest(app / RES / "web") != info.get(WEB)):
            raise Error("合包入口、运行时或网页校验失败。")
        if game == "totk_ns2":
            for path, key in [(app / TK2_DEPLOY, CHEATS_KEY),
                              (app / RES / "LoadingWallpaper.png", "ZeldaNS2WallpaperDigest"),
                              (app / RES / "AppIcon.icns", "ZeldaNS2IconDigest")]:
                if key in info and info[key] != "none" and (not path.is_file() or hash_file(path) != info[key]):
                    raise Error("NS2 资源校验失败：" + path.name)
        if game == "totk_ns2" and ((app / RES / "position-reader.dylib").exists()
                                   or (app / RES / "totk/rewritten/v143").exists()):
            raise Error("NS2 包含 NS1 专用资源。")
    verify_signature(app)


def verify_resources(app):
    info = app_info(app)
    if not info.get("NSBluetoothAlwaysUsageDescription"):
        raise Error("王泪缺少蓝牙权限说明。")
    if not all(info.get(key) for key in ("MNGBuildPython", "MNGSourceRepo", "MNGSourceCommit")):
        raise Error("蓝图工具配置不完整。")
    repo = Path(info["MNGSourceRepo"])
    if (not os.access(info["MNGBuildPython"], os.X_OK)
            or not (repo / "tools/builder/totk_blueprint_live.py").is_file()
            or info.get(SOURCE, info["MNGSourceCommit"]) != info["MNGSourceCommit"]):
        raise Error("蓝图工具路径或版本无效，请重新更新。")
    if CHEATS_KEY in info and hash_file(app / CHEATS / "cheats.txt") != info[CHEATS_KEY]:
        raise Error("默认金手指与版本指纹不一致。")
    if WEB in info and web_digest(app / RES / "web") != info[WEB]:
        raise Error("网页与版本指纹不一致。")


def build_helper(job, app):
    source = ROOT / "王国之泪/助手源码"
    binary = job / "TOTKLauncher"
    frameworks = ("AppKit", "WebKit", "Network", "CryptoKit", "CoreImage", "Security", "SwiftUI")
    run("/usr/bin/xcrun", "swiftc", "-O", "-swift-version", "5", "-target", "arm64-apple-macos12.0",
        "-module-cache-path", job / "swift-cache", "-o", binary, *sorted((source / "src").glob("*.swift")),
        *(arg for name in frameworks for arg in ("-framework", name)))
    copy_executable(binary, app / EXE / "TOTKLauncher")


def adopt_runtime(core, app):
    copy_executable(core, app / CORE)
    copy_executable(core, app / LAUNCH_CORE)


def build_runtime(tree, game, force=False):
    oot = game == "oot"
    make = tree / "games" / ("oot" if oot else "totk")
    prefixes = {"OPUS_PREFIX": ("opus", "libopus.a"), "VPX_PREFIX": ("libvpx", "libvpx.a"),
                "DAV1D_PREFIX": ("dav1d", "libdav1d.a")}
    options = []
    for key, (formula, archive) in prefixes.items():
        path = Path("/opt/homebrew/opt") / formula
        if (path / "lib" / archive).is_file():
            options.append(f"{key}={path}")
    target, product = {
        "totk": ("game-with-companion-v143", "totk-native-v143"),
        "totk_ns2": ("binary-tk2", "totk-native-tk2"),
        "botw": ("build/totk-native-botw190", "totk-native-botw190"),
        "oot": ("runtime", "oot-native"),
    }[game]
    commit, digest = tree.name.split("-", 1)
    workspace = checked_directory(checked_directory(state_path() / "work" / game / commit) / digest)
    if oot:
        options.append(f"WORK={workspace}")
    else:
        # The shared TotK Makefile hardcodes build/ for both games.
        output_dir = checked_directory(workspace / "build")
        link = make / "build"
        if link.is_symlink():
            if link.resolve() != output_dir:
                raise Error(f"运行时输出路径异常：{link}")
        elif link.exists():
            raise Error(f"检出中已有旧构建目录，请先归档：{link}")
        else:
            link.symlink_to(output_dir, target_is_directory=True)
        options.append(f"PY={sys.executable}")
    env = dict(os.environ, MNG_DEPS_CACHE=str(state_path() / "deps"), PYTHONDONTWRITEBYTECODE="1")
    run("make", *(["-B"] if force else []), "-C", make, "-j", str(min(8, os.cpu_count() or 1)), *options, target, env=env)
    output = workspace / "build" / product
    if not os.access(output, os.X_OK):
        raise Error(f"编译后缺少预期产物：{output}")
    return output


def ensure_totk_bluetooth_usage(app):
    plist = app / "Contents/Info.plist"
    original = plist.read_bytes()
    info = plistlib.loads(original)
    key = "NSBluetoothAlwaysUsageDescription"
    if key not in info:
        info[key] = SWITCH2_BLUETOOTH_USAGE
        format = plistlib.FMT_BINARY if original.startswith(b"bplist00") else plistlib.FMT_XML
        plist.write_bytes(plistlib.dumps(info, fmt=format, sort_keys=False))


def expected_main_sha256(tree, relative):
    path = tree / relative
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return None
    value = data.get("exefs_sha256", {}).get("main")
    return value.lower() if isinstance(value, str) else None


def preflight_nup(game, source, tree):
    targets = {
        "totk_ns2": ("0400F2C0115B6000", 0),
        "oot": ("0400486024DEC000", 131072),
    }
    if game not in targets or not source.is_file() or source.suffix.lower() != ".nup":
        return
    nup_root = tree / "games/oot/third_party/nup"
    if not nup_root.is_dir():
        return
    import struct
    added = str(nup_root) not in sys.path
    if added:
        sys.path.insert(0, str(nup_root))
    try:
        from nup import format as fmt
        from nup.access import iter_children
        from nup.read import NupReader
    except Exception:
        return
    finally:
        if added and str(nup_root) in sys.path:
            sys.path.remove(str(nup_root))

    expected_title, expected_version = targets[game]
    try:
        with NupReader(str(source)) as reader:
            apps = [p for p in reader.packages if p.kind in (fmt.KIND_BASE, fmt.KIND_UPDATE)]
            entries = sorted({(f"{p.title_id & ~0xFFF:016X}", p.version) for p in apps})
            main_sha = None
            for pkg in apps:
                if pkg.exefs_dir == fmt.NO_DIR:
                    continue
                for node in iter_children(reader, pkg.exefs_dir):
                    if not node.is_dir and node.name == b"main":
                        main_sha = reader.file_info(node.index)[2].hex().lower()
                        break
                if main_sha:
                    break
    except (fmt.NupError, OSError, ValueError, struct.error, IndexError) as exc:
        raise Error(f"无法读取 NUP 包头（{source.name}）：{exc}") from exc

    ns2_main = expected_main_sha256(tree, "games/totk2/assets/expected-v1.4.3.json")
    ns1_main = expected_main_sha256(tree, "games/totk/assets/expected-v1.4.3.json")
    found_desc = "、".join(f"{t} / v{v}" for t, v in entries) or "无有效程序包"
    header_ok = len({t for t, _ in entries}) == 1 and (expected_title, expected_version) in entries

    if header_ok:
        if game == "totk_ns2" and ns2_main and main_sha and main_sha != ns2_main:
            if ns1_main and main_sha == ns1_main:
                detail = f"包内 exefs/main（{main_sha[:16]}...）实际为 Switch 1 版王国之泪 1.4.3，而非 NS2 1.4.3。"
            else:
                detail = f"包内 exefs/main（{main_sha[:16]}...）与 NS2 1.4.3 预期值（{ns2_main[:16]}...）不匹配。"
            raise Error(f"NUP 预检未通过（{source.name}）：包头虽为 {found_desc}，但{detail}")
        return

    if main_sha is None:
        detail = "包内未找到 exefs/main，请确认提供的是包含完整程序包的 .nup 文件。"
    elif ns2_main and main_sha == ns2_main:
        detail = (f"包内 exefs/main（{main_sha[:16]}...）匹配王国之泪 NS2 1.4.3，但 .nup 包头写成了 {found_desc}，"
                  f"上游 build_app.py 只认 {expected_title} / v{expected_version}（请检查打包工具的 Title ID / Version，或改用完整转储目录）。")
    elif ns1_main and main_sha == ns1_main:
        detail = (f"包内 exefs/main（{main_sha[:16]}...）实际是 Switch 1 版王国之泪 1.4.3，不是 Switch 2 Edition；"
                  "如需安装 NS1 版请选“王国之泪”，安装 NS2 版请提供 NS2 1.4.3 的 .nup 或完整转储目录。")
    else:
        detail = f"包内 exefs/main SHA-256：{main_sha[:16]}...（与已知 NS2 1.4.3 / NS1 1.4.3 均不匹配，请核对转储来源与版本）。"
    raise Error(f"NUP 预检未通过（{source.name}）：包头声明为 {found_desc}，{PROFILES[game]['title']} 需要 {expected_title} / v{expected_version}。\n{detail}")


def pack_game(args, app, tree, commit, env):
    game = args.game
    preflight_nup(game, args.game_file, tree)
    command = [sys.executable, "-B", tree / "build_app.py", args.game_file, "--out", app,
               "--work", state_path() / "work" / game / commit / "full"]
    for option, value in (("--update", args.update_file), ("--keys", args.keys), ("--firmware", args.firmware)):
        if value:
            command.extend((option, value))
    for dlc in args.dlc:
        command.extend(("--dlc", dlc))
    run(*command, env=env)
    if app_info(app).get("CFBundleIdentifier") != PROFILES[game]["identifier"]:
        raise Error("安装输入与选中的游戏不匹配。")


def prepare_totk(args, job, app, tree, commit, env, changed, progress):
    components = []
    if args.mode == "install":
        info = app_info(app)
        info["CFBundleExecutable"] = "TOTKLauncher"
        (app / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
    elif SOURCE in changed and app_info(app).get(SOURCE) != commit:
        plan_upstream_update(app, tree, commit, env)
    progress.start(3)
    if changed & RUNTIME_KEYS:
        core = build_runtime(tree, "totk", force=args.force or BUILD in changed)
        adopt_runtime(core, app)
        library = core.parent / "position-reader.dylib"
        copy_executable(library, app / RES / library.name)
        components.extend((LAUNCH_CORE, CORE, f"{RES}/{library.name}"))
    progress.start(4)
    if SWIFT in changed:
        build_helper(job, app)
    progress.start(5)
    if WEB in changed:
        deploy_web(ROOT / "王国之泪/助手源码/web", app)
    if CHEATS_KEY in changed:
        folder = app / CHEATS
        if folder.resolve() != folder:
            raise Error("金手指目录不能经过符号链接。")
        folder.mkdir(parents=True, exist_ok=True)
        copy_executable(ROOT / DEFAULT_CHEATS, folder / "cheats.txt")
        validate_cheats(folder / "cheats.txt")
    ensure_totk_bluetooth_usage(app)
    return components


def plan_upstream_update(app, tree, commit, env):
    # The upstream planner uses the native launcher identity. Only the work copy is changed.
    plist = app / "Contents/Info.plist"
    hybrid_plist = plist.read_bytes()
    raw_info = dict(app_info(app), CFBundleExecutable="TOTK")
    try:
        plist.write_bytes(plistlib.dumps(raw_info))
        workspace = state_path() / "work" / "totk" / commit / "update"
        workspace.mkdir(parents=True, exist_ok=True)
        command = [sys.executable, "-B", tree / "update_runtime.py", app, "--work", workspace]
        plan = json.loads(run(*command, "--plan", capture=True, env=env))
        kind = plan.get("kind")
        if kind == "fast":
            run(*command, "--seed", env=env)
        elif kind != "express":
            raise RebuildRequired("此次更新需要完整构建，请提供原始游戏文件：" + str(plan.get("reason", kind)))
    finally:
        plist.write_bytes(hybrid_plist)


def sync_tk2_words(tree, app):
    record = tree / "games/totk2/assets/rewritten-words/tk2.bin"
    if not record.is_file():
        return  # Older upstream revisions have no bundled record.
    base = app / RES / "totk"
    image = base / "rewritten/tk2/main.patched.bin"
    with record.open("rb") as stream:
        if stream.read(72) != b"MNGWORD1" + hash_file(image).encode("ascii"):
            raise Error("NS2 映像与上游重写记录不匹配，已停止更新。")
    target = base / "extracted/tk2/exefs/main.rewritten-words"
    if target.resolve() != target:
        raise Error("NS2 重写记录路径不能经过符号链接。")
    target.parent.mkdir(parents=True, exist_ok=True)
    copy_executable(record, target)


def prepare_merged(args, job, app, tree, changed, progress):
    game = args.game
    profile = PROFILES[game]
    source, files, web = helper_inputs(game)
    components = []
    progress.start(3)
    if changed & RUNTIME_KEYS:
        binary = build_runtime(tree, game, force=args.force or (BUILD in changed and args.mode != "install"))
        components.append(f"{EXE}/{profile['executable']}")
        if game != "oot":
            components.append(CORE)
        for relative in components:
            copy_executable(binary, app / relative)
        if game == "totk_ns2":
            sync_tk2_words(tree, app)
    progress.start(4)
    if SWIFT in changed:
        flags = {
            "oot": ["-parse-as-library"],
            "totk_ns2": ["-D", "TOTK_NS2", "-target", "arm64-apple-macos12.0", "-framework", "SwiftUI"],
        }.get(game, [])
        binary = job / profile["launcher"]
        run("/usr/bin/xcrun", "swiftc", "-O", "-swift-version", "5", *flags,
            "-module-cache-path", job / "swift-cache", "-o", binary, *files,
            "-framework", "Cocoa", "-framework", "WebKit", "-framework", "Network", "-framework", "CoreImage")
        copy_executable(binary, app / EXE / binary.name)
        if game == "botw":
            copy_executable(source / "resources/wish-catalog.json", app / RES / "wish-catalog.json")
    progress.start(5)
    if WEB in changed:
        deploy_web(web, app)
    if game == "totk_ns2":
        ensure_totk_bluetooth_usage(app)
        if CHEATS_KEY in changed:
            validate_cheats(TK2_CATALOG)
            copy_executable(TK2_CATALOG, app / TK2_DEPLOY)
        if "ZeldaNS2WallpaperDigest" in changed:
            copy_executable(TK2_POSTER, app / RES / "LoadingWallpaper.png")
        if "ZeldaNS2IconDigest" in changed:
            copy_executable(TK2_ICON, app / RES / "AppIcon.icns")
        info = app_info(app)
        info["CFBundleIconFile"] = "AppIcon"
        info["NSBluetoothPeripheralUsageDescription"] = SWITCH2_BLUETOOTH_USAGE
        info["NSLocalNetworkUsageDescription"] = "开启共享后，允许局域网设备只读访问地图、攻略和缓存瓦片。"
        (app / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
    if game == "totk_ns2" and cheats_fingerprint(app) is not None:
        raise Error("NS2 不接受 NS1 金手指目录。")
    return components


def deploy_web(web, app):
    target = app / RES / "web"
    if target.resolve() != target:
        raise Error("网页目录不能经过符号链接。")
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(web, target, ignore=lambda _, names: [n for n in names if ignored_asset(n)])


def romfs_path(app, game):
    data = PROFILES[game]["data"]
    return app / "Contents/Helpers" / f"GameData-{data}.bundle/Contents/Resources/romfs.bin"


def preserve_cheats(source, destination):
    cheats = cheats_fingerprint(source)
    if cheats == cheats_fingerprint(destination):
        return
    folder = destination / CHEATS
    if folder.is_dir():
        shutil.rmtree(folder)
    if cheats is not None:
        shutil.copytree(source / CHEATS, folder)


def preserve_appearance(source, destination):
    for relative in ("AppIcon.icns", "LoadingWallpaper.png", "cache-background.jpg", "缓存加载页", "totk/cache-background.jpg"):
        previous, target = source / RES / relative, destination / RES / relative
        if target.is_symlink():
            target.unlink()
        if previous.is_file():
            shutil.copy2(previous, target)
        elif previous.is_dir():
            shutil.copytree(previous, target, dirs_exist_ok=True)
    old, new = app_info(source), app_info(destination)
    for key in ("NSAppTransportSecurity", "NSLocalNetworkUsageDescription", "NSBonjourServices"):
        if key in old:
            new[key] = old[key]
    (destination / "Contents/Info.plist").write_bytes(plistlib.dumps(new))


def build_environment(job):
    env = {name: value for name, value in os.environ.items()
           if not name.startswith(("TOTK_", "HC_", "DYLD_"))}
    env.update(ZELDA_BUILD_SIGN_ONLY="1", TOTK_CLOUD_SAVE_DIR="0",
               TOTK_PROFILE_DIR=str(job / "profile"), TOTK_GAME_SLOT_DIR=str(job / "slot"))
    return env


def checked_directory(path):
    if path.resolve() != path:
        raise Error(f"路径不能经过符号链接：{path}")
    path.mkdir(mode=0o700, exist_ok=True)
    return path


def backup_root(target):
    device = target.parent.stat().st_dev
    for parent in (DISK, state_path(), target.parent):
        if parent.is_dir() and parent.stat().st_dev == device:
            return parent / ".zelda-backups"
    raise Error("找不到与 App 同卷的备份位置。")


def build_and_install(args, active, commit=None):
    with BuildProgress(args) as progress:
        if args.mode == "install" and commit is None:
            commit = candidate(selected())
        execute_build(args, active, commit, progress)


def execute_build(args, active, commit, progress):
    game = args.game
    full = args.mode == "install"
    first = not active.exists()
    if active.resolve() != active:
        raise Error("App 路径不能经过符号链接。")
    if active.exists():
        if not has_identity(active, game):
            raise Error(f"现装 App 身份或版本不符：{active}")
    elif not full:
        raise Error(f"找不到现装 App：{active}")
    values, changed = plan_changes(args, active, commit)
    if not changed:
        progress.skip(*range(1, len(STAGES)))
        emit({"result": "已是最新，跳过编译。", "commit": commit or app_info(active).get(SOURCE)})
        return
    if not changed & RUNTIME_KEYS:
        progress.skip(1, 3)
    if SWIFT not in changed:
        progress.skip(4)
    if not changed & {WEB, CHEATS_KEY, "ZeldaNS2WallpaperDigest", "ZeldaNS2IconDigest"}:
        progress.skip(5)
    emit({"changed": sorted(changed)})
    if not first:
        ensure_app_closed(active)
    original = app_token(active) if not first else None
    original_cheats = cheats_fingerprint(active) if not first else None
    live_romfs = app_token(romfs_path(active, game)) if not first else None
    location = checked_directory(backup_root(active))
    progress.start(1)
    tree = checkout(game, commit) if changed & RUNTIME_KEYS else None
    progress.start(2)
    with tempfile.TemporaryDirectory(dir=location, prefix=".build-") as scratch:
        job = Path(scratch)
        app = job / active.name
        env = build_environment(job)
        if full:
            pack_game(args, app, tree, commit, env)
            if not first:
                clone_bundle(romfs_path(active, game).parents[2], job / "romfs.bundle")
                preserve_appearance(active, app)
        else:
            clone_bundle(active, app)
        if not first:
            original_romfs = None if full else app_token(romfs_path(app, game))
            if game == "totk" and args.mode == "update" and SOURCE in changed:
                clone_bundle(romfs_path(app, game).parents[2], job / "romfs.bundle")
        if game == "totk":
            before = runtime_fingerprints(app) if not changed & RUNTIME_KEYS else None
            components = prepare_totk(args, job, app, tree, commit, env, changed, progress)
            if before and runtime_fingerprints(app) != before:
                raise Error("轻量更新意外改变了运行时。")
        else:
            components = prepare_merged(args, job, app, tree, changed, progress)
        if not first:
            image = romfs_path(app, game)
            retained = job / "romfs.bundle"
            if not image.is_file() or app_token(image) != original_romfs:
                if not retained.is_dir():
                    raise Error("构建过程改变了现有 ROMFS，已停止替换。")
                bundle = image.parents[2]
                if bundle.is_dir():
                    bundle.rename(job / "replacement-romfs.bundle")
                bundle.parent.mkdir(parents=True, exist_ok=True)
                retained.rename(bundle)
            if cheats_fingerprint(active) != original_cheats:
                raise Error("包内金手指在构建期间发生变化，请重试。")
            if game in ("botw", "oot"):
                preserve_cheats(active, app)
        progress.start(6)
        current = fingerprints(game, commit)
        checked_keys = changed if args.mode == "helper" else values.keys()
        if any(values[k] != current[k] for k in checked_keys):
            raise Error("构建期间源码已变化，请重试。")
        info = app_info(app)
        info["CFBundleExecutable"] = PROFILES[game]["launcher"]
        info.update({k: values[k] for k in changed})
        if tree:
            info.update(MNGSourceCommit=commit, MNGSourceRepo=str(tree), MNGBuildPython=sys.executable)
        (app / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
        sign_bundle(app, components)
        verify_game_app(app, game)
        if not first and (cheats_fingerprint(active) != original_cheats or
                          app_token(romfs_path(active, game)) != live_romfs):
            raise Error("现装 App 的 ROMFS 或金手指在构建期间发生变化，请重试。")
        progress.start(7)
        replace_installed(active, app, original)
    cleanup_build_temps(game, active, keep_tree=tree)


def cleanup_build_temps(game, active, *, keep_tree=None):
    """Clean stale temporary build/rollback dirs and obsolete worktrees after a successful build."""
    try:
        root = backup_root(active)
        if root.is_dir() and root.resolve() == root:
            for entry in root.iterdir():
                if not entry.is_symlink() and entry.is_dir() and entry.name.startswith((".build-", ".rollback-")):
                    shutil.rmtree(entry, ignore_errors=True)
    except (Error, OSError):
        pass
    try:
        info = app_info(active) if active.is_dir() else {}
    except (OSError, ValueError, plistlib.InvalidFileException):
        info = {}
    keep_sources = set()
    if keep_tree is not None:
        keep_sources.add(Path(keep_tree).resolve())
    if repo_str := info.get("MNGSourceRepo"):
        keep_sources.add(Path(repo_str).resolve())
    sources_dir = state_path() / "sources" / game
    if sources_dir.is_dir() and sources_dir.resolve() == sources_dir:
        repo = state_path() / "source.git"
        for entry in list(sources_dir.iterdir()):
            if entry.is_symlink():
                continue
            if entry.is_dir() and entry.resolve() not in keep_sources:
                try:
                    if (repo / "HEAD").is_file():
                        with source_lock():
                            git(repo, "worktree", "remove", "--force", entry, capture=False)
                except (OSError, subprocess.CalledProcessError):
                    shutil.rmtree(entry, ignore_errors=True)
                sources_dir.joinpath(entry.name + ".ready").unlink(missing_ok=True)
        for entry in list(sources_dir.iterdir()):
            if entry.is_file() and entry.name.endswith(".ready"):
                if not sources_dir.joinpath(entry.name[:-6]).is_dir():
                    entry.unlink(missing_ok=True)
        if (repo / "HEAD").is_file():
            try:
                with source_lock():
                    git(repo, "worktree", "prune", "--expire", "now")
            except (OSError, subprocess.CalledProcessError):
                pass
    active_commit = info.get(SOURCE) or info.get("MNGSourceCommit")
    work_dir = state_path() / "work" / game
    if work_dir.is_dir() and work_dir.resolve() == work_dir:
        for commit_dir in list(work_dir.iterdir()):
            if commit_dir.is_symlink() or not commit_dir.is_dir():
                continue
            if active_commit and commit_dir.name != active_commit:
                shutil.rmtree(commit_dir, ignore_errors=True)
                continue
            for sub in ("full", "update"):
                temp_sub = commit_dir / sub
                if temp_sub.is_dir() and not temp_sub.is_symlink():
                    shutil.rmtree(temp_sub, ignore_errors=True)


def rename_bundle(active, other, *, first_install=False):
    if active.resolve() != active or other.resolve() != other:
        raise Error("发布路径不能包含符号链接。")
    if active.parent.stat().st_dev != other.parent.stat().st_dev:
        raise Error("切换要求同卷。")
    swap = ctypes.CDLL(None, use_errno=True).renameatx_np
    swap.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint]
    swap.restype = ctypes.c_int
    source, target = (other, active) if first_install else (active, other)
    flags = 4 if first_install else 2  # RENAME_EXCL / RENAME_SWAP
    if swap(-2, os.fsencode(source), -2, os.fsencode(target), flags) != 0:  # AT_FDCWD
        errno = ctypes.get_errno()
        raise OSError(errno, os.strerror(errno))


def ensure_app_closed(app):
    # libproc reports the actual executable path, including Apps whose names contain spaces.
    lib = ctypes.CDLL("/usr/lib/libproc.dylib", use_errno=True)
    lib.proc_listallpids.argtypes = [ctypes.c_void_p, ctypes.c_int]
    lib.proc_pidpath.argtypes = [ctypes.c_int, ctypes.c_void_p, ctypes.c_uint32]
    count = lib.proc_listallpids(None, 0)
    if count <= 0:
        raise Error("无法确认 App 是否正在运行。")
    processes = (ctypes.c_int * (count + 64))()
    count = lib.proc_listallpids(processes, ctypes.sizeof(processes))
    if not 0 < count < len(processes):
        raise Error("无法确认 App 是否正在运行，请重试。")
    path = ctypes.create_string_buffer(4096)
    prefix = os.fsencode(app) + b"/Contents/"
    for pid in processes[:count]:
        if pid > 0 and lib.proc_pidpath(pid, path, len(path)) > 0 and path.value.startswith(prefix):
            raise Error(f"请先退出 {app.stem}，再重试。")


def app_token(path):
    info = path.stat()
    return [info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns]


def backup_records(target):
    root = backup_root(target)
    if root.resolve() != root:
        raise Error(f"备份目录不能经过符号链接：{root}")
    records = []
    for folder in root.glob("*"):
        if not re.fullmatch(r"[0-9a-f]{32}", folder.name) or folder.is_symlink():
            continue
        receipt = folder / "backup.json"
        if receipt.is_symlink() or not receipt.is_file():
            continue
        record = json.loads(receipt.read_text())
        previous = folder / target.name
        if record["active"] == str(target) and previous.is_dir() and not previous.is_symlink():
            records.append((receipt.stat().st_mtime_ns, previous, record))
    return records


def replace_installed(active, candidate, original):
    if original is None:
        rename_bundle(active, candidate, first_install=True)
        print(f"已安装 {active}")
        return
    ensure_app_closed(active)
    if original != app_token(active):
        raise Error("现装 App 在构建期间已变化，请重试。")
    old_backups = backup_records(active)
    folder = checked_directory(backup_root(active) / uuid.uuid4().hex)
    previous = folder / active.name
    candidate.rename(previous)
    installed_token = app_token(previous)
    write_state_text(folder / "backup.json", json.dumps(
        dict(active=str(active), installed=installed_token[1], previous=original[1]), ensure_ascii=False))
    try:
        rename_bundle(active, previous)
    except (Error, OSError):
        if active.is_dir() and app_token(active) == original:
            shutil.rmtree(folder, ignore_errors=True)
        raise
    print(f"已更新 {active}\n上一版已备份至 {previous}", flush=True)
    for _, old, _ in old_backups:
        try:
            shutil.rmtree(old.parent)
        except OSError:
            print(f"旧备份未能清理：{old.parent}", file=sys.stderr)


def backup_romfs(game):
    active = locate_update_app(game)
    if not active:
        return
    image = romfs_path(active, game)
    if image.resolve() != image or not image.is_file() or image.stat().st_size == 0:
        raise Error(f"缺少有效 ROMFS：{image}")
    original = app_token(image)
    root = checked_directory(checked_directory(backup_root(active)) / "romfs")
    folder = checked_directory(root / game)
    with tempfile.TemporaryDirectory(dir=folder) as scratch:
        copy = Path(scratch) / "romfs.bin"
        clone_bundle(image, copy)
        digest = hash_file(image)
        if hash_file(copy) != digest or original != app_token(image):
            raise Error("ROMFS 校验失败或源文件已变化。")
        target = folder / (digest + ".bin")
        if target.is_symlink():
            raise Error("备份目标不能是符号链接。")
        if target.exists():
            if hash_file(target) != digest:
                raise Error("同名备份校验失败，未覆盖。")
        else:
            copy.rename(target)
        emit({"backup": str(target), "sha256": digest, "bytes": original[2]})


def rollback_game(game):
    apps = find_game_apps(game)
    targets = apps[:1]
    ready = []
    for active in targets:
        inode = app_token(active)[1]
        ready.extend((time_ns, active, previous) for time_ns, previous, record in backup_records(active)
                     if record["installed"] == inode and record["previous"] == app_token(previous)[1])
    if not ready:
        print("没有可回滚的上一版 App。")
        return
    _, active, previous = max(ready, key=lambda item: item[0])
    ensure_app_closed(active)
    original = app_token(active)
    # Verify the versioned payload before substituting user data and re-signing.
    verify_signature(previous)
    with tempfile.TemporaryDirectory(dir=backup_root(active), prefix=".rollback-") as scratch:
        candidate = Path(scratch) / active.name
        clone_bundle(previous, candidate)
        if not has_identity(candidate, game) or not romfs_path(candidate, game).is_file():
            raise Error("上一版 App 的身份或 ROMFS 不完整。")
        image = romfs_path(active, game)
        token = app_token(image)
        if not token[2] or image.resolve() != image:
            raise Error("现装 ROMFS 无效。")
        previous_image = romfs_path(candidate, game)
        if previous_image.resolve() != previous_image:
            raise Error("备份 ROMFS 路径异常。")
        previous_image.parents[2].rename(Path(scratch) / "previous.bundle")
        clone_bundle(image.parents[2], previous_image.parents[2])
        preserve_appearance(active, candidate)
        if game == "totk" and BUILD in app_info(candidate):
            verify_resources(candidate)
        sign_bundle(candidate)
        verify_signature(candidate)
        if app_token(image) != token:
            raise Error("回滚期间 ROMFS 已变化。")
        replace_installed(active, candidate, original)
    print("已回滚上一版。")


def build_input_path(value, *, directory=False, either=False):
    kind = "文件或目录" if either else "目录" if directory else "文件"
    try:
        path = Path(value).expanduser().resolve(strict=True)
    except (OSError, RuntimeError) as failure:
        raise argparse.ArgumentTypeError(f"找不到{kind}：{value}") from failure
    valid = (path.is_dir() or path.is_file()) if either else path.is_dir() if directory else path.is_file()
    if not valid:
        raise argparse.ArgumentTypeError(f"需要有效的{kind}：{value}")
    return path


def input_path(message, **options):
    while value := prompt_line(message):
        try:
            path = Path(value).expanduser()
            if not path.exists():
                words = shlex.split(value)
                if len(words) == 1:
                    value = words[0]
            return build_input_path(value, **options)
        except (ValueError, argparse.ArgumentTypeError) as failure:
            print(failure)
    return None


def install_game(args, *, target=None, commit=None):
    game = args.game
    if not sys.stdin.isatty():
        missing = [f"--{key.replace('_', '-')}" for key in
                   (["game_file"] if game in ("oot", "totk_ns2") else ["game_file", "update_file", "keys"])
                   if not getattr(args, key)]
        if missing:
            raise Error("请提供原始文件：" + "、".join(missing))
    if target is None:
        override = getattr(args, "output_dir", None)
        directory = output_directory(game, override)
        if override is None and sys.stdin.isatty():
            value = input(f"输出目录 [{directory}]（回车沿用，或拖入目录）：").strip()
            if value:
                directory = dragged_directory(value)
        target = validate_output(directory) / PROFILES[game]["app"]
    if target.is_symlink() or (target.exists() and not has_identity(target, game)):
        raise Error(f"安装位置已有其他 App：{target}")
    if sys.stdin.isatty():
        dump = game in ("oot", "totk_ns2")
        if args.game_file is None:
            label = PROFILES[game]["title"] + "完整转储目录或 NUP" if dump else "游戏本体"
            args.game_file = input_path(f"{label}路径（回车取消）：", either=dump)
            if args.game_file is None:
                return
        if not dump:
            if not args.update_file:
                args.update_file = input_path(f"{PROFILES[game]['version']} 更新包路径（回车取消）：")
                if not args.update_file:
                    return
            if not args.keys:
                args.keys = input_path("密钥文件路径（回车取消）：")
                if not args.keys:
                    return
            if args.firmware is None:
                args.firmware = input_path("已解包的固件目录（回车跳过）：", directory=True)
    if args.game_file is None or (game not in ("oot", "totk_ns2") and not (args.update_file and args.keys)):
        required = "--game-file" if game in ("oot", "totk_ns2") else "--game-file、--update-file 和 --keys"
        raise Error(f"首次安装需要 {required}。")
    if game not in ("oot", "totk_ns2") and not args.game_file.is_file():
        raise Error("请选择游戏本体文件。")
    saved = app_path_file(game)
    build_and_install(args, target, commit)
    write_state_text(saved, str(target))


def main():
    global BUILD_LOG
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("diagnose", "connect", "patch-check", "build-runtime", "rollback", "backup-romfs"):
        commands.add_parser(action).add_argument("game", choices=PROFILES)
    commands.add_parser("sync").add_argument("--branch")
    commands.add_parser("check-source")
    remote = commands.add_parser("set-upstream")
    remote.add_argument("url")
    init = commands.add_parser("init-source")
    init.add_argument("source")
    init.add_argument("--upstream")
    selection = commands.add_parser("select-source")
    selection.add_argument("commit")
    build = commands.add_parser("build")
    build.add_argument("game", choices=PROFILES)
    build.add_argument("mode", choices=("install", "update", "helper"))
    build.add_argument("--output-dir", help="本次首次安装的目标目录")
    build.add_argument("--progress-fd", type=int, help="写入逐行 JSON 阶段事件的独立文件描述符")
    build.add_argument("--force", action="store_true", help="更新时强制重建运行时与合包助手")
    build.add_argument("--game-file", type=lambda value: build_input_path(value, either=True))
    for option in ("update-file", "keys"):
        build.add_argument("--" + option, type=build_input_path)
    build.add_argument("--firmware", type=lambda value: build_input_path(value, directory=True))
    build.add_argument("--dlc", action="append", type=build_input_path, default=[])
    args = parser.parse_args()
    ensure_layout()
    action = args.action
    if action == "build":
        if args.progress_fd is not None:
            if args.progress_fd < 3:
                build.error("进度通道需要独立的文件描述符。")
            os.set_inheritable(args.progress_fd, False)
        if args.output_dir is not None and args.mode != "install":
            build.error("--output-dir 仅用于首次安装。")
        if args.force and args.mode != "update":
            build.error("--force 仅用于更新并编译。")
        if args.mode != "install" and any((args.game_file, args.update_file, args.keys, args.firmware, args.dlc)):
            build.error("游戏文件参数仅用于首次安装。")
        if args.game in ("oot", "totk_ns2") and any((args.update_file, args.keys, args.firmware)):
            build.error("此版本需要完整转储目录或 NUP。")
        if args.game != "botw" and args.dlc:
            build.error("--dlc 仅用于荒野之息。")
    if action == "diagnose":
        emit(diagnostic(args.game))
    elif action == "connect":
        game = args.game
        app = locate_update_app(game)
        if app is None:
            return
        run("/usr/bin/open", app)
    elif action == "init-source":
        emit({"source_cache": str(init_cache(args.source, args.upstream))})
    elif action == "set-upstream":
        repo = cache()
        with source_lock():
            set_upstream(repo, args.url)
        print("已绑定统一上游仓库。")
    elif action == "sync":
        sync_source(args.branch)
    elif action == "check-source":
        repo = cache()
        configured = "upstream" in git(repo, "remote").splitlines()
        emit({"selected": selected(), "configured": configured})
    elif action == "select-source":
        commit = candidate(args.commit)
        write_state_text(state_path() / "selected", commit)
        emit({"selected": commit})
    else:
        game = args.game
        state_path().mkdir(parents=True, exist_ok=True)
        with (state_path() / f"{game}.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            if action == "patch-check":
                commit = candidate(selected())
                tree = checkout(game, commit, patch_only=True)
                report = {"source": str(tree), "commit": commit}
                if game == "totk":
                    report["ssot"] = verify_totk_ssot(tree)
                emit(report)
            elif action == "build-runtime":
                commit = candidate(selected())
                output = build_runtime(checkout(game, commit), game)
                emit({"game": game, "commit": commit, "runtime": str(output), "sha256": hash_file(output)})
            elif action == "backup-romfs":
                backup_romfs(game)
            elif action == "rollback":
                rollback_game(game)
            else:
                logs = state_path() / "logs"
                logs.mkdir(exist_ok=True)
                with (logs / f"{game}.log").open("a") as log:
                    BUILD_LOG = log
                    try:
                        if args.mode == "update":
                            update_game(args)
                        elif args.mode == "install":
                            install_game(args)
                        else:
                            app = locate_update_app(game)
                            if app is not None:
                                build_and_install(args, app)
                    except (Error, OSError, ValueError, EOFError, subprocess.CalledProcessError) as failure:
                        print(f"错误：{failure}", file=log, flush=True)
                        raise
                    finally:
                        BUILD_LOG = None


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n已取消。", file=sys.stderr)
        sys.exit(130)
    except (Error, OSError, ValueError, EOFError, subprocess.CalledProcessError) as failure:
        print(f"错误：{failure}", file=sys.stderr)
        sys.exit(1)
