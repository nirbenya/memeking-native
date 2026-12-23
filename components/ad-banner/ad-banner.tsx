import React from 'react';
import { Platform, Pressable, StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';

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

// Set when the user taps the close button. Lives at module level so the banner
// stays dismissed across tab switches and screen remounts for the rest of the
// app session, and comes back only after the app restarts.
let dismissedForSession = false;

type AdBannerProps = {
	// Adds the bottom safe-area inset (home indicator) below the ad. Leave it
	// off when the banner sits above the bottom tab bar, which already handles
	// that inset; turn it on only on a screen that reaches the bottom edge.
	withBottomInset?: boolean;
};

export default function AdBanner({ withBottomInset = false }: AdBannerProps) {
	if (!ads) return null;
	return <Banner ads={ads} withBottomInset={withBottomInset} />;
}

function Banner({ ads, withBottomInset }: { ads: AdsModule; withBottomInset: boolean }) {
	const [canRequestAds, setCanRequestAds] = React.useState(false);
	const [isLoaded, setIsLoaded] = React.useState(false);
	const [hasFailed, setHasFailed] = React.useState(false);
	const [isDismissed, setIsDismissed] = React.useState(dismissedForSession);
	const insets = useSafeAreaInsets();
	const bottomInset = withBottomInset ? insets.bottom : 0;

	React.useEffect(() => {
		let active = true;
		void prepareAds().then(ok => active && setCanRequestAds(ok));
		return () => {
			active = false;
		};
	}, []);

	if (isDismissed || !canRequestAds || hasFailed) return null;

	const dismiss = () => {
		dismissedForSession = true;
		setIsDismissed(true);
	};

	// Until the ad has loaded the whole container collapses to zero height, so
	// there is never an empty close bar. The ad view stays mounted (and keeps
	// its size) inside the collapsed container so it can still load.
	return (
		<View
			style={[styles.container, !isLoaded && styles.collapsed]}
			pointerEvents={isLoaded ? 'auto' : 'none'}
			accessibilityElementsHidden={!isLoaded}
			importantForAccessibility={isLoaded ? 'auto' : 'no-hide-descendants'}
		>
			{isLoaded && (
				<View style={styles.closeBar}>
					<Pressable
						onPress={dismiss}
						accessibilityRole="button"
						accessibilityLabel="Close ad"
						hitSlop={8}
						style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
					>
						<Text style={styles.closeIcon} allowFontScaling={false}>
							×
						</Text>
					</Pressable>
				</View>
			)}
			<View style={[styles.adFrame, { paddingBottom: isLoaded ? bottomInset : 0 }]}>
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
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		backgroundColor: 'white',
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: '#d0d0d0',
	},
	collapsed: {
		height: 0,
		overflow: 'hidden',
		borderTopWidth: 0,
	},
	// Slim strip above the ad. The close button sits at the trailing edge
	// (right in LTR, left in RTL) and never overlaps the ad below it.
	closeBar: {
		height: 32,
		flexDirection: 'row',
		justifyContent: 'flex-end',
		alignItems: 'center',
		paddingHorizontal: 8,
		backgroundColor: '#f2f2f2',
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: '#d0d0d0',
	},
	closeButton: {
		width: 28,
		height: 28,
		borderRadius: 14,
		alignItems: 'center',
		justifyContent: 'center',
	},
	closeButtonPressed: {
		backgroundColor: '#e0e0e0',
	},
	closeIcon: {
		fontSize: 22,
		lineHeight: 24,
		color: '#333333',
	},
	adFrame: {
		alignItems: 'center',
		backgroundColor: 'white',
	},
});
