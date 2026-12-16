// The editor sends raw PNG data for saves and a JSON envelope for shares.
const prefix = 'data:image/png;base64,';

export function parseEditorMessage(data) {
	if (typeof data !== 'string') return null;
	if (data.startsWith(prefix) && data.length > prefix.length) {
		return { action: 'save', base64: data.slice(prefix.length) };
	}
	try {
		const { postMessageType, value } = JSON.parse(data);
		if (
			postMessageType === 'MEME_SHARE' &&
			typeof value === 'string' &&
			value.startsWith(prefix) &&
			value.length > prefix.length
		) {
			return { action: 'share', base64: value.slice(prefix.length) };
		}
	} catch {
		// Ignore unrelated WebView messages.
	}
	return null;
}
