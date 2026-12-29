import { DECOUVERTES } from '@/content/decouvertes';
import { estConnue } from '@/content/iles';
import type { Item, Stage } from '@/data/tables';
import { addDays } from '@/lib/dates';

import { attente, billetsDuMoment } from '../billet';
import { approche, derniersReserves, ileDeLaSemaine } from '../envie';

const etape = (island: string, arrive_on: string, depart_on: string) => ({ id: island, island, name: island, arrive_on, depart_on }) as Stage;
const item = (id: string, o: Partial<Item>) => ({ id, type: 'transport', title: 'Vol', status: 'reserve', tz: 'Pacific/Tahiti', starts_at: null, ends_at: null, details: { mode: 'avion' }, ...o }) as Item;

test('l’île se rapproche, sans jamais dépasser', () => {
  expect(approche(900)).toBe(0);
  expect(approche(3)).toBe(1);
  expect(approche(60)).toBeGreaterThan(approche(120));
});

test('une île par semaine, celles du voyage à tour de rôle, avec un nouveau fait à chaque passage', () => {
  const stages = [etape('fakarava', '2028-05-10', '2028-05-14'), etape('moorea', '2028-05-04', '2028-05-10')];
  const lundi = '2028-01-03';
  expect(ileDeLaSemaine(stages, lundi)).toEqual(ileDeLaSemaine(stages, addDays(lundi, 6)));
  const vues = [0, 1, 2, 3].map((k) => ileDeLaSemaine(stages, addDays(lundi, 7 * k)));
  expect(new Set(vues.slice(0, 2).map((v) => v.ile.id))).toEqual(new Set(['moorea', 'fakarava']));
  expect(vues[2].ile.id).toBe(vues[0].ile.id);
  expect(vues[2].fait).not.toBe(vues[0].fait);
  expect(ileDeLaSemaine([], lundi).fait).toBeTruthy();
  expect(ileDeLaSemaine([etape('mataiva', lundi, lundi)], lundi).fait).toBeNull();
});

test('chaque découverte concerne une île connue et cite sa source', () => {
  for (const [id, d] of Object.entries(DECOUVERTES)) {
    expect(estConnue(id)).toBe(true);
    expect(d.faits.length).toBeGreaterThan(0);
    expect(d.source.url).toMatch(/^https:/);
  }
});

test('réservé : seulement ce qui l’est vraiment, le plus récent d’abord', () => {
  const r = derniersReserves([item('a', { starts_at: '2028-05-04', updated_at: '1' }), item('b', { starts_at: '2028-05-04', updated_at: '2' }), item('c', { starts_at: '2028-05-04', status: 'choisi' }), item('d', {})]);
  expect(r.map((i) => i.id)).toEqual(['b', 'a']);
});

test('le billet apparaît 24 h avant et reste jusqu’à l’arrivée', () => {
  // 9 h à Tahiti = 19 h UTC
  const ferry = item('f', { starts_at: '2028-05-06T09:00', ends_at: '2028-05-06T09:40', details: { mode: 'ferry' } });
  const a = (iso: string) => billetsDuMoment([ferry], new Date(iso));
  expect(a('2028-05-05T18:59:00Z')).toHaveLength(0);
  expect(a('2028-05-05T19:00:00Z')[0]).toMatchObject({ jour: 'Demain', dans: 1440 });
  expect(a('2028-05-06T17:30:00Z')[0]).toMatchObject({ jour: 'Aujourd’hui', dans: 90 });
  expect(a('2028-05-06T19:39:00Z')[0].dans).toBeLessThan(0);
  expect(a('2028-05-06T19:40:00Z')).toHaveLength(0);
});

test('billets : ni idée, ni voiture ; sans heure, toute la journée ; dans l’ordre', () => {
  const now = new Date('2028-05-06T18:00:00Z'); // 8 h à Tahiti
  const r = billetsDuMoment(
    [item('tard', { starts_at: '2028-05-06T15:00' }), item('idee', { starts_at: '2028-05-06T10:00', status: 'idee' }), item('voiture', { starts_at: '2028-05-06T10:00', title: 'Location', details: { mode: 'voiture' } }), item('sans', { starts_at: '2028-05-06' })],
    now,
  );
  expect(r.map((b) => [b.item.id, b.dans])).toEqual([['sans', null], ['tard', 420]]);
});

test('attente en mots', () => {
  expect([attente(200), attente(120), attente(45), attente(0), attente(null)]).toEqual(['dans 3 h 20', 'dans 2 h', 'dans 45 min', 'en route', '']);
});
