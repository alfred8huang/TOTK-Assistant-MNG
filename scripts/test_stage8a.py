"""NS2 host integration, using temporary assistant storage and a stub graphics backend."""
import json
import os
from pathlib import Path
import plistlib
import struct
import subprocess as sp
import sys
import tempfile
import time

import ns2_progress as save
import zelda as z

ROUTES = r'''
let lan = URL(string:HostControls.addresses().first!)!
var cookie = ""
func call(_ path:String, _ body:String = "", remote:Bool = false, origin:Bool = true) -> HTTPResponse {
    let host = remote ? lan.host!+":8773" : "127.0.0.1:8773"
    let headers = ["host":host, "origin":origin ? "http://"+host : "null","cookie":cookie]
    return NS2Assistant.route(HTTPRequest(method:body.isEmpty ? "GET":"POST",path:path,headers:headers,
        body:Data(body.utf8),remote:remote ? lan.host!:"127.0.0.1"))
}
precondition(Paths.testRoot != nil)
let share = "/api/lan-share", fps = "/api/fps-lock"
let on = #"{"enabled":true}"#
precondition(call("/",remote:true).status == 403)
precondition(call(share,on,origin:false).status == 403)
precondition(call(share,#"{"enabled":1}"#).status == 400)
precondition(call(share,on).status == 200)
// Unauthenticated remote clients are blocked across all companion APIs.
for path in ["/app.js","/api/state","/api/progress","/api/cheat","/api/wish"] {
    precondition(call(path,remote:true).status == 401)
}
precondition(call("/api/stat",#"{"field":"rupees","value":100}"#,remote:true).status == 401)
let login = call("/api/login",#"{"code":"\#(HostControls.password)"}"#,remote:true)
precondition(login.status == 200)
cookie = login.headers.first{$0.0=="Set-Cookie"}!.1
// Authenticated remote (iPad/iPhone) gets full NS1-parity companion GET access.
for path in ["/","/assets/temple-map.js","/map-guides.js","/assets/guides.json","/assets/wish-catalog.json","/api/state","/api/progress","/api/journal","/api/wish","/api/cheat","/api/guides/test"] {
    precondition(call(path,remote:true).status == 200)
}
// Mac-only host/admin/settings/save/launcher routes stay strictly 403 on remote.
for path in [share,"/api/settings","/api/graphics","/api/access/rotate","/api/qr","/api/offline","/api/save/info","/api/save/write","/api/launch","/api/game","/launcher","/launcher.html","/editor/index.html"] {
    precondition(call(path,remote:true).status == 403)
    precondition(call(path,on,remote:true).status == 403)
}
// Remote POST requires matching Origin.
precondition(call("/api/fpslock",#"{"fps":"30"}"#,remote:true,origin:false).status == 403)
precondition(call("/api/fpslock",#"{"fps":"30"}"#,remote:true,origin:true).status == 200)
precondition(HostControls.configured() == "30")
// Remote notes save & export work with matching Origin.
precondition(call("/api/guides/test",#"{"note":"hi","name":"测试点"}"#,remote:true).status == 200)
precondition(call("/api/guides/test/export",remote:true).status == 200)
let wishMeta = try JSONSerialization.jsonObject(with: call("/api/wish",remote:true).body) as! [String:Any]
precondition(wishMeta["available"] as? Bool == true && (wishMeta["count"] as? Int ?? 0) > 1000 && wishMeta["catalog"] as? String == "711d3940712dfa62")
// Offline console commands fail cleanly with 409 (both local and authenticated remote), never 403/501.
for isRemote in [false, true] {
    precondition(call("/api/stat",#"{"field":"rupees","value":100}"#,remote:isRemote).status == 409)
    precondition(call("/api/weather",#"{"weather":0,"locked":false}"#,remote:isRemote).status == 409)
    precondition(call("/api/wish",#"{"index":0}"#,remote:isRemote).status == 409)
}
// Simulated live console.json lights up capabilities & stats on BOTH local Mac and authenticated iPad.
try FileManager.default.createDirectory(at:HostControls.dir,withIntermediateDirectories:true)
let mockConsole: [String:Any] = [
    "pid": getpid(), "time": Date().timeIntervalSince1970, "live": true, "scene": 1, "ack": 0, "command_error": "",
    "capabilities": ["scalars": true, "weather": true, "spawn": true],
    "requested_weather": 99, "weather_locked": false,
    "scalar_fields": ["life","max_life","rupees","stamina","max_stamina"],
    "lock_fields": ["life","max_life","stamina","rupees"],
    "locks": [0,0,0,0,0],
    "stats": ["life": 12, "max_life": 12, "rupees": 500, "stamina": 1000.0, "max_stamina": 1000.0],
    "spawn": ["catalog": "711d3940712dfa62", "serial": 0, "accepted": false, "created": false, "index": -1, "position": [0,0,0]],
]
try JSONSerialization.data(withJSONObject: mockConsole).write(to: NS2Console.statusFile, options: .atomic)
for isRemote in [false, true] {
    let liveState = try JSONSerialization.jsonObject(with: call("/api/state",remote:isRemote).body) as! [String:Any]
    let liveCaps = liveState["capabilities"] as! [String:Bool]
    precondition(liveCaps["position"] == true && liveCaps["fpslock"] == true && liveCaps["scalars"] == true && liveCaps["weather"] == true && liveCaps["spawn"] == true && liveCaps["wish"] == true && liveCaps["arrows"] == false && liveCaps["durability"] == false)
    precondition(liveState["stats"] != nil && liveState["spawn"] != nil)
}
// Verify enrichCheats emits both NS2 (id/enabled/available) and NS1 web/app.js (index/on/mode) keys.
let enriched = HostControls.enrichCheats([["id": 3, "name": "无限生命", "available": true, "enabled": true, "error": ""]])
precondition(enriched.count == 1 && enriched[0]["id"] as? Int == 3 && enriched[0]["index"] as? Int == 3 && enriched[0]["on"] as? Bool == true && enriched[0]["mode"] as? String == "live")
try? FileManager.default.removeItem(at: NS2Console.statusFile)
precondition(call("/assets/../launcher.js",remote:true).status == 404)
let cache = Offline.shared.root.appendingPathComponent("tiles/surface/0")
try FileManager.default.createDirectory(at:cache,withIntermediateDirectories:true)
try Data([1,2,3]).write(to:cache.appendingPathComponent("0_0.jpg"))
precondition(call("/tiles/surface/0/0_0.jpg",remote:true).body == Data([1,2,3]))
precondition(call("/tiles/sky/0/1_0.jpg",remote:true).status == 404)
let mappedReq = HTTPRequest(method:"GET",path:"/api/state",headers:["host":lan.host!+":8773","cookie":cookie],remote:"::ffff:"+lan.host!)
precondition(NS2Assistant.route(mappedReq).status == 200)
precondition(call(share,#"{"enabled":false}"#).status == 200)
precondition(call("/",remote:true).status == 403)
precondition(call(fps,#"{"fps":30}"#,origin:false).status == 403)
for value in ["true","false","50","-1"] {
    precondition(call(fps,"{\"fps\":\(value)}").status == 400)
}
for value in ["auto","0","30","40","60"] {
    precondition(call(fps,"{\"fps\":\"\(value)\"}").status == 200)
    precondition(HostControls.configured() == value)
}
let prog = try JSONSerialization.jsonObject(with: call("/api/progress").body) as! [String:Any]
precondition(prog["available"] != nil)
print("PASS LAN routes, origin, persistence")
if CommandLine.arguments.contains("--http") {
    let server = HTTPServer(port:8773,handler:NS2Assistant.route)
    try server.start { state in
        precondition(state == "ready")
        URLSession.shared.dataTask(with:URL(string:"http://127.0.0.1:8773/api/state")!) { data,response,error in
            guard (response as? HTTPURLResponse)?.statusCode == 200, let data,
                  String(decoding:data,as:UTF8.self).contains("fpslock") else { exit(1) }
            print("PASS loopback HTTP")
            exit(0)
        }.resume()
    }
    RunLoop.main.run(until:Date().addingTimeInterval(5))
    exit(1)
}
'''

