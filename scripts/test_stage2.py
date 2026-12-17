"""T-11. Run on macOS with the project toolchain and local socket access."""
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
TOTK = ROOT / "王国之泪/助手源码"
OOT = ROOT / "时之笛/OoTHelper/src/native"


def run(*args, **options):
    return subprocess.run(args, check=True, text=True, stdout=subprocess.PIPE, **options).stdout


def checkout(game):
    return Path(json.loads(run(sys.executable, "-B", ROOT / "scripts/zelda.py", "patch-check", game))["source"])


def swift(tmp, text, *sources):
    main = tmp / "main.swift"
    main.write_text(text)
    binary = tmp / "check"
    run("swiftc", "-module-cache-path", tmp / "modules", *sources, main, "-o", binary)
    return binary


def http(tmp, source):
    binary = swift(tmp, """
import Foundation
func jsonData(_ value: Any) -> Data { try! JSONSerialization.data(withJSONObject: value) }
let server = HTTPServer(port: UInt16(CommandLine.arguments[1])!) { req in
    HTTPResponse.data(Data(String(req.body.count).utf8), type: "text/plain")
}
try server.start { state in
    print(state)
    fflush(stdout)
}
dispatchMain()
""", source)
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        address = probe.getsockname()
    child = subprocess.Popen([binary, str(address[1])], stdout=subprocess.PIPE, text=True)
    try:
        assert child.stdout.readline().strip() == "ready"
        limit = 24 << 20
        for raw, code in [("-1", 400), ("+1", 400), ("", 400), ("1x", 400),
                          ("0\r\ncontent-length: 1", 400), ("0\r\nTransfer-Encoding: chunked", 400),
                          (str(limit+1), 413), ("9"*80, 413), ("0", 200), ("0003", 200), (str(limit), 200)]:
            with socket.create_connection(address, timeout=20) as client:
                client.sendall(f"POST / HTTP/1.1\r\nHost: localhost\r\nContent-Length: {raw}\r\n\r\n".encode())
                if code == 200:
                    client.sendall(b"x"*int(raw))
                response = client.makefile("rb").read()
                assert int(response.split()[1]) == code, (raw, response[:70])
                if code == 200:
                    assert response.endswith(b"\r\n\r\n"+str(int(raw)).encode())
        print("PASS HTTP 11/11", source.parent.parent.name, flush=True)
    finally:
        child.terminate()
        child.wait(timeout=5)


def json_error(tmp, folder):
    src = tmp / "error.c"
    src.write_text(r'''
#include "position-reader.c"
int main(int argc, char **argv) {
    if (argc != 2) return 1;
    wish_error(argv[1]);
    printf("{\"status\":\"waiting\"");
    wish_json(stdout, 1, 0);
    puts("}");
}
''')
    run("clang", "-std=c11", "-I", folder, src, "-o", tmp / "error")
    message = 'conflicts with "无限生命"; path=a\\b'
    env = {k: v for k, v in os.environ.items() if not k.startswith(("TOTK_", "HC_"))}
    data = json.loads(run(tmp / "error", message, env=env))
    assert data["command_error"] == message and "spawn" in data
    print("PASS JSON", folder.name, flush=True)


def paths(tmp):
    guide = tmp / "web"
    guide.mkdir()
    (guide / "guide.html").write_text("local")
    sibling = tmp / "web-private"
    sibling.mkdir()
    (sibling / "private").write_text("private")
    (guide / "link").symlink_to(sibling)
    slot = tmp / "slot_0"
    slot.mkdir()
    for filename in ("progress.sav", "caption.sav"):
        (slot / filename).write_text("unchanged")
    (tmp / "slot_link").symlink_to(slot)
    binary = swift(tmp, r'''
import Foundation
let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let web = root.appendingPathComponent("web")
precondition(LocalPaths.slot("slot_0", in: root) != nil)
for id in ["", ".", "..", "a..b", "/slot_0", "../slot_0", "web/../slot_0", "slot_link", "a\\b", "a\0b"] {
    precondition(LocalPaths.slot(id, in: root) == nil, id)
}
precondition(LocalPaths.guide("guide.html", in: web) != nil)
for rel in ["../web-private/private", "%2e%2e%2fweb-private/private", "link/private", "%00", "missing"] {
    precondition(LocalPaths.guide(rel, in: web) == nil, rel)
}
''', OOT / "LocalPaths.swift")
    run(binary, tmp)
    print("PASS slot and guide paths", flush=True)


def sockets(tmp, runtime):
    header = (runtime / "oot_live_hearts.h").read_text()
    fn = header[header.index("static void oot_prune_sockets"):header.index("static void oot_live_socket_remove")]
    src = tmp / "sockets.c"
    src.write_text("".join(f"#include <{h}.h>\n" for h in
                   "errno dirent fcntl limits signal stdio stdlib string sys/socket sys/stat sys/un unistd".split())
                   + fn + "int main(int n,char **v){if(n!=2)return 1;oot_prune_sockets(v[1]);}\n")
    run("clang", "-std=c11", "-Wall", "-Wextra", "-Werror", src, "-o", tmp / "prune")
    # Keep paths below Darwin's sockaddr_un.sun_path length.
    with tempfile.TemporaryDirectory(dir="/private/tmp") as folder:
        root = Path(folder)
        stale, live, regular, link, other = [root / name for name in (
            "zelda-99999991.sock", "zelda-99999992.sock", "zelda-99999993.sock",
            "zelda-99999994.sock", "unrelated.sock")]
        regular.write_text("keep")
        link.symlink_to(live)
        for path in (stale, other):
            with socket.socket(socket.AF_UNIX) as sock:
                sock.bind(str(path))
        with socket.socket(socket.AF_UNIX) as sock:
            sock.bind(str(live))
            sock.listen()
            run(tmp / "prune", root)
            assert not stale.exists() and live.is_socket() and other.is_socket()
            assert link.is_symlink() and regular.read_text() == "keep"
            with socket.socket(socket.AF_UNIX) as client:
                client.settimeout(2)
                client.connect(str(live))
    print("PASS stale socket removed, live socket, link, file and unrelated socket retained", flush=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=ROOT / ".zelda-build") as d:
        work = Path(d)
        oot = checkout("oot") / "games/oot"
        run("clang", "-std=c11", "-Wall", "-Wextra", "-Werror", "-fsyntax-only",
            "-DGAME_OOT=1", "-DGAME_NS2=1", "-Ithird_party/d2r_gfx/gfx/nvn/include",
            "runtime/game_patches_ns2.c", "runtime/loader.c", cwd=oot)
        paths(work)
        json_error(work, TOTK / "component")
        json_error(work, checkout("totk") / "games/totk/companion")
        sockets(work, oot / "runtime")
        for base in (TOTK, ROOT / "荒野之息/荒野之息助手"):
            http(work, base / "src/HTTP.swift")
