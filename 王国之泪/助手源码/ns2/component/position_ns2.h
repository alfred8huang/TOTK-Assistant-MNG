#pragma once
#include "version_ns2.h"
#include <mach/mach.h>
#include <mach/mach_vm.h>
#include <math.h>

typedef struct { float xyz[3]; double heading; } NS2Position;
static int tk2_read(uintptr_t addr,void *out,size_t size) {
    mach_vm_size_t got=0;
    return addr>=0x10000 && addr<=UINTPTR_MAX-size &&
        mach_vm_read_overwrite(mach_task_self(),addr,size,(uintptr_t)out,&got)==KERN_SUCCESS && got==size;
}
static uintptr_t tk2_ptr(uintptr_t addr) {
    uintptr_t p=0;
    return tk2_read(addr,&p,sizeof p) && p>=0x10000 && p<0x800000000000ULL ? p : 0;
}
static int tk2_count(uintptr_t at,int lo,int hi) {
    int n=0;
    return tk2_read(at,&n,4) && n>=lo && n<=hi ? n : 0;
}
static int ns2_position_read(uintptr_t base,NS2Position *out) {
    if(!base || !out)return 0;
    uintptr_t module=tk2_ptr(base+NS2_SCENE_ROOT);
    uintptr_t scene=tk2_ptr(module+NS2_SCENE);
    if(!scene || !tk2_count(scene+NS2_COUNT,14,256))return 0;
    uintptr_t table=tk2_ptr(scene+NS2_COMPONENTS);
    uintptr_t resident=tk2_ptr(table+NS2_RESIDENT);
    int n=tk2_count(resident+NS2_LINK_COUNT,1,64);
    uintptr_t links=tk2_ptr(resident+NS2_LINKS);
    if(!n || !links)return 0;
    for(int i=0;i<n;i++){
        uintptr_t slot=links+i*NS2_STRIDE+NS2_LINK_DATA;
        uintptr_t data=tk2_ptr(slot), actor=tk2_ptr(data+NS2_ACTOR);
        char name[7];
        if(!actor || !tk2_read(tk2_ptr(actor+NS2_NAME),name,sizeof name) || memcmp(name,"Player",7))continue;
        float p[3],r[9];
        if(!tk2_read(actor+NS2_POS,p,sizeof p) || !tk2_read(actor+NS2_ROT,r,sizeof r))return 0;
        if(!isfinite(p[0])||!isfinite(p[1])||!isfinite(p[2])||
           fabsf(p[0])>6000||fabsf(p[1])>5000||fabsf(p[2])>6000)return 0;
        for(int j=0;j<9;j++)if(!isfinite(r[j])||fabsf(r[j])>1.1f)return 0;
        // Observed before world entry: (3.4e-11,-0.15039,3.4e-11).
        if(fabsf(p[0])<1 && fabsf(p[1])<1 && fabsf(p[2])<1)continue;
        for(int j=0;j<9;j+=3){
            float norm=r[j]*r[j]+r[j+1]*r[j+1]+r[j+2]*r[j+2];
            if(norm<0.8f || norm>1.2f)return 0;
        }
        if(tk2_ptr(scene+NS2_COMPONENTS)!=table || tk2_ptr(table+NS2_RESIDENT)!=resident ||
           tk2_ptr(resident+NS2_LINKS)!=links || tk2_count(resident+NS2_LINK_COUNT,1,64)!=n)return 0;
        if(hypot(r[2],r[8])<0.1 || tk2_ptr(slot)!=data || tk2_ptr(data+NS2_ACTOR)!=actor ||
           tk2_ptr(module+NS2_SCENE)!=scene || tk2_ptr(base+NS2_SCENE_ROOT)!=module)return 0;
        memcpy(out->xyz,p,sizeof p);
        out->heading=atan2(r[2],-r[8])*180.0/M_PI;
        return 1;
    }
    return 0;
}
