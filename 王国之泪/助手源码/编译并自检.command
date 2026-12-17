#!/bin/bash
cd "$(dirname "$0")"
./build.sh || exit 1
grep -q BUILD_OK build.log || { echo "编译失败，请把 build.log 发给 Claude。"; exit 1; }
echo "== 自检（不会启动游戏）=="
"out/王国之泪助手.app/Contents/MacOS/王国之泪助手" --selftest "$PWD/selftest.json"
echo "自检结束，代码 $?。可以关闭这个窗口。"
