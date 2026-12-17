"""Temporary APFS packages and a local upstream only. No installed App is targeted."""
import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import test_stage1
import zelda as z

sys.path.insert(0, str(z.ROOT))
import 塞尔达构建中心 as ui


def reject(fn, *args):
    try:
        fn(*args)
    except z.Error:
        return
    raise AssertionError(args)


def preferences(root):
    default, shared, game, once = [root / x for x in ("default", "shared", "switch 2", "once")]
    for folder in (default, shared, game, once):
        folder.mkdir()
    with patch.object(z, "STATE", root / "settings"), patch.object(z, "DISK", default):
        z.ensure_layout()
        assert z.output_directory("totk_ns2") == default
        z.set_output(None, shared)
        z.set_output("totk_ns2", game)
        assert z.output_directory("totk_ns2", once) == once
        assert z.output_directory("totk_ns2") == game and z.output_directory("totk") == shared
        assert z.dragged_directory(str(game).replace(" ", "\\ ")) == game
        link = root / "linked"
        link.symlink_to(root)
        for value in (link, link / game.name, root / "missing", Path(__file__), "relative", ""):
            reject(z.set_output, "totk_ns2", value)
        assert z.output_directory("totk_ns2") == game
        with (patch.object(z.sys.stdin, "isatty", return_value=True),
              patch("builtins.input", return_value=""), patch.object(z, "build_and_install") as build):
            args = SimpleNamespace(game="totk_ns2", game_file=Path(__file__))
            z.install_game(args)
            target = game / z.PROFILES[args.game]["app"]
            build.assert_called_once_with(args, target, None)
            target.mkdir()
            reject(z.install_game, args)
        z.set_output("totk_ns2")
        assert z.output_directory("totk_ns2") == shared
        z.set_output()
        assert z.output_directory("totk_ns2") == default
        config = z.managed_file("output.json")
        config.write_text("{")
        reject(z.output_directory, "oot")
        z.set_output(reset_all=True)
        config.unlink()
        config.symlink_to(root / "outside")
        reject(z.set_output, "oot", once)
        assert not (root / "outside").exists()
        test_timings(root)
    print("PASS directory priority, drag, resets, foreign App and symlinks")


def test_timings(root):
    path = z.managed_file("timings.json")
    expected = z.estimates("totk_ns2", "install")
    stage = z.STAGES[3]
    for broken in ("{", "[]", '{"totk_ns2:install":null}',
                   json.dumps({"totk_ns2:install": {stage: float("nan")}})):
        path.write_text(broken)
        assert z.estimates("totk_ns2", "install") == expected
    z.record_times("totk_ns2", "install", {stage: 10})
    z.record_times("totk_ns2", "install", {stage: 20})
    z.record_times("totk_ns2", "install", {stage: 0})
    assert z.estimates("totk_ns2", "install")[3] == 13
    assert z.estimates("totk_ns2", "helper")[3] == 0
    assert z.estimates("totk", "install")[3] != 13
    old = path.read_bytes()
    args = SimpleNamespace(game="totk_ns2", mode="install")
    with tempfile.TemporaryFile() as events:
        args.progress_fd = events.fileno()
        try:
            with z.BuildProgress(args):
                raise KeyboardInterrupt
        except KeyboardInterrupt:
            pass
        events.seek(0)
        assert [json.loads(line)["event"] for line in events] == ["plan", "start", "failed", "failure"]
    assert path.read_bytes() == old
    path.unlink()
    path.symlink_to(root / "outside")
    assert z.estimates("totk_ns2", "install") == expected
    with contextlib.redirect_stderr(io.StringIO()), z.BuildProgress(SimpleNamespace(game="oot", mode="update")):
        pass
    assert not (root / "outside").exists()
    print("PASS EMA, invalid histories, interrupt, disabled progress and timing symlink")


