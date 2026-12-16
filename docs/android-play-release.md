# Android release for Google Play

This covers the Android build of MemeKing 2.0.6 (versionCode 9) and what it
needs on Google Play as of December 2026.

## Play requirements and how the build meets them

| Requirement                                                                                                                                                                  | Status                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Target API level: since August 31, 2026, new apps and updates must target Android 16 (API 36) ([source](https://developer.android.com/google/play/requirements/target-sdk))  | `targetSdkVersion 36`, pinned with `expo-build-properties` in `app.json`.                                                                                                                                              |
| Compile SDK at or above the target                                                                                                                                           | `compileSdkVersion 37`, the React Native 0.88 default.                                                                                                                                                                 |
| 16 KB memory page sizes for apps targeting API 35+; updates that fail are blocked from February 1, 2027 ([source](https://developer.android.com/guide/practices/page-sizes)) | Expo SDK 58 / React Native 0.88 use AGP 9.2.1, NDK r27 with flexible page sizes, and 16 KB aligned prebuilt Hermes and React Native libraries. Native libraries are stored uncompressed (`extractNativeLibs="false"`). |
| Android App Bundle                                                                                                                                                           | `./gradlew :app:bundleRelease` (local) or EAS Build `production` profile produce `.aab`.                                                                                                                               |
| Play App Signing                                                                                                                                                             | Mandatory for new apps. Upload with an upload key. See [Signing](#signing).                                                                                                                                            |

Verified on the build from this branch:

- `bundletool dump manifest`: `package="com.memeking.native.android"`,
  `versionCode="9"`, `versionName="2.0.6"`, `minSdkVersion 24`,
  `targetSdkVersion 36`, `compileSdkVersion 37`.
- All 40 libraries in `lib/arm64-v8a` and `lib/x86_64` have 16 KB (`0x4000`)
  ELF LOAD segment alignment (`llvm-readelf -lW`).
- Every split APK that `bundletool build-apks` generates for arm64-v8a,
  x86_64 and the base passes `zipalign -c -P 16 4`.
- Permissions in the final manifest: `INTERNET`, `ACCESS_NETWORK_STATE`,
  `VIBRATE`, `WRITE_EXTERNAL_STORAGE` (max SDK 32, for saving memes on
  Android 12L and older) and the app's own
  `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. No photo, camera, microphone,
  location or overlay permissions. Photos are picked through the system
  photo picker.

To check a new build the same way:

```sh
java -jar bundletool.jar dump manifest --bundle=app-release.aab
unzip -o app-release.aab 'base/lib/*' -d /tmp/aab
for f in /tmp/aab/base/lib/{arm64-v8a,x86_64}/*.so; do
  echo "$f $($ANDROID_HOME/ndk/27.1.12297006/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf -lW "$f" | awk '/LOAD/{print $NF}' | sort -u | tr '\n' ' ')"
done
```

Play Console also shows a 16 KB compatibility result for each uploaded bundle
under App bundle explorer.

## Application ID and Play listing

The build uses applicationId **`com.memeking.native.android`**, the draft app
in Play Console. Until this change the codebase built
`memeking.exp.component`, which matches neither Play Console app.

| Play Console app                                     | Can this build go there?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `com.memeking.native.android` (draft)                | Yes. Nothing has been uploaded, so the first upload sets the upload key and versionCode 9 is accepted.                                                                                                                                                                                                                                                                                                                                                                                                   |
| `com.guru.filesys.webbrowser` ("Meme King", removed) | Not as is. The applicationId of a published app can never change, so this build would need `android.package` set to `com.guru.filesys.webbrowser`. Uploads must then be signed with that app's upload key (or a reset upload key, possible only if it is enrolled in Play App Signing), and the versionCode must be higher than any it ever shipped. Nothing in this repository ever used that ID; the website's analytics code suggests it was an earlier WebView wrapper (`window.isWebviewBasedApp`). |
| `memeking.exp.component`                             | Not in this Play account. Would need a new Play Console app.                                                                                                                                                                                                                                                                                                                                                                                                                                             |

`native` is a Java keyword, so `com.memeking.native.android` is not a valid
Gradle namespace. `plugins/with-android-namespace.js` keeps it as the
applicationId and compiles the generated Kotlin and `BuildConfig` under
`com.memeking.android`. Users and Play only ever see the applicationId.
`npx expo-doctor` reports a schema error for `android.package` because of the
same keyword rule. The warning does not affect prebuild, Gradle or EAS CLI,
which accepts the ID.

If you would rather use the old listing, or create a new app with an ID that
has no keyword in it, change `android.package` in `app.json`. For an ID without
a keyword, also remove the `with-android-namespace` plugin entry. Decide before
the first upload: an applicationId is permanent once a build is on Play.

## Signing

The repository contains no keystore or passwords. `.gitignore` excludes
`*.jks`, `*.keystore`, `*.p12`, `*.key` and the generated `android/`
directory.

Google Play App Signing holds the **app signing key** that signs what users
install. You sign uploads with an **upload key**. For a new app Play App
Signing is mandatory; when you create the first release, keep the default
"Let Google manage and protect your app signing key". The certificate of the
first AAB you upload becomes the registered upload key, so choose one of the
paths below and use it for every release.

### Option A: EAS Build (recommended)

`eas.json` already has a `production` profile with remote credentials.

1. Log in to the Expo account that owns project
   `7ad40ac7-8c47-474b-8920-2e49ddc53a3a`.
2. Run `npx eas-cli@latest credentials --platform android`. Because the
   applicationId is new, EAS has no keystore for it yet; let EAS generate one.
   Download a backup of it from the same menu and store it somewhere safe
   outside the repository.
3. Remote versioning (`appVersionSource: remote`, `autoIncrement`) ignores
   `versionCode` in `app.json`. Check it with
   `npx eas-cli@latest build:version:get --platform android`. If EAS asks to
   initialise it, accept 9 (the first build then uses 10), or set it with
   `build:version:set`.
4. `npx eas-cli@latest build --profile production --platform android`
   produces a signed `.aab`.

### Option B: local Gradle build

`plugins/with-android-upload-signing.js` adds an `upload` signing config to the
generated `android/app/build.gradle`. It reads four Gradle properties. Without
them, release builds fall back to the debug key, which Play rejects.

Create an upload key once and keep it out of the repository:

```sh
keytool -genkeypair -v -storetype PKCS12 -keystore ~/keys/memeking-upload.jks \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Add the properties to `~/.gradle/gradle.properties` (or export them as
`ORG_GRADLE_PROJECT_<name>` environment variables in CI):

```properties
MEMEKING_UPLOAD_STORE_FILE=/home/you/keys/memeking-upload.jks
MEMEKING_UPLOAD_STORE_PASSWORD=...
MEMEKING_UPLOAD_KEY_ALIAS=upload
MEMEKING_UPLOAD_KEY_PASSWORD=...
```

Then build, using JDK 21 and the Android SDK packages listed in the README:

```sh
npx expo prebuild --platform android --clean --no-install
(cd android && NODE_ENV=production ./gradlew :app:bundleRelease)
# output: android/app/build/outputs/bundle/release/app-release.aab
```

Confirm the signature before uploading with
`keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab`.

If an upload key is lost, the account owner can request an upload key reset on
the app's App signing page in Play Console (under App integrity).

## SDK audit

No third-party SDK in the app binary is on Google Play's list of
non-compliant or outdated SDKs, and nothing needed removing from the native
build. The full release runtime classpath (164 Maven artifacts, from
`./gradlew :app:dependencies --configuration releaseRuntimeClasspath`) and
`yarn.lock` contain:

- No Google Play services, Firebase, Play Billing Library, Play Core, Install
  Referrer, ad, analytics, attribution or crash-reporting SDKs.
- React Native 0.88.2, Hermes, Fresco (image loading), Expo SDK 58 modules,
  `react-native-webview` 14.0.1, `react-native-screens` and
  `react-native-safe-area-context`. The `com.facebook.*` artifacts are these
  open-source libraries, not the Facebook SDK.

The owner's Expo SDK 58 upgrade already removed the outdated SDKs from the
2022 build (Expo SDK 44, React Native 0.64, `expo-web-browser`,
`react-native-skeleton-content`, `react-query` 3).

Changes on this branch:

| Change                                                                                        | Why                                                                                                        |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| applicationId `memeking.exp.component` to `com.memeking.native.android`                       | Match the draft Play listing.                                                                              |
| Added `expo-build-properties` pinning targetSdk 36 / compileSdk 37                            | Keep the Play target level explicit.                                                                       |
| Blocked `READ_MEDIA_VISUAL_USER_SELECTED` and `SYSTEM_ALERT_WINDOW`                           | Unused. They came from `expo-media-library` and the Expo manifest template.                                |
| Ask for storage permission before saving on Android up to 12L (API 32), not only below API 30 | `expo-media-library` 58 refuses to save on API 30 to 32 without it, so saving failed on Android 11 and 12. |
| Upload-key signing plugin                                                                     | Lets a local build produce an uploadable AAB without committing secrets.                                   |
| versionCode 8 to 9                                                                            | New Android build. versionName stays 2.0.6, which is not on Play for Android yet.                          |

### Trackers in the embedded website

The editor screens load `https://memeking.co.il/standalone-generator/...` in a
WebView. Every page of that site loads:

- **AdSense** (`adsbygoogle.js`, `ca-pub-1972007363803663`). AdSense policy
  allows AdSense in an app WebView only through the WebView API for Ads
  (Google Mobile Ads SDK `MobileAds.registerWebView`), Chrome Custom Tabs or
  a Trusted Web Activity
  ([source](https://support.google.com/admanager/answer/6310245)). A plain
  WebView with AdSense is not compliant and can get the AdSense account
  restricted. If ads render in the app, the Play "Contains ads" answer is also
  Yes.
- **Universal Analytics** (`analytics.js`, `UA-77409180-1`) sends pageviews and
  events such as "Share meme action". Google stopped processing standard
  Universal Analytics properties in July 2023 (360 properties in July 2024),
  so the data is not used, but the requests still go to Google and must be
  declared while they continue.
- **Raven.js 3.18.1**, the retired Sentry client. It is loaded but never
  configured, so it sends no reports.

Recommended fix on the website, before the Play submission: skip these three
scripts when the page runs inside the app. The app sets `window.isNativeApp`
before page scripts run (`injectedJavaScriptBeforeContentLoaded` in
`components/webview/webview.js`), so the site's `<head>` can wrap the tags:

```html
<script>
	if (!window.isNativeApp) {
		// existing Google Analytics snippet, then:
		var ads = document.createElement('script');
		ads.async = true;
		ads.crossOrigin = 'anonymous';
		ads.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1972007363803663';
		document.head.appendChild(ads);
	}
</script>
```

Drop the Raven.js tag entirely. On the web, replace Universal Analytics with
GA4 if analytics are still wanted. To keep ads in the app instead, integrate the
WebView API for Ads; that adds the Google Mobile Ads SDK, which collects the
advertising ID and changes the Data safety answers below.

## Data safety draft

Based on the app code, its dependencies and the website it embeds, as of this
branch. Nir needs to confirm the server-side answers (what memeking.co.il
stores and for how long).

### What leaves the device

| Source                                      | Data                                                                                                       | Destination                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `expo-updates`                              | `EAS-Client-ID` (random per-install ID), runtime/update IDs, last launch error text, IDs of failed updates | Expo (`u.expo.dev`), Nir's service provider |
| Bug report screen                           | Message, optional name, optional email                                                                     | `memeking.co.il/api/user-report`            |
| Search screen and web editor                | Search terms, category and meme IDs, meme "rating" counter updates                                         | `memeking.co.il/api`                        |
| Web editor (until the website change above) | Pageviews and in-app events with the `_ga` cookie ID                                                       | Google Analytics                            |
| Web editor (until the website change above) | AdSense script with Google cookies, ad requests if ads render                                              | Google AdSense                              |

What stays on the device: photos chosen with the photo picker (the editor
crops and draws them on a local canvas; they are never uploaded), finished
memes (saved to the gallery or handed to the system share sheet at the user's
request) and the cache. There are no accounts, no location, no contacts and no
advertising ID. All traffic is HTTPS.

### Answers

Data collection and security:

- Does your app collect or share any of the required user data types? **Yes.**
- Is all of the user data collected by your app encrypted in transit? **Yes.**
- Do you provide a way for users to request that their data is deleted?
  **Yes**, by email to nirbenya@gmail.com (bug reports are the only personal
  data). Make sure the privacy policy says so. No account deletion URL is
  needed because the app has no accounts.

Data types, assuming the website stops loading AdSense and Analytics inside
the app:

| Data type                                                            | Collected / shared | Required or optional | Purposes                                                                                              |
| -------------------------------------------------------------------- | ------------------ | -------------------- | ----------------------------------------------------------------------------------------------------- |
| Personal info > Name                                                 | Collected          | Optional             | App functionality, Developer communications                                                           |
| Personal info > Email address                                        | Collected          | Optional             | App functionality, Developer communications                                                           |
| App activity > Other user-generated content (bug report message)     | Collected          | Optional             | App functionality, Developer communications                                                           |
| App activity > In-app search history                                 | Collected          | Required             | App functionality. Mark "processed ephemerally" only if the server does not keep or log search terms. |
| App info and performance > Crash logs (`expo-updates` launch errors) | Collected          | Required             | Analytics                                                                                             |
| Device or other IDs (`EAS-Client-ID`)                                | Collected          | Required             | App functionality, Analytics                                                                          |

None of it is shared: Expo processes data as a service provider, which Google
counts as collection, not sharing
([Expo's guidance](https://docs.expo.dev/eas-update/store-privacy-declarations/)).

If AdSense and Universal Analytics stay in the embedded pages, add:

| Data type                        | Collected / shared | Required or optional | Purposes                            |
| -------------------------------- | ------------------ | -------------------- | ----------------------------------- |
| App activity > App interactions  | Collected          | Required             | Analytics, Advertising or marketing |
| Device or other IDs (cookie IDs) | Collected          | Required             | Analytics, Advertising or marketing |

and answer Yes to "Contains ads".

## Play Console checklist for Nir

1. Pick the listing: upload to the draft `com.memeking.native.android`, or
   change `android.package` first (see [Application ID](#application-id-and-play-listing)).
2. Fix the embedded-site trackers (see [Trackers](#trackers-in-the-embedded-website))
   or plan for the extra Data safety and ads answers.
3. Build a signed AAB (EAS or local, see [Signing](#signing)), and keep a
   backup of the upload keystore outside the repository.
4. Install it on real devices before uploading, at least one on Android 16 and
   one on Android 11 or 12. Use `bundletool build-apks --connected-device` or
   an internal testing track. Check cold start, Hebrew right-to-left layout,
   status bar and navigation bar overlap (edge-to-edge is enforced for apps
   targeting API 36), the back gesture, categories, search, long-press
   preview, picking a photo, the blank editor, saving to the gallery and
   sharing.
5. In Play Console, for the chosen app:
    - Create the first release (internal testing first) and accept Play App
      Signing with a Google-managed key.
    - If Play Console asks for a closed test (12 testers for 14 days, required
      for some personal accounts before production access), run it.
    - App content: privacy policy URL (required; it must cover the Data safety
      answers and the deletion email), Ads declaration, App access (no login
      needed), content rating questionnaire, target audience (choose 13+ or
      older unless you want to meet the Families policy), Data safety from the
      draft above.
    - Store listing: Hebrew title and descriptions, 512x512 icon, 1024x500
      feature graphic, phone screenshots.
6. Check that App bundle explorer shows the bundle as 16 KB compatible, then
   roll out.

Nothing here has been uploaded or published.
