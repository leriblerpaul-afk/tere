import { LocalStore } from '@/data/local';
import type { Item, Like, Stage } from '@/data/tables';
import { memoryDb } from '@/data/__tests__/support/helpers';

import { makeBackup, readBackup, restoreBackup } from '../backup';
import { filterIdeas, ideasOf, likeId, NO_FILTER, priceIsOld, toCheck } from '../ideas';

const item = (id: string, extra: object = {}) => ({ id, type: 'activite', title: id, starts_at: null, status: 'idee', created_at: '2028-01-01', price_minor: null, price_currency: null, price_basis: null, details: null, stage_id: null, ...extra }) as unknown as Item;
const like = (item_id: string, user_id: string) => ({ item_id, user_id }) as Like;

const X = '00000000-0000-4000-8000-000000000001';

describe('idées', () => {
  const items = [item('seul'), item('double', { details: { ile: 'maupiti' } }), item('cher', { price_minor: 20000, price_currency: 'XPF', price_basis: 'par_personne' }), item('gratuit', { price_minor: 0, price_currency: 'EUR' }), item('datee', { starts_at: '2028-05-05' })];
  const list = ideasOf(items, [like('seul', 'a'), like('double', 'a'), like('double', 'b')], [] as Stage[], { usd_rate_micro: null });
  it('double cœur d’abord, sans les éléments datés', () => {
    expect(list.map((i) => i.item.id).slice(0, 2)).toEqual(['double', 'seul']);
    expect(list).toHaveLength(4);
  });
  it('filtre par île, budget pour deux et doubles cœurs', () => {
    const ids = (f: object) => filterIdeas(list, { ...NO_FILTER, ...f }).map((i) => i.item.id);
    expect(ids({ island: 'maupiti' })).toEqual(['double']);
    expect(ids({ loved: true })).toEqual(['double']);
    expect(ids({ budget: 'plus' })).toEqual(['cher']);
    expect(ids({ budget: 'gratuit' })).toEqual(['gratuit']);
  });
  it('un seul cœur par personne', () => {
    expect(likeId(X, 'a')).toBe(likeId(X, 'a'));
    expect(likeId(X, 'a')).not.toBe(likeId(X, 'b'));
  });
  it('signale un prix vérifié il y a plus de 90 jours et une fiche sans source', () => {
    expect(priceIsOld({ checked_on: '2028-01-01', price_minor: 1 }, '2028-03-31')).toBe(false);
    expect(priceIsOld({ checked_on: '2028-01-01', price_minor: 1 }, '2028-04-01')).toBe(true);
    expect(toCheck({ ref: 'x', sources: [] })).toBe(true);
    expect(toCheck({ ref: null, sources: null })).toBe(false);
  });
});

describe('sauvegarde', () => {
  it('remet tout en place, y compris ce qui a été supprimé', async () => {
    const store = new LocalStore(memoryDb(), 'c1', 'a');
    await store.migrate();
    await store.save('tere_trips', [{ id: 't1', title: 'Polynésie', start_on: '2028-05-04', end_on: '2028-05-22' }]);
    await store.save('tere_items', [{ id: 'i1', title: 'Lagon', details: { duree: '3 h' } }]);
    const text = JSON.stringify(await makeBackup(store));
    await store.save('tere_items', [{ id: 'i1', title: 'Cassé' }, { id: 'i2', title: 'Ajouté depuis' }]);
    await store.remove('tere_items', ['i1']);
    const { backup, count } = readBackup(text, 't1');
    expect(count).toBe(2);
    await restoreBackup(store, backup!);
    expect((await store.query('tere_items', '1 = 1', [], 'id')).map((i) => [i.title, i.details])).toEqual([['Lagon', { duree: '3 h' }], ['Ajouté depuis', null]]);
  });
  it('refuse un autre fichier ou un autre espace', () => {
    expect(readBackup('{', 't1').error).toBeTruthy();
    expect(readBackup('{"format":"autre"}', 't1').error).toBeTruthy();
    expect(readBackup(JSON.stringify({ format: 'tere-sauvegarde/1', tables: { tere_trips: [{ id: 't2' }] } }), 't1').error).toMatch(/autre espace/);
  });
});
