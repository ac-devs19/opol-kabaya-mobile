const { withAndroidManifest } = require("@expo/config-plugins");

const OPTIONAL_FEATURES = [
  "android.hardware.screen.portrait",
  "android.hardware.wifi",
];

const withOptionalHardwareFeatures = (config) => {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    if (!manifest["uses-feature"]) {
      manifest["uses-feature"] = [];
    }

    OPTIONAL_FEATURES.forEach((featureName) => {
      const existing = manifest["uses-feature"].find(
        (feature) => feature.$["android:name"] === featureName,
      );

      if (existing) {
        existing.$["android:required"] = "false";
      } else {
        manifest["uses-feature"].push({
          $: {
            "android:name": featureName,
            "android:required": "false",
          },
        });
      }
    });

    return config;
  });
};

module.exports = withOptionalHardwareFeatures;
