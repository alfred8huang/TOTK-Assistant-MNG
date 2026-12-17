#!/bin/bash
cd "$(dirname "$0")" || exit 1
exec python3 -B "./塞尔达构建中心.py"
