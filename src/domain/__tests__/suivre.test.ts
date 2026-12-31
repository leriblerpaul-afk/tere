import { blocDuMoment, blocsPrevus, etapeDuJour, etapeEnCours, journeesParEtape, nomsDe, type Etape, type JourPublie, type Prevu } from '../suivre';

const e = (id: string, from: string, to: string | null): Etape => ({ id, island: 'tahiti', name: id, from, to });
const j = (day: string): JourPublie => ({ day, words: [], photos: [], likes: 0, liked: false, comments: [] });
const stages = [e('a', '2028-05-04', '2028-05-06'), e('b', '2028-05-06', null)];

test('le jour du départ appartient à l’île où l’on arrive', () => {
  expect(etapeDuJour(stages, '2028-05-05')?.id).toBe('a');
  expect(etapeDuJour(stages, '2028-05-06')?.id).toBe('b');
  expect(etapeDuJour(stages, '2028-05-09')?.id).toBe('b');
  expect(etapeDuJour(stages, '2028-05-01')).toBeNull();
});
test('où ils sont en ce moment', () => {
  expect(etapeEnCours(stages)?.id).toBe('b');
  expect(etapeEnCours([stages[0]])).toBeNull();
  expect(etapeEnCours([])).toBeNull();
});
test('une étape est annoncée une seule fois', () => {
  const r = journeesParEtape({ stages, days: [j('2028-05-08'), j('2028-05-07'), j('2028-05-05'), j('2028-05-01')] });
  expect(r.map((x) => [x.etape?.id ?? null, x.nouvelle])).toEqual([['b', true], ['b', false], ['a', true], [null, false]]);
});
test('noms', () => expect(nomsDe(['Alice', 'Bob'])).toBe('Alice et Bob'));

test('itinéraire prévu : île par île, nuits à part, vols avant et après', () => {
  const i = (id: string, start: string, type: Prevu['type'] = 'activite', stage: string | null = null): Prevu => ({ id, stage, type, title: id, start, end: null, mode: null });
  const s = [e('a', '2028-05-04', '2028-05-06'), e('b', '2028-05-08', '2028-05-10')];
  const blocs = blocsPrevus({ stages: s, items: [i('aller', '2028-05-03T10:00', 'transport'), i('nuit', '2028-05-04', 'hebergement', 'a'), i('x', '2028-05-04T09:00'), i('y', '2028-05-05'), i('entre', '2028-05-07'), i('fin', '2028-05-10T08:00'), i('retour', '2028-05-11', 'transport')] });
  expect(blocs.map((b) => [b.id, b.nuits.map((n) => n.id), b.jours.flatMap((d) => d.items.map((x) => x.id))])).toEqual([['avant', [], ['aller']], ['a', ['nuit'], ['x', 'y']], ['b', [], ['entre', 'fin']], ['apres', [], ['retour']]]);
  expect(blocDuMoment(blocs, '2028-05-05')).toBe('a');
  expect(blocDuMoment(blocs, '2028-05-07')).toBe('b');
  expect(blocDuMoment(blocs, '2028-06-01')).toBeNull();
  expect(blocsPrevus({ stages: [], items: [] })).toEqual([]);
});
