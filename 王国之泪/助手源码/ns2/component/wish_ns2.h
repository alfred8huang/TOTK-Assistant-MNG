#pragma once
/* NS2 (tk2 1.4.3) game-thread console, weather, and wish adapter.
 * All game calls and memory writes execute only on the verified main game thread
 * inside the nvnSyncWait frame hook, never on the background polling queue. */
#include "position_ns2.h"
#include "catalog.h"
#include "scalar_controls.h"
#include <inttypes.h>
#include <limits.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/time.h>
#include <unistd.h>

extern void **runtime_companion_syncwait_slot(void);
extern uint32_t runtime_thread_current_handle(void);

typedef struct {
    float position[3], rotation[9], scale[3];
    uint32_t pad;
    const char *label;
    unsigned char options[16];
    void *blackboard, *reserved, *parent, *dependent, *creator, *rtti, *heap;
    unsigned char flags, padding[7];
} NS2WishCreateArg;
_Static_assert(sizeof(NS2WishCreateArg) == 0x98, "CreateArg size");
_Static_assert(offsetof(NS2WishCreateArg, blackboard) == 0x58, "blackboard offset");
_Static_assert(offsetof(NS2WishCreateArg, flags) == 0x90, "transform flags offset");

typedef struct {
    uint32_t type, pad;
    char *key;
    int32_t capacity;
    char text[128];
    uint32_t pad2;
    unsigned char value[48];
} NS2WishBBParam;

typedef struct {
    int32_t capacity, pad;
    NS2WishBBParam *data;
    int32_t count, pad2;
    NS2WishBBParam params[32];
} NS2WishBlackboard;
_Static_assert(sizeof(NS2WishBBParam) == 0xc8, "blackboard param size");
_Static_assert(offsetof(NS2WishBBParam, value) == 0x98, "blackboard value offset");
_Static_assert(sizeof(NS2WishBlackboard) == 0x1918, "blackboard init size");

typedef bool (*NS2WishCreateFn)(void *, const char **, const NS2WishCreateArg *, void *, int,
                                void *, void *, void *, bool, int *, uintptr_t *);

static const char *ns2_wish_spawn_actor(int i) {
    return wish_catalog[i].chest ? "TBox_Field_Iron" : wish_catalog[i].actor;
}

static void ns2_wish_chest_params(NS2WishBlackboard *bb, const char *item) {
    memset(bb, 0, sizeof *bb);
    bb->capacity = 32;
    bb->data = bb->params;
    bb->count = 1;
    NS2WishBBParam *p = bb->params;
    p->type = 1;
    p->key = p->text;
    p->capacity = 128;
    snprintf(p->text, sizeof p->text, "Drop__DropActor");
    memcpy(p->value, &item, sizeof item);
}

static void ns2_json_string(FILE *f, const char *s) {
    fputc('"', f);
    for (const unsigned char *p = (const unsigned char *)(s ? s : ""); *p; p++) {
        if (*p == '"' || *p == '\\') fputc('\\', f);
        if (*p >= 0x20) fputc(*p, f);
    }
    fputc('"', f);
}

static double ns2_wish_now(void) {
    struct timeval t;
    gettimeofday(&t, NULL);
    return (double)t.tv_sec + (double)t.tv_usec / 1e6;
}

static int ns2_wish_xyz(const float p[3]) {
    return isfinite(p[0]) && isfinite(p[1]) && isfinite(p[2]) &&
           fabsf(p[0]) <= 6000.0f && fabsf(p[2]) <= 6000.0f && fabsf(p[1]) <= 5000.0f;
}

