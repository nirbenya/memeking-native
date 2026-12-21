import React from 'react';
import { Platform, TurboModuleRegistry, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { canShowBanner, getBannerAdUnitId } from '../../config/admob.mjs';
import { isAdmobBannerEnabled } from '../../config/feature-flags.mjs';

type AdsModule = typeof import('react-native-google-mobile-ads');

// The library looks up its native modules as soon as it is imported, which
// throws where they are missing (Expo Go, a build made before the dependency
// was added). Only require it when the flag is on and the module exists.
function loadAdsModule(): AdsModule | null {
	const hasNativeModule = isAdmobBannerEnabled && TurboModuleRegistry.get('RNGoogleMobileAdsModule') != null;
	if (!canShowBanner({ enabled: isAdmobBannerEnabled, platform: Platform.OS, hasNativeModule })) return null;
	try {
		return require('react-native-google-mobile-ads');
	} catch {
		return null;
	}
}

const ads = loadAdsModule();

let adsReady: Promise<boolean> | undefined;

async function initializeAds(ads: AdsModule): Promise<boolean> {
	try {
		await ads.AdsConsent.gatherConsent();
	} catch {
		// A failed consent update still leaves getConsentInfo() with a safe answer.
	}
	try {
		const { canRequestAds } = await ads.AdsConsent.getConsentInfo();
		if (!canRequestAds) return false;
		await ads.default().initialize();
		return true;
	} catch {
		return false;
	}
}

// Gathers Google UMP consent (shows the form only where AdMob requires it),
// then initializes the SDK. Resolves false when ads must not be requested;
// the next call then tries again.
export function prepareAds(): Promise<boolean> {
	if (!ads) return Promise.resolve(false);
	adsReady ??= initializeAds(ads).then(ok => {
		if (!ok) adsReady = undefined;
		return ok;
	});
	return adsReady;
}

export default function AdBanner() {
	if (!ads) return null;
	return <Banner ads={ads} />;
}

function Banner({ ads }: { ads: AdsModule }) {
	const insets = useSafeAreaInsets();
	const [canRequestAds, setCanRequestAds] = React.useState(false);
	const [isLoaded, setIsLoaded] = React.useState(false);
	const [hasFailed, setHasFailed] = React.useState(false);

	React.useEffect(() => {
		let active = true;
		void prepareAds().then(ok => active && setCanRequestAds(ok));
		return () => {
			active = false;
		};
	}, []);

	if (!canRequestAds || hasFailed) return null;

	return (
		<View style={{ alignItems: 'center', backgroundColor: 'white', paddingBottom: isLoaded ? insets.bottom : 0 }}>
			<ads.BannerAd
				unitId={getBannerAdUnitId({
					platform: Platform.OS,
					isDev: __DEV__,
					testUnitId: ads.TestIds.ADAPTIVE_BANNER,
				})}
				size={ads.BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
				onAdLoaded={() => setIsLoaded(true)}
				onAdFailedToLoad={() => setHasFailed(true)}
			/>
		</View>
	);
}
