"""Exercise the shipped JS predicates and OoT read response with mock GameData."""
from pathlib import Path
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
web = root / "王国之泪/助手源码/web"
oot = root / "时之笛/OoTHelper/src/web/livecheat-ui.js"
for path in [oot, *(web / name for name in ("app.js", "extras.js", "map-guides.js", "assets/cheats.js"))]:
    subprocess.run(["node", "--check", path], check=True)


def lines(name, *prefixes):
    return "\n".join(line for line in (web / name).read_text().splitlines()
                     if line.strip().startswith(prefixes))


for name, group, block in [('app.js', 'cheatGroup', 'multBlock(b,[a,b])'),
                           ('assets/cheats.js', 'groupOf', 'multBlock(b)')]:
    source = lines(name, 'const GROUPS=', 'const CHEAT_GROUPS=', 'const isMult=', 'const groupOf=',
                   'function cheatGroup(', 'function multBlock(', 'const multBlock=')
    source += '\n' + lines('app.js', 'function layerOfY(')
    source += '\n' + lines('map-guides.js', 'function sgLayerFor(')
    source += '\n' + lines('extras.js', 'const LN=')
    subprocess.run(['node', '-e', source + f"""
const assert=require('node:assert/strict'), group={group};
const a={{name:'伤害倍率 2 倍（与 4 倍二选一）',index:1,on:true}},
      b={{name:'12. 伤害倍率 4 倍',index:2,on:false}}, current={{cheats:[a,b]}};
assert.equal(group('无限精力'),'生命与体力');
for(const n of [a.name,b.name,'伤害2倍']) assert.equal(group(n),'战斗');
assert(!isMult('伤害倍率 8 倍'));
assert({block}); a.on=false; assert.equal({block},'');
for(const fn of [layerOfY,LN,sgLayerFor])
 assert.deepEqual([-301,-300,1000,1001].map(y=>fn(y)),['depths','surface','surface','sky']);
assert.equal(sgLayerFor(null,'sky'),'sky');
"""], check=True)

patch = (root / "时之笛/补丁/2-锁心.patch").read_text()
body = patch[patch.index('+            uintptr_t site ='):patch.index('+        } else if (strncmp(action, "\\"pos')]
body = '\n'.join(line[1:] for line in body.splitlines())
c = r'''
#include <stdio.h>
#include <stdint.h>
#include <stdatomic.h>
static _Atomic uintptr_t oot_heart_site=10;
static _Atomic int oot_hearts_locked=1;
enum {OOT_HEART_SITE=5,OOT_VR_GAMEDATA_SLOT=2,OOT_GD_MAGIC,OOT_GD_MAX_MAGIC,OOT_GD_RUPEES};
static int mode, calls;
static uintptr_t oot_live_pointer(uintptr_t x){return x+1+(mode==3 && ++calls>2);}
static int oot_live_read;
static int oot_gd_int(int f,uintptr_t m,int key,int32_t *out){
 *out=key==OOT_GD_MAGIC?20:key==OOT_GD_MAX_MAGIC?(mode==2?10:40):123;
 return m==9 && mode!=1;
}
int main(void){
 for(mode=0;mode<4;mode++){
 char response[2048];
''' + body + '''
 puts(response);
 }
}
'''
import json
with tempfile.TemporaryDirectory() as tmp:
    binary = Path(tmp) / 'read'
    subprocess.run(['xcrun', 'clang', '-std=c11', '-x', 'c', '-', '-o', binary], input=c, text=True, check=True)
    rows = [json.loads(line) for line in subprocess.check_output([binary], text=True).splitlines()]
    assert [r['values'] for r in rows] == [{'magic':20,'rupees':123},{},{},{}]
    assert all(r['locked'] and not r['magicLockSupported'] and not r['writeSupported'] for r in rows)
print('PASS: map layers, both cheat menus, OoT read and three invalid snapshots')
