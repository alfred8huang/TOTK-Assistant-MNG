/* TOTK 1.4.3 position and guarded game-thread control adapter.
 * Actor layout follows MacNativeGames world_survey.c / game_version.h. */
#include <dlfcn.h>
#include <mach-o/dyld.h>
#include <mach/mach.h>
#include <mach/mach_vm.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <sys/time.h>
#include <unistd.h>
#include <limits.h>
static char output[PATH_MAX];
static int rd(uintptr_t a,void *out,size_t n){mach_vm_size_t got=0;return a&&a<UINTPTR_MAX-n&&mach_vm_read_overwrite(mach_task_self(),a,n,(uintptr_t)out,&got)==KERN_SUCCESS&&got==n;}
static uintptr_t ptr(uintptr_t a){uintptr_t p=0;return rd(a,&p,8)?p:0;}
// The current runtime keeps three module records at this image offset. Its
// exported lookup calls strcmp on uninitialized records during startup.
static uintptr_t safe_module(uintptr_t image) {
 /* 0x253000: earlier host build; 0x2e8008: host build with runtime_module_base at 0x17a4. */
 static const uintptr_t tables[2]={0x253000,0x2e8008};
 for (unsigned t=0;t<2;t++) for (unsigned i=0;i<3;i++) {
  uintptr_t entry=image+tables[t]+(uintptr_t)i*0xc0, name=ptr(entry); char n[5];
  if (name && rd(name,n,sizeof n) && !memcmp(n,"main",5)) return ptr(entry+0xa8);
 }
 return 0;
}
static uintptr_t player(uintptr_t base){
 uintptr_t module=ptr(base+0x3add238),scene=module?ptr(module+0x1e8):0;int count=0;
 if(!scene||!rd(scene+0x50,&count,4)||count<14||count>256)return 0;
 uintptr_t components=ptr(scene+0x58),resident=components?ptr(components+13*8):0;
 if(!resident||!rd(resident+0x20,&count,4)||count<1||count>64)return 0;
 uintptr_t links=ptr(resident+0x28);if(!links)return 0;
 for(int i=0;i<count;i++){uintptr_t data=ptr(links+(uintptr_t)i*0x70+8),actor=data?ptr(data+0x40):0,name=actor?ptr(actor+0x218):0;char s[7];if(name&&rd(name,s,7)&&!memcmp(s,"Player",7))return actor;}
 return 0;
}
static int (*companion_stamina_ready)(void);
static int (*companion_stamina_get)(void);
static int (*companion_stamina_set)(int);
static int (*companion_cheat_get)(int);
static int (*companion_cheat_set)(int,int);
static uintptr_t (*companion_main_base)(void);
static int companion_experimental;
#include "wish.h"
static void *loop(void *arg){
 (void)arg;
 void *lookup=dlsym(RTLD_DEFAULT,"runtime_module_base"); Dl_info owner={0};
 if(!lookup || !dladdr(lookup,&owner) || !owner.dli_fbase) return NULL;
 uintptr_t image=(uintptr_t)owner.dli_fbase;
 companion_main_base = (uintptr_t (*)(void))dlsym(RTLD_DEFAULT,"runtime_companion_main_base");
 companion_stamina_ready = (int (*)(void))dlsym(RTLD_DEFAULT,"runtime_companion_stamina_ready");
 companion_stamina_get = (int (*)(void))dlsym(RTLD_DEFAULT,"runtime_companion_stamina_get");
 companion_stamina_set = (int (*)(int))dlsym(RTLD_DEFAULT,"runtime_companion_stamina_set");
 companion_cheat_get = (int (*)(int))dlsym(RTLD_DEFAULT,"runtime_companion_cheat_get");
 companion_cheat_set = (int (*)(int,int))dlsym(RTLD_DEFAULT,"runtime_companion_cheat_set");
 companion_experimental = companion_main_base && companion_stamina_ready && companion_stamina_get && companion_stamina_set && companion_cheat_get && companion_cheat_set;
 uintptr_t lookup_off=(uintptr_t)lookup-image;
 if(!companion_experimental && lookup_off!=0x182c && lookup_off!=0x17a4){
  FILE *f=fopen(output,"w"); if(f){fprintf(f,"{\"status\":\"waiting\",\"time\":0,\"pid\":%d,\"message\":\"游戏程序版本不匹配(接口位置 0x%lx)\"}\n",getpid(),(unsigned long)lookup_off);fclose(f);} return NULL;
 }
 // Refuse other host builds: the record offset is specific to this binary.
 const unsigned char expected[]={0xf4,0x4f,0xbe,0xa9,0xfd,0x7b,0x01,0xa9,0xfd,0x43,0x00,0x91,0xf3,0x03,0x00,0xaa,0x94,0x12,0x00,0xd0,0x94,0x02,0x00,0x91};
 unsigned char actual[sizeof expected];
 const unsigned char expected_b[]={0xf6,0x57,0xbd,0xa9,0xf4,0x4f,0x01,0xa9,0xfd,0x7b,0x02,0xa9,0xfd,0x83,0x00,0x91};
 int match=lookup_off==0x182c ? (rd(image+0x182c,actual,sizeof actual)&&!memcmp(actual,expected,sizeof actual))
                               : (rd(image+0x17a4,actual,sizeof expected_b)&&!memcmp(actual,expected_b,sizeof expected_b));
 if(!companion_experimental && !match) {
  FILE *f=fopen(output,"w"); if(f){fprintf(f,"{\"status\":\"waiting\",\"time\":0,\"pid\":%d,\"message\":\"游戏程序版本校验未通过\"}\n",getpid());fclose(f);} return NULL;
 }
 wish_init();
 for(;;){
  struct timeval tv;gettimeofday(&tv,NULL);double now=tv.tv_sec+tv.tv_usec/1e6;
  uintptr_t base=companion_experimental?companion_main_base():safe_module(image),actor=base?player(base):0;float pos[3]={0},rot[9]={0};double heading=0;
  int valid=actor&&rd(actor+0x2b4,pos,sizeof pos)&&isfinite(pos[0])&&isfinite(pos[1])&&isfinite(pos[2])&&fabsf(pos[0])<=6000&&fabsf(pos[2])<=6000&&pos[1]>=-5000&&pos[1]<=5000;
  if(valid && rd(actor+0x2c0,rot,sizeof rot) && isfinite(rot[2]) && isfinite(rot[8]) && fabsf(rot[2])<=1.1f && fabsf(rot[8])<=1.1f && hypot(rot[2],rot[8])>0.1) heading=atan2(rot[2],-rot[8])*180.0/3.141592653589793;
  wish_install(image,base);
  char tmp[PATH_MAX+40];snprintf(tmp,sizeof tmp,"%s.%d.tmp",output,getpid());FILE *f=fopen(tmp,"w");
  if(f){
   if(valid)fprintf(f,"{\"status\":\"live\",\"time\":%.3f,\"pid\":%d,\"x\":%.4f,\"y\":%.4f,\"z\":%.4f,\"version\":\"1.4.3\",\"heading\":%.3f",now,getpid(),pos[0],pos[1],pos[2],heading);
   else fprintf(f,"{\"status\":\"no_player\",\"time\":%.3f,\"pid\":%d,\"version\":\"1.4.3\"",now,getpid());
   wish_json(f,now,valid);fprintf(f,"}\n");fclose(f);rename(tmp,output);
  }
  usleep(100000);
 }
 return NULL;
}
#ifdef HC_EMBEDDED_COMPANION
/* Older assistants can inject their own copy; do not start a second worker. */
__attribute__((used)) const char runtime_embedded_companion_marker[]="HC_EMBEDDED_COMPANION_V1";
__attribute__((used)) const char runtime_embedded_companion_launch_contract[]="HC_EMBEDDED_COMPANION_V2";
static int externally_injected_companion(void){
 const char *list=getenv("DYLD_INSERT_LIBRARIES");
 if(!list)return 0;
 while(*list){
  const char *end=strchr(list,':');size_t len=end?(size_t)(end-list):strlen(list);
  const char *name=list;for(size_t i=0;i<len;i++)if(list[i]=='/')name=list+i+1;
  if((size_t)(list+len-name)==strlen("position-reader.dylib") && !strncmp(name,"position-reader.dylib",strlen("position-reader.dylib")))return 1;
  if(!end)break;list=end+1;
 }
 return 0;
}
#endif
__attribute__((constructor)) static void start(void){
#ifdef HC_EMBEDDED_COMPANION
 if(externally_injected_companion())return;
#endif
 const char *p=getenv("TOTK_LIVE_MAP_STATE");if(!p||!*p||strlen(p)>=sizeof output)return;
#ifndef HC_EMBEDDED_COMPANION
 const char *name=getprogname();
 if(!name || (strcmp(name,"totk-native") && strcmp(name,"TOTK")))return;
#endif
 /* Experimental veneers replace the native catalogue. Require explicit opt-in. */
 const char *required=getenv("HC_WISH_TEST_PROFILE");
 if(required&&*required){
  const char *actual=getenv("TOTK_PROFILE_DIR");char want[PATH_MAX],have[PATH_MAX];
  if(!actual||!realpath(required,want)||!realpath(actual,have)||strcmp(want,have)){
   FILE *f=fopen(p,"w");if(f){fprintf(f,"{\"status\":\"waiting\",\"pid\":%d,\"time\":%.3f,\"message\":\"测试存档路径校验失败，已停止启动\"}\n",getpid(),wish_now());fclose(f);}
   _exit(78);
  }
  char logpath[PATH_MAX+24];snprintf(logpath,sizeof logpath,"%s.game.log",p);
  FILE *lf=fopen(logpath,"a");if(lf){dup2(fileno(lf),STDERR_FILENO);fclose(lf);}
  fprintf(stderr,"[wish-test] process %d using isolated profile %s\n",getpid(),have);
 }
 snprintf(output,sizeof output,"%s",p);pthread_t t;if(!pthread_create(&t,NULL,loop,NULL))pthread_detach(t);
#ifdef HC_STARTUP_TEST
 // Test build only: block entry into the game; exit after the read-only worker runs.
 usleep(600000); _exit(0);
#endif
}
