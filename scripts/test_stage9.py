"""Stage 9A. Real tk2 image and save are inputs only. All writes go to a temporary profile."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import test_stage8a as a
import test_stage8b as b
import zelda as z

ROUTES = r'''
func object(_ r:HTTPResponse) -> [String:Any] {
    precondition(r.status == 200, String(decoding:r.body,as:UTF8.self))
    return try! JSONSerialization.jsonObject(with:r.body) as! [String:Any]
}
let routes = ["settings","graphics","offline/mode","offline/cancel","access/rotate","cheat","save/write","stat","weather","lock","wish"]
for key in routes {
    precondition(call("/api/"+key,"{}",origin:false).status == 403)
    precondition(call("/api/"+key,"{}",remote:true).status == 403)
}
let settings = "/api/settings", gfx = "/api/graphics"
for lang in GameSettings.languages {
    precondition(call(settings,#"{"language":"\#(lang)","fps":"90","fpslock":"40","resolution":"2560x1440"}"#).status == 200)
    let env = HostControls.environment()
    precondition(env["TOTK_LANG"] == lang && env["TOTK_UI_LANG"] == (lang.hasPrefix("zh") ? "zh":"en"))
    precondition(env["TOTK_RENDER_RES"] == "2560x1440" && env["TOTK_UNCAPPED_HZ"] == "90" && env["TOTK_FPS_LOCK"] == "40")
}
precondition(call(settings,#"{"fps":"99","fpslock":"30"}"#).status == 400)
precondition(object(call(settings))["fpslock"] as? String == "40")
precondition(call(gfx,#"{"mode":"metalfx"}"#).status == 200)
precondition(object(call(gfx))["mode"] as? String == "metalfx" && HostControls.environment()["TOTK2_GRAPHICS"] == "metalfx")
precondition(call(gfx,#"{"mode":"unknown"}"#).status == 400)
for (mode,total) in [("full",16383),("lite",4095)] {
    let s = object(call("/api/offline/mode",#"{"mode":"\#(mode)"}"#))
    precondition((s["tiles"] as! [String:Any])["total"] as? Int == total)
}
precondition(call("/api/offline/cancel","{}").status == 200)
precondition(call("/api/offline/mode",#"{"mode":"bad"}"#).status == 400)
precondition(HostControls.tail("100.64.0.1") && !HostControls.tail("100.128.0.1"))
precondition(call("/api/login",#"{"code":"bad"}"#,remote:true).status == 401)
precondition(call("/api/login","{}",remote:true,origin:false).status == 403)
precondition(call("/app.js",remote:true).status == 200)
let qr = NS2Assistant.route(HTTPRequest(method:"GET",path:"/api/qr",query:["text":lan.absoluteString],headers:["host":"127.0.0.1:8773"],remote:"127.0.0.1"))
precondition(qr.body.starts(with:[137,80,78,71]))
precondition(call("/api/access/rotate","{}").status == 200)
precondition(call("/app.js",remote:true).status == 401)
precondition(call(share,#"{"enabled":false}"#).status == 200)
precondition(call("/",remote:true).status == 403)
let dir = HostControls.dir
for y in [0.0,-0.1503896266222] {
    let pos:NSDictionary = ["time":Date().timeIntervalSince1970,"pid":getpid(),"status":"live","x":3e-11,"y":y,"z":3e-11,"heading":180]
    precondition(pos.write(to:dir.appendingPathComponent("position.plist"),atomically:true))
    let state = object(call("/api/state"))
    precondition(state["status"] as? String == "no_player" && state["x"] == nil)
}
try FileManager.default.removeItem(at:dir.appendingPathComponent("position.plist"))
let rows = (0..<27).map { ["id":$0,"available":$0 != 1] as [String:Any] }
let snapshot:NSDictionary = ["time":Date().timeIntervalSince1970,"pid":getpid(),"session":"s","ack":"","cheats":rows]
precondition(snapshot.write(to:dir.appendingPathComponent("cheats.plist"),atomically:true))
precondition((object(call("/api/state"))["capabilities"] as! [String:Bool])["cheats"] == true)
precondition((object(call("/api/cheat"))["cheats"] as! [Any]).count==27)
for id in ["true","1","27","-1"] {
    precondition(call("/api/cheat",#"{"id":\#(id),"enabled":true}"#).status==400)
}
let cmd = #"{"id":0,"enabled":true}"#
precondition(call("/api/cheat",cmd).status==200 && call("/api/cheat",cmd).status==409)
precondition(NSDictionary(contentsOf:HostControls.toggle)?["session"] as? String == "s")
precondition(call("/editor/zelda-totk/").headers.contains{$0.0=="Content-Security-Policy"})
precondition(call("/editor/zelda-totk/").status==200 && call("/editor/zelda-totk/../index.html").status==404)
precondition(call("/api/save/file",remote:true).status==403)
let f = NS2Save.latest()!
precondition(f.path.hasPrefix(Paths.testRoot!.path+"/profile/"))
precondition(object(call("/api/save/info"))["found"] as? Bool == true)
let file = call("/api/save/file")
cookie = file.headers.first{$0.0=="Set-Cookie"}!.1
var modified = file.body
modified[0] = 0
func save() -> HTTPResponse { call("/api/save/write",#"{"data":"\#(modified.base64EncodedString())"}"#) }
precondition(save().status==400)
modified=file.body
modified[40] ^= 1
precondition(save().status==400)
modified=file.body
modified[44] ^= 1
let fd = open(Paths.gameSupport.appendingPathComponent("game-slot/lock").path,O_RDWR)
precondition(flock(fd,LOCK_EX|LOCK_NB)==0 && save().status==409)
close(fd)
let backup = object(save())["backup"] as! String
let old = try Data(contentsOf:f.deletingLastPathComponent().appendingPathComponent(backup))
let new = try Data(contentsOf:f)
precondition(old==file.body && new==modified)
try old.write(to:f,options:.atomic)
precondition(save().status==409)
try FileManager.default.removeItem(at:f)
try FileManager.default.createSymbolicLink(at:f,withDestinationURL:f.deletingLastPathComponent().appendingPathComponent(backup))
precondition(call("/api/save/file").status==404)
print("PASS stage 9 settings, graphics, offline, auth, state, toggle, save lock, backup and symlink rejection")
'''


def run(tmp):
    runtime = z.checkout("totk_ns2",z.selected())/"games/totk/runtime"
    (tmp/"vm.c").write_text(r'''
#include "cheat_vm.h"
#include "ns2_catalog.h"
#include <assert.h>
#include <stdio.h>
static int count;
static int capture(void *ctx,uint64_t addr,const void *in,unsigned n){
    assert(n==4 && !(addr%4) && addr<0x2c9c000);count++;return 1;
}
int main(void){
    Cheat rows[27];char err[256];CheatEnv env={.write=capture};
    assert(cheat_parse(ns2_catalog,rows,27,err,sizeof err)==27);
    for(int i=0;i<27;i++)assert(cheat_run(rows+i,&env,err,sizeof err));
    assert(count==53);puts("PASS upstream VM 27 groups, 53 captured writes");
}
''')
    sp.check_call(["clang","-I",runtime,tmp/"vm.c",runtime/"cheat_vm.c","-o",tmp/"vm"])
    sp.check_call([tmp/"vm"])
    # Compile the same polling body as the game. Substitute only the native tab callbacks.
    source = (runtime/"frontend.m").read_text()
    poll = source[source.index("static void tk2_cheat_poll"):source.index("static void tk2_start_tracking")]
    (tmp/"poll.m").write_text(r'''
#import <Foundation/Foundation.h>
#include <assert.h>
#include <unistd.h>
static int calls, active;
static int tk2_cheat_start(void){return 26;}
static int runtime_cheats_set(int i,int on){assert(i==29);calls++;return active=on;}
static int runtime_cheats_state(int i){return i==29?active:0;}
static const char *runtime_cheats_name(int i){return "sample";}
static void runtime_cheats_problem(int i,char *p,size_t n){p[0]=0;}
''' + poll + r'''
int main(int argc,char **argv){@autoreleasepool {
 NSString *dir=@(argv[1]);
 NSDictionary *cmd=@{@"session":@"A",@"id":@3,@"token":@"one",@"enabled":@YES};
 assert([cmd writeToFile:[dir stringByAppendingPathComponent:@"toggle.plist"] atomically:YES]);
 tk2_cheat_poll(dir,@"B");assert(!calls);
 tk2_cheat_poll(dir,@"A");tk2_cheat_poll(dir,@"A");assert(calls==1);
 NSDictionary *s=[NSDictionary dictionaryWithContentsOfFile:[dir stringByAppendingPathComponent:@"cheats.plist"]];
 assert([s[@"ack"] isEqual:@"one"] && [s[@"cheats"][3][@"enabled"] boolValue]);
 puts("PASS session isolation, main queue callback index and exactly-once ack");
}}
''')
    sp.check_call(["clang","-fobjc-arc","-framework","Foundation",tmp/"poll.m","-o",tmp/"poll"])
    sp.check_call([tmp/"poll",tmp])
    _, files, web = z.helper_inputs("totk_ns2")
    main = files[-1].read_text()
    assert all(x in main for x in ["NSStatusBar.system.statusItem", "isReleasedWhenClosed = false",
                                    "Closed(_ sender: NSApplication) -> Bool { false }", "peer.forceCancel()",
                                    "config.environment = HostControls.environment()"])
    harness = a.ROUTES.split('for path in ["/","/assets')[0]
    (tmp/"main.swift").write_text(main.split("let app = NSApplication.shared")[0]+harness+ROUTES)
    (tmp/"wish-test-root.txt").write_text(str(tmp))
    root = Path.home()/"Library/Application Support/MacNativeGames/TOTK2/profile/save"
    samples = [p for p in root.glob("*/slot_*/progress.sav") if p.resolve()==p and p.stat().st_nlink==1]
    sample = max(samples,key=lambda p:p.stat().st_mtime)
    target = tmp/"profile/save"/("a"*32)/"slot_00/progress.sav"
    target.parent.mkdir(parents=True)
    target.write_bytes(sample.read_bytes())
    (tmp/"game-slot").mkdir()
    (tmp/"game-slot/lock").touch()
    exe = tmp/"TOTK2Launcher"
    sp.check_call(["swiftc","-module-cache-path",tmp/"modules","-swift-version","5","-D","TOTK_NS2",
                   *files[:-1],tmp/"main.swift","-o",exe])
    env = dict(os.environ,TOTK_WEB_DIR=str(web))
    sp.check_call([exe,"--check-assistant"],env=env)
    sp.check_call([exe],env=env)
    image = z.installed("totk_ns2")/z.RES/"totk/rewritten/tk2/main.patched.bin"
    native = b.NATIVE.replace(" resident[32]=65;", """
 float idle[]={3.4e-11f,-0.15039f,3.4e-11f};
 memcpy(actor+NS2_POS,idle,sizeof idle);assert(!ns2_position_read((uintptr_t)base,&result));
 memset(actor+NS2_POS,0,12);assert(!ns2_position_read((uintptr_t)base,&result));
 memcpy(actor+NS2_POS,pos,sizeof pos);
 resident[32]=65;""")
    (tmp/"test.c").write_text(native)
    sp.check_call(["clang","-Wall","-Werror","-I",z.TK2_COMPONENT,tmp/"test.c","-o",tmp/"test"])
    sp.check_call([tmp/"test",image,z.hash_file(image)])


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=z.state_path()) as root:
        run(Path(root).resolve())