static uintptr_t ns2_player_actor(uintptr_t base) {
    if (!base) return 0;
    uintptr_t module = tk2_ptr(base + NS2_SCENE_ROOT);
    uintptr_t scene = tk2_ptr(module + NS2_SCENE);
    if (!scene || !tk2_count(scene + NS2_COUNT, 14, 256)) return 0;
    uintptr_t table = tk2_ptr(scene + NS2_COMPONENTS);
    uintptr_t resident = tk2_ptr(table + NS2_RESIDENT);
    int n = tk2_count(resident + NS2_LINK_COUNT, 1, 64);
    uintptr_t links = tk2_ptr(resident + NS2_LINKS);
    if (!n || !links) return 0;
    for (int i = 0; i < n; i++) {
        uintptr_t slot = links + (uintptr_t)i * NS2_STRIDE + NS2_LINK_DATA;
        uintptr_t data = tk2_ptr(slot), actor = tk2_ptr(data + NS2_ACTOR);
        char name[7];
        if (!actor || !tk2_read(tk2_ptr(actor + NS2_NAME), name, sizeof name) || memcmp(name, "Player", 7))
            continue;
        float p[3];
        if (!tk2_read(actor + NS2_POS, p, sizeof p) || !ns2_wish_xyz(p)) return 0;
        if (fabsf(p[0]) < 1.0f && fabsf(p[1]) < 1.0f && fabsf(p[2]) < 1.0f) continue;
        return actor;
    }
    return 0;
}

typedef struct {
    uintptr_t base, manager, life, max_life, stamina;
} NS2PlayerScalars;

static int ns2_player_scalars_resolve(uintptr_t b, uintptr_t actor, uintptr_t manager, NS2PlayerScalars *out) {
    uintptr_t table = tk2_ptr(actor + 0x228);
    uintptr_t health = tk2_ptr(table + 0x2f8);
    uintptr_t energy = tk2_ptr(table + 0x3a8);
    if (!table || !health || !energy || tk2_ptr(health + 0x18) != actor || tk2_ptr(energy + 0x18) != actor)
        return 0;
    uintptr_t life = tk2_ptr(health + NS2_LIFE);
    uintptr_t max_life = tk2_ptr(health + NS2_MAX_LIFE);
    uintptr_t stamina = energy + 0x1390;
    uint32_t lh = 0, mh = 0, sh = 0, smh = 0;
    if (!life || !max_life || tk2_ptr(life) != b + NS2_LIFE_VTABLE ||
        tk2_ptr(max_life) != b + NS2_LIFE_VTABLE || tk2_ptr(stamina) != b + NS2_STAMINA_VTABLE)
        return 0;
    if (!tk2_read(life + NS2_LIFE_HASH, &lh, 4) || !tk2_read(max_life + NS2_LIFE_HASH, &mh, 4) ||
        !tk2_read(stamina + 0x64, &sh, 4) || !tk2_read(stamina + 0x68, &smh, 4) ||
        lh != NS2_LIFE_KEY || mh != NS2_MAX_LIFE_KEY || sh != 0x6eecea3a || smh != 0xf9212c74)
        return 0;
    *out = (NS2PlayerScalars){b, manager, life, max_life, stamina};
    return 1;
}

static uint64_t ns2_scalar_get_int(void *ctx, int32_t *v, uint32_t h) {
    NS2PlayerScalars *p = (NS2PlayerScalars *)ctx;
    if (h == NS2_LIFE_KEY || h == NS2_MAX_LIFE_KEY)
        return (uint64_t)tk2_read((h == NS2_LIFE_KEY ? p->life : p->max_life) + NS2_LIFE_VALUE, v, 4);
    return ((ScalarGetInt)(p->base + NS2_INT_GET))((void *)p->manager, v, h);
}

static uint64_t ns2_scalar_get_float(void *ctx, float *v, uint32_t h) {
    NS2PlayerScalars *p = (NS2PlayerScalars *)ctx;
    if (h == 0x6eecea3a) return (uint64_t)tk2_read(p->stamina + NS2_STAMINA_VALUE, v, 4);
    return ((ScalarGetFloat)(p->base + NS2_FLOAT_GET))((void *)p->manager, v, h);
}

