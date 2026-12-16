const baseUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://memeking.co.il';

export default {
	baseUrl,
	apiBaseUrl: process.env.EXPO_PUBLIC_API_URL || `${baseUrl}/api`,
	isDevelopment: __DEV__,
};

export function imageUrl(path) {
	return path ? new URL(path, baseUrl).href : undefined;
}
