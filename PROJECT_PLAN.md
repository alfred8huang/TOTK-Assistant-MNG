# 塞尔达系列构建中心 · 总体架构与开发规划书

> **文档角色**：本文件是全项目的**静态权威规划与技术规格书**（不混放日常进度流水）。  
> **动态进度与双向交接**：请统一读写 [`SYNC_HANDOFF.md`](./SYNC_HANDOFF.md)。  
> **状态标注约定**：`[已核实]` = 已对照当前源码确认；`[待验证]` = 需编译或游戏实机确认；`[已拍板]` = 用户已确认架构方向；`[独立预研]` = 单独立项，不混入当前 Mac 主干改造。

---

## 一、项目范围、目录规范与核心红线

### 1.1 覆盖目标（全系列 4 个构建变体） `[已拍板]`
统一基于上游共享仓库 `ly05010419/MacNativeGames`（默认分支已合并为统一分支 `claude/unify`），将全系列收敛为**单 App 合包形态**：

| Profile | 作品与版本 | 源码目录 | 当前形态 `[已核实]` | 目标形态 `[已拍板]` |
|---|---|---|---|---|
| `totk` | 王国之泪 NS1（1.4.3） | `王国之泪/` | 单 App 合包（`TOTKLauncher` → `TOTK`） | 完善单 App 合包 + 一体化更新 |
| `totk_ns2` | 王国之泪 NS2 | `王国之泪/`（共享助手/攻略） | 尚未接入构建脚本 | 独立 profile 单 App 合包，偏移严格隔离 |
| `botw` | 荒野之息（1.9.0） | `荒野之息/` | 游戏 + 独立助手双包 | 迁为单 App 合包（`BotWLauncher` → `BotW`） |
| `oot` | 时之笛（131072） | `时之笛/` | 游戏 + 独立助手双包 | 迁为单 App 合包（`OoTLauncher` → `OcarinaOfTime`） |

### 1.2 目录分层规范（源码与构建区彻底解耦） `[已拍板]`
- **各游戏目录（`王国之泪/`、`荒野之息/`、`时之笛/`）**：只放纯资产与源码（`补丁/`、`助手源码/`、`金手指/`、薄入口 `1~4-*.command`），**严禁存放 Git worktree、分支检出、编译缓存、日志或运行时状态文件**。
- **顶层受管构建区（`.zelda-build/`）**：唯一可清理、可重建的构建与状态根目录：
  - `.zelda-build/source.git`：唯一共享上游裸仓；默认跟踪上游 `HEAD`，支持 `--branch <name>` 拉取到 `refs/zelda/branches/<name>`。
  - `.zelda-build/sources/<profile>/<commit>-<patch_digest>/`：按 profile 隔离的独立 worktree 检出目录。
  - `.zelda-build/work/<profile>/<commit>/`：按 profile 隔离的编译中间产物目录。
  - `.zelda-build/logs/<profile>.log`：统一构建日志。
  - `.zelda-build/state/`：统一状态目录（接管原散落在各游戏 `日志/.app路径` 的文件，保留旧路径一次性平滑迁移）。
- **根目录构建引擎**：`scripts/zelda.py`、`scripts/game_build_flow.sh`、`scripts/sign-only.patch`、`塞尔达构建中心.py`。

### 1.3 不可违背的核心红线 `[已拍板]`
1. **数据与回滚安全**：绝不破坏 ROMFS 保护、游戏存档（`~/Library/Application Support/MacNativeGames/`）、APFS 原子替换、构建失败原 App 零损毁、旧版备份与完整回滚。
2. **既有功能零退化**：保留单 App 合包、Switch 2 蓝牙手柄、蓝图读档/空位修复、实时定位、向女神许愿、数值控制台、天气控制、金手指、离线地图与攻略。
3. **内存安全与线程边界**：所有 C 组件内存读写必须做版本字节指纹校验并在游戏帧线程执行，严禁在读文件线程调用游戏内部函数。
4. **偏移与协议诚实度**：天气枚举、地址偏移、金手指指令必须以对应版本实测代码为准，**严禁猜测偏移**；未核实的 NS2 专属偏移或 BotW/OoT 未实现项必须在 `capabilities` 诚实上报不支持。

