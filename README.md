# Fashion Check — OLLIE v2.2.1

A standalone personal fashion magazine for the phone. All 24 looks and 48 portraits are packaged as local assets; no application Internet or storage permissions are requested. Runway source links open in the user's installed browser, and notes export through Android's document picker.

- Package: `com.ollie.styleedit`
- Version: 2.2.1 (version code 7)
- Minimum Android: 8.0 / API 26
- Target / compile SDK: 35
- No third-party runtime libraries.
- JavaScript interface restricted to the packaged magazine, with network content blocked.
- Saved looks, owned pieces and notes use the same storage key and format as 1.0.1, so an in-place update keeps them.

## How the magazine works

- 33 pages: a cover that changes with the month, contents, the cut, four seasons of six stories, wardrobe, and behind the pages.
- Swipe sideways to turn a page, scroll down to read a story, run a thumb along the bottom edge to flick through the issue.
- Saving a look folds its corner. Tapping an outfit opens a pinch-to-zoom view with runway and everyday versions.
- The wardrobe page ranks looks by how many of their pieces are owned and suggests the pieces that help most.
- Aa opens reading settings: three text sizes, and white or evening paper. They are stored in WebView storage only.
- The native shell adds haptic ticks (`tick`) and carries each page's colour behind the system bars (`setPageColour`). Back closes the zoom view, then goes to the contents, the cover, and out.

## Startup recovery in 1.0.1

- Loads the bundled HTML directly at its previous origin, with an alternate packaged-file loading mode.
- Shows a native loading indicator and waits for the workbook to report ready.
- Handles WebView renderer loss and offers Retry and Copy error details if the workbook fails to open.
- Preserves the application ID and signing key for an in-place update. The exact cause of the Samsung crash warning could not be established without a device crash log.

## Project structure

- `workbook/content.js`: looks, seasons, pieces and sources.
- `workbook/magazine.js`: art direction, page templates, page turning and saved state.
- `workbook/magazine.css`, `workbook/index.template.html`, `workbook/fonts/`: design, shell and typefaces (SIL Open Font License).
- `workbook/photos/`: photographs used in the app, made from `workbook/images/` by `scripts/prepare-photography.py`.
- `workbook/editorial/`: larger editorial portraits for selected looks, made page-ready by `scripts/prepare-editorial.py`.
- `scripts/assemble-workbook.cjs`: packs everything into a single offline HTML file.
- `src/main/`: Android WebView activity, manifest and native resources.
- `tests/`: `test-workbook.cjs` needs only Node; `test-browser.cjs` drives the magazine in a phone-sized Chromium and needs Playwright.

## Preview the magazine

```sh
node tests/test-workbook.cjs   # assembles, then checks
node tests/test-browser.cjs
```

Open `src/main/assets/index.html` in a browser. It is the exact HTML used in the app.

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

To build a copy that installs next to the original app, for example when the original signing key is not available, also set `APP_ID=com.ollie.fashioncheck`. It starts with empty saves and notes.

## Verification

- APK compiled and linked against API 35, DEX built with D8, signature verified with schemes v2 and v3.
- Both test files pass. No emulator or physical Android device was available, so haptics, tilt, system bar colours and installation still need checking on a phone.