MOCK = '''
#import <Foundation/Foundation.h>
static int current=30;
static int nvn_fps_lock(void){return current;}
static void nvn_fps_lock_set(int n){current=n;}
#define MFX_OFF 0
static int interpolation=2;
static int mfx_requested(void){return interpolation;}
#define dm_gfx_set_flag(a,b) (interpolation=(b))
%s
int main(void){ @autoreleasepool {
%s
if(current!=atoi(getenv("EXPECTED")))return 1;
[[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:2.0]];
return interpolation==2 ? 0 : 1;
}}
'''


def check_save():
    assert save.murmur("foo") == 0xf6a5c420
    data = bytearray(84)
    struct.pack_into("<I", data, 0, 0x01020304)
    struct.pack_into("<8I3f", data, 40, min(save.shrines), save.murmur("Clear"),
                     min(save.towers), 1, 0xc884818d, 72, 0xa3db7114, 0, 1, 2, 3)
    assert save.probe(data)["xyz"] == (1, 2, 3)
    assert all(save.probe(data[:i]) is None for i in range(len(data)))
    for offset in [0, 40, 48, 60, 64]:
        corrupt = data.copy()
        struct.pack_into("<I", corrupt, offset, 0xffffffff)
        assert save.probe(corrupt) is None
    print("PASS structural probe")