---

## 二、构建中心与更新/回滚权威规格

### 2.1 依赖指纹与精确触发矩阵（D-1） `[已核实 -> 待改造]`
在目标 App 的 `Info.plist` 中分别记录并比对 7 项指纹（将内嵌 C 组件从助手指纹拆出归入运行时依赖，并纳入构建脚本指纹）：

1. `ZeldaSourceCommit`（上游 commit）
2. `ZeldaPatchDigest`（本地 `补丁/*.patch`）
3. `ZeldaComponentDigest`（内嵌 C 组件 `component/`）
4. `ZeldaHelperSwiftDigest`（助手 Swift 源码 `src/`）
5. `ZeldaWebDigest`（离线地图、网页与攻略 `web/`）
6. `ZeldaCheatsDigest`（权威 `金手指/cheats.txt`）
7. `ZeldaBuildScriptDigest`（`scripts/zelda.py`、`scripts/game_build_flow.sh`、`scripts/sign-only.patch`）

触发矩阵：

| 变化来源 | 重编运行时 | 重编助手 | 更新资源 |
|---|:---:|:---:|:---:|
| 上游源码 / 本地运行时补丁 | ✅ | 按需 | 按需 |
| 内嵌 C 组件（`component/`） | ✅ | 按需 | — |
| 构建脚本（`scripts/`） | ✅ | ✅ | ✅ |
| Swift 源码（`src/`） | — | ✅ | — |
| 地图、网页、攻略（`web/`） | — | — | ✅ |
| 金手指配置（`cheats.txt`） | 按加载方式 | — | ✅ |

- **`--force` 全链路贯通**：必须同时覆盖 `2-更新并编译.command` 转发 `"$@"` → `scripts/game_build_flow.sh` 透传 → `scripts/zelda.py` `argparse` 定义 `--force` → `update_game` 跳过编译判断放行。

### 2.2 一体化更新、金手指下发与打包清理（D-2 / D-3 / D-4）
- **D-2（合包一体化更新）**：`update` 模式按触发矩阵按需执行对应步骤，保证运行时、内嵌组件、助手二进制与网页攻略同步匹配，并校验合包、V2 定位、蓝牙权限与蓝图标记不丢失；保留 `3-只更新助手.command` 作为秒级快更入口。
- **D-3（金手指权威源）**：确立 `王国之泪/金手指/cheats.txt` 为唯一权威源并与 `补丁/1` 同步；`install`/`update` 写入 `Contents/Resources/totk/cheats/cheats.txt` 前先做格式与代码洞冲突校验，不再被旧包覆盖回退。
- **D-4（打包与 ROMFS 备份）**：清理 `王国之泪/助手源码/web/` 残留的 `Server.swift`/`wish.h`，`build_helper` 改为先清空再拷贝干净 `web/`（排除 `.DS_Store` 等杂项）；补齐 `4-保护与备份romfs.command` 的实际备份能力（现状仅诊断 `[已核实]`）。

### 2.3 完整版本回滚与数据保护（D-5） `[已核实 -> 待改造]`
修复 `scripts/zelda.py` 当前回滚时把新版 `CHEATS` 覆写到旧版 App 导致“运行时旧、金手指新、指纹错位”的隐患：
- **随版本整包回滚的程序资源**：运行时二进制、启动器/助手、内嵌组件、网页攻略、`Info.plist` 指纹、随版本发布的默认 `cheats.txt`。
- **跨更新与回滚始终保留的用户数据**：ROMFS、游戏存档（`Application Support`）、用户自定义笔记/偏好配置、用户自定义外观壁纸。

