"""NS1 console tests. No game process, profile, or external volume needed."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zelda as z

source = z.ROOT / "王国之泪/助手源码"
env = {k: v for k, v in os.environ.items() if not k.startswith(("HC_", "TOTK_"))}
def run(*args, **kw):
    return subprocess.run(args, env=env, check=True, text=True, timeout=90, **kw)

c = r'''
#include "position-reader.c"
#include <assert.h>
static int fps, interp=1;
#define MFX_OFF 0
static void dm_gfx_set_flag(const char *k,int v){assert(!strcmp(k,"mfx_interp"));interp=v;}
static void nvn_fps_lock_set(int n){fps=n;}
static int nvn_fps_lock(void){return fps;}
RUNTIME_SETTER
static void startup(void){
RUNTIME_ENV
}
static int maximum=32;
static uint64_t gi(void *p,int32_t *v,uint32_t h){*v=h==0xfbe01da1?maximum:12;return 1;}
static uint64_t gf(void *p,float *v,uint32_t h){*v=1500;return 1;}
static void si(void *p,int v,uint32_t h){assert(h==0xfbe01da1);maximum=v;}
static int yes(void){return 1;}
static int two(void){return 2;}
static int off(int i){return 0;}
static int flags(int i){return i==0?2:0;}
static const char *name(int i){return i?"月球跳（按住 X）":"无限电池";}
static const char *empty(int i){return "";}
static void request(const char *line){
 FILE *f=fopen("cmd","w");assert(f);fputs(line,f);fclose(f);
 printf("{\"sample\":true");wish_json(stdout,2,1);puts("}");
}
int main(void){
 strcpy(wish_command,"cmd");wish.last_frame=2;
 fps_lock_set_fn=runtime_companion_fps_lock_set;fps_lock_get_fn=nvn_fps_lock;
 setenv("TOTK_FPS_LOCK","30x",1);startup();assert(!fps&&interp);
 setenv("TOTK_FPS_LOCK","40",1);startup();assert(fps==40&&!interp);
 assert(!scalar_allowed(0xfbe01da1,159,0));
 assert(scalar_allowed(0xfbe01da1,160,0));
 assert(!scalar_allowed(0xfbe01da1,164,0));
 assert(!scalar_allowed(0x6eecea3a,-1,1));
 assert(!scalar_allowed(0xffffffff,1,0));
 request("1 fps_lock 60");assert(fps==60&&!wish.error[0]);
 request("2 fps_lock 45");assert(fps==60&&wish.error[0]);
 setenv("TOTK_MFX","1",1);interp=1;startup();request("3 fps_lock 30");
 assert(fps==60&&interp&&wish.error[0]);unsetenv("TOTK_MFX");
 request("4 fps_lock 0");assert(!fps&&interp);
 scalar.valid=scalar_read(NULL,gi,gf);
 request("5 lock 1 1");assert(scalar.pending==5);
 assert(scalar_step(NULL,gi,gf,si,NULL,2)==1);scalar.pending=0;
 maximum=40;scalar_step(NULL,gi,gf,si,NULL,2);assert(maximum==32);
 request("6 lock 4 1");assert(!scalar.pending&&wish.error[0]);
 request("7 arrows 999");assert(!scalar.pending&&wish.error[0]);
 request("8 repair 0 0");assert(wish.error[0]);
 request("9 stocks 1");assert(wish.error[0]);
 native_cheat_count=two;native_cheat_state=flags;native_cheat_name=name;native_cheat_problem=empty;
 request("10 durability 0 2");assert(wish.error[0]);
 companion_experimental=1;companion_stamina_ready=yes;companion_stamina_get=yes;companion_cheat_get=off;
 request("11 cheat 29 1");assert(wish.error[0]);
 request("12 cheat 106 1");assert(wish.error[0]);
}
'''
swift = r'''
import Foundation
struct UserError: Error {let message:String;init(_ m:String){message=m}}
struct Response {static func json(_ d:[String:Any])->Response {Response()}}
class Config {
 static let shared=Config()
 var data=[String:Any]()
 func get(_ k:String)->Any? {data[k]}
 func set(_ k:String,_ v:Any){data[k]=v}
}
class Game {
 static let shared=Game()
 var state:[String:Any]=["status":"live","pid":123,"scene":1,"lock_fields":["max_life"],"capabilities":["weather":true]]
 var calls=[String]()
 func readState()->[String:Any]{state}
 func command(_ k:String,_ a:[CustomStringConvertible])throws->[String:Any]{
  calls.append(k+" "+a.map{$0.description}.joined(separator:" "));return [:]
 }
}
func route(_ a:[String:Any])throws->Response {
PARAMETERS
CHEAT
}
let g=Game.shared, r=Restore.shared
g.state["cheats"]=[["index":2,"name":"same"],["index":4,"name":"same"],["index":6,"name":"fixed","mode":"startup"]]
for invalid:[String:Any] in [["index":2],["index":2,"on":NSNumber(value:1)],["index":2,"on":"false"],["index":6,"on":true]]{
 precondition((try? route(invalid)) == nil)
}
precondition(g.calls.isEmpty)
_ = try route(["index":4,"on":true])
precondition(g.calls==["cheat 4 1"])
g.calls=[]
r.rememberLock("max_life",on:true);r.rememberWeather(7,locked:true)
precondition(!r.shouldApply(g.state,now:1))
precondition(r.shouldApply(g.state,now:5))
precondition(r.apply(g.state))
precondition(g.calls==["cheat 4 1","lock 1 1","weather 7 1"])
precondition(!r.shouldApply(["status":"no_player"],now:6))
precondition(!r.shouldApply(g.state,now:7))
precondition(r.shouldApply(g.state,now:11))
g.calls=[]
Config.shared.set("restore",["cheats":["same":true,"fixed":true]])
precondition(r.apply(g.state)&&g.calls.isEmpty)
g.state["scene"]=2
precondition(!r.shouldApply(g.state,now:12))
precondition(r.shouldApply(g.state,now:16))
print("PASS Swift strict boolean, startup, identity, reload and scene")
'''
with tempfile.TemporaryDirectory() as directory:
    tmp = Path(directory)
    tree = Path(json.loads(run(sys.executable, "-B", z.ROOT / "scripts/zelda.py", "patch-check", "totk",
                               capture_output=True).stdout)["source"])
    header = (tree / "games/totk/runtime/settings_game.h").read_text()
    setter = header[header.index("int runtime_companion_fps_lock_set("):header.index("static void settings_restore_begin(")]
    startup = header[header.index(' const char *limit=getenv("TOTK_FPS_LOCK")'):header.index(' if(!getenv("TOTK_TAA")&&settings_read_int')]
    (tmp / "test.c").write_text(c.replace("RUNTIME_SETTER", setter).replace("RUNTIME_ENV", startup))
    for folder in (source / "component", tree / "games/totk/companion"):
        run("clang", "-std=c11", "-I", folder, "test.c", "-o", "test", cwd=tmp)
        rows = [json.loads(line) for line in run("./test", cwd=tmp, capture_output=True).stdout.splitlines()]
        assert len(rows) == 12 and rows[5]["locks"] == [0,1,0,0,0]
        assert rows[5]["capabilities"]["scalars"] and not rows[5]["capabilities"]["arrows"]
        assert "arrows" not in rows[5]["scalar_fields"] and "max_life" in rows[5]["lock_fields"]
        assert rows[9]["cheats"][0]["mode"] == "restart" and rows[9]["capabilities"]["cheats"]
        entries = rows[-1]["cheats"]
        assert len({e["name"] for e in entries}) == len(entries)
        assert len({e["index"] for e in entries}) == len(entries)
        assert entries[-1]["index"] == 501 and not {29,106}.intersection(e["index"] for e in entries)
        print("PASS", folder.name, "FPS, MetalFX, locks, capabilities, native and experimental catalogues", flush=True)
    server = (source / "src/Server.swift").read_text()
    params = server[server.index("        func int(_ k:"):server.index("        switch p {",server.index("        func int(_ k:"))]
    case = server.split('case "/api/cheat":')[1].split("        default:")[0]
    restore = (source / "src/Restore.swift").read_text().replace("private func apply(", "func apply(")
    (tmp / "main.swift").write_text(restore + swift.replace("PARAMETERS",params).replace("CHEAT",case))
    run("swiftc","-module-cache-path",tmp / "cache","main.swift","-o","check",cwd=tmp)
    run("./check",cwd=tmp)
    cheats=z.ROOT / z.DEFAULT_CHEATS
    z.validate_cheats(cheats)
    assert not any(title in cheats.read_text() for title in ("武器快速蓄力","物品数量 999"))
    print("PASS validate_cheats", cheats.read_text().count("["))