static void ns2_scalar_set_int(void *ctx, int32_t v, uint32_t h) {
    NS2PlayerScalars *p = (NS2PlayerScalars *)ctx;
    if (h == NS2_LIFE_KEY || h == NS2_MAX_LIFE_KEY) {
        uintptr_t at = (h == NS2_LIFE_KEY ? p->life : p->max_life) + NS2_LIFE_VALUE;
        if (mach_vm_write(mach_task_self(), at, (vm_offset_t)&v, 4) != KERN_SUCCESS) return;
        if (h == NS2_MAX_LIFE_KEY) {
            int32_t cur_life = 0;
            if (tk2_read(p->life + NS2_LIFE_VALUE, &cur_life, 4) && cur_life > v) {
                if (mach_vm_write(mach_task_self(), p->life + NS2_LIFE_VALUE, (vm_offset_t)&v, 4) != KERN_SUCCESS)
                    return;
                ((ScalarSetInt)(p->base + NS2_INT_SET))((void *)p->manager, v, NS2_LIFE_KEY);
            }
        }
    }
    ((ScalarSetInt)(p->base + NS2_INT_SET))((void *)p->manager, v, h);
}

static void ns2_scalar_set_float(void *ctx, float v, uint32_t h) {
    NS2PlayerScalars *p = (NS2PlayerScalars *)ctx;
    if (h == 0x6eecea3a &&
        mach_vm_write(mach_task_self(), p->stamina + NS2_STAMINA_VALUE, (vm_offset_t)&v, 4) != KERN_SUCCESS)
        return;
    ((ScalarSetFloat)(p->base + NS2_FLOAT_SET))((void *)p->manager, v, h);
}

static pthread_mutex_t ns2_wish_lock = PTHREAD_MUTEX_INITIALIZER;
static _Atomic uintptr_t ns2_wish_base;
static _Atomic int ns2_wish_hooked;
static _Atomic uint64_t ns2_wish_frames;
static _Atomic uint64_t ns2_wish_waits;
static int (*ns2_wish_original_wait)(void *, uint64_t);
static _Thread_local int ns2_wish_busy;

static struct {
    uint64_t pending;
    int requested, locked, desired, desired_lock, ready;
    double queued, last;
} ns2_weather = {.requested = 99};

static struct {
    uint64_t seen, ack, serial, pending, scene;
    int index, pending_index, accepted, created, ready, creating;
    double queued_at, last_attempt, started, last_frame;
    uintptr_t preactor, settings, player;
    float position[3];
    char error[160];
} ns2_wish = {.index = -1};

static void ns2_wish_error(const char *s) {
    snprintf(ns2_wish.error, sizeof ns2_wish.error, "%s", s ? s : "");
}

static int ns2_wish_frame_chain(uintptr_t fp, uintptr_t b) {
    for (unsigned i = 0; i < 12 && fp; i++) {
        uintptr_t pair[2];
        if ((fp & 7) || !tk2_read(fp, pair, sizeof pair)) return 0;
        if (pair[1] == b + NS2_FRAME_RETURN) return 1;
        if (pair[0] == fp) return 0;
        fp = pair[0];
    }
    return 0;
}

static void ns2_wish_clear_player(void) {
    if (ns2_weather.pending) {
        ns2_wish.ack = ns2_weather.pending;
        ns2_wish_error("已离开场景，天气请求已取消");
    }
    ns2_weather.pending = 0;
    ns2_weather.ready = ns2_weather.locked = 0;
    ns2_weather.requested = 99;
    if (scalar.pending) {
        ns2_wish.ack = scalar.pending;
        scalar.pending = 0;
        ns2_wish_error("林克已离开当前场景，数值操作已取消");
    }
    memset(scalar.locked, 0, sizeof scalar.locked);
    scalar.valid = 0;
    if (ns2_wish.pending) {
        ns2_wish.ack = ns2_wish.pending;
        ns2_wish.pending = 0;
        ns2_wish_error("林克已离开当前场景，本次许愿已取消");
    }
    ns2_wish.ready = 0;
    ns2_wish.index = -1;
    ns2_wish.accepted = ns2_wish.created = 0;
    ns2_wish.preactor = ns2_wish.settings = ns2_wish.player = 0;
}

