# MemeKing

Use Node 24 and Yarn Classic 1.22.22. The native projects are generated from
`app.json` with Expo SDK 58. Keep native configuration in Expo config or plugins
so it survives regeneration. Do not commit generated Android or iOS files.

## Development

```sh
nvm use
yarn install --frozen-lockfile
yarn typecheck
yarn test
npx expo-doctor
yarn start --go
```

Open the project in Expo Go for SDK 58. With a running Android emulator, press
`a` in Metro. To build the native app locally use `yarn android` or `yarn ios`.
The iOS build needs full Xcode, a simulator runtime and CocoaPods.

Development uses the hosted editor and API by default. To use local services,
set EXPO_PUBLIC_APP_URL and EXPO_PUBLIC_API_URL in .env.local. Include /api in
the API URL. Use an address reachable from the device. The bug report form
posts to the configured API.

## Ads

The main Home tab (`מימ קינג`) can show an AdMob bottom banner with a close
button. Set
`ADMOB_BANNER_ENABLED` in `config/feature-flags.mjs` to `true` to turn it on.
See [docs/admob.md](docs/admob.md) for the env override and store
declarations.

## Release checks

`yarn export` bundles both platforms. It does not compile native code.
For a local Android release test, use JDK 21 and an Android SDK with platform
37.0, build tools 36.0.0 and 37.0.0, NDK 27.1.12297006 and CMake 3.22.1.

```sh
npx expo prebuild --platform android --no-install
(cd android && NODE_ENV=production ./gradlew :app:bundleRelease :app:assembleRelease)
```

Local release builds use the debug key unless the `MEMEKING_UPLOAD_*` Gradle
properties point to the Play upload key. See
[docs/android-play-release.md](docs/android-play-release.md) for Android
signing, the Play listing, the Data safety draft and the Play Console
checklist. For store distribution, verify the existing EAS
project and credentials, including the Android upload key and Apple team.
Compare EAS remote versions to the highest numbers already uploaded to each store
before using the production profile with auto-increment.

```sh
npx eas-cli@latest build:version:get --platform android
npx eas-cli@latest build:version:get --platform ios
npx eas-cli@latest build --profile production --platform all
```

Test signed builds on both platforms before submitting. Check cold start,
Hebrew layout, category browsing, search, long-press preview, selecting and
canceling a photo, the blank editor, saving to Photos and the share sheet.
Updates use the production and preview channels with native runtime fingerprinting.