### 2.4 首次安装、全量重建与异常边界契约
必须明确处理并覆盖测试以下 5 类边界场景：
1. **首次安装缺原始文件**：明确报错并列出缺失参数/文件，不残留半成品目录。
2. **上游升级触发 `RebuildRequired`**：提示提供原始游戏文件，全量重建后自动保留现装 ROMFS、外观与用户数据。
3. **历史 App / 原始文件路径失效**：明确提示重新定位或拖入，不静默失败。
4. **网络不可用但本地源码有修改**：支持离线基于 `.zelda-build/source.git` 当前已选提交执行本地增量更新，不被断网阻断。
5. **构建中途失败或中断**：全部在临时目录执行，原 App 保持完好可用。

---

## 三、各模块待处理问题与技术规格

### 3.1 安全、崩溃与路由止血（P0）
- **全系列 `HTTP.swift` 边界校验 `[已核实]`**：王国之泪与荒野之息校验 `Content-Length >= 0`（非法返 400）且 `<= maxBody`（超限返 413），杜绝负数 Range 崩溃与静默截断。
- **王泪 `/extras.js` 白名单漏配 `[已核实]`**：在 `王国之泪/助手源码/src/Server.swift` 白名单补 `"/extras.js"`，并在 `SelfTest.swift` 补 200 检查。
- **王泪 `wish.h` JSON 转义 `[已核实]`**：`command_error` 改用 `json_string(f, wish.error)` 转义，防止含双引号冲突提示破坏 `position.json`。
- **时之笛路径安全与 Socket 清理（提前处理） `[已核实]`**：`时之笛/OoTHelper/src/native/NativeBridge.swift` 的 `handleSaveWrite` 禁止 `slotId` 含 `..`/`/`；`MobileGuideServer` 前缀校验补末尾 `/`；`时之笛/补丁/2-锁心.patch` 启动时清理失联旧 `zelda-*.sock`。

### 3.2 王国之泪组件 SSOT、协议对齐与状态一致性（P0）
- **C 组件单一数据源（SSOT） `[已核实]`**：同步 `王国之泪/助手源码/component/` 与 `补丁/1`（+ `补丁/3`）内嵌版（`fps_lock`、天气范围、默认金手指策略、宿主偏移表、`HC_EMBEDDED_COMPANION_V2`），并在 `scripts/zelda.py` 的 `patch-check` 增加组件与 `cheats.txt` 一致性哈希校验。
- **天气编号三端对齐 `[已核实]`**：核验 TOTK 1.4.3 `b+0x21d0798` (`WeatherMgr`) 真实枚举值 `[待验证]`，统一 `component/wish.h`、`补丁/1`、`src/Server.swift`、`web/app.js`、`tools/游戏组件接口.md`、`tools/wish/模拟组件.py`。
- **重置体力 / 心心写入与事务一致性 `[已核实]`**：在 `scalar_controls.h` 放开 `stamina`（`0x6eecea3a`，`0 <= v <= scalar.max_stamina`）并在 `scalar_fields` 暴露 `"stamina"`；同时消除 `web/app.js` 重置体力（解锁 → 写上限 → 写当前值）及重置心心因中途失败导致的状态撕裂风险（改为原子复合命令或失败回滚/对齐）。
- **游戏帧停顿阻塞与场景切换残留 `[已核实]`**：`wish.h`（天气 2s）与 `scalar_controls.h`（数值 2.5s）已有超时但依赖游戏帧 tick；在 `wish_json()`（读线程侧）补齐帧停顿超时清理，并在 `wish_clear_player()` 补清 `weather.pending`。
- **`cheats.txt` 代码洞冲突 `[已核实]`**：为 `[装备无限耐久]` 重新分配与 `[无限生命]`（`02BB9FF0`/`02BB9FF8`）不冲突的代码洞，清理/改写会被 `cheats.c` 拒绝的条件代码补丁 `[月球重力·超级高跳]`，并同步权威源与 `补丁/1`。