static int ns2_wish_target(uintptr_t a, NS2WishCreateArg *arg) {
    memset(arg, 0, sizeof *arg);
    float r[9];
    if (!tk2_read(a + NS2_POS, arg->position, 12) || !ns2_wish_xyz(arg->position) ||
        !tk2_read(a + NS2_ROT, r, sizeof r))
        return 0;
    float length = hypotf(r[2], r[8]);
    if (!isfinite(length) || length < 0.5f || length > 1.5f) return 0;
    arg->position[0] += 2.5f * r[2] / length;
    arg->position[1] += 1.2f;
    arg->position[2] += 2.5f * r[8] / length;
    arg->rotation[0] = arg->rotation[4] = arg->rotation[8] = 1.0f;
    arg->scale[0] = arg->scale[1] = arg->scale[2] = 1.0f;
    arg->label = "";
    arg->flags = 7;
    return ns2_wish_xyz(arg->position);
}

static void ns2_wish_tick(uintptr_t b) {
    if (pthread_mutex_trylock(&ns2_wish_lock)) return;
    double now = ns2_wish_now();
    ns2_wish.last_frame = now;
    atomic_fetch_add(&ns2_wish_frames, 1);

    uintptr_t a = ns2_player_actor(b);
    if (!a) {
        ns2_wish_clear_player();
        pthread_mutex_unlock(&ns2_wish_lock);
        return;
    }
    if (ns2_wish.player && ns2_wish.player != a) ns2_wish_clear_player();

    /* 1. Player scalars & locks */
    uintptr_t sm = tk2_ptr(b + NS2_SCALAR_ROOT);
    NS2PlayerScalars controls;
    scalar.valid = sm && ns2_player_scalars_resolve(b, a, sm, &controls);
    if (scalar.valid) {
        int result = scalar_step(&controls, ns2_scalar_get_int, ns2_scalar_get_float,
                                 ns2_scalar_set_int, ns2_scalar_set_float, now);
        if (scalar.pending && result) {
            ns2_wish.ack = scalar.pending;
            scalar.pending = 0;
            if (result < 0) ns2_wish_error("游戏未确认数值修改或锁定");
            else ns2_wish.error[0] = 0;
        }
    } else if (scalar.pending) {
        ns2_wish.ack = scalar.pending;
        scalar.pending = 0;
        ns2_wish_error("数值接口尚未就绪");
    }

    /* 2. Weather control */
    uintptr_t wm = tk2_ptr(b + NS2_WEATHER_ROOT);
    uint32_t world_slot = 99;
    ns2_weather.ready = wm && tk2_read(wm + NS2_WORLD_SLOT, &world_slot, 4) && world_slot < 2;
    if (ns2_weather.pending) {
        uint64_t seq = ns2_weather.pending;
        int target = ns2_weather.desired, locked = ns2_weather.desired_lock;
        ns2_weather.pending = 0;
        if (!ns2_weather.ready || now - ns2_weather.queued > 2.0) {
            ns2_wish.ack = seq;
            ns2_wish_error("天气接口未就绪");
        } else {
            if (target == 99) ((void (*)(void *, uint32_t))(b + NS2_WEATHER_RESET))((void *)wm, 1);
            else ((void (*)(void *, uint32_t, uint32_t))(b + NS2_WEATHER_SET))((void *)wm, (uint32_t)target, 1);
            int32_t result = -2;
            uint32_t idx = 99;
            tk2_read(wm + NS2_WORLD_SLOT, &idx, 4);
            if (idx < 2) tk2_read(wm + 0x940 + (uintptr_t)idx * 0xd20 + 0xcd8, &result, 4);
            ns2_wish.ack = seq;
            if (result == (target == 99 ? -1 : target)) {
                ns2_weather.requested = target;
                ns2_weather.locked = locked;
                ns2_weather.last = now;
                ns2_wish.error[0] = 0;
            } else {
                ns2_wish_error("游戏没有确认天气修改");
            }
        }
    }
    if (ns2_weather.ready && ns2_weather.locked && now - ns2_weather.last >= 1.0) {
        ((void (*)(void *, uint32_t, uint32_t))(b + NS2_WEATHER_SET))((void *)wm, (uint32_t)ns2_weather.requested, 1);
        ns2_weather.last = now;
    }

    /* 3. Wish / Actor spawn */
    if (!ns2_wish.player) ns2_wish.scene++;
    ns2_wish.player = a;
    uintptr_t mgr = tk2_ptr(b + NS2_WISH_ROOT);
    uintptr_t proc = mgr ? tk2_ptr(mgr) : 0;
    uintptr_t vtable = proc ? tk2_ptr(proc) : 0;
    ns2_wish.ready = mgr && vtable > b && vtable < b + NS2_MAIN_SIZE;

    if (ns2_wish.preactor) {
        uintptr_t settings = tk2_ptr(ns2_wish.preactor + 0x18);
        uintptr_t actor = tk2_ptr(ns2_wish.preactor + 0x20);
        char name[65] = {0};
        float p[3];
        uintptr_t n = actor ? tk2_ptr(actor + NS2_NAME) : 0;
        if (settings == ns2_wish.settings && n && ns2_wish.index >= 0 && ns2_wish.index < WISH_COUNT &&
            tk2_read(n, name, strlen(ns2_wish_spawn_actor(ns2_wish.index)) + 1) &&
            !strcmp(name, ns2_wish_spawn_actor(ns2_wish.index)) &&
            tk2_read(actor + NS2_POS, p, 12) && ns2_wish_xyz(p) &&
            fabsf(p[0] - ns2_wish.position[0]) < 8.0f &&
            fabsf(p[2] - ns2_wish.position[2]) < 8.0f &&
            fabsf(p[1] - ns2_wish.position[1]) < 15.0f) {
            ns2_wish.created = 1;
            memcpy(ns2_wish.position, p, 12);
            ns2_wish.preactor = 0;
        } else if (settings != ns2_wish.settings || now - ns2_wish.started > 10.0) {
            ns2_wish.preactor = 0;
            ns2_wish_error("未能确认物品生成，请检查游戏画面");
        }
    }

    if (ns2_wish.pending) {
        uint64_t seq = ns2_wish.pending;
        int index = ns2_wish.pending_index;
        ns2_wish.pending = 0;
        ns2_wish.ack = seq;
        if (now - ns2_wish.queued_at > 2.0) ns2_wish_error("游戏未及时处理许愿，已取消，请重新点击");
        else if (!ns2_wish.ready) ns2_wish_error("物品创建入口尚未就绪");
        else if (ns2_wish.preactor) ns2_wish_error("上一个物品仍在生成，请稍候");
        else if (now - ns2_wish.last_attempt < 1.0) ns2_wish_error("请等待一秒后再许愿");
        else {
            NS2WishCreateArg arg;
            if (!ns2_wish_target(a, &arg)) ns2_wish_error("无法确认林克的位置和朝向");
            else {
                const char *name = ns2_wish_spawn_actor(index);
                int result = -1;
                uintptr_t pre = 0;
                NS2WishBlackboard bb;
                if (wish_catalog[index].chest) {
                    ns2_wish_chest_params(&bb, wish_catalog[index].actor);
                    arg.blackboard = &bb;
                }
                ns2_wish.last_attempt = now;
                ns2_wish.serial++;
                ns2_wish.index = index;
                ns2_wish.accepted = ns2_wish.created = 0;
                ns2_wish.error[0] = 0;
                memcpy(ns2_wish.position, arg.position, 12);
                ns2_wish.creating = 1;
                ns2_wish.ack = 0;
                fprintf(stderr, "[ns2-wish] create %s seq=%" PRIu64 " pos=%.3f,%.3f,%.3f\n",
                        name, seq, arg.position[0], arg.position[1], arg.position[2]);
                pthread_mutex_unlock(&ns2_wish_lock);
                bool ok = ((NS2WishCreateFn)(b + NS2_CREATE))((void *)mgr, &name, &arg, NULL, 1,
                                                              NULL, NULL, NULL, false, &result, &pre);
                fprintf(stderr, "[ns2-wish] create returned accepted=%d result=%d preactor=%s\n",
                        ok, result, pre ? "present" : "none");
                pthread_mutex_lock(&ns2_wish_lock);
                ns2_wish.creating = 0;
                ns2_wish.ack = seq;
                if (ns2_wish.player != a) ns2_wish_error("场景已改变，无法确认本次许愿");
                else if (ok && pre) {
                    ns2_wish.accepted = 1;
                    ns2_wish.preactor = pre;
                    ns2_wish.settings = tk2_ptr(pre + 0x18);
                    ns2_wish.started = now;
                } else {
                    ns2_wish_error("游戏没有接受物品创建请求");
                }
            }
        }
    }
    pthread_mutex_unlock(&ns2_wish_lock);
}

