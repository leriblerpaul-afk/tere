import type { TripFile } from '@/data/files';

import { joursRacontes } from '../souvenirs';

const f = (id: string, owner_kind: string, owner_id: string, kind = 'photo') => ({ id, owner_kind, owner_id, kind }) as TripFile;

test('réunit photos et mots par journée, dans l’ordre, sans les journées vides', () => {
  const r = joursRacontes(
    [{ day: '2028-05-08', text: ' Raie ! ' }, { day: '2028-05-07', text: '  ' }, { day: '2028-05-08', text: 'Autre' }],
    [f('a', 'day', '2028-05-09'), f('b', 'day', '2028-05-06'), f('c', 'day', '2028-05-06'), f('d', 'item', '2028-05-05'), f('e', 'day', '2028-05-05', 'document')],
  );
  expect(r.map((j) => [j.day, j.photos.length, j.text])).toEqual([['2028-05-06', 2, ''], ['2028-05-08', 0, 'Raie !'], ['2028-05-09', 1, '']]);
});
