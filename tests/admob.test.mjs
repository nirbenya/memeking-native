import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ADMOB_BANNER_ENABLED, isAdmobBannerEnabled, parseBooleanFlag } from '../config/feature-flags.mjs';
import { BANNER_AD_UNIT_IDS, canShowBanner, getBannerAdUnitId } from '../config/admob.mjs';

const testUnitId = 'ca-app-pub-3940256099942544/9214589741';

test('the banner flag is a boolean and follows the in-code default when no override is set', () => {
	assert.equal(typeof ADMOB_BANNER_ENABLED, 'boolean');
	if (process.env.EXPO_PUBLIC_ADMOB_BANNER_ENABLED === undefined) {
		assert.equal(isAdmobBannerEnabled, ADMOB_BANNER_ENABLED);
	}
});

test('the env override accepts true/false and 1/0 in any case', () => {
	for (const value of ['true', 'TRUE', ' True ', '1']) assert.equal(parseBooleanFlag(value, false), true);
	for (const value of ['false', 'FALSE', '0']) assert.equal(parseBooleanFlag(value, true), false);
});

test('an unset or unrecognized override keeps the in-code default', () => {
	for (const value of [undefined, null, '', 'yes', 'on', 1, true]) {
		assert.equal(parseBooleanFlag(value, false), false);
		assert.equal(parseBooleanFlag(value, true), true);
	}
});

test('the banner never shows while the flag is off', () => {
	for (const platform of ['android', 'ios', 'web']) {
		assert.equal(canShowBanner({ enabled: false, platform, hasNativeModule: true }), false);
	}
});

test('with the flag on, the banner needs a supported platform and the native module', () => {
	assert.equal(canShowBanner({ enabled: true, platform: 'android', hasNativeModule: true }), true);
	assert.equal(canShowBanner({ enabled: true, platform: 'ios', hasNativeModule: true }), true);
	assert.equal(canShowBanner({ enabled: true, platform: 'web', hasNativeModule: true }), false);
	assert.equal(canShowBanner({ enabled: true, platform: 'android', hasNativeModule: false }), false);
});

test('development builds use the Google test unit, release builds the real unit per platform', () => {
	assert.equal(getBannerAdUnitId({ platform: 'android', isDev: true, testUnitId }), testUnitId);
	assert.equal(getBannerAdUnitId({ platform: 'ios', isDev: true, testUnitId }), testUnitId);
	assert.equal(
		getBannerAdUnitId({ platform: 'android', isDev: false, testUnitId }),
		'ca-app-pub-1972007363803663/5722493011',
	);
	assert.equal(
		getBannerAdUnitId({ platform: 'ios', isDev: false, testUnitId }),
		'ca-app-pub-1972007363803663/4108185131',
	);
	assert.deepEqual(Object.keys(BANNER_AD_UNIT_IDS).sort(), ['android', 'ios']);
});

test('app.json configures the AdMob app IDs and keeps the Android release settings', () => {
	const { expo } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
	const plugin = expo.plugins.find(p => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads');
	assert.ok(plugin, 'react-native-google-mobile-ads plugin is configured');
	const options = plugin[1];
	assert.equal(options.androidAppId, 'ca-app-pub-1972007363803663~8434442953');
	assert.equal(options.iosAppId, 'ca-app-pub-1972007363803663~5808279617');
	assert.ok(options.skAdNetworkItems.includes('cstr6suwn9.skadnetwork'));
	assert.equal(new Set(options.skAdNetworkItems).size, options.skAdNetworkItems.length);

	assert.equal(expo.android.package, 'memeking.exp.component');
	assert.ok(expo.android.blockedPermissions.length > 0);
	assert.ok(expo.plugins.includes('./plugins/with-android-upload-signing'));
	const buildProperties = expo.plugins.find(p => Array.isArray(p) && p[0] === 'expo-build-properties');
	assert.equal(buildProperties[1].android.targetSdkVersion, 36);
	assert.equal(buildProperties[1].android.compileSdkVersion, 37);
});

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the banner renders only on the main Home tab, not in the meme editor', () => {
	const home = read('../screens/home/home.js');
	assert.ok(home.includes("import AdBanner from '../../components/ad-banner/ad-banner'"));
	assert.ok(home.includes('<AdBanner />'));
	assert.ok(!home.includes('withBottomInset'), 'Home sits above the tab bar, so no extra bottom inset');
	const others = ['generator/generator.js', 'popular/popular-container.js', 'search/search.js', 'categories/categories.js', 'gallery/gallery.js'];
	for (const path of others) {
		assert.ok(!read(`../screens/${path}`).includes('AdBanner'), `${path} should not render the banner`);
	}
});

test('the banner has a close button that only appears after the ad loads and dismisses for the session', () => {
	const banner = read('../components/ad-banner/ad-banner.tsx');
	assert.ok(banner.includes('accessibilityLabel="Close ad"'));
	assert.match(banner, /\{isLoaded && \(\s*<View style=\{styles\.closeBar\}>/);
	assert.ok(banner.includes('!isLoaded && styles.collapsed'));
	assert.ok(banner.includes('let dismissedForSession = false'));
	assert.ok(banner.includes('if (isDismissed || !canRequestAds || hasFailed) return null'));
	assert.ok(banner.includes('withBottomInset = false'));
});
