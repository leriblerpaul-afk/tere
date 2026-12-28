import { useState } from 'react';

import { TextField } from '@/components/ui/TextField';
import { useData } from '@/data/DataProvider';
import { updateTrip } from '@/data/tripActions';
import { useTrip } from '@/data/TripProvider';
import { parseRate, rateText } from '@/domain/expense';

/** Taux du dollar, saisi à la main et partagé. Aucun taux par défaut : il change chaque jour. */
export function TauxDollar({ error }: { error?: string }) {
  const { store } = useData();
  const { trip } = useTrip();
  const [text, setText] = useState(() => rateText(trip.usd_rate_micro));
  const bad = text.trim() && !parseRate(text) ? 'Un nombre comme 0,92.' : null;
  return (
    <TextField
      label="1 dollar vaut, en euros"
      value={text}
      onChangeText={(t) => {
        setText(t);
        const r = parseRate(t);
        if (r && r !== trip.usd_rate_micro) updateTrip(store, trip, { usd_rate_micro: r });
      }}
      keyboardType="decimal-pad"
      placeholder="Regarde le taux du jour de ta banque"
      error={bad ?? (trip.usd_rate_micro ? null : error)}
    />
  );
}
