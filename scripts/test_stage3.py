"""T-10 with the production command parser, virtual frame clock and mock scalar storage."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import zelda as z

src = z.ROOT / "王国之泪/助手源码"
harness = r'''
#include "position-reader.c"
#include <assert.h>
static float energy=1250;
static uint64_t gi(void *p,int32_t *v,uint32_t h){*v=12;return 1;}
static uint64_t gf(void *p,float *v,uint32_t h){*v=h==0x6eecea3a?energy:2000;return 1;}
static void sf(void *p,float v,uint32_t h){assert(h==0x6eecea3a);energy=v;}
static void send_request(const char *line,double now,int valid){
 FILE *f=fopen(wish_command,"w");assert(f);fputs(line,f);fclose(f);
 printf("{\"live\":%d",valid);wish_json(stdout,now,valid);puts("}");
 assert(!pthread_mutex_trylock(&wish_lock));pthread_mutex_unlock(&wish_lock);
}
static void resume_frame(double now){
 wish.last_frame=now;weather.ready=1;scalar.valid=scalar_read(NULL,gi,gf);
}
int main(void){
 strcpy(wish_command,"command");
 resume_frame(1);
 send_request("1 weather 10 1",1,1);assert(weather.pending==1);
 send_request("",3.1,1);assert(!weather.pending&&wish.ack==1&&wish.error[0]);
 resume_frame(4);
 send_request("2 lock 2 1",4,1);assert(scalar.pending==2);
 send_request("",6.6,1);assert(!scalar.pending&&wish.ack==2&&!scalar.locked[2]);
 resume_frame(7);
 send_request("3 set_float 0x6eecea3a 2001",7,1);assert(!scalar.pending&&wish.error[0]);
 send_request("4 set_float 0x6eecea3a 0",7,1);assert(scalar.pending==4);
 assert(!scalar_step(NULL,gi,gf,NULL,sf,7)&&energy==0);
 assert(scalar_step(NULL,gi,gf,NULL,sf,7.1)==1);scalar.pending=0;
 send_request("5 lock 2 1",7.2,1);assert(scalar.pending==5);
 assert(scalar_step(NULL,gi,gf,NULL,sf,7.2)==1&&scalar.locked[2]);scalar.pending=0;
 energy=900;scalar_step(NULL,gi,gf,NULL,sf,7.3);assert(energy==0);
 weather.locked=1;weather.requested=7;
 send_request("6 weather 0 0",7.4,1);assert(weather.pending==6);
 send_request("",7.5,0);assert(!weather.pending&&!weather.locked&&!scalar.locked[2]&&wish.ack==6);
 resume_frame(8);
 send_request("7 set_float 0x6eecea3a 2000",8,1);assert(scalar.pending==7);
 wish_clear_player();assert(!scalar.pending&&wish.ack==7);
 resume_frame(9);
 send_request("8 weather 11 0",9,1);assert(!weather.pending&&wish.error[0]);
 send_request("9 weather 99 0",9,1);assert(weather.pending==9);
 return 0;
}
'''
reset_test = r'''
const assert=require("node:assert/strict");
const state={baseline:{life:12,max_life:16,stamina:1000,max_stamina:2000,pid:1}};
function updateResetButtons(){} function resetIdle(){} function toast(){} async function poll(){}
let resetting=false;
(async()=>{
 for(const [kind,r] of Object.entries(RESET)){
  const [max,cur]=r.fields;
  for(const fail of [0,1,2,3]){
   const original={[max]:kind==="hearts"?24:3000,[cur]:kind==="hearts"?20:2100};
   const stats={...original},locks=[1,0,1,0];let n=0;
   global.fetch=async()=>({json:()=>({status:"live",pid:1,stats:{...stats},locks:[...locks]})});
   global.api=async(url,{field,on,value})=>{
    if(url==="/api/lock")locks[r.lock[field]]=Number(on);else stats[field]=value;
    if(++n===fail)throw Error("lost reply");
   };
   await resetStats({dataset:{reset:kind},classList:{contains:()=>true}});
   assert.equal(locks[r.lock[cur]],Number(fail!==0));
   for(const f of r.fields)assert.equal(stats[f],(fail?original:state.baseline)[f]);
   assert(!resetting);
  }
 }
 console.log("PASS reset 8/8");
})();
'''
with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    env = {k:v for k,v in os.environ.items() if not k.startswith(("HC_", "TOTK_"))}
    (work / "test.c").write_text(harness)
    subprocess.run(["clang", "-std=c11", "-I", src / "component", "test.c", "-o", "test"], cwd=work, check=True)
    result = subprocess.check_output(["./test"], cwd=work, env=env, timeout=10)
    rows = [json.loads(line) for line in result.splitlines()]
    assert "stamina" in rows[0]["scalar_fields"] and rows[1]["ack"] == 1 and rows[3]["ack"] == 2
    assert rows[-4]["requested_weather"] == 99 and not rows[-4]["weather_locked"]
    print("PASS T-10", len(rows), "JSON snapshots", flush=True)
    js = (src / "web/app.js").read_text()
    program = js[js.index("const RESET="):js.index("function resetIdle")] + js[js.index("async function resetStats"):js.index("async function api(url,data)")]
    subprocess.run(["node", "-e", program + reset_test], check=True, timeout=10)
    z.validate_cheats(z.ROOT / z.DEFAULT_CHEATS)
    print("PASS validate_cheats")
