"""macOS/APFS integration tests. Only temporary Apps and a local Git remote."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import zelda as z


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data)


def test(root):
    def run(*args, fail=False):
        p = subprocess.run(args, cwd=root, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, text=True, env=dict(os.environ, HOME=str(root)))
        assert (p.returncode != 0) == fail, (args, p.returncode, p.stdout[-1600:])
        return p.stdout

    scripts = root / "scripts"
    scripts.mkdir()
    game = root / "王国之泪"
    src = game / "助手源码"
    upstream = root / "remote"
    cache = root / ".zelda-build"
    disk = root / "Game"
    disk.mkdir()
    active = disk / "王国之泪.app"
    cli = scripts / "zelda.py"
    # Redirect discovery in the private copy so no installed app can be selected.
    code = (z.ROOT / "scripts/zelda.py").read_text()
    code = code.replace('Path("/Volumes/Alfred-T5/Game")', 'ROOT / "Game"')
    code = code.replace('Path("/Applications")', 'ROOT / "Applications"').replace('Path("/Volumes")', '(ROOT / "Volumes")')
    assert 'Path("/Volumes' not in code and 'Path("/Applications' not in code
    write(cli, code)
    shutil.copy2(z.ROOT / "scripts/game_build_flow.sh", scripts)
    for entry in (z.ROOT / "王国之泪").glob("*.command"):
        game.mkdir(exist_ok=True)
        shutil.copy2(entry, game)
    for name in ("sign-only.patch",):
        write(scripts / name, "--- a/sample\n+++ b/sample\n@@ -1 +1 @@\n-old\n+new\n")
    write(upstream / "sample", "old\n")
    write(src / "component/sample", "old\n")
    component = src / "component/test.c"
    swift = src / "src/main.swift"
    web = src / "web/launcher.html"
    cheats = root / z.DEFAULT_CHEATS
    write(swift, 'print("HC_RUN_GAME Contents/MacOS/TOTK swift1")')
    write(component, '#include <stdio.h>\nint main(void){puts("HC_EMBEDDED_COMPANION_V2 c1");}\n')
    write(web, "web1")
    write(src / "web/Server.swift", "exclude")
    write(src / "web/.DS_Store", "exclude")
    write(src / "web/old.js", "old")
    write(cheats, "[fixture]\n040A0000 00000004 00000001\n")
    write(upstream / "tools/builder/totk_blueprint_live.py", "# fixture")
    write(upstream / "games/totk/Makefile", """game-with-companion-v143: build/totk-native-v143
build/totk-native-v143: companion/test.c
	mkdir -p build
	echo runtime >> "$(HOME)/events"
	clang $< -o $@
	clang -dynamiclib $< -o build/position-reader.dylib
""")
    write(upstream / "update_runtime.py", """print('{"kind":"full","reason":"fixture"}')""")
    write(upstream / "build_app.py", """import sys, plistlib
from pathlib import Path
app = Path(sys.argv[sys.argv.index('--out')+1])
for name in ('Contents/MacOS','Contents/Resources/totk/build'):
    (app/name).mkdir(parents=True)
for name in ('Contents/Helpers/GameData-v143.bundle/Contents/Resources/romfs.bin',
             'Contents/Resources/totk/rewritten/v143/main.patched.bin'):
    (app/name).parent.mkdir(parents=True, exist_ok=True)
    (app/name).write_bytes(b'ROM')
import subprocess
bundle = app/'Contents/Helpers/GameData-v143.bundle'
(bundle/'Contents/Info.plist').write_bytes(plistlib.dumps(dict(CFBundleIdentifier='org.example.data',CFBundlePackageType='BNDL',CFBundleVersion='1')))
subprocess.run(['codesign','-s','-',bundle],check=True)
(app/'Contents/Info.plist').write_bytes(plistlib.dumps(dict(CFBundleExecutable='TOTK',CFBundlePackageType='APPL',
    CFBundleIdentifier='org.macnativegames.totk',CFBundleShortVersionString='1.4.3')))
