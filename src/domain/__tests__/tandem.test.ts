import type { Item, Trip } from '@/data/tables';

import { ecarts, echeances, signature } from '../tandem';
import type { AnyTask } from '../tasks';

const trip = { id: '00000000-0000-4000-8000-000000000001', couple_id: 'c', leave_on: '2028-05-03', start_on: '2028-05-04' } as Trip;
const task = (p: object = {}) => ({ id: 't', list: 'avant', title: 'Demander un ESTA', days_before: 60, assignee: 'both', done_at: null, ...p }) as unknown as AnyTask;
const today = '2028-01-01';
const plan = (t: AnyTask[], i: Item[] = []) => echeances(t, i, trip, today, () => 'Bob');
const go = (v: ReturnType<typeof plan>, s: ReturnType<typeof plan>, vues = {}) => ecarts(v, s, vues, today, 'maintenant');

describe('échéances dans Tandem', () => {
  it('toute la journée à l’heure de Paris, rappel la veille et 5 jours avant', () => {
    expect(plan([task()])).toMatchObject([{ title: '🌺 Demander un ESTA', start_at: '2028-03-03T23:00:00.000Z', end_at: '2028-03-04T23:00:00.000Z', reminders: '1440,7200', visibility: 'shared' }]);
    // Changement d'heure : le jour dure 23 heures.
    expect(plan([task({ days_before: 38 })])[0]).toMatchObject({ start_at: '2028-03-25T23:00:00.000Z', end_at: '2028-03-26T22:00:00.000Z' });
  });
  it('laisse de côté ce qui est fait, passé ou sans date, ajoute les fins d’annulation', () => {
    expect(plan([task({ done_at: 'x' }), task({ days_before: 300 }), task({ days_before: null }), task({ list: 'valise' })])).toEqual([]);
    expect(plan([], [{ id: 'i', title: 'Pension', status: 'reserve', cancel_before: '2028-04-01' } as Item])[0].title).toBe('🌺 Annulation gratuite : Pension');
  });
  it('n’écrit que les différences', () => {
    const v = plan([task()]);
    expect(go(v, [])).toEqual(v);
    // Postgres rend les dates dans un autre format.
    expect(go(v, [{ ...v[0], start_at: '2028-03-03T23:00:00+00:00' }])).toEqual([]);
    expect(go(plan([task({ days_before: 50 })]), v)).toHaveLength(1);
  });
  it('tâche faite : l’événement à venir part, un événement passé reste', () => {
    const v = plan([task()]);
    expect(go([], v)).toEqual([{ ...v[0], deleted_at: 'maintenant' }]);
    expect(ecarts([], v, {}, '2028-04-01', 'x')).toEqual([]);
  });
  it('supprimé dans Tandem : ne revient que si l’échéance change ou si la tâche est décochée', () => {
    const v = plan([task()]);
    const s = [{ ...v[0], deleted_at: 'hier' }];
    expect(go(v, s)).toEqual([]);
    expect(go(v, s, { [v[0].id]: signature(v[0]) })).toEqual([]);
    expect(go(v, s, { [v[0].id]: '' })).toEqual(v);
  });
});
