import { useState } from 'react';
import { Share, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { SauvegardeSection } from '@/components/SauvegardeSection';
import { SignOutButton } from '@/components/SignOutButton';
import { StorageSection } from '@/components/StorageSection';
import { SyncSection } from '@/components/SyncSection';
import { TripDatesForm, type DatesDraft } from '@/components/TripDatesForm';
import { Panel, Section, SwitchRow } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { SubScreen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { useData } from '@/data/DataProvider';
import { datesProblem, updateTrip } from '@/data/tripActions';
import { useTrip } from '@/data/TripProvider';
import { GUARDS } from '@/domain/guards';
import { longDate } from '@/lib/dates';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

export default function ReglagesScreen() {
  const { profile, partner, couple } = useAuth();
  const { theme, choice, setChoice } = useTheme();
  const c = theme.colors;
  const { store } = useData();
  const { trip } = useTrip();
  const [draft, setDraft] = useState<DatesDraft | null>(null);
  const problem = draft ? datesProblem(draft) : null;

  return (
    <SubScreen title="Réglages">
      <Section title={couple?.name ?? 'Notre espace'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Avatar name={profile?.display_name} url={profile?.avatar_url} size={48} />
          <Avatar name={partner?.display_name} url={partner?.avatar_url} size={48} color={c.primary} />
          <Text style={{ flex: 1 }}>{partner ? `${profile?.display_name || 'Moi'} et ${partner.display_name || 'ma moitié'}` : 'En attente de l’autre téléphone.'}</Text>
        </View>
        {couple && !partner ? (
          <Panel>
            <Text variant="caption">Code à saisir sur l’autre téléphone</Text>
            <Text variant="title" selectable accessibilityLabel={`Code ${couple.invite_code.split('').join(' ')}`} style={{ letterSpacing: 6 }}>
              {couple.invite_code}
            </Text>
            <Button title="Envoyer le code" kind="secondary" small icon="share" onPress={() => Share.share({ message: `Rejoins-moi sur Tere avec le code ${couple.invite_code}` }).catch(() => {})} />
          </Panel>
        ) : null}
      </Section>

      <Section title="Dates du voyage">
        {draft ? (
          <>
            <TripDatesForm value={draft} onChange={setDraft} />
            {problem ? <Text tone="danger">{problem}</Text> : null}
            <Text variant="caption" tone="muted">
              Les échéances des préparatifs suivent le départ. Les étapes gardent leurs dates.
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                title="Enregistrer"
                small
                disabled={!!problem}
                onPress={async () => {
                  await updateTrip(store, trip, { ...draft, start_on: draft.start_on!, end_on: draft.end_on! });
                  setDraft(null);
                }}
              />
              <Button title="Annuler" small kind="ghost" onPress={() => setDraft(null)} />
            </View>
          </>
        ) : (
          <>
            {trip.leave_on ? <Text>Départ de la maison : {longDate(trip.leave_on, true)}</Text> : null}
            <Text>Arrivée à Tahiti : {longDate(trip.start_on, true)}</Text>
            <Text>Départ de Tahiti : {longDate(trip.end_on, true)}</Text>
            {trip.home_on ? <Text>Retour à la maison : {longDate(trip.home_on, true)}</Text> : null}
            <Button title="Modifier les dates" small kind="secondary" icon="edit" style={{ alignSelf: 'flex-start' }} onPress={() => setDraft({ leave_on: trip.leave_on, start_on: trip.start_on, end_on: trip.end_on, home_on: trip.home_on })} />
          </>
        )}
      </Section>

      <Section title="Thème">
        <Segmented
          label="Thème"
          value={choice}
          onChange={setChoice}
          options={[
            { value: 'auto', label: 'Téléphone' },
            { value: 'lagon', label: 'Lagon' },
            { value: 'nuit', label: 'Nuit' },
          ]}
        />
      </Section>

      <Section title="Garde-fous">
        <Text tone="muted">Tere signale ce qui cloche dans l’itinéraire. Coupe ce qui te gêne, pour vous deux.</Text>
        <View>
          {GUARDS.map((g, i) => {
            const off = trip.guards_off ?? [];
            return (
              <SwitchRow
                key={g.kind}
                title={g.label}
                last={i === GUARDS.length - 1}
                value={!off.includes(g.kind)}
                onChange={(on) => updateTrip(store, trip, { guards_off: on ? off.filter((k) => k !== g.kind) : [...off, g.kind] })}
              />
            );
          })}
        </View>
      </Section>

      <SyncSection />
      <SauvegardeSection />
      <StorageSection />
      <SignOutButton />
    </SubScreen>
  );
}
