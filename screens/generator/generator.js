import { Alert, Platform, StyleSheet, View } from 'react-native';

import AdBanner from '../../components/ad-banner/ad-banner';
import BaseWebview from '../../components/webview/webview';
import React from 'react';
import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';

import { parseEditorMessage } from './message.mjs';

async function writeMeme(base64) {
	const file = new File(Paths.cache, `memeking-${Date.now()}.png`);
	await file.write(base64, { encoding: 'base64' });
	return file;
}

const modes = {
	upload: {
		path: 'standalone-generator/cropper/111',
		getInjectedJs: ({ image } = {}) => `window.cropperImage = '${image}';`,
	},
	clean: {
		path: 'standalone-generator/clean-slate/111',
	},
};

export default function Generator({ route }) {
	const mode = route.params.mode;
	const image = route.params.image;
	const path = route.params.path;

	const onSave = async data => {
		try {
			// expo-media-library requires WRITE_EXTERNAL_STORAGE to be granted up to Android 12L (API 32).
			if (Platform.OS === 'ios' || (Platform.OS === 'android' && Platform.Version < 33)) {
				const permission = await MediaLibrary.requestPermissionsAsync(true);
				if (!permission.granted) {
					Alert.alert('אוי', 'איך נשמור מם בלי הרשאות אבאלה? תנו לי הרשאות בהגדרות של המכשיר');
					return;
				}
			}
			const file = await writeMeme(data);
			await MediaLibrary.Asset.create(file.uri);
			Alert.alert('מברוק', 'המם נשמר בהצלחה לגלריה');
		} catch {
			Alert.alert('אוי', 'לא הצלחנו לשמור את המם, פנו אלינו במייל: nirbenya@gmail.com');
		}
	};

	const onShare = async data => {
		try {
			const file = await writeMeme(data);
			await Sharing.shareAsync(file.uri, { mimeType: 'image/png' });
		} catch {
			Alert.alert('אוי', 'לא הצלחנו לשתף את המם.');
		}
	};

	const onPostMessage = event => {
		const message = parseEditorMessage(event.nativeEvent.data);
		if (message?.action === 'share') return onShare(message.base64);
		if (message?.action === 'save') return onSave(message.base64);
	};

	return (
		<View style={styles.container}>
			<BaseWebview
				onMessage={onPostMessage}
				path={path || modes[mode].path}
				injectedJavaScript={modes[mode]?.getInjectedJs?.({ image })}
			/>
			<AdBanner />
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
});
