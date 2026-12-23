# AdMob bottom banner

The main Home tab (`מימ קינג`, `screens/home/home.js`) can show one Google AdMob
banner at the bottom of the screen, just above the bottom tab bar. No other
screen shows it (the meme editor used to, before it moved to Home). There are
no interstitial, rewarded or app open ads.

## Turning ads on or off

Edit one line in `config/feature-flags.mjs`:

```js
export const ADMOB_BANNER_ENABLED = false; // true = ads on, false = ads off
```

It is committed as `true` on the `enable-admob-banner` branch (it was `false`
when the banner first shipped). To override it for one build without editing
code, set
`EXPO_PUBLIC_ADMOB_BANNER_ENABLED=true` (or `false`) in `.env.local` or in the
`env` of an EAS build profile. Expo inlines the value when it bundles the
JavaScript, so restart Metro after changing it.

The flag only lives in JavaScript, so a store build that already contains the
SDK can be switched with an EAS Update. The first build with the SDK needs a
new store release: the native fingerprint changes.

When the flag is off, the app does not load the ads library, does not gather
consent, does not initialize the Google Mobile Ads SDK and renders no banner
container. The SDK is still linked into the binary, and
`delayAppMeasurementInit` keeps it from starting on its own.

## How it works

- `app.json` configures the `react-native-google-mobile-ads` plugin with the
  Android and iOS AdMob app IDs, Google's SKAdNetwork identifiers
  ([list](https://developers.google.com/admob/ios/3p-skadnetworks); update it
  occasionally) and `delayAppMeasurementInit`.
- `config/admob.mjs` holds the banner ad unit IDs. Development builds
  (`__DEV__`) request Google's test unit (`TestIds.ADAPTIVE_BANNER`); release
  builds request the real unit for the platform.
- `components/ad-banner/ad-banner.tsx`: at launch, `App.tsx` calls
  `prepareAds()`, which shows Google's UMP consent form where AdMob requires
  one, then initializes the SDK only if `canRequestAds` is true. The banner is
  a large anchored adaptive banner. It takes no space until an ad loads, and
  collapses to nothing if loading fails.
- Close button: once an ad has loaded, a slim 32 pt bar appears directly above
  the ad with a `×` button at the trailing edge (right in LTR, left in RTL,
  accessibility label `Close ad`). The button sits in its own bar with a
  divider, so it never overlaps or touches the ad. While the ad is loading, or
  if it fails, the whole container has zero height, so there is no empty bar.
  Tapping `×` unmounts the banner for the rest of the app session: the
  dismissed flag lives at module level, so it survives tab switches and
  remounts, and resets when the app restarts.
- Bottom inset: by default `AdBanner` adds no padding below the ad, because on
  the Home tab the bottom tab bar below it already covers the home-indicator
  safe area. Pass `withBottomInset` only if the banner is ever placed on a
  screen that reaches the bottom edge of the display.
- Web uses `ad-banner.web.tsx`, which renders nothing. Expo Go and builds
  without the native module render nothing instead of crashing. To see test
  ads, use a development build (`yarn android` / `yarn ios`).

## Before shipping with ads on

AdMob:

- Link both AdMob apps to their store listings.
- Create a European regulations (GDPR) message and, if you want one, a US
  state regulations message under Privacy & messaging. Without the GDPR
  message, users in the EEA, UK and Switzerland get no ads.
- Publish `https://memeking.co.il/app-ads.txt` containing
  `google.com, pub-1972007363803663, DIRECT, f08c47fec0942fa0`, and keep
  memeking.co.il as the developer website on both store listings.
- The embedded website still loads AdSense (see
  [Trackers in the embedded website](android-play-release.md#trackers-in-the-embedded-website)).
  Remove it inside the app or register the WebView with the Mobile Ads SDK.

Google Play Console (`memeking.exp.component`):

- App content > Ads: answer **Yes, my app contains ads**.
- App content > Advertising ID: the SDK adds the
  `com.google.android.gms.permission.AD_ID` permission, so declare that the
  app uses the advertising ID for **Advertising or marketing**. This applies as
  soon as a build with the SDK is uploaded, even with the flag off.
- Data safety: add what the Google Mobile Ads SDK collects and shares,
  following [Google's disclosure guide](https://developers.google.com/admob/android/privacy/play-data-disclosure):
  approximate location (IP address), app interactions, diagnostics and crash
  logs, and device or other IDs (advertising ID, app set ID), for advertising,
  analytics and fraud prevention.

App Store Connect (`com.memeking.ios`):

- App Privacy: add the data types in
  [Google's iOS disclosure guide](https://developers.google.com/admob/ios/privacy/data-disclosure)
  (coarse location, advertising data, product interaction, diagnostics, device
  ID), used for third-party advertising and analytics. The SDK ships its own
  privacy manifest.
- The app does not show the App Tracking Transparency prompt, so the SDK
  never gets the IDFA. To request it, add `userTrackingUsageDescription` to the
  plugin options in `app.json` and ask for tracking permission before
  `prepareAds()`.