### 3.3 王国之泪 NS1 功能收口（P1）
- **控制台剩余协议 `[已核实]`**：在 C 组件补齐 `arrows`（0–999）、`lock` 扩展支持 `max_life`(1)/`arrows`(4)、`durability`/`repair` 及 `equipment_counts[3]`/`durability_modes[3]`；评估 `stocks`（99 不减）去留；显式输出 `capabilities.scalars` 与 `capabilities.cheats`。
- **锁帧（`fps_lock`）链路 `[待验证]`**：核实新基线 `nvn_fps_lock`/`nvn_fps_lock_set` 导出状态，同步内嵌 `wish.h` 并在 `Game.swift` 透传 `TOTK_FPS_LOCK`。
- **金手指双轨与恢复边界 `[已核实]`**：收口 `game_patches_v143.c` 即时 veneer 与 `cheats.c` + `cheats.txt` 默认策略；审查修复/下线 `武器快速蓄力 (0x1b7a460)` 与 `物品数量 999 (0xa77b40)`；`Server.swift` `/api/cheat` 拦截 `mode == "startup"` 并严格校验 `bool("on")`；`Restore.swift` 在同进程 `no_player → live` 重读档后也能恢复锁定。

### 3.4 荒野之息、时之笛合包化与王泪 NS2 接入（P1）
- **荒野之息（BotW 1.9.0）**：迁为单 App 合包（`BotWLauncher` + `HC_RUN_GAME=1` `execv` 同包 `BotW`），补齐合包路径补丁、`fps` 与 `ZELDA_COMPANION_DIR` 环境变量、`Util.swift` `log()` 加锁；后端诚实上报 `2-实时金手指.patch` 实际支持项；移除 `zelda.py` 双包特判。
- **时之笛（OoT 131072）**：迁为单 App 合包（`OoTLauncher` + `HC_RUN_GAME=1` `execv` 同包 `OcarinaOfTime`），补齐合包路径补丁与 `ZELDA_COMPANION_DIR`；移除 `zelda.py` 双包特判。
- **王国之泪 NS2（`totk_ns2`）**：接入独立 profile 的构建/安装/更新/快更/回滚链路，共享助手壳与离线地图攻略，在 `version*.h` 与补丁层严格隔离 NS1/NS2 指纹与地址表；未验证偏移项诚实上报不支持 `[待验证]`。

### 3.5 收尾与能力补全（P2）
- 王国之泪：`Graphics.swift` `verified` 字典与 `Util.swift` `log()` 加锁；统一 `Progress.swift`/`app.js`/`map-guides.js` 图层高度阈值；修正 `伤害倍率 2/4 倍` 分组与互斥正则；扩充 `SelfTest.swift` 与 C 组件单测。
- 荒野之息：按优先级补齐 1.9.0 核心金手指与数值控制补丁。
- 时之笛：在 `2-锁心.patch` 补齐 `lock_magic` 与 `read`/`write` 实时数量读写。
- 王泪 NS2：输出相对 1.4.3 的已适配与待逆向偏移清单。

---

## 四、7 阶段执行路线图

> 每完成一个阶段必须停下来更新 [`SYNC_HANDOFF.md`](./SYNC_HANDOFF.md) 并等待验收，再进入下一阶段。

