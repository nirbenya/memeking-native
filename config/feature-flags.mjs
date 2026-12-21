// Single source of truth for app feature flags.
//
// AdMob bottom banner: change `false` to `true` on the next line to turn ads on
// (or back to `false` to turn them off). When off, the banner is not rendered
// and the Google Mobile Ads SDK is never initialized or asked for ads.
export const ADMOB_BANNER_ENABLED = false;

// Accepts "true"/"1" and "false"/"0" (case-insensitive). Anything else,
// including an unset variable, keeps the fallback.
export function parseBooleanFlag(value, fallback) {
	const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
	if (normalized === 'true' || normalized === '1') return true;
	if (normalized === 'false' || normalized === '0') return false;
	return fallback;
}

// EXPO_PUBLIC_ADMOB_BANNER_ENABLED (for example in .env.local or an EAS build
// profile) overrides ADMOB_BANNER_ENABLED. Expo inlines it at bundle time, so
// the property must be read literally as below.
export const isAdmobBannerEnabled = parseBooleanFlag(
	process.env.EXPO_PUBLIC_ADMOB_BANNER_ENABLED,
	ADMOB_BANNER_ENABLED,
);
