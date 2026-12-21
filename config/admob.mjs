export const BANNER_AD_UNIT_IDS = {
	android: 'ca-app-pub-1972007363803663/5722493011',
	ios: 'ca-app-pub-1972007363803663/4108185131',
};

export function getBannerAdUnitId({ platform, isDev, testUnitId }) {
	if (isDev) return testUnitId;
	return BANNER_AD_UNIT_IDS[platform];
}

export function canShowBanner({ enabled, platform, hasNativeModule }) {
	return Boolean(enabled && BANNER_AD_UNIT_IDS[platform] && hasNativeModule);
}
