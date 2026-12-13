#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
find design web contracts -name node_modules -prune -o -name dist -prune -o -name '*.d2' -print0 |
  xargs -0 -P 2 -n 1 bash -c 'd2 --dark-theme 200 "$1" "${1%.d2}.svg"' render
