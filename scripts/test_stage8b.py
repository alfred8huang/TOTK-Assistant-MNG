"""Read-only tk2 image audit and isolated position/launcher tests, macOS arm64."""
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess as sp
import sys
import tempfile

import zelda as z

NATIVE = r'''
#include <assert.h>
#include <stdlib.h>
#include <stdio.h>
#include "position_ns2.h"
static void put(void *where,unsigned offset,void *p){memcpy((char*)where+offset,&p,sizeof p);}
int main(int argc,char **argv){
 assert(argc==3);
 FILE *f=fopen(argv[1],"rb");assert(f);
 unsigned char *base=malloc(NS2_MAIN_SIZE);assert(base);
 assert(fread(base,1,NS2_MAIN_SIZE,f)==NS2_MAIN_SIZE);fclose(f);
 assert(ns2_image_matches(base,NS2_MAIN_SIZE,argv[2]));
 assert(!ns2_image_matches(base,NS2_MAIN_SIZE,"other"));
 assert(!ns2_image_matches(base,NS2_MAIN_SIZE-1,argv[2]));
 base[NS2_SCENE_GET]^=1;
 assert(!ns2_image_matches(base,NS2_MAIN_SIZE,argv[2]));
 for(size_t i=0;i<sizeof(ns2_cheat_sites)/sizeof(NS2CheatSite);i++){
   NS2CheatSite s=ns2_cheat_sites[i];
   assert(s.rva<0x2c9c000 && !(s.rva%4));
   assert(!memcmp(base+s.rva,&s.original,4));
 }
 unsigned char module[0x560]={0},scene[96]={0},table[112]={0},resident[48]={0};
 unsigned char links[224]={0},data[72]={0},actor[0x300]={0};
 put(base,0x3c28300,module);put(module,0x2b0,scene);scene[0x50]=14;
 put(scene,0x58,table);put(table,0x68,resident);resident[32]=2;put(resident,40,links);
 put(links,120,data);put(data,64,actor);put(actor,0x218,"Player");
 float pos[]={123,1501,-490},rot[]={1,0,0,0,1,0,0,0,-1};
 memcpy(actor+0x2b4,pos,sizeof pos);memcpy(actor+0x2c0,rot,sizeof rot);
 NS2Position result;
 assert(ns2_position_read((uintptr_t)base,&result));
 assert(!memcmp(pos,result.xyz,sizeof pos) && result.heading==0);
 resident[32]=65;assert(!ns2_position_read((uintptr_t)base,&result));resident[32]=2;
 put(actor,0x218,"Enemy");assert(!ns2_position_read((uintptr_t)base,&result));put(actor,0x218,"Player");
 pos[0]=NAN;memcpy(actor+0x2b4,pos,sizeof pos);assert(!ns2_position_read((uintptr_t)base,&result));
 put(module,0x2b0,NULL);assert(!ns2_position_read((uintptr_t)base,&result));free(base);
 puts("PASS image digest, signatures, original words, reader and invalid scene");
}
'''

ROUTES = r'''
precondition(Paths.testRoot != nil)
try FileManager.default.createDirectory(at:HostControls.dir,withIntermediateDirectories:true)
func state(_ height:Double, age:Double=0) throws -> [String:Any] {
    let record:NSDictionary=["time":Date().timeIntervalSince1970-age,"pid":getpid(),"status":"live",
                             "x":123.0,"y":height,"z":-490.0,"heading":90.0]
    precondition(record.write(to:HostControls.dir.appendingPathComponent("position.plist"),atomically:true))
    let req=HTTPRequest(method:"GET",path:"/api/state",headers:["host":"127.0.0.1:8773"],remote:"127.0.0.1")
    let response=NS2Assistant.route(req)
    return try JSONSerialization.jsonObject(with:response.body) as! [String:Any]
}
for (height,layer) in [(1200.0,"sky"),(0.0,"surface"),(-350.0,"depths")] {
    let s=try state(height)
    precondition(s["status"] as? String == "live" && s["layer"] as? String == layer)
    let caps=s["capabilities"] as! [String:Bool]
    precondition(caps.filter{$0.value}.keys.sorted() == ["fpslock","position"])
}
let stale=try state(0,age:5), invalid=try state(9999)
precondition(stale["status"] as? String == "offline" && invalid["status"] as? String == "no_player")
for path in ["/api/cheat","/api/weather","/api/wish","/api/lock","/api/stat"] {
    let req=HTTPRequest(method:"POST",path:path,headers:["host":"127.0.0.1:8773","origin":"http://127.0.0.1:8773"],
                        body:Data("{}".utf8),remote:"127.0.0.1")
    precondition(NS2Assistant.route(req).status==501)
}
print("PASS map layers, stale data and disabled writes")
'''


