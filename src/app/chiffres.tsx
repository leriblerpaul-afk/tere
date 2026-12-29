import { useState } from 'react';
import { View } from 'react-native';

import { showError } from '@/components/PhotoStrip';
import { Panel } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import { useTrip } from '@/data/TripProvider';
import { chiffres } from '@/domain/chiffres';
import { momentOf } from '@/domain/timeline';
import { imageDe, LIVRE_POSSIBLE, partager } from '@/lib/livre';
import { eur } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { radius, spacing } from '@/theme/themes';

/** Des tissus différents d'une case à l'autre, comme un patchwork. */
const TISSUS = ['tahiti', 'moorea', 'borabora', 'huahine', 'maupiti', 'rangiroa', 'tikehau', 'fakarava', 'hivaoa', 'tahaa'].map(ile);

export default function ChiffresScreen() {
  const d = useTrip();
  const { moment, today } = momentOf(d.trip, useNow());
  const [occupe, setOccupe] = useState(false);
  const { liste, depense } = chiffres(d, today);
  if (moment === 'avant')
    return (
      <SubScreen title="Le voyage en chiffres">
        <EmptyState title="Le compteur démarre au départ" message="Îles, kilomètres, heures en mer, photos, rêves réalisés : tout se comptera ici pendant le voyage." motif="nacre" />
      </SubScreen>
    );
  const envoyer = async () => {
    setOccupe(true);
    try {
      await partager(await imageDe({ genre: 'chiffres', chiffres: liste }), 'Notre voyage en chiffres.jpg');
    } catch (e) {
      showError(e);
    }
    setOccupe(false);
  };
  return (
    <SubScreen title="Le voyage en chiffres">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {liste.map((x, n) => {
          const t = TISSUS[n % TISSUS.length];
          return (
            <View key={x.id} accessible accessibilityLabel={`${x.valeur} ${x.nom}`} style={{ flexGrow: 1, flexBasis: '46%', minHeight: 118, justifyContent: 'flex-end', backgroundColor: t.fond, borderRadius: radius.lg, padding: spacing.md }}>
              <Text variant="title" style={{ color: t.encre, fontSize: 40, lineHeight: 44 }}>
                {x.valeur}
              </Text>
              <Text variant="label" style={{ color: t.encre }}>
                {x.nom}
              </Text>
            </View>
          );
        })}
      </View>
      {depense ? (
        <Panel>
          <Text variant="caption" tone="muted">
            Votre plus belle dépense
          </Text>
          <Text variant="subheading">
            {depense.titre}, {eur(depense.cents)}
          </Text>
          <Text variant="caption" tone="muted">
            Visible seulement ici, jamais sur l’image partagée.
          </Text>
        </Panel>
      ) : null}
      {LIVRE_POSSIBLE && liste.length ? <Button title="Partager en image" icon="photo" loading={occupe} onPress={envoyer} /> : null}
      <Text variant="caption" tone="muted" center>
        Tere compte ce qui est noté dans l’app. Les kilomètres sont à vol d’oiseau.
      </Text>
    </SubScreen>
  );
}
