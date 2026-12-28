import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Complète app.json avec les valeurs fournies au moment du build (GitHub Actions) :
 * - TERE_VERSION : version affichée (ex. 1.2.0, tirée du tag v1.2.0)
 * - TERE_BUILD_NUMBER : numéro de build croissant (versionCode Android)
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'Tere',
  slug: config.slug ?? 'tere',
  version: process.env.TERE_VERSION || config.version || '1.0.0',
  android: { ...config.android, versionCode: Number(process.env.TERE_BUILD_NUMBER || '1') },
  plugins: [...(config.plugins ?? []), './plugins/withReleaseSigning'],
});