def catalogue(data):
    z.validate_cheats(z.TK2_CATALOG)
    names = re.findall(r'^\[(.+)\]$', (z.ROOT/z.DEFAULT_CHEATS).read_text(), re.M)
    assert len(names) == 28
    text = z.TK2_CATALOG.read_text()
    assert re.findall(r'^\[(.+)\]$', text, re.M) == names[:18]+names[19:]
    expected = [(int(g),int(p,16),int(w,16)) for g,p,w in re.findall(
        r'\{(\d+),0x(\w+),0x(\w+)\}', (z.TK2_COMPONENT/'version_ns2.h').read_text())]
    branches = {0x1a6c4c:0x2c9bf00,0x2c9bf10:0x1a6c50,0x214fa34:0x214f9f8,
                0x1dca4:0x2c9bf20,0x54f608:0x2c9bf40,0x2c9bf48:0x54f60c,
                0x54f1a4:0x2c9bf60,0x2c9bf68:0x54f1a8}
    assert not any(data[0x2c9b400:0x2c9c000])
    actual = []
    for row in text.splitlines():
        if row.startswith('['):
            group = names.index(row[1:-1])+1
        if row.startswith('040A0000 '):
            p,w = (int(x,16) for x in row.split()[1:])
            actual.append((group,p,struct.unpack_from('<I',data,p)[0]))
            if w >> 26 in (5,37):
                assert p+(((w&0x3ffffff)^0x2000000)-0x2000000)*4 == branches.pop(p)
    assert actual == expected and not branches
    print("PASS 27 groups, 1 withheld,",len(actual),"writes, 8 branches")



def map_follow(web):
    app = (web/"app.js").read_text()
    poll = app[app.index("async function poll("):app.index("window.setCompanionVisible=")]
    script = r"""
const assert=require('node:assert/strict');
const state={follow:true,layer:'surface',cheats:[]}, layerNames={}, noop=()=>{};
const $=()=>({querySelector:()=>({})}), captureBaseline=noop, fixCheat=noop, schedulePoll=noop;
const shrineInterior=()=>null,layerOfY=y=>y < -300?'depths':y>1000?'sky':'surface';
const setLayer=layer=>{state.layer=layer}, map={setView:noop};
let removed=false,first=true,pollBusy=false,record;
const L={divIcon:noop,marker:()=>({addTo(){return this},getElement:()=>null,remove(){removed=true}})};
const fetch=async()=>({ok:true,json:async()=>record});
""" + poll + r"""
(async()=>{
 for(const [y,layer] of [[1500,'sky'],[300,'surface'],[-600,'depths']]){
  record={status:'live',platform:'tk2',x:450,y,z:350,heading:0,layer};
  await poll(true);
  assert.equal(state.layer,layer);
  assert(state.marker);
 }
 record={status:'offline',platform:'tk2'};
 await poll(true);
 assert(removed && !state.marker && !state.lastPosition);
 console.log("PASS tk2 map follow and stale marker removal");
})().catch(e=>{console.error(e);process.exit(1)});
"""
    sp.run(["node","-"],input=script,text=True,check=True)


def run(tmp):
    for action in ("patch-check","build-runtime"):
        result=sp.check_output([sys.executable,"-B",z.ROOT/"scripts/zelda.py",action,"totk_ns2"],text=True)
    runtime=Path(json.loads(result[result.rfind("\n{")+1:])["runtime"])
    nm=sp.check_output(["nm",runtime],text=True)
    for name in ("TK2GoldRibbon layout","_tk2_position_base","tk2_start_tracking"):
        assert name in nm
    image=Path(sys.argv[1]) if len(sys.argv)>1 else z.installed("totk_ns2")/z.RES/"totk/rewritten/tk2/main.patched.bin"
    data=image.read_bytes()
    digest=hashlib.sha256(data).hexdigest()
    assert digest=="af463aa007fe31714ae201a2b9df25e1eb48ef23215530a24d23db0e2a5b5019"
    # Cross-check the vtable slot used in the health constructor, stamina
    # calculator name, and the two game-data reads for life and rupees.
    assert struct.unpack_from("<Q",data,0x3aaaac8)[0]+16==0x37d2038
    assert struct.unpack_from("<Q",data,0x37d1ff0+16)[0]==0x1d54724
    assert data[0x2cd6a0a:].startswith("スタミナ計算機".encode())
    for caller in (0x92cd08,0x92cd20,0x687520):
        w=struct.unpack_from("<I",data,caller)[0]
        assert w>>26==37 and caller+(((w&0x3ffffff)^0x2000000)-0x2000000)*4==0x5bed90
    catalogue(data)
    (tmp/"reader.c").write_text(NATIVE)
    sp.check_call(["clang","-Wall","-Werror","-I",z.TK2_COMPONENT,tmp/"reader.c","-o",tmp/"reader"])
    sp.check_call([tmp/"reader",image,digest])
    _,files,web=z.helper_inputs("totk_ns2")
    map_follow(web)
    (tmp/"main.swift").write_text(files[-1].read_text().split("let app = NSApplication.shared")[0]+ROUTES)
    (tmp/"wish-test-root.txt").write_text(str(tmp))
    launcher=tmp/"TOTK2Launcher"
    sp.check_call(["swiftc","-module-cache-path",tmp/"modules","-swift-version","5","-D","TOTK_NS2",
                   *files[:-1],tmp/"main.swift","-o",launcher])
    env=dict(os.environ,TOTK_WEB_DIR=str(web))
    sp.check_call([launcher,"--check-assistant"],env=env)
    sp.check_call([launcher],env=env)


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp))
