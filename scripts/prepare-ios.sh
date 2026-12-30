#!/usr/bin/env bash
# Shared by the local development client and the isolated simulator tests.
# Prepare native dependencies only. Each caller chooses its own build flags.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Local iOS builds require macOS." >&2
  exit 1
fi

if [[ ! -f node_modules/expo-modules-jsi/apple/scripts/build-xcframework.sh ]]; then
  echo "Run npm ci in the project root before preparing iOS." >&2
  exit 1
fi

ensure_framework() {
  local framework="$1"
  local build="$2"
  local sync="$3"
  if [[ -f "$framework/Info.plist" ]]; then
    return
  fi
  echo "Building $(basename "$framework") (this compiles Rust for the simulator and device)..."
  bash "$build"
  bash "$sync"
}

ensure_framework \
  "$ROOT/packages/react-native-secp-native/ios/SecpNative.xcframework" \
  "$ROOT/native-secp-poc/scripts/build-secp-xcframework.sh" \
  "$ROOT/packages/react-native-secp-native/scripts/sync-xcframework.sh"

# Keep the per-build timestamp out of the tracked release record.
mkdir -p "$ROOT/native-engine-ffi/target"
BSV_RS_PIN_FILE="$ROOT/native-engine-ffi/target/BSV-RS-PIN.md" ensure_framework \
  "$ROOT/packages/react-native-engine-native/ios/EngineNative.xcframework" \
  "$ROOT/native-engine-ffi/scripts/build-engine-xcframework.sh" \
  "$ROOT/packages/react-native-engine-native/scripts/sync-xcframework.sh"

# Xcode 26 rejects SWIFT_RETURNS_RETAINED on these constructors because the
# type is not marked SWIFT_SHARED_REFERENCE. Dropping the annotation lets the
# ExpoModulesJSI xcframework rebuild. Only the installed copy in node_modules is changed.
SCHEDULER_H="$ROOT/node_modules/expo-modules-jsi/apple/Sources/ExpoModulesJSI-Cxx/include/RuntimeScheduler.h"
if [[ -f "$SCHEDULER_H" ]] && grep -q "SWIFT_RETURNS_RETAINED RuntimeScheduler" "$SCHEDULER_H"; then
  sed -i '' 's/SWIFT_RETURNS_RETAINED RuntimeScheduler/RuntimeScheduler/g' "$SCHEDULER_H"
fi
# Xcode 26 enables NonisolatedNonsendingByDefault, which turns the package's
# JavaScriptActor closures into `sending` errors. Leave the package in Swift 6
# mode (Swift 5 mode misparses its regex literals) and turn that feature off
# for the nested xcframework rebuild only.
BUILD_SH="$ROOT/node_modules/expo-modules-jsi/apple/scripts/build-xcframework.sh"
if ! grep -q NonisolatedNonsendingByDefault "$BUILD_SH"; then
  python3 - "$BUILD_SH" <<'PY'
import sys
from pathlib import Path
path = Path(sys.argv[1])
text = path.read_text()
needle = "    CLANG_ENABLE_CODE_COVERAGE=NO"
insert = (
    '    OTHER_SWIFT_FLAGS="\\$(inherited) -Xcc -isystem -Xcc $(xcrun --sdk iphonesimulator --show-sdk-path)/usr/include/c++/v1 -Xfrontend -disable-upcoming-feature -Xfrontend NonisolatedNonsendingByDefault" \\\n'
    '    SWIFT_ENABLE_EXPLICIT_MODULES=NO \\\n'
    '    CLANG_ENABLE_EXPLICIT_MODULES=NO \\\n'
    '    OTHER_CFLAGS="-isystem $(xcrun --sdk iphonesimulator --show-sdk-path)/usr/include/c++/v1" \\\n'
)
if needle not in text:
    raise SystemExit(f"did not find coverage flag in {path}")
path.write_text(text.replace(needle, insert + needle, 1))
PY
fi
