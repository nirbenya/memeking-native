const { withAppBuildGradle } = require('expo/config-plugins');

// Signs local release builds with the Play upload key when the MEMEKING_UPLOAD_*
// Gradle properties are set (for example in ~/.gradle/gradle.properties or as
// ORG_GRADLE_PROJECT_* environment variables). Without them, release builds keep
// the debug key, which Play rejects. EAS Build injects its own signing config.
const uploadSigningConfig = `
        if (findProperty('MEMEKING_UPLOAD_STORE_FILE')) {
            upload {
                storeFile file(findProperty('MEMEKING_UPLOAD_STORE_FILE'))
                storePassword findProperty('MEMEKING_UPLOAD_STORE_PASSWORD')
                keyAlias findProperty('MEMEKING_UPLOAD_KEY_ALIAS')
                keyPassword findProperty('MEMEKING_UPLOAD_KEY_PASSWORD')
            }
        }`;

function withAndroidUploadSigning(config) {
	return withAppBuildGradle(config, config => {
		let contents = config.modResults.contents;
		if (contents.includes('MEMEKING_UPLOAD_STORE_FILE')) return config;

		const signingConfigs = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
		const releaseSigning = /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/;
		if (!signingConfigs.test(contents) || !releaseSigning.test(contents)) {
			throw new Error('with-android-upload-signing: app/build.gradle template changed, update the plugin');
		}

		contents = contents.replace(signingConfigs, `$1${uploadSigningConfig}`);
		contents = contents.replace(
			releaseSigning,
			"$1signingConfig findProperty('MEMEKING_UPLOAD_STORE_FILE') ? signingConfigs.upload : signingConfigs.debug",
		);
		config.modResults.contents = contents;
		return config;
	});
}

module.exports = withAndroidUploadSigning;
