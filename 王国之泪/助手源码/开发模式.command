#!/bin/bash
# 开发模式:助手直接读取源码里的 web 文件夹。改完 CSS/JS/HTML 后,在助手窗口按 ⌘R 就能看到,不用重新编译。
cd "$(dirname "$0")"
APP="out/王国之泪助手.app/Contents/MacOS/王国之泪助手"
[ -x "$APP" ] || { echo "还没有编译好的助手,请先运行 编译并自检.command。"; exit 1; }
echo "如果助手已经在菜单栏运行,请先退出(菜单栏 △ → 退出),否则端口会被占用。"
echo "开发模式已启动,读取: $PWD/web"
echo "改完网页后在助手窗口按 ⌘R 刷新。关闭这个窗口或按 Ctrl+C 退出。"
TOTK_WEB_DIR="$PWD/web" "$APP"