__attribute__((noinline)) static int ns2_wish_wait(void *sync, uint64_t timeout) {
    atomic_fetch_add(&ns2_wish_waits, 1);
    uintptr_t b = atomic_load(&ns2_wish_base);
    int frame = !ns2_wish_busy && b && ns2_wish_frame_chain((uintptr_t)__builtin_frame_address(0), b);
    int result = ns2_wish_original_wait(sync, timeout);
    if (frame && result >= 0 && result <= 1 && runtime_thread_current_handle()) {
        ns2_wish_busy = 1;
        ns2_wish_tick(b);
        ns2_wish_busy = 0;
    }
    return result;
}

static void ns2_wish_install(uintptr_t b) {
    atomic_store(&ns2_wish_base, b);
    if (!b || atomic_load(&ns2_wish_hooked)) return;
    void **slot = runtime_companion_syncwait_slot();
    if (!slot) return;
    void *original = __atomic_load_n(slot, __ATOMIC_ACQUIRE);
    if (original == (void *)ns2_wish_wait) {
        atomic_store(&ns2_wish_hooked, 1);
        return;
    }
    if (!original) return;
    ns2_wish_original_wait = (int (*)(void *, uint64_t))original;
    if (__atomic_compare_exchange_n(slot, &original, (void *)ns2_wish_wait, 0,
                                    __ATOMIC_RELEASE, __ATOMIC_RELAXED)) {
        atomic_store(&ns2_wish_hooked, 1);
        fprintf(stderr, "[ns2-wish] hooked nvnSyncWait frame slot\n");
    }
}

