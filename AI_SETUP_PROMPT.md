# AI 协助安装、排错与内容同步 Prompt（直接复制发给 WorkBuddy / DeepSeek / Cursor / Codex）

拿到本仓库后，把下面对应场景的整段文字直接发给你的 AI 助手即可，无需手动排查路径或编译细节。

## 场景 A：首次在本机安装 / 更新《王国之泪》Mac 版（NS1 或 NS2）

```markdown
请先阅读当前仓库根目录的 `AGENTS.md` 和 `README.md`，严格遵守里面的全部安全红线与编译规范，然后帮我在本机完成《王国之泪》助手与补丁的安装/更新。

【我的本机信息（请先自动搜索探测，不确定再向我确认）】
- 我玩的版本是：NS1 / NS2（请根据我本机已安装的 `.app` 或 romfs 自动识别）
- 我的 `MacNativeGames` 源码目录与游戏 `.app` 安装目录：请先在本机常用路径和外置卷（`/Volumes/`、`~/Desktop`、`~/`）自动搜索定位，找到后列出给我确认。

【执行步骤与硬红线】
1. 绝对不要删除或覆盖我现有的 romfs、存档（`progress.sav`）或已能正常运行的 `.app`。开始前请先确认路径并提醒我备份。
2. 自动全局搜索当前仓库脚本中所有硬编码的原作者本机路径（如 `/Volumes/Alfred-T5`、`/Users/alfred`、`scripts/zelda.py` 中的 `DISK` 等），全部替换成我本机探测到的实际目录后再执行构建。
3. 根据我的版本选择对应资源：NS1 使用 `王国之泪/补丁/` + `cheats.txt`，NS2 使用 `王国之泪/NS2补丁/` + `cheats_ns2.txt`。
4. 在应用补丁前，先用 `git apply --check` 逐个验证补丁是否与我本机的 `MacNativeGames` 版本兼容。若出现少量上下文偏移，请只做最小化适配，不要大改上游逻辑。
5. 如果仅更新了地图、攻略或助手 UI，优先运行 `王国之泪/3-只更新助手.command`；如果是首次安装或改动了运行时补丁，则运行 `1-首次安装.command` 或 `2-更新并编译.command`。
6. 注意：本机可能只有 Xcode Command Line Tools，严禁在 `王国之泪/助手源码/ns2/*.swift` 中使用 `@State`。
7. 完成后必须跑完 `AGENTS.md` 中的全部自检（零 `@State`、JS 语法检查、编译退出码 0），并告诉我启动方式。
```

## 场景 B：上游 `MacNativeGames` 更新后补丁冲突 / 编译报错自动排错

```markdown
请先阅读仓库根目录的 `AGENTS.md`。我在更新 `MacNativeGames` 或运行编译脚本时遇到了报错，下面是完整终端输出：

<在这里粘贴终端报错日志>

【排错要求】
1. 不要删除我的 romfs 或游戏存档。
2. 先读完整构建日志（`.zelda-build/logs/totk_ns2.log` 或 `totk.log`），找到**第一个** `error:` 行再定位层级：① 补丁漂移或 hunk 行数截断（用 `python3 scripts/zelda.py patch-check totk_ns2` 验证）；② C/ObjC 运行时符号或头文件变化；③ Swift 助手编译问题（检查 `@State` 或 SDK 差异）。
3. 环境与输出路径排查先跑 `python3 scripts/zelda.py diagnose totk_ns2`；配置状态在 `.zelda-build/state/output.json` 与 `~/Library/Application Support/MacNativeGames/TOTK2`。
4. 修改补丁必须改 `王国之泪/NS2补丁/`（或 `补丁/`）里的 `.patch` 文件，**不要直接改 `.zelda-build/sources/` 下的缓存目录**，改完重新跑 `patch-check` 和 `build totk_ns2 update`（仅改助手 UI/网页则跑 `build totk_ns2 helper`）。
5. 给出最小化修复方案并执行验证，确保 `patch-check`、JS 语法检查和完整编译退出码为 0 后再回复我。
```

## 场景 C：iPad / iPhone 端内容同步与原生壳适配

```markdown
请先阅读本仓库的 `AGENTS.md` 和 `IPAD_PORTING_RESEARCH.md`。我想在 iPad / iPhone 上使用本仓库的地图、攻略与蓝图内容，请按以下原则协助我：

1. **内容与原生壳解耦（优先）**：地图点位、路书、神庙图解和蓝图数据位于 `王国之泪/助手源码/web/` 与 `攻略/`。请帮我整理或实现从本 GitHub 仓库拉取/同步静态内容包到 iPad 本地 `Application Support` / `Caches` 的机制（含版本校验与失败回退），以后更新攻略内容无需重新编译或重签 `.ipa`。
2. **局域网副屏**：如果我只是在 Mac 上玩游戏、用 iPad 当副屏，请优先确认 Mac 端局域网 / Tailscale 扫码服务正常即可。
3. **原生单进程约束**：如涉及 iPadOS 原生 Swift/C 代码编译，严格遵守 `IPAD_PORTING_RESEARCH.md` 边界，彻底隔离 `execv`、`DYLD_INSERT_LIBRARIES`、Mach 进程读写与运行时代码页改写，所有按钮热区 `≥ 44×44pt`，不依赖 `.onHover`。
```
