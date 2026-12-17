/* TOTK 1.4.3 Player components, verified by owner, vtable and field hashes.
   GameData mirrors are refreshed by the player each frame; edit the owning
   objects on that same game thread, as well as the mirrors. */
typedef struct { uintptr_t base,manager,life,max_life,stamina; } PlayerScalars;
static int player_scalars_resolve(uintptr_t b,uintptr_t actor,uintptr_t manager,PlayerScalars *out){
 uintptr_t table=ptr(actor+0x228),health=ptr(table+0x2f8),energy=ptr(table+0x3a8);
 if(!table||!health||!energy||ptr(health+0x18)!=actor||ptr(energy+0x18)!=actor)return 0;
 uintptr_t life=ptr(health+0x1830),max=ptr(health+0x1838),stamina=energy+0x1390;
 uint32_t lh=0,mh=0,sh=0,smh=0;
 if(!life||!max||ptr(life)!=b+0x368e850||ptr(max)!=b+0x368e850||ptr(stamina)!=b+0x368e808)return 0;
 if(!rd(life+12,&lh,4)||!rd(max+12,&mh,4)||!rd(stamina+0x64,&sh,4)||!rd(stamina+0x68,&smh,4)
    ||lh!=0x31ab5580||mh!=0xfbe01da1||sh!=0x6eecea3a||smh!=0xf9212c74)return 0;
 *out=(PlayerScalars){b,manager,life,max,stamina};return 1;
}
static uint64_t player_scalar_get_int(void *ctx,int32_t *v,uint32_t h){
 PlayerScalars *p=ctx;
 if(h==0x31ab5580||h==0xfbe01da1)return rd((h==0x31ab5580?p->life:p->max_life)+8,v,4);
 return ((ScalarGetInt)(p->base+0x61fdd0))((void*)p->manager,v,h);
}
static uint64_t player_scalar_get_float(void *ctx,float *v,uint32_t h){
 PlayerScalars *p=ctx;if(h==0x6eecea3a)return rd(p->stamina+0x74,v,4);
 return ((ScalarGetFloat)(p->base+0x5b92cc))((void*)p->manager,v,h);
}
static void player_scalar_set_int(void *ctx,int32_t v,uint32_t h){
 PlayerScalars *p=ctx;
 if(h==0x31ab5580||h==0xfbe01da1){
  uintptr_t at=(h==0x31ab5580?p->life:p->max_life)+8;
  if(mach_vm_write(mach_task_self(),at,(vm_offset_t)&v,4)!=KERN_SUCCESS)return;
  if(h==0xfbe01da1){int32_t life=0;if(rd(p->life+8,&life,4)&&life>v){
   if(mach_vm_write(mach_task_self(),p->life+8,(vm_offset_t)&v,4)!=KERN_SUCCESS)return;
   ((ScalarSetInt)(p->base+0x16ee70))((void*)p->manager,v,0x31ab5580);
  }}
 }
 ((ScalarSetInt)(p->base+0x16ee70))((void*)p->manager,v,h);
}
static void player_scalar_set_float(void *ctx,float v,uint32_t h){
 PlayerScalars *p=ctx;
 if(h==0x6eecea3a && mach_vm_write(mach_task_self(),p->stamina+0x74,(vm_offset_t)&v,4)!=KERN_SUCCESS)return;
 ((ScalarSetFloat)(p->base+0x31d824))((void*)p->manager,v,h);
}
