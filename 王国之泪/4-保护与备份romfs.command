#!/usr/bin/env bash
set -euo pipefail
GAME_ROOT="$(cd "$(dirname "$0")" && pwd)"
source "$GAME_ROOT/../scripts/game_build_flow.sh"
run_romfs_tool "王国之泪" "$GAME_ROOT" "/Applications/王国之泪.app" "/Applications/Tears of the Kingdom.app"
