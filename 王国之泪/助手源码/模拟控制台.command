#!/bin/bash
# 冒充游戏组件，测试控制台（卢比/体力上限/天气/金手指分组）。先退出真正的游戏；Ctrl+C 结束。
cd "$(dirname "$0")"
python3 tools/wish/模拟组件.py --console "$@"
