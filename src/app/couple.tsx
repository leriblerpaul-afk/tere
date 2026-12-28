import { useState } from 'react';

import { SignOutButton } from '@/components/SignOutButton';
import { Button } from '@/components/ui/Button';
import { Panel, Section } from '@/components/ui/Bits';
import { SubScreenPlain } from '@/components/ui/Plain';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { frenchError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

/** Compte sans espace à deux (rare : l'espace de Tandem est repris tel quel). */
export default function CoupleScreen() {
  const { profile, refresh, unreachable } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | 'retry' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: 'create' | 'join') {
    setError(null);
    setBusy(kind);
    try {
      const { error: e } = kind === 'create' ? await supabase.rpc('create_couple', { couple_name: 'Nous deux' }) : await supabase.rpc('join_couple', { code: code.trim().toUpperCase() });
      if (e) throw e;
      await refresh();
    } catch (e) {
      setError(frenchError(e));
    } finally {
      setBusy(null);
    }
  }

  if (unreachable) {
    return (
      <SubScreenPlain title="Il faut du réseau pour la première fois" footer={<SignOutButton />}>
        <Text>Tere doit retrouver votre espace à deux une seule fois. Ensuite, tout marche hors ligne.</Text>
        <Button
          title="Réessayer"
          loading={busy === 'retry'}
          onPress={async () => {
            setBusy('retry');
            await refresh();
            setBusy(null);
          }}
        />
      </SubScreenPlain>
    );
  }

  return (
    <SubScreenPlain title={`Bienvenue${profile?.display_name ? `, ${profile.display_name}` : ''}`} footer={<SignOutButton />}>
      <Text>Ce compte n’a pas encore d’espace à deux. Si vous utilisez déjà Tandem, vérifie que tu as choisi le même compte Google.</Text>
      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Panel>
        <Section title="Rejoindre avec un code">
          <TextField
            label="Code à 6 caractères"
            hint="Il s’affiche dans les Réglages de l’autre téléphone."
            value={code}
            onChangeText={(t) => setCode(t.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            style={{ fontSize: 26, letterSpacing: 6, textAlign: 'center' }}
          />
          <Button title="Rejoindre" onPress={() => run('join')} loading={busy === 'join'} disabled={busy !== null || code.length !== 6} />
        </Section>
      </Panel>
      <Button title="Créer notre espace" kind="secondary" onPress={() => run('create')} loading={busy === 'create'} disabled={busy !== null} />
    </SubScreenPlain>
  );
}
