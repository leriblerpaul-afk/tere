import { useState } from 'react';
import { View } from 'react-native';

import { TauxDollar } from '@/components/budget/TauxDollar';
import { Row, Section } from '@/components/ui/Bits';
import { SubScreen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import type { Currency } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { CURRENCIES, eur, eurCentsToXpf, formatMinor, parseAmount, rateFor, toEurCents, XPF_RATE_MICRO } from '@/lib/money';
import { spacing } from '@/theme/themes';

const REPERES = [500, 1000, 2000, 5000, 10000, 20000];

export default function ConvertisseurScreen() {
  const { trip } = useTrip();
  const [text, setText] = useState('1000');
  const [from, setFrom] = useState<Currency>('XPF');
  const minor = parseAmount(text, from);
  const rate = rateFor(from, trip.usd_rate_micro);
  const cents = minor !== null && rate ? toEurCents(minor, from, rate) : null;
  return (
    <SubScreen title="Convertir" modal>
      <View style={{ gap: spacing.md }}>
        <TextField label="Montant" value={text} onChangeText={setText} keyboardType="decimal-pad" autoFocus selectTextOnFocus style={{ fontSize: 30, fontFamily: 'TereTitre-SemiBold', minHeight: 64 }} />
        <Segmented label="Monnaie" value={from} onChange={setFrom} options={CURRENCIES.map((x) => ({ value: x, label: x }))} />
        {from === 'USD' ? <TauxDollar error="Indique le taux pour convertir." /> : null}
        <Text variant="title" tabular accessibilityLiveRegion="polite">
          {cents === null ? '…' : from === 'EUR' ? formatMinor(eurCentsToXpf(cents), 'XPF') : eur(cents)}
        </Text>
        {from === 'USD' && cents !== null ? <Text tone="muted">{formatMinor(eurCentsToXpf(cents), 'XPF')}</Text> : null}
      </View>
      <Section title="Repères">
        <View>
          {REPERES.map((n, i) => (
            <Row key={n} title={formatMinor(n, 'XPF')} last={i === REPERES.length - 1} right={<Text variant="label" tabular>{eur(toEurCents(n, 'XPF', XPF_RATE_MICRO))}</Text>} />
          ))}
        </View>
      </Section>
      <Text variant="caption" tone="muted">
        Le franc pacifique a une parité fixe : 1 000 XPF valent 8,38&nbsp;€, et 1&nbsp;€ vaut environ 119,33&nbsp;XPF. Ta banque peut ajouter des frais.
      </Text>
    </SubScreen>
  );
}