| 阶段 | 优先级 | 核心目标 | 退出条件 |
|---|---|---|---|
| **阶段 0** | P0 | 上游 `claude/unify` 同步、补丁重基与蓝图补丁去重核查、`Makefile` 核查、`.zelda-build/` 目录与 4-profile 收口、基线备份验证 | `check-source` 同步至最新；各作 `patch-check` 通过；游戏源码目录零构建脏文件 |
| **阶段 1** | P0 | 构建中心可靠性：D-1 7 指纹矩阵 + `--force` 四环节 + D-2 一体化更新 + D-3 金手指权威源 + D-4 打包/ROMFS 备份 + D-5 完整回滚 + 5 大异常边界 | 验收矩阵第 1–9 项全部通过 |
| **阶段 2** | P0 | 后端崩溃与安全止血：全系列 `HTTP.swift`、王泪 `/extras.js` 与 `wish.h` JSON 转义、时之笛路径安全与旧 socket 清理 | `SelfTest` 与畸形输入/路径穿越测试通过 |
| **阶段 3** | P0 | 王泪组件 SSOT 统一 + 校验、天气编号三端对齐、重置体力/心心事务一致性、帧停顿清理、`cheats.txt` 代码洞冲突修复 | SSOT 校验通过；编译自检通过；状态/暂停恢复测试通过 |
| **阶段 4** | P1 | 王国之泪 NS1（1.4.3）控制台剩余协议、锁帧 `fps_lock`、金手指双轨收口与 `Restore.swift` 改进 | 控制台接口回归通过；输出待实机确认清单 |
| **阶段 5** | P1 | 荒野之息 & 时之笛单 App 合包迁移；王国之泪 NS2（`totk_ns2`）合包构建链路接入 | 四变体均走统一单 App 合包模型，无 `HELPER_IDS` 双包特判 |
| **阶段 6** | P2 | 三作 P2 并发安全与自检加固、BotW/OoT 能力补全、NS2 偏移适配清单、iPad 独立可行性文档 | 全部 12 项验收矩阵勾选完成 |

---

## 五、总验收测试矩阵

（实时勾选状态与测试日期记录在 [`SYNC_HANDOFF.md`](./SYNC_HANDOFF.md)）

- [ ] **T-01** 上游无变化，仅修改 `web/` 网页攻略，更新后网页生效且未无谓重编运行时。
- [ ] **T-02** 上游无变化，仅修改 Swift 源码，更新后助手生效。
- [ ] **T-03** 上游无变化，仅修改内嵌 `component/` C 组件，更新后游戏运行时重编并生效。
- [ ] **T-04** 上游与所有本地源码无变化，正确跳过构建。
- [ ] **T-05** `--force` 从 `.command` → Shell → `zelda.py` 全链路生效，强制构建正常执行。
- [ ] **T-06** 无网络环境下本地源码有修改，可基于本地缓存完成增量更新。
- [ ] **T-07** 构建中途失败或中断，原 App 保持完好可用。
- [ ] **T-08** 更新及回滚后，ROMFS、游戏存档与用户配置完整无损。
- [ ] **T-09** 回滚后，程序资源（含默认 `cheats.txt`）与 `Info.plist` 版本指纹完全一致，无新旧混用。
- [ ] **T-10** 游戏暂停、恢复、重新读档、场景切换后，助手通信与锁状态正常，不卡死。
- [ ] **T-11** 畸形 HTTP（负/超大 `Content-Length`）、带双引号 JSON 错误、路径穿越输入不会导致助手崩溃或越权。
- [ ] **T-12** `totk`、`totk_ns2`、`botw`、`oot` 分别完成 `patch-check`、`diagnose` 及安装/更新/助手快更/回滚验证，且各游戏源码目录无构建脏文件。

---

## 六、独立预研项：iPad 单进程移植边界 `[独立预研]`

> 本章作为独立可行性议题，不阻塞 Mac 端阶段 0–5 交付，仅在日常改造中保持以下低成本兼容约束：

1. **UI 壳层**：保持 `HomeView.swift` 纯 SwiftUI，避免强耦合 AppKit。
2. **零外部注入**：游戏组件内嵌进运行时，不依赖 `DYLD_INSERT_LIBRARIES` 或外部磁盘硬编码路径。
3. **平台宏隔离**：C 组件使用 `#if !TARGET_OS_IPHONE` 隔离 macOS 专属调用（`execv`、`mach_vm_read/write`、运行时可写可执行页），为后续单进程直连桥接与 `CODE_PATCHED_AT_BUILD` 静态开关预留契约文档。
