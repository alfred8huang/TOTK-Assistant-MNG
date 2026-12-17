#!/usr/bin/env bash
set -euo pipefail
GAME_ROOT="$(cd "$(dirname "$0")" && pwd)"
source "$GAME_ROOT/../scripts/game_build_flow.sh"
run_game_build_and_deploy "update" "totk" "$GAME_ROOT" "$@"
