#!/usr/bin/env bash
set -euo pipefail
GAME_ROOT="$(cd "$(dirname "$0")" && pwd)"
source "$GAME_ROOT/../scripts/game_build_flow.sh"
run_helper_build "totk" "$GAME_ROOT"
