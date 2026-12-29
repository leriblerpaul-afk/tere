import { etapeDuJour, etapeEnCours, journeesParEtape, nomsDe, type Etape, type JourPublie } from '../suivre';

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
