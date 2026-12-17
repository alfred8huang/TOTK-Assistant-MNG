/* Catalog-backed wish adapter. No commands run on the file-reader thread.
 * Entry/layout were checked against this user's patched 1.4.3 executable.
 * Structural research: aquacluck/totk-lotuskit, commit 59dcfcc (GPL-2.0).
 * This implementation is distributed under GPL-2.0-or-later. */
#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>
#include <inttypes.h>
#include "version143.h"
#include "catalog.h"
typedef struct {
 float position[3],rotation[9],scale[3]; uint32_t pad;
 const char *label; unsigned char options[16];
 void *blackboard,*reserved,*parent,*dependent,*creator,*rtti,*heap;
 unsigned char flags,padding[7];
} WishCreateArg;
_Static_assert(sizeof(WishCreateArg)==0x98,"CreateArg size");
_Static_assert(offsetof(WishCreateArg,blackboard)==0x58,"blackboard offset");
_Static_assert(offsetof(WishCreateArg,flags)==0x90,"transform flags offset");
typedef struct {
 uint32_t type,pad;
 char *key;int32_t capacity;char text[128];uint32_t pad2;
 unsigned char value[48];
} WishBBParam;
typedef struct {
 int32_t capacity,pad;WishBBParam *data;int32_t count,pad2;
 WishBBParam params[32];
} WishBlackboard;
_Static_assert(sizeof(WishBBParam)==0xc8,"blackboard param size");
_Static_assert(offsetof(WishBBParam,value)==0x98,"blackboard value offset");
_Static_assert(sizeof(WishBlackboard)==0x1918,"blackboard init size");
static const char *wish_spawn_actor(int i){return wish_catalog[i].chest?"TBox_Field_Iron":wish_catalog[i].actor;}
static void wish_chest_params(WishBlackboard *bb,const char *item){
 memset(bb,0,sizeof *bb);bb->capacity=32;bb->data=bb->params;bb->count=1;
 WishBBParam *p=bb->params;p->type=1;p->key=p->text;p->capacity=128;
 snprintf(p->text,sizeof p->text,"Drop__DropActor");memcpy(p->value,&item,sizeof item);
}
typedef bool (*WishCreateFn)(void *,const char **,const WishCreateArg *,void *,int,void *,void *,void *,bool,int *,uintptr_t *);
#ifndef WISH_CREATE_CALL
#define WISH_CREATE_CALL(b, ...) (((WishCreateFn)((b)+WISH_CREATE_OFFSET))(__VA_ARGS__))
#endif
/* 1.4.3 scalar bridge: executes on the identified game thread. */
#include "scalar_controls.h"
static int (*native_cheat_count)(void),(*native_cheat_state)(int),(*native_cheat_set)(int,int);
static const char *(*native_cheat_name)(int),*(*native_cheat_problem)(int);
static void json_string(FILE *f,const char *s){fputc('"',f);for(const unsigned char *p=(const unsigned char *)(s?s:"");*p;p++){if(*p=='"'||*p=='\\')fputc('\\',f);if(*p>=0x20)fputc(*p,f);}fputc('"',f);}
static struct { uint64_t pending; int requested,locked,desired,desired_lock,ready; double queued,last; } weather={.requested=99};
static pthread_mutex_t wish_lock=PTHREAD_MUTEX_INITIALIZER;
static char wish_command[PATH_MAX];
static _Atomic uintptr_t wish_base;
static _Atomic int wish_hooked;
static _Atomic uint64_t wish_frames;
static _Atomic uint64_t wish_waits;
static _Atomic int wish_code_ok;
static int (*wish_original_wait)(void *,uint64_t);
static int (*wish_thread_handle)(void);
static _Thread_local int wish_busy;
static struct {
 uint64_t seen,ack,serial,pending,scene;
 int index,pending_index,accepted,created,ready,creating;
 double queued_at,last_attempt,started,last_frame;
 uintptr_t preactor,settings,player;
 float position[3];
 char error[160];
} wish={.index=-1};
static double wish_now(void){struct timeval t;gettimeofday(&t,NULL);return t.tv_sec+t.tv_usec/1e6;}
static int wish_xyz(const float p[3]){return isfinite(p[0])&&isfinite(p[1])&&isfinite(p[2])&&fabsf(p[0])<=6000&&fabsf(p[2])<=6000&&fabsf(p[1])<=5000;}
static int wish_prefix(uintptr_t a,const unsigned char *expected,size_t n){unsigned char buf[128];return n<=sizeof buf&&rd(a,buf,n)&&!memcmp(buf,expected,n);}
static int wish_version(uintptr_t b){return b&&wish_prefix(b+WISH_CREATE_OFFSET,wish_create_bytes,sizeof wish_create_bytes)&&wish_prefix(b+WISH_FRAME_OFFSET,wish_frame_bytes,sizeof wish_frame_bytes);}
static void wish_error(const char *s){snprintf(wish.error,sizeof wish.error,"%s",s);}
/* Resolve only the exact observed caller of nvnSyncWait. The HLE bridge saves
 * the guest FP/LR on its host stack, so bounded safe reads can recognize it. */