static void ns2_wish_read_request(const char *cmd_path, double now, int valid) {
    FILE *f = fopen(cmd_path, "r");
    if (!f) return;
    char line[256];
    int got = fgets(line, sizeof line, f) != NULL;
    fclose(f);
    if (!got) return;

    uint64_t seq = 0;
    char command[20] = {0}, hash[20] = {0}, extra = 0;
    int index = -1;
    int fields = sscanf(line, "%" SCNu64 " %19s %d %19s %c", &seq, command, &index, hash, &extra);
    if (fields < 1 || seq <= ns2_wish.seen) return;

    if (ns2_weather.pending || scalar.pending) {
        ns2_wish.seen = seq;
        ns2_wish.ack = seq;
        ns2_wish_error("正在处理前一次数值修改");
        return;
    }
    ns2_wish.seen = seq;
    if (ns2_wish.creating) {
        ns2_wish.ack = seq;
        ns2_wish_error("游戏仍在处理前一次许愿，请勿重复点击");
        return;
    }
    if (ns2_wish.pending) {
        ns2_wish.ack = seq;
        ns2_wish_error("已有许愿等待游戏处理");
        return;
    }
    ns2_wish.ack = seq;

    if (!strcmp(command, "weather")) {
        char *end = NULL;
        long locked = strtol(hash, &end, 10);
        if (fields != 4 || !((index >= 0 && index <= 10) || index == 99) || !*hash || *end ||
            (locked != 0 && locked != 1) || (index == 99 && locked)) {
            ns2_wish_error("天气参数无效");
            return;
        }
        if (!valid || !ns2_weather.ready || now - ns2_wish.last_frame > 1.0) {
            ns2_wish_error("天气接口尚未就绪，请读档");
            return;
        }
        ns2_weather.desired = index;
        ns2_weather.desired_lock = (int)locked;
        ns2_weather.queued = now;
        ns2_weather.pending = seq;
        ns2_wish.ack = 0;
        ns2_wish.error[0] = 0;
        return;
    }
    if (!strcmp(command, "lock")) {
        char *end = NULL;
        long on = strtol(hash, &end, 10);
        if (fields != 4 || index < 0 || index > 3 || !*hash || *end || (on != 0 && on != 1)) {
            ns2_wish_error("此锁定尚不支持或参数无效");
            return;
        }
        if (!valid || !scalar.valid || now - ns2_wish.last_frame > 1.0) {
            ns2_wish_error("数值接口尚未就绪，请读档");
            return;
        }
        scalar.pending = seq;
        scalar.operation = 1;
        scalar.lock_index = index;
        scalar.lock_on = (int)on;
        scalar.started = now;
        ns2_wish.ack = 0;
        ns2_wish.error[0] = 0;
        return;
    }
    if (!strcmp(command, "set_int") || !strcmp(command, "set_float")) {
        char hs[32], vs[64], tail = 0;
        uint64_t ignored = 0;
        char op[20];
        if (sscanf(line, "%" SCNu64 " %19s %31s %63s %c", &ignored, op, hs, vs, &tail) != 4) {
            ns2_wish_error("数值命令参数无效");
            return;
        }
        char *he = NULL, *ve = NULL;
        unsigned long h = strtoul(hs, &he, 0);
        double v = strtod(vs, &ve);
        int allowed = h <= UINT32_MAX && scalar_allowed((uint32_t)h, v, !strcmp(command, "set_float"));
        if (he == hs || ve == vs || *he || *ve || !isfinite(v) || !allowed) {
            ns2_wish_error("此数值尚不支持或参数无效");
            return;
        }
        if (!valid || !scalar.valid || now - ns2_wish.last_frame > 1.0) {
            ns2_wish_error("数值接口尚未就绪，请读档");
            return;
        }
        scalar.pending = seq;
        scalar.operation = 0;
        scalar.hash = (uint32_t)h;
        scalar.value = v;
        scalar.phase = 0;
        scalar.started = now;
        ns2_wish.ack = 0;
        ns2_wish.error[0] = 0;
        return;
    }
    if (fields != 4 || strcmp(command, "spawn")) {
        ns2_wish_error("NS2 组件尚不支持该命令");
        return;
    }
    if (strcmp(hash, WISH_CATALOG)) {
        ns2_wish_error("助手物品目录与组件不一致");
        return;
    }
    if (index < 0 || index >= WISH_COUNT) {
        ns2_wish_error("物品序号无效");
        return;
    }
    if (wish_catalog[index].reason[0]) {
        ns2_wish_error(wish_catalog[index].reason);
        return;
    }
    if (!ns2_wish.ready || now - ns2_wish.last_frame > 1.0) {
        ns2_wish_error("游戏画面尚未就绪，请读档并返回游戏");
        return;
    }
    if (ns2_wish.preactor) {
        ns2_wish_error("上一个物品仍在生成，请稍候");
        return;
    }
    if (now - ns2_wish.last_attempt < 1.0) {
        ns2_wish_error("请等待一秒后再许愿");
        return;
    }
    ns2_wish.error[0] = 0;
    ns2_wish.pending = seq;
    ns2_wish.pending_index = index;
    ns2_wish.queued_at = now;
    ns2_wish.ack = 0;
}

