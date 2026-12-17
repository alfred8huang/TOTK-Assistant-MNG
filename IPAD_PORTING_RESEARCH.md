# iPad 单进程移植预研

2026-12-13 · 基线 `c40fd46786feab9bc5fe4752eac6737cb8323444`。本轮只做源码核查和接口设计，没有编译 iPad 目标或在设备上运行。

**建议先验证离线助手，再验证一个静态链接的最小运行时。** 地图、攻略和笔记能独立验证。完整移植取决于签名前生成代码、设备渲染和资源预算，Mac 合包成功无法证明这些条件已经满足。按 [Apple 平台安全指南](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1)，第三方应用受沙盒约束，可写且可执行内存受严格限制。设计以普通应用权限为前提。

## 三作源码边界

| 目标 | 已有隔离 | 仍须处理 |
|---|---|---|
| 王国之泪 | 补丁 1 的 iPhone 分支关闭部分金手指，内嵌入口及体力补丁有 `!TARGET_OS_IPHONE` 条件。NS2 仅共享网页助手。 | component/position-reader.c 和 player_scalars.h 仍有 Mach 读写。src/main.swift 有 execv 与可选 DYLD 注入，ns2/main.swift 也用 execv。两者均不进移动目标。不能假定 v143 或 tk2 已实现全套静态补丁。 |
| 荒野之息 | runtime/game_patches_botw.c 在 TARGET_OS_IPHONE 下定义 CODE_PATCHED_AT_BUILD 为 1。补丁 1、2 中部分加载及 SIGTRAP 入口排除了 iPhone。 | 定位头仍依赖 Mach，倍率涉及断点、寄存器上下文及写回。移除这些编译单元与启动器，先仅开放只读快照。 |
| 时之笛 | runtime/game_patches.c 已有构建期代码校验路径。补丁 2 的 loader 陷阱分支排除了 iPhone。 | oot_vr.h 的助手头及安装调用未完全隔离，定位和数量读取走 Mach，锁心依赖改指令、信号和 socket。需一起隔离声明、包含、安装与实现。 |

C/Objective-C 显式包含 TargetConditionals.h，把 macOS 专用代码放在 `#if !TARGET_OS_IPHONE` 内，移动目标只编译纯数据和桥接层。Swift 用 `#if os(macOS)` 隔离桌面实现。对每个目标检查预处理输出、链接映射和未解析符号，排除 execv、DYLD_INSERT_LIBRARIES、mach_vm_read_overwrite、mach_vm_write、运行时改写代码页及外置 dylib。只保护调用处仍可能因头文件和静态初始化失败。

## UI 与资源

王泪、荒野的 HomeView.swift 当前只导入 SwiftUI。保留值模型与按钮回调，把窗口、菜单、文件选择和游戏生命周期交给平台适配器。逐项编译核对桌面专用修饰符、键鼠事件、横竖屏、安全区和触控。时之笛 OoTHelper/src/native/main.swift 依赖 Cocoa 与 NSApplicationDelegate，需新建 SwiftUI 生命周期和 UIKit 的 WKWebView 容器。NS2 的桌面 WebKit 外壳也需替换。

内置网页资源只读。由用户选择导入数据，在应用容器内按 profile 分目录，笔记和存档放 Application Support，可再生成瓦片放 Caches。拒绝越界路径。WK 页面经受限消息桥请求资源，验证来源及参数，默认关闭局域网与外部写入。前后台切换暂停帧循环，原子写入笔记，恢复时重新取得会话。

## 同进程桥接契约（提案）

| 调用 | 所有权和行为 |
|---|---|
| `open(profile, abi, manifest) → session, generation, capabilities` | 静态链接运行时，逐项校验版本、资源和签名清单。能力默认全关，版本不符仍可打开离线界面。 |
| `snapshot(session, generation, out, capacity) → status, size` | 调用方持有缓冲区。游戏线程帧末发布不可变副本，标明序号、时间、场景、坐标单位和有效字段。无玩家返回 no_player，暂停或超时返回 stale。 |
| `submit(session, generation, seq, opcode, payload) → queued / rejected` | 白名单和类型、长度、上下限检查后复制进有界队列。队满返回 busy。禁止传任意地址、指针或指令。 |
| `poll(session, seq) → pending / applied / failed` | 只在游戏线程安全帧执行，写后回读才报告成功。按代次和序号去重，超时取消未执行项，Swift 主线程异步更新。 |
| `close(session)` | 停止接收、清队列、释放快照与回调。重读档、换场景和恢复时递增代次，拒绝旧请求并解除旧锁。 |

C ABI 使用固定宽度整数，结构带版本和字节数，跨线程只传副本。Swift 持有会话句柄，网页经同一套命令校验。首版只实现 open、snapshot、close，写操作统一返回 unsupported。

## 静态补丁与验收门槛

1. 构建机对每个 profile 固定输入哈希和补丁版本，校验原字节、范围、分支目标与互斥关系。生成代码及只读清单后再签名。移动端 CODE_PATCHED_AT_BUILD=1 只核验结果，签名后不修改指令。宏本身不会生成静态代码。
2. 需要动态选择的功能须在构建时编入受控分支，运行时仅修改普通数据选项。缺少安全调用点的锁心、倍率、许愿保持关闭。拒绝未知版本，禁止回退到 Mac 的注入、陷阱或动态代码路径。
3. 先用模拟会话验证 UI、断网、路径隔离、错误版本、重复命令和后台恢复。再用自有最小样例做真机签名启动、Metal 出帧、手柄、音频、内存峰值与持续发热测试。逐作记录设备型号、系统、帧时间和内存压力，无法稳定恢复时保留离线助手。
4. 只有真机证明静态运行时可行后才接入逐作只读数据，最后单独评估写入与分发条件。该预研不改变 Mac 构建、签名或发布流程。