static int wish_frame_chain(uintptr_t fp,uintptr_t b){
 for(unsigned i=0;i<12&&fp;i++){
  uintptr_t pair[2];if((fp&7)||!rd(fp,pair,sizeof pair))return 0;
  if(pair[1]==b+0x2db970)return 1;
  if(pair[0]==fp)return 0;fp=pair[0];
 }
 return 0;
}
static void wish_clear_player(void){
 if(weather.pending){wish.ack=weather.pending;wish_error("已离开场景，天气请求已取消");}
 weather.pending=0;weather.ready=weather.locked=0;weather.requested=99;
 if(scalar.pending){wish.ack=scalar.pending;scalar.pending=0;wish_error("林克已离开当前场景，数值操作已取消");}
 memset(scalar.locked,0,sizeof scalar.locked);scalar.valid=0;
 if(wish.pending){wish.ack=wish.pending;wish.pending=0;wish_error("林克已离开当前场景，本次许愿已取消");}
 wish.ready=0;wish.index=-1;wish.accepted=wish.created=0;wish.preactor=wish.settings=wish.player=0;
}
static int wish_target(uintptr_t a,WishCreateArg *arg){
 memset(arg,0,sizeof *arg);float r[9];
 if(!rd(a+0x2b4,arg->position,12)||!wish_xyz(arg->position)||!rd(a+0x2c0,r,sizeof r))return 0;
 float length=hypotf(r[2],r[8]);if(!isfinite(length)||length<0.5f||length>1.5f)return 0;
 arg->position[0]+=2.5f*r[2]/length;arg->position[1]+=1.2f;arg->position[2]+=2.5f*r[8]/length;
 arg->rotation[0]=arg->rotation[4]=arg->rotation[8]=1;arg->scale[0]=arg->scale[1]=arg->scale[2]=1;
 arg->label="";arg->flags=7;return wish_xyz(arg->position);
}
#include "player_scalars.h"
static void wish_tick(uintptr_t b){
 /* Called after the verified frame-end GPU wait, on its registered game thread. */
 if(pthread_mutex_trylock(&wish_lock))return;
 double now=wish_now();wish.last_frame=now;atomic_fetch_add(&wish_frames,1);
 uintptr_t a=player(b);
 if(!a){wish_clear_player();scalar.valid=0;pthread_mutex_unlock(&wish_lock);return;}
 if(wish.player&&wish.player!=a)wish_clear_player();
 uintptr_t sm=ptr(b+0x3ad66b0);
 const unsigned char gi[]={0x22,0x0b,0x00,0x34,0xff,0xc3,0x00,0xd1,0xfd,0x7b,0x01,0xa9};
 const unsigned char si[]={0xff,0x03,0x01,0xd1,0xfd,0x7b,0x01,0xa9,0xf5,0x13,0x00,0xf9};
 const unsigned char gf[]={0xc2,0x07,0x00,0x34,0xff,0xc3,0x00,0xd1,0xfd,0x7b,0x01,0xa9};
 unsigned char actual[12];
 /* Float functions are checked against version-specific prefixes too. */
 static const unsigned char sf[]={0xff,0xc3,0x00,0xd1,0xfd,0x7b,0x01,0xa9,0xf4,0x4f,0x02,0xa9};
 scalar.valid=sm && wish_prefix(b+0x61fdd0,gi,sizeof gi) && wish_prefix(b+0x16ee70,si,sizeof si)
  && rd(b+0x5b92cc,actual,sizeof actual) && !memcmp(actual,gf,sizeof gf) && wish_prefix(b+0x31d824,sf,sizeof sf);
 PlayerScalars controls;
 scalar.valid=scalar.valid&&player_scalars_resolve(b,a,sm,&controls);
 if(scalar.valid){
  int result=scalar_step(&controls,player_scalar_get_int,player_scalar_get_float,
                         player_scalar_set_int,player_scalar_set_float,now);
  if(scalar.pending&&result){wish.ack=scalar.pending;scalar.pending=0;
   if(result<0)wish_error("游戏未确认数值修改或锁定");else wish.error[0]=0;}
 }else if(scalar.pending){wish.ack=scalar.pending;scalar.pending=0;wish_error("数值接口尚未就绪");}
 uintptr_t wm=ptr(b+0x3a83968);uint32_t world_slot=99;
 static const unsigned char weather_set_sig[]={0xfd,0x7b,0xbd,0xa9,0xf6,0x57,0x01,0xa9,0xf4,0x4f,0x02,0xa9,0xfd,0x03,0x00,0x91};
 static const unsigned char weather_reset_sig[]={0xfd,0x7b,0xbd,0xa9,0xf5,0x0b,0x00,0xf9,0xf4,0x4f,0x02,0xa9,0xfd,0x03,0x00,0x91};
 weather.ready=wm && rd(wm+0x2380,&world_slot,4) && world_slot<2 && wish_prefix(b+0x21d0798,weather_set_sig,sizeof weather_set_sig) && wish_prefix(b+0x21d0814,weather_reset_sig,sizeof weather_reset_sig);
 if(weather.pending){
  uint64_t seq=weather.pending;int target=weather.desired,locked=weather.desired_lock;weather.pending=0;
  if(!weather.ready||now-weather.queued>2){wish.ack=seq;wish_error("天气接口未就绪");}
  else{
   if(target==99)((void(*)(void*,uint32_t))(b+0x21d0814))((void*)wm,1);
   else ((void(*)(void*,uint32_t,uint32_t))(b+0x21d0798))((void*)wm,(uint32_t)target,1);
   int32_t result=-2;uint32_t idx=99;rd(wm+0x2380,&idx,4);
   if(idx<2)rd(wm+0x940+(uintptr_t)idx*0xd20+0xcd8,&result,4);
   wish.ack=seq;
   if(result==(target==99?-1:target)){weather.requested=target;weather.locked=locked;weather.last=now;wish.error[0]=0;}
   else wish_error("游戏没有确认天气修改");
  }
 }
 if(weather.ready&&weather.locked&&now-weather.last>=1){((void(*)(void*,uint32_t,uint32_t))(b+0x21d0798))((void*)wm,(uint32_t)weather.requested,1);weather.last=now;}
 if(!wish.player)wish.scene++;
 wish.player=a;
 uintptr_t mgr=ptr(b+0x3ad7450),proc=mgr?ptr(mgr):0,vtable=proc?ptr(proc):0;
 wish.ready=wish_version(b)&&mgr&&vtable>b&&vtable<b+0x4000000;
 if(wish.preactor){
  uintptr_t settings=ptr(wish.preactor+0x18),actor=ptr(wish.preactor+0x20);
  char name[65]={0};float p[3];uintptr_t n=actor?ptr(actor+0x218):0;
  if(settings==wish.settings&&n&&wish.index>=0&&wish.index<WISH_COUNT&&rd(n,name,strlen(wish_spawn_actor(wish.index))+1)&&!strcmp(name,wish_spawn_actor(wish.index))&&rd(actor+0x2b4,p,12)&&wish_xyz(p)&&fabsf(p[0]-wish.position[0])<8&&fabsf(p[2]-wish.position[2])<8&&fabsf(p[1]-wish.position[1])<15){
   wish.created=1;memcpy(wish.position,p,12);wish.preactor=0;
  }else if(settings!=wish.settings||now-wish.started>10){wish.preactor=0;wish_error("未能确认物品生成，请检查游戏画面");}
 }
 if(wish.pending){
  uint64_t seq=wish.pending;int index=wish.pending_index;wish.pending=0;wish.ack=seq;
  if(now-wish.queued_at>2)wish_error("游戏未及时处理许愿，已取消，请重新点击");
  else if(!wish.ready)wish_error("物品创建入口尚未就绪");
  else if(wish.preactor)wish_error("上一个物品仍在生成，请稍候");
  else if(now-wish.last_attempt<1)wish_error("请等待一秒后再许愿");
  else{
   WishCreateArg arg;
   if(!wish_target(a,&arg))wish_error("无法确认林克的位置和朝向");
   else{
    /* NULL blackboard is supported by native callers (e.g. main+0x3384c4).
     * The native request copies its arguments before returning. */
    const char *name=wish_spawn_actor(index);int result=-1;uintptr_t pre=0;
    WishBlackboard bb;
    if(wish_catalog[index].chest){wish_chest_params(&bb,wish_catalog[index].actor);arg.blackboard=&bb;}
    wish.last_attempt=now;wish.serial++;wish.index=index;wish.accepted=wish.created=0;
    wish.error[0]=0;memcpy(wish.position,arg.position,12);
    wish.creating=1;wish.ack=0;
    fprintf(stderr,"[wish-test] create %s seq=%" PRIu64 " pos=%.3f,%.3f,%.3f\n",name,seq,arg.position[0],arg.position[1],arg.position[2]);
    pthread_mutex_unlock(&wish_lock);
    bool ok=WISH_CREATE_CALL(b,(void *)mgr,&name,&arg,NULL,1,NULL,NULL,NULL,false,&result,&pre);
    fprintf(stderr,"[wish-test] create returned accepted=%d result=%d preactor=%s\n",ok,result,pre?"present":"none");
    pthread_mutex_lock(&wish_lock);wish.creating=0;wish.ack=seq;
    if(wish.player!=a)wish_error("场景已改变，无法确认本次许愿");
    else if(ok&&pre){wish.accepted=1;wish.preactor=pre;wish.settings=ptr(pre+0x18);wish.started=now;}
    else wish_error("游戏没有接受物品创建请求");
   }
  }
 }
 pthread_mutex_unlock(&wish_lock);
}
__attribute__((noinline)) static int wish_wait(void *sync,uint64_t timeout){
 atomic_fetch_add(&wish_waits,1);
 uintptr_t b=atomic_load(&wish_base);
 int frame=!wish_busy&&b&&wish_frame_chain((uintptr_t)__builtin_frame_address(0),b);
 int result=wish_original_wait(sync,timeout);
 if(frame&&result>=0&&result<=1&&wish_thread_handle&&wish_thread_handle()){
  wish_busy=1;wish_tick(b);wish_busy=0;
 }
 return result;
}
static void wish_install(uintptr_t image,uintptr_t b){
 atomic_store(&wish_base,b);atomic_store(&wish_code_ok,wish_version(b));if(!b||!atomic_load(&wish_code_ok))return;
 void **(*slot_provider)(void)=dlsym(RTLD_DEFAULT,"runtime_companion_syncwait_slot");
 if(slot_provider){
  void **slot=slot_provider();if(!slot)return;
  void *original=__atomic_load_n(slot,__ATOMIC_ACQUIRE);
  if(original==(void *)wish_wait){atomic_store(&wish_hooked,1);return;}
  if(!original)return;
  wish_original_wait=(int(*)(void *,uint64_t))original;
  wish_thread_handle=dlsym(RTLD_DEFAULT,"runtime_thread_current_handle");
  if(!wish_thread_handle)return;
  if(__atomic_compare_exchange_n(slot,&original,(void *)wish_wait,0,__ATOMIC_RELEASE,__ATOMIC_RELAXED))atomic_store(&wish_hooked,1);
  return;
 }
 void **targets=dlsym(RTLD_DEFAULT,"runtime_hle_targets");if(!targets)return;
 /* Exact host identity was already checked by the stable map adapter. */
 /* Exact fingerprints for the prior and the installed stamina runtime.
  * The injected code shifted SyncWait by 0xb0 bytes. Refuse ambiguous or
  * unknown hosts; never use a guessed address. */
 const unsigned char sig[]={0xff,0x83,0x03,0xd1,0xfa,0x67,0x09,0xa9,0xf8,0x5f,0x0a,0xa9,0xf6,0x57,0x0b,0xa9,0xf4,0x4f,0x0c,0xa9,0xfd,0x7b,0x0d,0xa9,0xfd,0x43,0x03,0x91,0xf4,0x03,0x01,0xaa};
 uintptr_t oldsite=image+0x6b698,newsite=image+0x6b748;
 int oldok=wish_prefix(oldsite,sig,sizeof sig),newok=wish_prefix(newsite,sig,sizeof sig);
 if(oldok==newok)return;
 void *original=(void *)(oldok?oldsite:newsite);
 if(!wish_original_wait){wish_original_wait=(int(*)(void *,uint64_t))original;wish_thread_handle=dlsym(RTLD_DEFAULT,"runtime_thread_current_handle");}
 for(unsigned i=0;i<4096;i++){
  void *p=__atomic_load_n(targets+i,__ATOMIC_ACQUIRE);
  if(p==original&&__atomic_compare_exchange_n(targets+i,&p,(void *)wish_wait,0,__ATOMIC_RELEASE,__ATOMIC_RELAXED))atomic_store(&wish_hooked,1);
 }
 /* NVN's public lookup returns a counting thunk, not h_nvnSyncWait itself.
  * Its live dispatch is nvn_slot[i].fn (16-byte records). Match only the
  * fingerprinted wait handler, retaining all other graphics callbacks. */
 void **slots=dlsym(RTLD_DEFAULT,"nvn_slot");
 if(slots&&(uintptr_t)slots==image+0x3717898){
  for(unsigned i=0;i<523;i++){
   void **slot=slots+i*2+1;void *p=__atomic_load_n(slot,__ATOMIC_ACQUIRE);
   if(p==original&&__atomic_compare_exchange_n(slot,&p,(void *)wish_wait,0,__ATOMIC_RELEASE,__ATOMIC_RELAXED))atomic_store(&wish_hooked,1);
  }
 }
}
static int (*fps_lock_set_fn)(int);static int (*fps_lock_get_fn)(void);
static void wish_read_request(double now,int valid){
 if(!wish_command[0])return;
 FILE *f=fopen(wish_command,"r");if(!f)return;
 char line[256];int got=fgets(line,sizeof line,f)!=NULL;fclose(f);if(!got)return;
 uint64_t seq=0;char command[20]={0},hash[20]={0},extra;int index=-1;
 int fields=sscanf(line,"%" SCNu64 " %19s %d %19s %c",&seq,command,&index,hash,&extra);
 if(fields<1||seq<=wish.seen)return;
 if(weather.pending||scalar.pending){wish.seen=seq;wish.ack=seq;wish_error("正在处理前一次数值修改");return;}
 wish.seen=seq;
 if(wish.creating){wish.ack=seq;wish_error("游戏仍在处理前一次许愿，请勿重复点击");return;}
 if(wish.pending){wish.ack=seq;wish_error("已有许愿等待游戏处理");return;}
 wish.ack=seq;
 if(!strcmp(command,"weather")){
  char *end=NULL;long locked=strtol(hash,&end,10);
  if(fields!=4||!((index>=0&&index<=10)||index==99)||!*hash||*end||(locked!=0&&locked!=1)||(index==99&&locked)){wish_error("天气参数无效");return;}
  if(!valid||!weather.ready||now-wish.last_frame>1){wish_error("天气接口尚未就绪，请读档");return;}
  weather.desired=index;weather.desired_lock=(int)locked;weather.queued=now;weather.pending=seq;wish.ack=0;wish.error[0]=0;return;
 }
 if(!strcmp(command,"fps_lock")){
  if(fields!=3||(index!=0&&index!=30&&index!=40&&index!=60)){wish_error("锁帧参数无效（只支持 0、30、40、60）");return;}
  if(!fps_lock_set_fn||!fps_lock_get_fn){wish_error("游戏端没有提供锁帧接口，请在游戏设置里设置锁帧");return;}
  if(!fps_lock_set_fn(index)){wish_error("当前补帧设置不允许锁帧");return;}
  if(fps_lock_get_fn()!=index){wish_error("游戏没有接受这个锁帧值");return;}
  wish.error[0]=0;return;
 }
 if(!strcmp(command,"arrows")||!strcmp(command,"durability")||!strcmp(command,"repair")||!strcmp(command,"stocks")){
  wish_error("1.4.3 尚无已验证的背包写入接口");return;
 }
 if(!strcmp(command,"lock")){
  char *end=NULL;long on=strtol(hash,&end,10);
  if(fields!=4||(index<0||index>3)||!*hash||*end||(on!=0&&on!=1)){wish_error("此锁定尚不支持或参数无效");return;}
  if(!valid||!scalar.valid||now-wish.last_frame>1){wish_error("数值接口尚未就绪，请读档");return;}
  scalar.pending=seq;scalar.operation=1;scalar.lock_index=index;scalar.lock_on=(int)on;
  scalar.started=now;wish.ack=0;wish.error[0]=0;return;
 }
 if(!strcmp(command,"set_int")||!strcmp(command,"set_float")){
  char hs[32],vs[64],tail; uint64_t ignored; char op[20];
  if(sscanf(line,"%" SCNu64 " %19s %31s %63s %c",&ignored,op,hs,vs,&tail)!=4){wish_error("数值命令参数无效");return;}
  char *he,*ve;unsigned long h=strtoul(hs,&he,0);double v=strtod(vs,&ve);
  int allowed=h<=UINT32_MAX&&scalar_allowed((uint32_t)h,v,!strcmp(command,"set_float"));
  if(he==hs||ve==vs||*he||*ve||!isfinite(v)||!allowed){wish_error("此数值尚不支持或参数无效");return;}
  if(!valid||!scalar.valid||now-wish.last_frame>1){wish_error("数值接口尚未就绪，请读档");return;}
  scalar.pending=seq;scalar.operation=0;scalar.hash=(uint32_t)h;scalar.value=v;scalar.phase=0;scalar.started=now;wish.ack=0;wish.error[0]=0;return;
 }
 int live=companion_experimental && companion_stamina_ready();
 if(!strcmp(command,"cheat") && native_cheat_count && native_cheat_count()>0 && (!live || index>=500)){
  if(live)index-=500;
  char *end=NULL;long on=strtol(hash,&end,10);
  if(fields!=4 || index<0 || index>=native_cheat_count() || !*hash || *end || (on!=0 && on!=1)){wish_error("金手指开关参数无效");return;}
  if(live && strcmp(native_cheat_name(index),"月球跳（按住 X）")){wish_error("实验模式不支持此项");return;}
  int status=native_cheat_set(index,(int)on);int got=native_cheat_state(index);
  if((status&8)||!!(got&1)!=on){const char *why=native_cheat_problem(index);wish_error(why&&*why?why:"游戏没有确认金手指开关");return;}
  wish.error[0]=0;return;
 }
 if(!strcmp(command,"cheat") && companion_experimental){
  char *end=NULL;long on=strtol(hash,&end,10);
  if(fields!=4 || (index!=2 && index!=4 && index!=29 && index!=32 && (index<101 || index>119)) || !*hash || *end || (on!=0 && on!=1)) { wish_error("金手指开关参数无效");return; }
  if(!valid || !companion_stamina_ready()) { wish_error("金手指尚未就绪，请读取存档");return; }
  if((index==29||index==106) && on){wish_error("1.4.3 效果未通过验证，已停用");return;}
  int ok=index==2?companion_stamina_set((int)on):companion_cheat_set(index,(int)on);
  int got=index==2?companion_stamina_get():companion_cheat_get(index);
  if(!ok || got!=on) { wish_error("金手指开关设置失败");return; }
  wish.error[0]=0;return;
 }
 if(fields!=4||strcmp(command,"spawn")){wish_error("此组件尚不支持该命令");return;}
 if(strcmp(hash,WISH_CATALOG)){wish_error("助手物品目录与组件不一致");return;}
 if(index<0||index>=WISH_COUNT){wish_error("物品序号无效");return;}
 if(wish_catalog[index].reason[0]){wish_error(wish_catalog[index].reason);return;}
 if(!wish.ready||now-wish.last_frame>1){wish_error("游戏画面尚未就绪，请读档并返回游戏");return;}
 if(wish.preactor){wish_error("上一个物品仍在生成，请稍候");return;}
 if(now-wish.last_attempt<1){wish_error("请等待一秒后再许愿");return;}
 wish.error[0]=0;wish.pending=seq;wish.pending_index=index;wish.queued_at=now;wish.ack=0;
}
static void wish_init(void){
 native_cheat_count=dlsym(RTLD_DEFAULT,"runtime_cheats_count");native_cheat_state=dlsym(RTLD_DEFAULT,"runtime_cheats_state");native_cheat_set=dlsym(RTLD_DEFAULT,"runtime_cheats_set");native_cheat_name=dlsym(RTLD_DEFAULT,"runtime_cheats_name");native_cheat_problem=dlsym(RTLD_DEFAULT,"runtime_cheats_problem");
 if(!native_cheat_count||!native_cheat_state||!native_cheat_set||!native_cheat_name||!native_cheat_problem)native_cheat_count=NULL;
 fps_lock_set_fn=getenv("TOTK_MFX")?NULL:dlsym(RTLD_DEFAULT,"runtime_companion_fps_lock_set");fps_lock_get_fn=dlsym(RTLD_DEFAULT,"nvn_fps_lock");
 if(!fps_lock_set_fn||!fps_lock_get_fn)fps_lock_set_fn=NULL,fps_lock_get_fn=NULL;
 const char *p=getenv("TOTK_LIVE_MAP_COMMAND");if(p&&*p&&strlen(p)<sizeof wish_command)snprintf(wish_command,sizeof wish_command,"%s",p);
 /* Ignore any command left over from an earlier game process. */
 FILE *f=wish_command[0]?fopen(wish_command,"r"):NULL;
 if(f){uint64_t old=0;if(fscanf(f,"%" SCNu64,&old)==1)wish.seen=old;fclose(f);}
}
static void wish_json(FILE *f,double now,int valid){
 pthread_mutex_lock(&wish_lock);
 if(!valid)wish_clear_player();
 if(weather.pending&&now-weather.queued>2){wish.ack=weather.pending;weather.pending=0;wish_error("游戏帧未响应，天气请求已取消");}
 if(scalar.pending&&now-scalar.started>2.5){wish.ack=scalar.pending;scalar.pending=0;wish_error("游戏帧未响应，请重新核对数值");}
 wish_read_request(now,valid);
 if(wish.pending&&now-wish.queued_at>2){wish.ack=wish.pending;wish.pending=0;wish_error("游戏帧未响应，本次许愿已取消");}
 int live=companion_experimental && companion_stamina_ready();int count=native_cheat_count?native_cheat_count():0;
 int ready=valid&&!wish.creating&&wish.ready&&now-wish.last_frame<=1&&atomic_load(&wish_hooked);
 fprintf(f,",\"capabilities\":{\"position\":%s,\"spawn\":%s,\"weather\":%s,\"scalars\":%s,\"cheats\":%s,\"arrows\":false,\"durability\":false,\"repair\":false,\"stocks\":false},\"scene\":%" PRIu64 ",\"ack\":%" PRIu64 ",\"command_error\":",valid?"true":"false",ready?"true":"false",(ready&&weather.ready)?"true":"false",(valid&&scalar.valid)?"true":"false",(live||count>0)?"true":"false",wish.scene,wish.ack);
 json_string(f,wish.error);
 fprintf(f,",\"spawn\":{\"catalog\":\"%s\",\"serial\":%" PRIu64 ",\"accepted\":%s,\"created\":%s,\"index\":%d,\"position\":[%.4f,%.4f,%.4f]},\"wish_test\":{\"supported_count\":%d,\"frame_count\":%" PRIu64 ",\"wait_count\":%" PRIu64 ",\"code_ok\":%d,\"hooked\":%d,\"creating\":%d}",WISH_CATALOG,wish.serial,wish.accepted?"true":"false",wish.created?"true":"false",wish.index,wish.position[0],wish.position[1],wish.position[2],WISH_SUPPORTED_COUNT,atomic_load(&wish_frames),atomic_load(&wish_waits),atomic_load(&wish_code_ok),atomic_load(&wish_hooked),wish.creating);
 if(fps_lock_get_fn)fprintf(f,",\"fps_lock_supported\":true,\"fps_lock\":%d",fps_lock_get_fn());else fprintf(f,",\"fps_lock_supported\":false");
 fprintf(f,",\"requested_weather\":%d,\"weather_locked\":%s",weather.requested,weather.locked?"true":"false");
 if(valid&&scalar.valid){
  fprintf(f,",\"scalar_fields\":[\"life\",\"max_life\",\"rupees\",\"stamina\",\"max_stamina\"],\"lock_fields\":[\"life\",\"max_life\",\"stamina\",\"rupees\"],\"locks\":[%d,%d,%d,%d,0],\"stats\":{\"life\":%d,\"max_life\":%d,\"rupees\":%d,\"stamina\":%.3f,\"max_stamina\":%.3f}",scalar.locked[0],scalar.locked[1],scalar.locked[2],scalar.locked[3],scalar.life,scalar.max_life,scalar.rupees,scalar.stamina,scalar.max_stamina);
 }

 if(live || count>0){int comma=0;fprintf(f,",\"cheats\":[");
  if(live){int on=companion_stamina_get();fprintf(f,"{\"index\":2,\"name\":\"无限体力\",\"on\":%s,\"note\":\"即时开关，效果待验证\"}",on==1?"true":"false");comma=1;
   const int ids[]={4,29,32,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119};const char *names[]={"无限电池","物品数量 999","无限箭矢","马匹无限冲刺精力","潜行模式","耐高温与耐寒","免疫瘴气影响","伙伴技能无冷却","武器快速蓄力","弓快速蓄力","快速射箭","免费购物","无限左纳乌装置","左纳乌装置无限持续","提高跳跃高度","俯冲加速","装备无限耐久","无限生命","无限料理","料理效果无限时间","伤害倍率 2 倍","伤害倍率 4 倍"};
   for(unsigned i=0;i<sizeof(ids)/sizeof(ids[0]);i++){
    if(ids[i]==29||ids[i]==106)continue;
    fprintf(f,",{\"index\":%d,\"name\":\"%s\",\"on\":%s,\"note\":\"即时开关，效果待验证\"",ids[i],names[i],companion_cheat_get(ids[i])==1?"true":"false");
    fputc('}',f);
   }
  }
  if(count>128)count=128;
  for(int i=0;i<count;i++){
   if(live && strcmp(native_cheat_name(i),"月球跳（按住 X）"))continue;
   int st=native_cheat_state(i);const char *why=native_cheat_problem(i);if(comma)fputc(',',f);comma=1;
   fprintf(f,"{\"index\":%d,\"name\":",i+(live?500:0));json_string(f,native_cheat_name(i));
   fprintf(f,",\"on\":%s,\"problem\":",(st&1)?"true":"false");json_string(f,why);
   if(st&2)fprintf(f,",\"mode\":\"restart\"");
   fprintf(f,",\"note\":");json_string(f,(st&2)?((!!(st&1)==!!(st&4))?"重启游戏时应用":"选择已保存，重启游戏后生效"):"游戏运行中生效，效果待验证");fputc('}',f);
  }fprintf(f,"]");
 }
 pthread_mutex_unlock(&wish_lock);
}
