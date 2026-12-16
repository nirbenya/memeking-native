const { withAppBuildGradle, withMainActivity, withMainApplication } = require('expo/config-plugins');

// The Play listing's applicationId (android.package) contains `native`, a Java
// keyword, which AGP rejects as a namespace. Keep the applicationId and compile
// the generated code under a separate, valid namespace.
function withAndroidNamespace(config, { namespace }) {
	const applicationId = config.android?.package;
	if (!namespace || !applicationId || namespace === applicationId) return config;

	config = withAppBuildGradle(config, config => {
		config.modResults.contents = config.modResults.contents.replace(
			/namespace\s+['"][^'"]+['"]/,
			`namespace '${namespace}'`,
		);
		return config;
	});

	const setKotlinPackage = config => {
		config.modResults.contents = config.modResults.contents.replace(/^package\s+\S+/m, `package ${namespace}`);
		return config;
	};
	config = withMainActivity(config, setKotlinPackage);
	config = withMainApplication(config, setKotlinPackage);
	return config;
}

module.exports = withAndroidNamespace;
