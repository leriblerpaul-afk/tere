import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useOuvrir } from '@/components/documents/Documents';
import { itemIcon, timeLabel } from '@/components/element/ItemRow';
import { Icon } from '@/components/Icon';
import { useFilesOf } from '@/components/PhotoStrip';
import { Row } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Couture } from '@/components/ui/Couture';
import { Text } from '@/components/ui/Text';
import type { TripFile } from '@/data/files';
import type { Item } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { attente, billetsDuMoment, type Billet as Trajet } from '@/domain/billet';
import { detail } from '@/domain/items';
import { hour, timeOf } from '@/lib/dates';
import { openMaps } from '@/lib/maps';
import { useColors } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

const ouvrirElement = (i: Item) => router.push({ pathname: '/element/[id]', params: { id: i.id } });

/** La veille et le jour d'un vol ou d'un ferry : l'heure, la référence, le billet et l'adresse, en tête de l'accueil. */
export function Billet({ now }: { now: Date }) {
  const { items } = useTrip();
  const [premier, ...suite] = billetsDuMoment(items, now);
  if (!premier) return null;
  return (
    <View>
      <Talon key={premier.item.id} billet={premier} />
      {suite.map(({ item, jour }, n) => (
        <Row key={item.id} icon={itemIcon(item)} title={`Ensuite : ${item.title}`} subtitle={[jour, timeLabel(item)].filter(Boolean).join(', ')} onPress={() => ouvrirElement(item)} last={n === suite.length - 1} />
      ))}
    </View>
  );
}

function Talon({ billet: { item, jour, dans } }: { billet: Trajet }) {
  const c = useColors();
  const docs = useFilesOf('item', item.id, 'document');
  const [copie, setCopie] = useState(false);
  const de = detail(item, 'de');
  const vers = detail(item, 'vers');
  const depart = item.place || de;
  const compagnie = [detail(item, 'compagnie'), detail(item, 'numero')].filter(Boolean).join(' ');
  const bagages = detail(item, 'bagages');
  const copier = async () => {
    await Clipboard.setStringAsync(item.booking_ref!);
    setCopie(true);
    setTimeout(() => setCopie(false), 2000);
  };
  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
      <View style={{ backgroundColor: c.sun, padding: spacing.lg, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name={itemIcon(item)} color={c.onSun} size={24} />
          <Text variant="label" style={{ color: c.onSun, flex: 1 }}>
            {[jour, attente(dans)].filter(Boolean).join(', ')}
          </Text>
        </View>
        <Text variant="title" accessibilityRole="header" tabular style={{ color: c.onSun }}>
          {timeOf(item.starts_at) ? hour(timeOf(item.starts_at)) : 'Dans la journée'}
        </Text>
        <Text variant="subheading" style={{ color: c.onSun }}>
          {de && vers ? `${de} vers ${vers}` : item.title}
        </Text>
      </View>
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        {compagnie || bagages || depart ? (
          <View>
            {compagnie ? <Text variant="label">{compagnie}</Text> : null}
            {depart ? <Text>Départ : {depart}</Text> : null}
            {bagages ? <Text>Bagages : {bagages}</Text> : null}
          </View>
        ) : null}
        {item.booking_ref ? (
          <>
            <Couture />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Text variant="caption" tone="muted">
                  Référence
                </Text>
                <Text variant="heading" selectable>
                  {item.booking_ref}
                </Text>
              </View>
              <Button title={copie ? 'Copiée' : 'Copier'} icon={copie ? 'check' : 'copy'} kind="ghost" small onPress={copier} />
            </View>
          </>
        ) : null}
        {docs.map((f, n) => (
          <OuvrirBillet key={f.id} file={f} seul={docs.length === 1} premier={n === 0} />
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {docs.length ? null : <Button title="Ajouter le billet" icon="file" small onPress={() => ouvrirElement(item)} />}
          {depart || item.lat !== null ? <Button title="Y aller" icon="pin" kind="ghost" small onPress={() => openMaps({ lat: item.lat, lng: item.lng, label: depart || item.title })} /> : null}
          {docs.length ? <Button title="Tout voir" icon="info" kind="ghost" small onPress={() => ouvrirElement(item)} /> : null}
        </View>
      </View>
    </View>
  );
}

function OuvrirBillet({ file, seul, premier }: { file: TripFile; seul: boolean; premier: boolean }) {
  const { ici, nom, ouvrir, vue } = useOuvrir(file);
  return (
    <View style={{ gap: 2 }}>
      <Button title={seul ? 'Ouvrir le billet' : nom} accessibilityLabel={`Ouvrir ${nom}`} icon="file" kind={premier ? 'primary' : 'secondary'} onPress={ouvrir} />
      <Text variant="caption" tone="muted" center>
        {ici ? 'Lisible même sans réseau' : 'Pas encore sur ce téléphone'}
      </Text>
      {vue}
    </View>
  );
}
