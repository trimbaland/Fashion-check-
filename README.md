# Fashion Check — OLLIE · Style Edit v1.0.1

A standalone personal fashion workbook built around the existing 2027 HTML file. Contains all 24 looks and 48 portraits, packaged as local assets. No application Internet or storage permissions are requested. Runway source links open in the user's installed browser, and workbook notes export through Android's document picker.

- Package: `com.ollie.styleedit`
- Version: 1.0.1 (version code 2)
- Minimum Android: 8.0 / API 26
- Target / compile SDK: 35
- No third-party runtime libraries.
- JavaScript interface restricted to the packaged workbook, with network content blocked.
- Favourites, wardrobe checks and notes are mirrored to app-private native preferences and WebView DOM storage; previous in-app notes migrate from the original HTTPS origin where available. A separate HTML browser session is not automatically imported.

## Startup recovery in 1.0.1

- Loads the bundled HTML directly at its previous origin, with an alternate packaged-file loading mode.
- Shows a native loading indicator and waits for the workbook to report ready.
- Handles WebView renderer loss and offers Retry and Copy error details if the workbook fails to open.
- Preserves the application ID and signing key for an in-place update. The exact cause of the Samsung crash warning could not be established without a device crash log.

## Project structure

- `workbook/index.template.html`: editable editorial workbook, styling, look data and interactions.
- `workbook/images/`: eight generated image sheets containing the 48 runway/everyday portraits. Original reference photographs are not included.
- `scripts/assemble-workbook.cjs`: packages the workbook and images as a single offline HTML file.
- `src/main/`: Android WebView activity, manifest, and native resources.
- `tests/`: JavaScript regression tests.

## Preview the workbook

Use Node.js 18+ and run:

```sh
node scripts/assemble-workbook.cjs
node tests/test-workbook.cjs
```

Open `src/main/assets/index.html` in a modern browser. The generated file is self-contained; it is also the exact HTML used in the app.

## Build

Use Node.js 18+, Android SDK Platform 35, Android Build Tools 35, Java 8-compatible compilation, zip, and the original dedicated app signing key. The release signing key and passwords are deliberately excluded from Git; never commit them. For local testing only, use a separate test key. Such a test APK cannot update the existing signed app. Set:

```bash
export ANDROID_BUILD_TOOLS="/path/to/android-sdk/build-tools/35.0.0"
export ANDROID_PLATFORM_JAR="/path/to/android-sdk/platforms/android-35/android.jar"
export KEYSTORE="/secure/path/styleedit-signing.p12"
export KEYSTORE_PASSWORD_FILE="/secure/path/password.txt"
export KEY_ALIAS=styleedit
./build.sh
```

Optional: set `ECJ_JAR` to an Eclipse compiler JAR for environments without javac. For future releases, increment the version code and version name in the manifest and build script. Keep the same package and signing identity, or Android will reject in-place updates.

## Verification

- APK compiled and linked against API 35; DEX built with D8.
- Signature verified using Android APK Signature Schemes v2 and v3.
- Verified 4-byte ZIP alignment and APK archive integrity.
- Original 8 image sheets match the browser workbook exactly, including all 48 portraits.
- JavaScript model-level tests check 24 unique look dialogs, seasons, favourites, wardrobe, notes, zoom, the native export bridge call, readiness handshake, state migration, invalid state, and storage fallback.
- Manifest checked: regular launchable Activity; no requested permissions.
- No emulator or physical Android device available in the build environment. Actual installation, rendering, document-picker and lifecycle behaviour still need device testing.

Run the interaction logic test with `node tests/test-workbook.cjs` from the repository root. This assembles the workbook first. The model-level tests are not a substitute for installation testing on a Galaxy S24.
