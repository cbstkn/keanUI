#!/usr/bin/env bash
# The home panel's gallery screen: its synthetic house and its registration under the guards.
# The screen itself compiles and runs under every guard in ./check gallery.
set -euo pipefail
cd "$(dirname "$0")/../../.."
node --test --test-isolation=none web/angular/gallery/test/home-demo.test.mjs web/angular/gallery/test/home-ui.test.mjs
