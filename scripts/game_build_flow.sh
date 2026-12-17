#!/usr/bin/env bash
# Compatibility entry points used by the existing per-game command files.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CENTER_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

zelda_cli() {
  python3 -B "$SCRIPT_DIR/zelda.py" "$@"
}

run_helper_build() {
  zelda_cli build "$1" helper
}

run_game_build_and_deploy() {
  local mode="$1" game="$2"
  if [[ $# -ge 3 && "$3" != --* ]]; then
    shift 3  # Older wrappers pass their project path before CLI options.
  else
    shift 2
  fi
  zelda_cli build "$game" "$mode" "$@"
}

run_romfs_tool() {
  local game
  case "$1" in
    王国之泪) game=totk ;;
    荒野之息) game=botw ;;
    时之笛) game=oot ;;
    *) printf '未知游戏：%s\n' "$1" >&2; return 2 ;;
  esac
  zelda_cli backup-romfs "$game"
}