def check_host(tmp):
    def cli(*args):
        return sp.check_output([sys.executable, "-B", z.ROOT/"scripts/zelda.py", *args], text=True)
    for game in z.PROFILES:
        cli("patch-check", game)
        print("PASS patch-check",game)
    result = cli("build-runtime","totk_ns2")
    binary = Path(json.loads(result[result.rfind('\n{')+1:])["runtime"])
    symbols = sp.check_output(["nm",binary],text=True)
    libs = sp.check_output(["otool","-L",binary],text=True)
    asm = sp.check_output(["otool","-tvV",binary],text=True)
    for lib in ["CoreBluetooth","IOKit","IOBluetooth"]:
        assert lib+".framework" in libs
    assert "enableSwitch2:" in symbols and "_runtime_companion_fps_lock_set" in symbols
    for sym in ["_nvn_fps_lock","_nvn_fps_lock_set","_runtime_gamepad_switch2_start","_dm_switch2_start"]:
        assert sym in symbols and any("\t"+op+"\t"+sym+"\n" in asm for op in ["bl","b"]), sym
    source, files, web = z.helper_inputs("totk_ns2")
    main = tmp/"main.swift"
    launcher = tmp/"TOTK2Launcher"
    main.write_text(files[-1].read_text().split("let app = NSApplication.shared")[0]+ROUTES)
    (tmp/"wish-test-root.txt").write_text(str(tmp))
    sp.check_call(["swiftc","-module-cache-path",tmp/"cache","-D","TOTK_NS2","-swift-version","5",
                   *files[:-1],main,"-o",launcher])
    env = dict(os.environ,TOTK_WEB_DIR=str(web))
    sp.check_call([launcher,"--check-assistant"],env=env)
    sp.check_call([launcher,*sys.argv[1:]],env=env)
    folder = tmp/"assistant-support/runtime/frame"
    request = folder/"request.plist"
    assert plistlib.loads(request.read_bytes())["value"] == "60"
    runtime = next((z.ROOT/".zelda-build/sources/totk_ns2").glob("*-"+binary.parents[1].name+"/games/totk/runtime"))
    settings = (runtime/"settings_game.h").read_text()
    setter = settings[settings.index("int runtime_companion_fps_lock_set"):settings.index("static void settings_restore_begin(void) {")]
    startup = settings[settings.index(" int automaticLock="):].split('#include "ns2_frame_bridge.inc"')[0]
    (tmp/"mock.m").write_text(MOCK % (setter,startup+(runtime/"ns2_frame_bridge.inc").read_text()))
    sp.check_call(["clang","-fobjc-arc","-framework","Foundation",tmp/"mock.m","-o",tmp/"mock"])
    env = dict(z.build_environment(tmp),TOTK2_FRAME_DIR=str(folder),TOTK_FPS_LOCK="40",EXPECTED="40")
    status = folder/"status.plist"
    with sp.Popen([tmp/"mock"],env=env) as proc:
        for value, expected in [("60",60),("auto",30)]:
            if value == "auto":
                request.write_bytes(plistlib.dumps(dict(value=value,token="new")))
            for _ in range(30):
                time.sleep(.05)
                if status.exists() and plistlib.loads(status.read_bytes())["current"] == expected:
                    break
            else:
                raise AssertionError(value)
        assert proc.wait() == 0
    sp.check_call([tmp/"mock"],env=dict(env,TOTK_MFX="1",EXPECTED="30"))
    assert plistlib.loads(status.read_bytes())["mfx"]
    print("PASS startup, live bridge, auto, MFX")


if __name__ == "__main__":
    check_save()
    with tempfile.TemporaryDirectory() as work:
        check_host(Path(work))
