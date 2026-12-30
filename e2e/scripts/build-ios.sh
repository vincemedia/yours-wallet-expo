#!/usr/bin/env bash
# Release simulator build. Requires the vendored Rust xcframeworks, which are
# gitignored. Builds them when the Xcode/Rust toolchain is present and they
# are missing. Does not set RCT_USE_PREBUILT_RNCORE=0: that flag is only for
# dev-client builds, and this suite uses a Release binary.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

bash "$ROOT/scripts/prepare-ios.sh"

export EXPO_PUBLIC_E2E=1
export CI="${CI:-1}"
# Release binaries should stage the release precompiled slices. The default
# flavor is debug, which is what a Release xcodebuild then fails to resolve.
export EXPO_PRECOMPILED_FLAVOR=release
# Prebuild with the flag so the simulator allows loopback HTTP. This edits the
# committed ios/ project (NSAllowsLocalNetworking). Do not commit that diff.
npx expo prebuild --platform ios --no-install
# prebuild rewrites ios/Podfile from the template and drops the committed
# post_install override. Put explicit modules back off for every pod target.
python3 - <<'PY'
from pathlib import Path
path = Path("ios/Podfile")
text = path.read_text()
needle = "    react_native_post_install("
insert = """    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        build_config.build_settings['SWIFT_ENABLE_EXPLICIT_MODULES'] = 'NO'
        build_config.build_settings['CLANG_ENABLE_EXPLICIT_MODULES'] = 'NO'
      end
    end
    installer.pods_project.save
"""
if "CLANG_ENABLE_EXPLICIT_MODULES" not in text:
    if needle not in text:
        raise SystemExit("Podfile has no react_native_post_install call")
    # The override has to run after react_native_post_install returns, so
    # append it at the end of the post_install block by inserting before the
    # block's closing, which is the first '  end' after the call.
    idx = text.find(needle)
    end = text.find("\n  end\n", idx)
    if end < 0:
        raise SystemExit("could not find the end of post_install")
    text = text[:end] + "\n" + insert + text[end:]
    path.write_text(text)
PY
(
  cd ios
  pod install
)

# `expo run:ios` shells out to xcodebuild and keeps the entire stderr buffer in
# the Node process. On Xcode 16.4 that stderr is a blank
# "Could not resolve package dependencies" plus the whole target graph, and the
# Node process is killed before the .app exists. This workspace has no remote
# Swift packages (resolution prints an empty package list), so skip that step
# and build the simulator app directly.
# Not ios/build. React Native codegen writes ios/build/generated, and using
# that directory as derived data deletes those files before they compile.
DERIVED="$ROOT/e2e/output/ios-derived"
rm -rf "$DERIVED"
xcodebuild \
  -workspace "$ROOT/ios/YoursWallet.xcworkspace" \
  -scheme YoursWallet \
  -configuration Release \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$DERIVED" \
  -disableAutomaticPackageResolution \
  CODE_SIGNING_ALLOWED=NO \
  SWIFT_ENABLE_EXPLICIT_MODULES=NO \
  CLANG_ENABLE_EXPLICIT_MODULES=NO \
  build

APP="$DERIVED/Build/Products/Release-iphonesimulator/YoursWallet.app"
if [[ ! -d "$APP" ]]; then
  echo "Release simulator app was not produced at $APP" >&2
  find "$DERIVED" -name '*.app' -type d >&2 || true
  exit 1
fi

DEVICE="${E2E_IOS_DEVICE:-}"
if [[ -z "$DEVICE" ]]; then
  DEVICE="$(
    xcrun simctl list devices available |
      grep -E 'iPhone' |
      grep -v unavailable |
      sed -E 's/^[[:space:]]*([^(]+) \(.*/\1/' |
      sed 's/[[:space:]]*$//' |
      tail -1
  )"
fi
if [[ -z "$DEVICE" ]]; then
  echo "No iPhone simulator is available." >&2
  xcrun simctl list devices available >&2
  exit 1
fi
if ! xcrun simctl list devices booted | grep -q "$DEVICE"; then
  xcrun simctl boot "$DEVICE" || true
fi
xcrun simctl bootstatus "$DEVICE" -b
xcrun simctl install booted "$APP"
echo "Installed $APP on $DEVICE"
