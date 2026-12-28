import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useSyncState } from '@/data/DataProvider';
import { formatBytes, STORAGE_QUOTA_BYTES } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/themes';

import { Section } from './ui/Bits';
import { Text } from './ui/Text';

interface Usage {
  tere_bytes: number;
  project_bytes: number;
  file_count: number;
}

/** Espace utilisé sur le 1 Go gratuit, partagé avec Tandem. */
export function StorageSection() {
  const c = useColors();
  const { lastSyncedAt } = useSyncState();
  const [usage, setUsage] = useState<Usage | 'offline' | null>(null);

  useEffect(() => {
    let alive = true;
    supabase
      .rpc('tere_storage_usage')
      .single<Usage>()
      .then(({ data, error }) => {
        if (alive) setUsage((prev) => (error || !data ? (prev ?? 'offline') : { tere_bytes: Number(data.tere_bytes), project_bytes: Number(data.project_bytes), file_count: Number(data.file_count) }));
      });
    return () => {
      alive = false;
    };
  }, [lastSyncedAt]);

  if (!usage || usage === 'offline') {
    return (
      <Section title="Espace de stockage">
        <Text tone="muted">{usage ? 'Visible avec une connexion.' : 'Calcul en cours…'}</Text>
      </Section>
    );
  }
  const pct = (n: number) => Math.min(100, (n / STORAGE_QUOTA_BYTES) * 100);
  const total = pct(usage.project_bytes);
  return (
    <Section title="Espace de stockage">
      <Text>
        Tere : {formatBytes(usage.tere_bytes)}, {usage.file_count} fichier{usage.file_count > 1 ? 's' : ''}. Avec Tandem : {formatBytes(usage.project_bytes)} sur 1 Go.
      </Text>
      <View accessibilityRole="progressbar" accessibilityLabel="Espace utilisé" accessibilityValue={{ min: 0, max: 100, now: Math.round(total) }} style={{ height: 12, borderRadius: radius.pill, backgroundColor: c.surfaceAlt, overflow: 'hidden', flexDirection: 'row' }}>
        <View style={{ width: `${pct(usage.tere_bytes)}%`, backgroundColor: c.primary }} />
        <View style={{ width: `${Math.max(0, total - pct(usage.tere_bytes))}%`, backgroundColor: total > 85 ? c.danger : c.sun }} />
      </View>
    </Section>
  );
}