static void ns2_wish_poll(const char *dir, uintptr_t b, int valid) {
    if (!dir || !*dir || !b) return;
    static int seeded = 0;
    char cmd_path[PATH_MAX], tmp_path[PATH_MAX], out_path[PATH_MAX];
    snprintf(cmd_path, sizeof cmd_path, "%s/console_cmd.txt", dir);
    snprintf(tmp_path, sizeof tmp_path, "%s/console.json.tmp", dir);
    snprintf(out_path, sizeof out_path, "%s/console.json", dir);

    ns2_wish_install(b);

    pthread_mutex_lock(&ns2_wish_lock);
    if (!seeded) {
        seeded = 1;
        FILE *oldf = fopen(cmd_path, "r");
        if (oldf) {
            uint64_t old_seq = 0;
            if (fscanf(oldf, "%" SCNu64, &old_seq) == 1) ns2_wish.seen = old_seq;
            fclose(oldf);
        }
    }
    double now = ns2_wish_now();
    if (!valid) ns2_wish_clear_player();
    if (ns2_weather.pending && now - ns2_weather.queued > 2.0) {
        ns2_wish.ack = ns2_weather.pending;
        ns2_weather.pending = 0;
        ns2_wish_error("游戏帧未响应，天气请求已取消");
    }
    if (scalar.pending && now - scalar.started > 2.5) {
        ns2_wish.ack = scalar.pending;
        scalar.pending = 0;
        ns2_wish_error("游戏帧未响应，请重新核对数值");
    }
    ns2_wish_read_request(cmd_path, now, valid);
    if (ns2_wish.pending && now - ns2_wish.queued_at > 2.0) {
        ns2_wish.ack = ns2_wish.pending;
        ns2_wish.pending = 0;
        ns2_wish_error("游戏帧未响应，本次许愿已取消");
    }

    int hooked = atomic_load(&ns2_wish_hooked);
    int frame_alive = hooked && now - ns2_wish.last_frame <= 1.0;
    int spawn_ok = valid && !ns2_wish.creating && ns2_wish.ready && frame_alive;
    int weather_ok = valid && ns2_weather.ready && frame_alive;
    int scalars_ok = valid && scalar.valid && frame_alive;

    FILE *f = fopen(tmp_path, "w");
    if (f) {
        fprintf(f, "{\"pid\":%d,\"time\":%.3f,\"live\":%s,\"scene\":%" PRIu64 ",\"ack\":%" PRIu64 ",\"command_error\":",
                (int)getpid(), now, valid ? "true" : "false", ns2_wish.scene, ns2_wish.ack);
        ns2_json_string(f, ns2_wish.error);
        fprintf(f, ",\"capabilities\":{\"scalars\":%s,\"weather\":%s,\"spawn\":%s}",
                scalars_ok ? "true" : "false", weather_ok ? "true" : "false", spawn_ok ? "true" : "false");
        fprintf(f, ",\"requested_weather\":%d,\"weather_locked\":%s",
                ns2_weather.requested, ns2_weather.locked ? "true" : "false");
        fprintf(f, ",\"spawn\":{\"catalog\":\"%s\",\"serial\":%" PRIu64 ",\"accepted\":%s,\"created\":%s,\"index\":%d,\"position\":[%.4f,%.4f,%.4f]}",
                WISH_CATALOG, ns2_wish.serial, ns2_wish.accepted ? "true" : "false",
                ns2_wish.created ? "true" : "false", ns2_wish.index,
                ns2_wish.position[0], ns2_wish.position[1], ns2_wish.position[2]);
        fprintf(f, ",\"wish_test\":{\"supported_count\":%d,\"frame_count\":%" PRIu64 ",\"wait_count\":%" PRIu64 ",\"hooked\":%d,\"creating\":%d}",
                WISH_SUPPORTED_COUNT, atomic_load(&ns2_wish_frames), atomic_load(&ns2_wish_waits),
                hooked, ns2_wish.creating);
        if (scalars_ok) {
            fprintf(f, ",\"scalar_fields\":[\"life\",\"max_life\",\"rupees\",\"stamina\",\"max_stamina\"]"
                       ",\"lock_fields\":[\"life\",\"max_life\",\"stamina\",\"rupees\"]"
                       ",\"locks\":[%d,%d,%d,%d,0]"
                       ",\"stats\":{\"life\":%d,\"max_life\":%d,\"rupees\":%d,\"stamina\":%.3f,\"max_stamina\":%.3f}",
                    scalar.locked[0], scalar.locked[1], scalar.locked[2], scalar.locked[3],
                    scalar.life, scalar.max_life, scalar.rupees, scalar.stamina, scalar.max_stamina);
        }
        fputs("}\n", f);
        fclose(f);
        rename(tmp_path, out_path);
    }
    pthread_mutex_unlock(&ns2_wish_lock);
}
