import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MotifReveal } from '@/components/MotifReveal';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { signInWithGoogle } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/env';
import { frenchError } from '@/lib/errors';
import { spacing } from '@/theme/themes';

const FOND = '#006D77';
const ENCRE = '#FBF6EC';

export default function ConnexionScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onGoogle() {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(frenchError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: FOND, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl, paddingHorizontal: spacing.xl, justifyContent: 'space-between', overflow: 'hidden' }}>
      <View style={{ gap: spacing.sm }}>
        <Text variant="title" accessibilityRole="header" style={{ color: ENCRE, fontSize: 64, lineHeight: 68 }}>
          Tere
        </Text>
        <Text style={{ color: ENCRE, maxWidth: 300 }}>Votre voyage en Polynésie, du premier rêve au dernier coucher de soleil.</Text>
      </View>
      <View style={{ alignItems: 'center' }}>
        <MotifReveal id="tiare" fond={FOND} encre={ENCRE} size={Math.min(width * 1.05, height * 0.5, 460)} />
      </View>
      <View style={{ gap: spacing.md, width: '100%', maxWidth: 420, alignSelf: 'center' }}>
        {error ? (
          <Text center accessibilityLiveRegion="polite" style={{ color: ENCRE }}>
            {error}
          </Text>
        ) : null}
        {!isSupabaseConfigured ? (
          <Text center variant="caption" style={{ color: ENCRE }}>
            Il manque les clés Supabase dans cette version : voir docs/MISE-EN-ROUTE.md.
          </Text>
        ) : null}
        <Button title="Continuer avec Google" onPress={onGoogle} loading={loading} style={{ backgroundColor: '#0A1C33' }} />
        <Text center variant="caption" style={{ color: ENCRE }}>
          Le même compte que dans Tandem.
        </Text>
      </View>
    </View>
  );
}
