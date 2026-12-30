#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
node scripts/assemble-workbook.cjs
: "${ANDROID_BUILD_TOOLS:?Set ANDROID_BUILD_TOOLS to Android SDK build-tools directory}"
: "${ANDROID_PLATFORM_JAR:?Set ANDROID_PLATFORM_JAR to Android 35 android.jar}"
: "${KEYSTORE:?Set KEYSTORE to the app private signing key}"
: "${KEYSTORE_PASSWORD_FILE:?Set KEYSTORE_PASSWORD_FILE to file containing its password}"
KEY_ALIAS="${KEY_ALIAS:-styleedit}"
# Set APP_ID to install a copy next to the original app, for example when signing with a different key.
APP_ID="${APP_ID:-com.ollie.styleedit}"
APK="deliverables/Fashion-Check-v2.2.0.apk"
BT="$ANDROID_BUILD_TOOLS"
rm -rf build
mkdir -p build/classes build/dex deliverables
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -source 1.8 -target 1.8 -bootclasspath "$ANDROID_PLATFORM_JAR:$BT/core-lambda-stubs.jar" -d build/classes $(find src/main/java -name '*.java')
else
  javac -source 8 -target 8 -bootclasspath "$ANDROID_PLATFORM_JAR:$BT/core-lambda-stubs.jar" -d build/classes $(find src/main/java -name '*.java')
fi
"$BT/aapt2" compile --dir src/main/res -o build/resources.zip
"$BT/aapt2" link -I "$ANDROID_PLATFORM_JAR" --manifest src/main/AndroidManifest.xml -A src/main/assets --min-sdk-version 26 --target-sdk-version 35 --rename-manifest-package "$APP_ID" --version-code 6 --version-name 2.2.0 -o build/base.apk build/resources.zip
"$BT/d8" --min-api 26 --lib "$ANDROID_PLATFORM_JAR" --output build/dex $(find build/classes -name '*.class')
zip -q -X -j build/base.apk build/dex/classes.dex
"$BT/zipalign" -f -p 4 build/base.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass "file:$KEYSTORE_PASSWORD_FILE" --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$APK" build/aligned.apk
"$BT/apksigner" verify --verbose --print-certs "$APK"
"$BT/zipalign" -c 4 "$APK"