""")
    def git(*args):
        return run("git", "-C", upstream, *args).strip()

    def commit():
        git("add", ".")
        git("-c", "user.name=fixture", "-c", "user.email=fixture@invalid", "commit", "-m", "fixture")
        return git("rev-parse", "HEAD")

    git("init", "-q")
    head = commit()
    repo = cache / "source.git"
    run("git", "clone", "--bare", upstream, repo)
    run("git", "-C", repo, "remote", "rename", "origin", "upstream")
    write(cache / "selected", head)
    command = [sys.executable, "-B", cli]
    install = [*command, "build", "totk", "install"]
    update = ["bash", next(game.glob("2-*.command"))]
    assert "--game-file" in run(*install, fail=True) and not active.exists()
    msg = run(*update, fail=True)
    assert "现装" in msg, msg
    install += [arg for opt in ("--game-file", "--keys", "--update-file") for arg in (opt, component)]
    run(*install)
    info = lambda: z.app_info(active)
    count = lambda: len((root / "events").read_text().splitlines())
    runtime = active / z.CORE
    launcher = active / z.EXE / "TOTKLauncher"
    deployed = active / z.CHEATS / "cheats.txt"
    html = active / z.RES / "web/launcher.html"
    image = z.romfs_path(active, "totk")
    wall = active / z.RES / "LoadingWallpaper.png"
    save = root / "Library/Application Support/MacNativeGames/TOTK/save"
    prefs = save.parent / "preferences"
    write(save, "save1")
    write(prefs, "pref1")
    assert count() == 1 and len([k for k in info() if k.startswith("Zelda")]) == 7
    before = info()
    (src / "web/old.js").unlink()
    write(web, "web2")
    run(*update)
    assert html.read_text() == "web2" and list(html.parent.iterdir()) == [html]
    assert count() == 1 and {k for k in before if info()[k] != before[k]} == {z.WEB}
    print("T-01 PASS", flush=True)
    write(swift, swift.read_text().replace("swift1", "swift2"))
    run(*update)
    assert "swift2" in run(launcher) and count() == 1
    print("T-02 PASS", flush=True)
    write(component, component.read_text().replace("c1", "c2"))
    run(*update)
    assert "c2" in run(runtime) and count() == 2
    print("T-03 PASS", flush=True)
    token = z.app_token(active)
    assert "跳过编译" in run(*update) and token == z.app_token(active) and count() == 2
    print("T-04 PASS", flush=True)
    run(*update, "--force")
    assert count() == 3 and token != z.app_token(active)
    print("T-05 PASS", flush=True)
    offline = root / "offline"
    upstream.rename(offline)
    write(web, "offline")
    assert "离线" in run(*update) and html.read_text() == "offline" and count() == 3
    offline.rename(upstream)
    print("T-06 PASS", flush=True)
    token = z.app_token(active)
    valid = swift.read_text()
    write(swift, "this is invalid swift !!!")
    assert "swiftc" in run(*update, fail=True)
    assert token == z.app_token(active) and "swift2" in run(launcher)
    run("codesign", "--verify", "--deep", "--strict", active)
    write(swift, valid)
    old = cheats.read_text()
    write(cheats, old + "[bad]\n040A0000 00000004 00000002\n")
    assert "冲突" in run(*update, fail=True) and token == z.app_token(active)
    write(cheats, old)
    write(web, "interrupt")
    interrupt = """import sys
sys.path.insert(0, "scripts")
import zelda
def stop(*args):
    raise KeyboardInterrupt
zelda.sign_bundle = stop
try:
    zelda.main()
except KeyboardInterrupt:
    print("cancelled before publication")
    sys.exit(130)
"""
    assert "cancelled before publication" in run(sys.executable, "-B", "-c", interrupt,
                                                 "build", "totk", "update", fail=True)
    assert token == z.app_token(active) and html.read_text() == "offline"
    assert not list((disk / ".zelda-backups").glob(".build-*"))
    write(web, "offline")
    print("T-07 PASS", flush=True)
    write(image, "ROM user")
    run("codesign", "-f", "-s", "-", image.parents[2])
    write(wall, "user wallpaper")
    run("bash", next(game.glob("4-*.command")))
    assert (disk / ".zelda-backups/romfs/totk" / (z.hash_file(image)+".bin")).read_text() == "ROM user"
    previous = info()
    previous_core = z.hash_file(runtime)
    write(cheats, old.replace("00000001", "00000002"))
    run(*update)
    assert deployed.read_text() == cheats.read_text() and count() == 3 and image.read_text() == "ROM user"
    # Make the immediately preceding version differ in all program resources.
    write(cheats, old)
    run(*update)
    assert previous == info()
    write(component, component.read_text().replace("c2", "c3"))
    write(swift, valid.replace("swift2", "swift3"))
    write(web, "new UI")
    write(cheats, old.replace("00000001", "00000002"))
    run(*update)
    assert count() == 4 and "c3" in run(runtime) and "swift3" in run(launcher)
    write(image, "latest ROM")
    run("codesign", "-f", "-s", "-", image.parents[2])
    write(wall, "latest wallpaper")
    run(*command, "rollback", "totk")
    assert [p.read_text() for p in (image, wall, save, prefs)] == ["latest ROM", "latest wallpaper", "save1", "pref1"]
    print("T-08 PASS", flush=True)
    assert previous == info() and deployed.read_text() == old and info()[z.CHEATS_KEY] == z.hash_file(deployed)
    run("codesign", "--verify", "--deep", "--strict", active)
    assert z.hash_file(runtime) == previous_core and "swift2" in run(launcher) and html.read_text() == "offline"
    print("T-09 PASS", flush=True)
    write(web, "helper")
    run("bash", next(game.glob("3-*.command")))
    assert html.read_text() == "helper" and count() == 4 and info()[z.CHEATS_KEY] == z.hash_file(deployed)
    assert "跳过编译" in run("bash", next(game.glob("3-*.command")))
    write(cheats, "[invalid]\nnot valid\n")
    assert "格式" in run(*update, fail=True)
    write(cheats, old.replace("00000001", "00000002"))
    write(upstream / "next", "new version")
    new = commit()
    token = z.app_token(active)
    assert "原始文件" in run(*update, fail=True) and token == z.app_token(active)
    write(cache / "selected", new)
    run(*install)
    assert info()[z.SOURCE] == new and image.read_text() == "latest ROM" and wall.read_text() == "latest wallpaper"
    assert deployed.read_text() == cheats.read_text() and count() == 5
    write(game / "补丁/local.patch", "--- a/sample\n+++ b/sample\n@@ -1 +1 @@\n-old\n+old\n")
    assert "ZeldaPatchDigest" in run(*update) and count() == 6
    with (scripts / "game_build_flow.sh").open("a") as stream:
        stream.write("\n# test script digest\n")
    assert "ZeldaBuildScriptDigest" in run(*update) and count() == 7
    print("helper / missing inputs / stale path / rebuild / format / conflict / backup / patch / scripts PASS")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=z.STATE, prefix="stage1-test-") as scratch:
        test(Path(scratch))
