/* Scalar controls run only on the verified game-frame thread. */
#ifndef HC_SCALAR_CONTROLS_H
#define HC_SCALAR_CONTROLS_H
#include <math.h>
#include <stdint.h>
typedef uint64_t (*ScalarGetInt)(void *,int32_t *,uint32_t);
typedef void (*ScalarSetInt)(void *,int32_t,uint32_t);
typedef uint64_t (*ScalarGetFloat)(void *,float *,uint32_t);
typedef void (*ScalarSetFloat)(void *,float,uint32_t);
static struct {
 uint64_t pending; uint32_t hash; double value,started;
 int phase,valid,operation,lock_index,lock_on,locked[4];
 double lock_value[4];
 int32_t life,max_life,rupees; float stamina,max_stamina;
} scalar;
static const uint32_t scalar_lock_hash[4]={0x31ab5580,0xfbe01da1,0x6eecea3a,0xa77921d7};
static double scalar_value(uint32_t h){
 switch(h){case 0x31ab5580:return scalar.life;case 0xfbe01da1:return scalar.max_life;
 case 0xa77921d7:return scalar.rupees;case 0x6eecea3a:return scalar.stamina;case 0xf9212c74:return scalar.max_stamina;default:return NAN;}
}
static int scalar_allowed(uint32_t h,double v,int floating){
 if(!isfinite(v))return 0;
 if(floating)return (h==0xf9212c74&&v>=1000&&v<=3000)||(h==0x6eecea3a&&v>=0&&v<=scalar.max_stamina);
 if(floor(v)!=v)return 0;
 return (h==0x31ab5580&&v>=1&&v<=scalar.max_life)||(h==0xfbe01da1&&v>=4&&v<=160&&((int)v%4)==0)||(h==0xa77921d7&&v>=0&&v<=999999);
}
static int scalar_read(void *sm,ScalarGetInt gi,ScalarGetFloat gf){
 return (gi(sm,&scalar.life,0x31ab5580)&1)&&(gi(sm,&scalar.max_life,0xfbe01da1)&1)
 &&(gi(sm,&scalar.rupees,0xa77921d7)&1)&&(gf(sm,&scalar.stamina,0x6eecea3a)&1)
 &&(gf(sm,&scalar.max_stamina,0xf9212c74)&1)
 &&scalar.life>=0&&scalar.max_life>=4&&scalar.max_life<=160
 &&isfinite(scalar.stamina)&&isfinite(scalar.max_stamina)&&scalar.max_stamina>=1000&&scalar.max_stamina<=3000;
}
static void scalar_write(void *sm,ScalarSetInt si,ScalarSetFloat sf,uint32_t hash,double v){
 if(hash==0x6eecea3a||hash==0xf9212c74)sf(sm,(float)v,hash);else si(sm,(int32_t)v,hash);
}
/* Returns 1 after confirmed readback, -1 on failure, 0 while waiting. */
static int scalar_step(void *sm,ScalarGetInt gi,ScalarGetFloat gf,ScalarSetInt si,ScalarSetFloat sf,double now){
 scalar.valid=scalar_read(sm,gi,gf);
 if(!scalar.valid)return scalar.pending?-1:0;
 int result=0;
 if(scalar.pending){
  if(now-scalar.started>2.5)return -1;
  if(scalar.operation==1){
   int i=scalar.lock_index;
   /* Capture on the game thread, never from a stale UI sample. */
   scalar.lock_value[i]=scalar_value(scalar_lock_hash[i]);
   if(scalar.lock_on&&i==0&&scalar.life<=0)return -1;
   scalar.locked[i]=scalar.lock_on;result=1;
  }else if(!scalar.phase){
   if(!scalar_allowed(scalar.hash,scalar.value,scalar.hash==0x6eecea3a||scalar.hash==0xf9212c74))return -1;
   scalar_write(sm,si,sf,scalar.hash,scalar.value);scalar.phase=1;
  }else if(fabs(scalar_value(scalar.hash)-scalar.value)<0.01){
   for(int i=0;i<4;i++)if(scalar_lock_hash[i]==scalar.hash&&scalar.locked[i])scalar.lock_value[i]=scalar.value;
   result=1;
  }else scalar_write(sm,si,sf,scalar.hash,scalar.value);
 }
 for(int i=0;i<4;i++)if(scalar.locked[i]){
  if(scalar.pending&&scalar.operation==0&&scalar.hash==scalar_lock_hash[i]&&!result)continue;
  double value=scalar.lock_value[i];
  if(i==0)value=fmin(value,scalar.max_life);
  if(i==2)value=fmin(value,scalar.max_stamina);
  if(fabs(scalar_value(scalar_lock_hash[i])-value)>0.01)scalar_write(sm,si,sf,scalar_lock_hash[i],value);
 }
 scalar.valid=scalar_read(sm,gi,gf);
 return result;
}
#endif
