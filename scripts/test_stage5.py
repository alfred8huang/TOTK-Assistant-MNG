"""APFS integration test. Substitute only upstream content extraction and remote selection."""
import os
import plistlib
import subprocess
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import zelda as z


def fixture(args, app, tree, commit, env):
    profile = z.PROFILES[args.game]
    (app / z.EXE).mkdir(parents=True)
    (app / z.CORE).parent.mkdir(parents=True)
    for path in (z.romfs_path(app, args.game), app / z.RES / "totk/rewritten" / profile["data"] / "main.patched.bin"):
        path.parent.mkdir(parents=True)
        path.write_bytes(b"fixture")
    (app / z.RES / "totk/extracted" / profile["data"]).mkdir(parents=True)
    bundle = z.romfs_path(app, args.game).parents[2]
    (bundle / "Contents/Info.plist").write_bytes(plistlib.dumps(dict(
        CFBundleIdentifier="org.example.data", CFBundlePackageType="BNDL", CFBundleVersion="1")))
    subprocess.run(["codesign", "-s", "-", bundle], check=True)
    info = dict(CFBundleIdentifier=profile["identifier"], CFBundleExecutable=profile["support"],
                CFBundlePackageType="APPL", CFBundleShortVersionString=profile["version"])
    (app / "Contents/Info.plist").write_bytes(plistlib.dumps(info))


def exercise(game, root):
    profile = z.PROFILES[game]
    app = root / profile["app"]
    args = SimpleNamespace(mode="install", game=game, force=False, game_file=Path(__file__).resolve(),
                           update_file=None if game in ("oot", "totk_ns2") else __file__, keys=__file__)
    commit = z.selected()
    real_hash = z.hash_file
    def fixture_hash(path, *args, **kwargs):
        if Path(path).name == "main.patched.bin" and Path(path).read_bytes() == b"fixture":
            return "af463aa007fe31714ae201a2b9df25e1eb48ef23215530a24d23db0e2a5b5019"
        return real_hash(path, *args, **kwargs)
    with (patch.object(z, "hash_file", fixture_hash),
          patch.object(z, "managed_file", side_effect=lambda name: root / name),
          patch.object(z, "DISK", root), patch.object(z, "pack_game", fixture), patch.object(z, "upstream_commit", return_value=commit),
          patch.object(z, "app_path_file", return_value=root / "selected-app"),
          patch.object(z, "find_game_apps", side_effect=lambda _: [app] if app.exists() else [])):
        z.install_game(args, target=app, commit=commit)
        assert z.diagnostic(game)["valid"]
        assert all(z.app_info(app)[k] == v for k, v in z.fingerprints(game, commit).items())
        launcher = app / z.EXE / profile["launcher"]
        runtime = app / z.EXE / ("TOTK" if game == "totk" else profile["executable"])
        subprocess.run([launcher, "--check"], check=True, env=dict(z.build_environment(root), HC_RUN_GAME="1"))
        if game == "totk":
            marker = app / z.RES / "wish-test-root.txt"
            marker.write_text(str(root / "selftest-profile"))
            z.sign_bundle(app)
            subprocess.run([launcher, "--selftest", root / "selftest.json"], check=True,
                           env=z.build_environment(root))
            marker.unlink()
            z.sign_bundle(app)
        if game == "totk_ns2":
            subprocess.run([launcher, "--check-assistant"], check=True, env=z.build_environment(root))
            record = app / z.RES / "totk/extracted/tk2/exefs/main.rewritten-words"
            assert record.read_bytes()[:8] == b"MNGWORD1"
            assert (app / z.TK2_DEPLOY).read_bytes() == z.TK2_CATALOG.read_bytes()
            assert (app / z.RES / "LoadingWallpaper.png").read_bytes() == z.TK2_POSTER.read_bytes()
            assert not (app / z.CHEATS).exists() and b"HC_EMBEDDED_COMPANION" not in runtime.read_bytes()
        # Model an old patch revision, then an old Swift revision, with valid signatures.
        def stale(key):
            info = z.app_info(app)
            info[key] = "previous"
            (app / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
            z.sign_bundle(app)
            return app.stat().st_ino

        old = stale(z.PATCH)
        args.mode = "update"
        z.update_game(args)
        assert app.stat().st_ino != old and z.app_info(app)[z.PATCH] != "previous"
        core = z.hash_file(runtime)
        old = stale(z.SWIFT)
        args.mode = "helper"
        z.build_and_install(args, app)
        assert app.stat().st_ino != old and z.app_info(app)[z.SWIFT] != "previous"
        assert z.hash_file(runtime) == core
        z.rollback_game(game)
        assert z.app_info(app)[z.SWIFT] == "previous"
        assert z.romfs_path(app, game).read_bytes() == b"fixture"
        z.verify_signature(app)
        print(game, "T-12 PASS")


if __name__ == "__main__":
    z.ensure_layout()
    for game in sys.argv[1:] or z.PROFILES:
        with tempfile.TemporaryDirectory(dir=z.state_path() / "work" / game) as folder:
            exercise(game, Path(folder))
