import { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { MotifReveal } from '@/components/MotifReveal';
import { Couture } from '@/components/ui/Couture';
import { Button } from '@/components/ui/Button';
import { SubScreen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import type { Stage } from '@/data/tables';
import { useData, useSyncState } from '@/data/DataProvider';
import { ensureLocal } from '@/data/fileRemote';
import { allFiles, type TripFile } from '@/data/files';
import { ile } from '@/content/iles';
import { useTrip } from '@/data/TripProvider';
import { aUneCarte } from '@/domain/explorer';
import { momentOf } from '@/domain/timeline';
import { previsible } from '@/domain/meteo';
import { dayOf, longDate, plural } from '@/lib/dates';
import { localUri } from '@/lib/files';
import { CARTE_POSSIBLE, cartesAbsentes, telechargerCarte } from '@/lib/carteDetail';
import { appHorsLigne } from '@/lib/horsLigne';
import { Storage } from '@/lib/kv';
import { chargerMeteo } from '@/lib/meteo';
import { localAt } from '@/lib/tz';
import { useNow } from '@/lib/useNow';
import { useColors } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

const CLE = 'tere.pret';
const ilesDuVoyage = (stages: Stage[]) => [...new Set(stages.map((s) => s.island))].filter(aUneCarte);
const absents = (files: TripFile[]) => files.filter((f) => !localUri(f.id, f.mime));
/** `_tour` force un nouveau contrôle après chaque téléchargement. */
const manquants = (files: TripFile[], _tour: number) => absents(files);

interface Bilan {
  synchro: boolean;
  app: boolean;
  conseil: string | null;
  meteo: 'oui' | 'non' | 'trop-tot';
  /** Îles du voyage dont la carte détaillée manque. */
  cartes: string[];
}

/** Tout ramener sur ce téléphone avant de perdre le réseau, et dire clairement ce qui manque. */
export default function PretScreen() {
  const c = useColors();
  const now = useNow();
  const { store, engine, syncNow } = useData();
  const sync = useSyncState();
  const { trip, stages, items, files } = useTrip();
  const [tour, setTour] = useState(0);
  const [avance, setAvance] = useState<{ fait: number; total: number } | null>(null);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [dernier, setDernier] = useState(() => Storage.getItemSync(CLE));

  const photos = files.filter((f) => f.kind === 'photo');
  const docs = files.filter((f) => f.kind === 'document');
  const photosAbsentes = manquants(photos, tour).length;
  const docsAbsents = manquants(docs, tour).length;
  const attente = files.filter((f) => f.pending).length + sync.pending;

  async function preparer() {
    setBilan(null);
    setAvance({ fait: 0, total: 0 });
    await syncNow().catch(() => {});
    const synchro = engine.state.status === 'idle';
    // Les documents d'abord : ce sont eux qu'on montre à l'embarquement.
    const liste = absents((await allFiles(store)).sort((a, b) => a.kind.localeCompare(b.kind)));
    let fait = 0;
    const file = [...liste];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        for (let f = file.shift(); f; f = file.shift()) {
          await ensureLocal(f);
          setAvance({ fait: ++fait, total: liste.length });
        }
      }),
    );
    const { today } = momentOf(trip, new Date());
    const iles = [...new Set(stages.filter((s) => previsible(s.arrive_on, s.depart_on, today)).map((s) => s.island))];
    const meteo = iles.length ? ((await Promise.all(iles.map((x) => chargerMeteo(x, true).then(Boolean, () => false)))).every(Boolean) ? 'oui' : 'non') : 'trop-tot';
    const cartes = ilesDuVoyage(stages);
    for (const x of await cartesAbsentes(cartes)) await telechargerCarte(x).catch(() => {});
    const cartesManquantes = await cartesAbsentes(cartes);
    const app = await appHorsLigne();
    setTour((t) => t + 1);
    setAvance(null);
    setBilan({ synchro, app: app.pret, conseil: app.conseil, meteo, cartes: cartesManquantes });
    if (absents(liste).length === 0 && app.pret && !cartesManquantes.length) {
      const at = new Date().toISOString();
      Storage.setItemSync(CLE, at);
      setDernier(at);
    }
  }

  const pret = !!bilan && bilan.app && !bilan.cartes.length && !photosAbsentes && !docsAbsents;
  const compte = (total: number, absents: number, mot: string) => (total === 0 ? `Pas de ${mot} pour l’instant` : absents ? `${total - absents} sur ${total}, il en manque ${absents}` : `${plural(total, mot)}, sur ce téléphone`);
  const lignes: { titre: string; detail: string; ok: boolean | null }[] = [
    { titre: 'Voyage, budget et préparatifs', detail: `${plural(stages.length, 'étape')}, ${plural(items.length, 'élément')}`, ok: true },
    { titre: 'Documents', detail: compte(docs.length, docsAbsents, 'document'), ok: docsAbsents === 0 },
    { titre: 'Photos', detail: compte(photos.length, photosAbsentes, 'photo'), ok: photosAbsentes === 0 },
    { titre: 'Carte, infos pratiques et mots', detail: 'Toujours dans l’app', ok: true },
    ...(bilan
      ? [
          { titre: 'Ouverture sans réseau', detail: bilan.app ? 'L’app s’ouvre hors ligne' : 'Pas encore en réserve : recharge la page avec du réseau, puis recommence', ok: bilan.app },
          ...(CARTE_POSSIBLE && stages.length ? [{ titre: 'Cartes détaillées de vos îles', detail: bilan.cartes.length ? `Il manque ${bilan.cartes.map((x) => ile(x).nom).join(', ')}` : 'Rues, sentiers et lieux, sur ce téléphone', ok: !bilan.cartes.length }] : []),
          { titre: 'Météo', detail: bilan.meteo === 'oui' ? 'Dernière prévision gardée' : bilan.meteo === 'non' ? 'Pas de réseau pour la relever' : 'Trop tôt : la prévision existe deux semaines avant', ok: bilan.meteo === 'oui' ? true : bilan.meteo === 'non' ? false : null },
        ]
      : []),
    ...(attente ? [{ titre: 'À envoyer', detail: `${plural(attente, 'changement')} de ce téléphone, pas encore chez l’autre`, ok: false }] : []),
  ];

  return (
    <SubScreen
      title="Prêt pour le départ"
      footer={<Button title={avance ? 'Téléchargement…' : bilan ? 'Vérifier encore' : 'Tout télécharger'} icon="download" loading={!!avance} disabled={!store.couple} onPress={preparer} />}>
      {pret ? (
        <View style={{ alignItems: 'center', gap: spacing.sm }} accessibilityLiveRegion="polite">
          <MotifReveal id="tiare" fond={c.background} encre={c.primary} size={150} />
          <Text variant="heading" center>
            Tout est sur ce téléphone
          </Text>
          <Text tone="muted" center>
            Tu peux passer en mode avion. Fais la même chose sur l’autre téléphone.
          </Text>
        </View>
      ) : (
        <Text>À faire avec un bon Wi-Fi, la veille du départ, sur chacun de vos deux téléphones. Le réseau est faible dans les atolls.</Text>
      )}
      <View>
        {lignes.map((l, n) => (
          <View key={l.titre}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: spacing.sm }}>
              <Icon name={l.ok ? 'check' : l.ok === null ? 'clock' : 'warning'} color={l.ok ? c.leaf : l.ok === null ? c.textMuted : c.accent} size={24} />
              <View style={{ flex: 1 }}>
                <Text variant="label">{l.titre}</Text>
                <Text variant="caption" tone="muted">
                  {l.detail}
                </Text>
              </View>
            </View>
            {n < lignes.length - 1 ? <Couture /> : null}
          </View>
        ))}
      </View>
      {avance?.total ? (
        <Text accessibilityLiveRegion="polite" tabular>
          {avance.fait} sur {avance.total}
        </Text>
      ) : null}
      {bilan && !bilan.synchro ? <Text tone="danger">Pas de réseau : ce qui est affiché est ce que ce téléphone avait déjà.</Text> : null}
      {bilan?.conseil ? <Text>{bilan.conseil}</Text> : null}
      {dernier ? (
        <Text variant="caption" tone="muted">
          Dernier contrôle réussi : {longDate(dayOf(localAt('Europe/Paris', new Date(dernier) > now ? now : new Date(dernier))))}.
        </Text>
      ) : null}
    </SubScreen>
  );
}
