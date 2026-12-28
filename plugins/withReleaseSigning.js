/**
 * Plugin Expo : signe l'APK release avec le keystore de Tere quand il est fourni.
 *
 * Le workflow GitHub Actions décode le keystore (secret ANDROID_KEYSTORE_BASE64) puis passe
 * le chemin et les mots de passe en propriétés Gradle :
 *   -PTERE_STORE_FILE=… -PTERE_STORE_PASSWORD=… -PTERE_KEY_ALIAS=… -PTERE_KEY_PASSWORD=…
 * Sans ces propriétés (build local), la release reste signée avec la clé de debug.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING_BLOCK = `
        release {
            if (project.hasProperty('TERE_STORE_FILE')) {
                storeFile file(TERE_STORE_FILE)
                storePassword TERE_STORE_PASSWORD
                keyAlias TERE_KEY_ALIAS
                keyPassword TERE_KEY_PASSWORD
            }
        }`;

function applySigning(gradle) {
  if (gradle.includes('TERE_STORE_FILE')) return gradle;
  // 1. Ajoute la config "release" à côté de "debug" dans signingConfigs.
  const withConfig = gradle.replace(/(signingConfigs\s*\{\s*\n\s*debug\s*\{[^}]*\})/, `$1${SIGNING_BLOCK}`);
  // 2. Le buildType release utilise la clé Tere si elle est fournie.
  const withRelease = withConfig.replace(
    /(release\s*\{[^{}]*?)signingConfig signingConfigs\.debug/,
    "$1signingConfig project.hasProperty('TERE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
  );
  if (withRelease === gradle || !withRelease.includes('signingConfigs.release')) {
    throw new Error('withReleaseSigning : impossible de modifier android/app/build.gradle (modèle inattendu).');
  }
  return withRelease;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applySigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.applySigning = applySigning;
