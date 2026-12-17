# AGENTS.md — AI 协作与仓库工程规范

本文件供 WorkBuddy、DeepSeek、Codex、Cursor、Antigravity 等 AI 编码助手在打开本仓库时自动读取并严格遵守。

## 1. 绝对安全红线（严禁违反）

1. **绝不覆盖或删除用户的游戏数据**：禁止删除、清空或覆盖用户现有的 `.app` 游戏包、`romfs` 目录、以及任何 `progress.sav` 存档文件。涉及存档或已安装目录的任何写入前，必须先确认路径并保留备份。
2. **绝不跳过补丁预检**：对上游 `MacNativeGames` 应用任何补丁前，必须先运行 `git apply --check <patch>`；若上游版本漂移导致冲突，先分析上下文再最小化适配，禁止暴力覆盖上游文件。
3. **绝不上传敏感/版权资产**：任何游戏本体、romfs、密钥、存档、`.app`、`.ipa` 和本机日志均已被 `.gitignore` 拦截，切勿强制 `git add -f`。

## 2. 仓库目录与版本映射

- `scripts/`、`塞尔达构建中心.py`：跨作构建调度与校验脚本。**注意**：`scripts/zelda.py` 第 23 行默认 `DISK` 路径可能指向原作者外置盘，在新机器部署前必须按用户本机实际路径调整。
- `王国之泪/补丁/` + `王国之泪/金手指/cheats.txt`：**NS1 版本**补丁与金手指表。
- `王国之泪/NS2补丁/` + `王国之泪/金手指/cheats_ns2.txt`：**NS2 版本**补丁与金手指表（含 `4-宿主控制.patch`、`7-助手控制.patch`、`8-控制台与许愿.patch`、`9-设置面板四栏重构.patch` 等）。
- `王国之泪/助手源码/ns2/`：NS2 原生 SwiftUI + AppKit 液态玻璃启动器与双浮球覆盖层源码。
- `王国之泪/助手源码/web/` + `攻略/`：跨端共享的地图、攻略、神庙图解、蓝图库网页资源（**也是未来 iPad 端直接从 GitHub 同步的内容源**）。
- `IPAD_PORTING_RESEARCH.md`：iPadOS / iOS 单进程静态移植边界文档。

## 3. 已知环境与编译器硬约束

- **严禁在 `王国之泪/助手源码/ns2/*.swift` 中使用 `@State`**：用户环境通常仅有 macOS Command Line Tools（无完整 Xcode / 无 `SwiftUIMacros` 插件），使用 `@State` 会直接导致 `swiftc` 编译失败。所有状态统一放进 `ObservableObject` 的 `@Published` 属性。
- **触屏与 iPad / iPhone Duo 适配基线**：所有交互按钮触控热区需 `≥ 44×44pt`，严禁引入必须依赖鼠标 `.onHover` 才能唤出的核心功能。
- **iPad / iOS 沙盒边界**：严禁向 iOS 目标引入 `execv`、`DYLD_INSERT_LIBRARIES`、`mach_vm_read_overwrite`、`mach_vm_write` 或运行时代码页改写；内容更新（地图/攻略/蓝图数据）与原生壳解耦，优先支持从 GitHub 同步静态资源。

## 4. 构建 / 日志 / 诊断速查表

- **构建日志路径**：`.zelda-build/logs/totk.log`（NS1）、`.zelda-build/logs/totk_ns2.log`（NS2）。排错先查 `grep -n "error:"` 的首个报错行与 `tail -n 100`，不要只看最后几行连锁报错。
- **核心 CLI 命令**（统一入口 `python3 scripts/zelda.py`，`<game>` 取 `totk` 或 `totk_ns2`）：
  - 诊断环境与 App 路径：`python3 scripts/zelda.py diagnose <game>`
  - 补丁预检与隔离检出：`python3 scripts/zelda.py patch-check <game>`
  - 仅重编助手与网页：`python3 scripts/zelda.py build <game> helper`
  - 完整更新并编译：`python3 scripts/zelda.py build <game> update`（加 `--force` 强制重编；单编运行时可用 `build-runtime <game>`；异常可用 `rollback <game>` 回滚上一版）
- **设置与状态文件机制**：
  - 构建器状态：`.zelda-build/state/output.json`（自定义安装目录，优先于 `scripts/zelda.py` 默认 `DISK`）、`.zelda-build/state/<game>.app路径`、`.zelda-build/selected`（锁定上游 commit）。
  - 游戏设置与存档：`~/Library/Application Support/MacNativeGames/TOTK`（NS1）与 `TOTK2`（NS2），内含 `graphics-*.txt`、`ssao.txt`、按键配置及 `profile/save/` 存档。
- **改补丁必须重新 checkout**：
  - 构建器按 `上游 commit + 补丁 SHA-256` 缓存隔离 worktree 于 `.zelda-build/sources/<game>/<commit>-<digest>/`（配 `.ready` 标记）。**严禁直接修改缓存 worktree 里的代码**，必须改回 `王国之泪/补丁/` 或 `王国之泪/NS2补丁/` 下的 `.patch` 文件，再重新运行 `patch-check` / `build` 触发全新 checkout。
  - 手动编辑 `.patch` 后务必核对 `@@ -a,b +c,d @@` 行数，避免行数写少导致 `git apply` 静默截断文件。

## 5. 必须执行的自检闭环

完成任何修改或帮用户排错后，必须按序验证并汇报结果：
1. **零 `@State` 检查**：确认 `王国之泪/助手源码/ns2/` 内不存在 `@State`。
2. **补丁预检**（若改动或应用了补丁）：执行 `python3 scripts/zelda.py patch-check <game>`（或 `git apply --check`），并确认所有 patch hunk 行数无截断。
3. **前端语法检查**（若改动了 JS）：使用 `node --check` 或系统 `jsc` 检查修改过的 `.js` 文件。
4. **编译验证**（若改动了原生助手或运行时）：执行 `python3 scripts/zelda.py build <game> helper`（或 `update`），确保退出码为 `0` 且无编译错误。
