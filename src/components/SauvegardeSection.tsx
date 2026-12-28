import { View } from 'react-native';

import { useData } from '@/data/DataProvider';
import { useTrip } from '@/data/TripProvider';
import { makeBackup, readBackup, restoreBackup } from '@/domain/backup';
import { Alert } from '@/lib/alert';
import { longDate, plural } from '@/lib/dates';
import { pickText, shareText } from '@/lib/files';
import { spacing } from '@/theme/themes';

import { showError } from './PhotoStrip';
import { Section } from './ui/Bits';
import { Button } from './ui/Button';
import { Text } from './ui/Text';

export function SauvegardeSection() {
  const { store } = useData();
  const { trip } = useTrip();

  async function restore() {
    const text = await pickText();
    if (!text) return;
    const { backup, count, error } = readBackup(text, trip.id);
    if (!backup) return Alert.alert('Restauration impossible', error ?? undefined);
    Alert.alert(`Restaurer la sauvegarde du ${longDate(backup.fait_le, true)} ?`, `${plural(count, 'ligne')} reprendront leur ancienne valeur, sur vos deux téléphones. Ce qui a été ajouté depuis reste en place.`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Restaurer', style: 'destructive', onPress: () => void restoreBackup(store, backup).then(() => Alert.alert('C’est restauré'), showError) },
    ]);
  }

  return (
    <Section title="Sauvegarde">
      <Text>Un fichier avec tout le voyage : étapes, idées, dépenses, préparatifs, journal. Les photos et documents n’y sont pas.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Télécharger" icon="download" kind="secondary" small onPress={() => makeBackup(store).then((b) => shareText(`tere-sauvegarde-${b.fait_le.slice(0, 10)}.json`, 'application/json', JSON.stringify(b))).catch(showError)} />
        <Button title="Restaurer" icon="refresh" kind="secondary" small onPress={() => restore().catch(showError)} />
      </View>
    </Section>
  );
}
