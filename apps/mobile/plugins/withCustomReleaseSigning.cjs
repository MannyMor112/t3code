const { withAppBuildGradle } = require("expo/config-plugins");

// Custom fork build: sign release APKs with the keystore CI writes from repository secrets,
// so every build installs over the previous one. Without the variables Gradle keeps Expo's
// default (debug) signing.
const MARKER = "// withCustomReleaseSigning";

const SIGNING_CONFIG = `
        release { ${MARKER}
            if (System.getenv("T3_CUSTOM_KEYSTORE_FILE")) {
                storeFile file(System.getenv("T3_CUSTOM_KEYSTORE_FILE"))
                storePassword System.getenv("T3_CUSTOM_KEYSTORE_PASSWORD")
                keyAlias System.getenv("T3_CUSTOM_KEY_ALIAS") ?: "t3custom"
                keyPassword System.getenv("T3_CUSTOM_KEYSTORE_PASSWORD")
            }
        }`;

module.exports = function withCustomReleaseSigning(config) {
  return withAppBuildGradle(config, (nextConfig) => {
    let gradle = nextConfig.modResults.contents;
    if (gradle.includes(MARKER)) return nextConfig;

    const signingConfigs = /signingConfigs\s*\{/;
    if (!signingConfigs.test(gradle))
      throw new Error("app/build.gradle has no signingConfigs block.");
    gradle = gradle.replace(signingConfigs, (match) => `${match}${SIGNING_CONFIG}`);

    const releaseBuildType =
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
    if (!releaseBuildType.test(gradle))
      throw new Error("app/build.gradle release build type does not use the debug signing config.");
    gradle = gradle.replace(
      releaseBuildType,
      (_match, prefix) =>
        `${prefix}signingConfig System.getenv("T3_CUSTOM_KEYSTORE_FILE") ? signingConfigs.release : signingConfigs.debug`,
    );

    nextConfig.modResults.contents = gradle;
    return nextConfig;
  });
};
