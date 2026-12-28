import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Dernier recours : l'app a planté. Sans thème ni police, qui peuvent être la cause. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 16, backgroundColor: '#FBF6EC' }}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: '#0E2F33' }}>Tere s’est arrêtée</Text>
      <Text style={{ fontSize: 17, lineHeight: 24, color: '#0E2F33' }}>Rien n’est perdu : tes modifications sont gardées sur ce téléphone. Relance l’écran, et si ça recommence, montre ce message :</Text>
      <Text selectable style={{ fontSize: 15, color: '#48605F' }}>
        {error.message}
      </Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 52, borderRadius: 26, backgroundColor: '#006D77', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#FFFDF7', fontSize: 17, fontWeight: '700' }}>Relancer</Text>
      </Pressable>
    </View>
  );
}