def integration(root):
    # Reuse the local upstream, signed package and redirected discovery from T-01..09.
    test_stage1.test(root)
    state = root / ".zelda-build"
    shell = next((root / "王国之泪").glob("1-*.command"))
    component = root / "王国之泪/助手源码/component/test.c"
    dest = root / "自定义 游戏"
    dest.mkdir()
    env = dict(os.environ, HOME=str(root))
    before = z.app_token(root / "Game/王国之泪.app")
    args = ["bash", str(shell), "--output-dir", str(dest)]
    for option in ("--game-file", "--keys", "--update-file"):
        args.extend((option, str(component)))

    def events_for(cmd):
        with tempfile.TemporaryFile() as events:
            fd = events.fileno()
            result = subprocess.run([*cmd, "--progress-fd", str(fd)], cwd=root, env=env,
                                    pass_fds=(fd,), stdin=subprocess.DEVNULL, capture_output=True)
            assert result.returncode == 0, result.stderr[-500:]
            assert b'"event"' not in result.stdout
            events.seek(0)
            return [json.loads(line) for line in events]

    events = events_for(args)
    assert events[0]["event"] == "plan" and events[-1]["event"] == "success"
    assert [(e["stage"], e["event"]) for e in events[1:-1]] == [
        (i, kind) for i in range(8) for kind in ("start", "done")]
    app = dest / "王国之泪.app"
    z.verify_signature(app)
    assert (state / "state/totk.app路径").read_text().strip() == str(app)
    assert before == z.app_token(root / "Game/王国之泪.app")
    cli = [sys.executable, "-B", str(root / "scripts/zelda.py"), "build", "totk", "update"]
    events = events_for(cli)
    panel = ui.ProgressPanel(events[0])
    for event in events[1:]:
        _, previous = panel.metrics(panel.start)
        panel.event(event)
        if event["event"] == "skip":
            assert event["seconds"] == 0
            assert abs(previous-panel.metrics(panel.start)[1]-panel.estimates[event["stage"]]) < .001
    assert [e["stage"] for e in events if e["event"] == "skip"] == list(range(1, 8))
    assert panel.metrics(panel.start) == (100, 0)
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        assert ui.run_build(cli, env, "测试") == 0
    assert "100%" in output.getvalue() and "跳过 (0s)" in output.getvalue()
    assert (state / "logs/totk.log").is_file()
    helper = [*cli[:-1], "helper"]
    # A failed Swift build should preserve both the original App and timing history.
    original = z.app_token(app)
    timing = state / "state/timings.json"
    history = timing.read_bytes()
    (component.parents[1] / "src/main.swift").write_text("invalid Swift code")
    errors = io.StringIO()
    with contextlib.redirect_stdout(errors):
        assert ui.run_build(helper, env, "失败测试") != 0
    assert "构建失败" in errors.getvalue() and "error:" in errors.getvalue()
    assert z.app_token(app) == original and timing.read_bytes() == history
    assert "error:" in (state / "logs/totk.log").read_text()
    assert not list((root / "Game/.zelda-backups").glob(".build-*"))
    print("PASS failure tail, full log, unchanged history and original App")
    print("PASS shell custom install, recorded target, isolated stdout, stage events, panel and ETA")


def tty_smoke(root):
    """Drive the actual two-column console against the private CLI, cancel before NUP."""
    import pty
    import select
    import shutil
    import termios
    import time

    script = shutil.copy2(z.ROOT / "塞尔达构建中心.py", root)
    master, slave = pty.openpty()
    termios.tcsetwinsize(slave, (30, 120))
    env = dict(os.environ, HOME=str(root), TERM="xterm-256color")
    child = subprocess.Popen([sys.executable, "-B", script], cwd=root, env=env,
                             stdin=slave, stdout=slave, stderr=slave)
    os.close(slave)

    def until(text):
        output = b""
        deadline = time.monotonic() + 15
        while text.encode() not in output:
            if time.monotonic() > deadline or child.poll() is not None:
                raise AssertionError((text, output[-1200:].decode(errors="replace")))
            if select.select([master], [], [], .25)[0]:
                output += os.read(master, 8192)
        assert b"ETA" not in output

    try:
        until("o 输出目录")
        os.write(master, b"lo")
        until("totk_ns2")
        os.write(master, b"\n")
        until("未修改输出目录")
        os.write(master, b"1")
        until("或拖入目录")
        os.write(master, str(root / "自定义 游戏").encode() + b"\n")
        until("完整转储目录或 NUP")
        os.write(master, b"\n")
        until("按回车返回")
        os.write(master, b"\n")
        until("退出码 0")
        os.write(master, b"q")
        # Keep draining the PTY during curses teardown (the output buffer is bounded).
        deadline = time.monotonic() + 5
        while child.poll() is None and time.monotonic() < deadline:
            if select.select([master], [], [], .2)[0]:
                try:
                    if not os.read(master, 8192):
                        break
                except OSError:
                    break
        assert child.wait(timeout=1) == 0
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
        os.close(master)
    print("PASS NS2 console output menu and input before progress")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=z.STATE, prefix="stage7-test-") as tmp:
        root = Path(tmp)
        preferences(root)
        integration(root)
        tty_smoke(root)
