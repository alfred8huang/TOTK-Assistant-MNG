# 塞尔达系列构建中心（王国之泪 NS1 / NS2 助手与补丁集）

本仓库仅包含 **开源补丁、原生 macOS/iPadOS 液态玻璃助手源码与一键构建脚本**，**不包含任何游戏本体、romfs、存档或密钥**。使用前请先准备你自己的合法 romfs 与上游 `MacNativeGames` 源码。

> **不想自己看文档配环境？**  
> 直接克隆仓库，把根目录的 [`AI_SETUP_PROMPT.md`](./AI_SETUP_PROMPT.md) 全文复制发给你的 **WorkBuddy / DeepSeek / Codex / Cursor**，让 AI 自动识别你的本机路径、NS1/NS2 版本并完成安装与自检。

## 实机效果预览（NS2 原生 Liquid Glass 双悬浮窗）

| 左侧 Duo 金手指 / 许愿 / 蓝图 + 右侧 Duo 完整地图 | 左侧 Duo 金手指 + 右上角 50% 透明圆形迷你雷达 |
| :---: | :---: |
| ![双侧 Duo 浮窗：金手指与完整实时地图](./docs/screenshots/totk-ns2-duo-map-cheats.jpg) | ![双侧浮窗：金手指与圆形迷你雷达](./docs/screenshots/totk-ns2-duo-cheats-miniradar.jpg) |

## NS1 与 NS2 功能对照

| 功能模块 | NS1 版本（`王国之泪/补丁/`） | NS2 版本（`王国之泪/NS2补丁/`） | 说明 |
| --- | --- | --- | --- |
| 原生启动器与实时地图 | 支持 | 支持 | 含神庙图解、路书与局域网 / Tailscale 扫码副屏 |
| 双悬浮球与 50% 迷你雷达 | 基础支持 | 完整支持 | 含鼠标穿透圆形雷达与 iPhone Duo 竖向侧边控制条 |
| 金手指与双向同步 | 基础支持（`cheats.txt`） | 完整支持（`cheats_ns2.txt`） | NS2 支持启动前预设与游戏内实时双向同步 |
| 许愿台与属性 / 天气控制台 | 完整支持 | 完整支持 | NS1 整合于 `1-王国之泪整合与蓝牙补丁.patch` + `src/Wish.swift`；NS2 依赖 `8-控制台与许愿.patch`，读档进入海拉鲁后生效 |
| 蓝图库与热导入 | 离线改档 + 空位修复 | 离线改档 + 在线 `.cai` 热导入 | 整合进第二悬浮球，与金手指/许愿台共存 |
| 画质与全量渲染选项 | 基础显示配置 | MetalFX / 4K / 5K + 高级渲染 | 启动器直连游戏内 `graphics-*.txt`，双向同步 |

## 环境前提（macOS）

- Apple Silicon Mac（推荐 macOS 26 / 27 启用原生 Liquid Glass，旧版系统自动回退毛玻璃材质）
- 仅需安装 Xcode Command Line Tools（`xcode-select --install`），**无需安装完整 Xcode**
- 已有上游 `MacNativeGames` 源码与合法提取的游戏 romfs

## 快速开始（3 步）

1. **备份 romfs**：首次操作前建议先运行 `王国之泪/4-保护与备份romfs.command`。
2. **确认本机目录**：检查 `scripts/zelda.py` 中的默认安装路径（`DISK`），改为你自己的游戏安装目录（或直接交给 AI 按 `AI_SETUP_PROMPT.md` 自动适配）。
3. **运行构建脚本**：
   - 首次安装：`王国之泪/1-首次安装.command`
   - 上游更新或补丁改动后：`王国之泪/2-更新并编译.command`
   - 仅更新地图、攻略或助手 UI：`王国之泪/3-只更新助手.command`

## iPad / iPhone 生态说明

- **零门槛副屏（推荐）**：Mac 端开启局域网 / Tailscale 共享后，iPad / iPhone 使用 Safari 扫码并「添加到主屏幕」即可作为全屏实时副屏使用，无需签名。
- **内容与原生壳解耦（GitHub OTA 同步）**：后续地图点位、路线攻略、神庙图解、蓝图库等内容更新均落在 `王国之泪/助手源码/web/` 与 `攻略/` 目录，iPad 端只需从 GitHub 同步内容目录即可热更新，无需反复重编重签 `.ipa`。
- **iPad 原生单进程移植**：请先阅读 [`IPAD_PORTING_RESEARCH.md`](./IPAD_PORTING_RESEARCH.md) 中的沙盒与静态补丁约束。
