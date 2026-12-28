import type { Expense, Item, Stage, Trip } from '@/data/tables';

import { budgetSummary, upcomingPayments } from '../budget';
import { checkTrip } from '../guards';
import { lockedStageIds, nextStageDates, reflow, shiftedItems } from '../stages';

const trip = { id: 't', title: 'Essai', start_on: '2028-05-04', end_on: '2028-05-16', guards_off: null, usd_rate_micro: null } as unknown as Trip;
const stage = (id: string, island: string, a: string, b: string) => ({ id, island, name: island, arrive_on: a, depart_on: b }) as Stage;
const item = (o: Partial<Item>) =>
  ({ id: o.title, type: 'activite', status: 'choisi', tz: 'Pacific/Tahiti', starts_at: null, ends_at: null, stage_id: null, price_minor: null, price_currency: null, price_basis: null, lat: null, lng: null, details: null, cancel_before: null, end_tz: null, ...o }) as Item;

describe('dates des étapes', () => {
  const s = [stage('a', 'moorea', '2028-05-04', '2028-05-08'), stage('b', 'huahine', '2028-05-08', '2028-05-11'), stage('c', 'tahaa', '2028-05-11', '2028-05-13')];
  it('une nouvelle étape suit la dernière', () => {
    expect(nextStageDates(s, trip.start_on, 2)).toEqual({ arrive_on: '2028-05-13', depart_on: '2028-05-15' });
    expect(nextStageDates([], trip.start_on, 3)).toEqual({ arrive_on: '2028-05-04', depart_on: '2028-05-07' });
  });
  it('réordonner décale les suivantes en gardant les nuits', () => {
    const r = reflow([s[2], s[0], s[1]], new Set(), trip.start_on);
    expect(r.conflicts).toEqual([]);
    expect(r.stages.map((x) => [x.id, x.arrive_on, x.depart_on, x.moved])).toEqual([
      ['c', '2028-05-04', '2028-05-06', -7],
      ['a', '2028-05-06', '2028-05-10', 2],
      ['b', '2028-05-10', '2028-05-13', 2],
    ]);
  });
  it('une étape réservée ne bouge jamais : le conflit est signalé', () => {
    const r = reflow([s[2], s[0], s[1]], new Set(['a']), trip.start_on);
    expect(r.stages.find((x) => x.id === 'a')).toMatchObject({ arrive_on: '2028-05-04', moved: 0 });
    expect(r.conflicts).toEqual([{ locked: expect.objectContaining({ id: 'a' }), other: expect.objectContaining({ id: 'c' }), nights: 2 }]);
  });
  it('seuls les éléments non réservés suivent leur étape', () => {
    const items = [item({ title: 'kayak', stage_id: 'a', starts_at: '2028-05-05T08:00' }), item({ title: 'dîner', stage_id: 'a', status: 'reserve', starts_at: '2028-05-06T19:00' })];
    expect(lockedStageIds(items)).toEqual(new Set(['a']));
    expect(shiftedItems(items, 'a', 2)).toEqual([{ id: 'kayak', starts_at: '2028-05-07T08:00', ends_at: null }]);
  });
});

describe('garde-fous', () => {
  const kinds = (stages: Stage[], items: Item[], t = trip, today = '2028-01-01') => checkTrip(t, stages, items, today).map((a) => a.kind);
  const night = (title: string, a: string, b: string) => item({ title, type: 'hebergement', starts_at: a, ends_at: b });
  const tahiti = stage('t', 'tahiti', '2028-05-04', '2028-05-16');

  it('un voyage vide ne signale rien', () => expect(kinds([], [])).toEqual([]));
  it('nuits manquantes regroupées, nuits en double', () => {
    const alerts = checkTrip(trip, [tahiti], [night('Fare', '2028-05-04', '2028-05-10'), night('Autre', '2028-05-09', '2028-05-12')], '2028-01-01');
    expect(alerts.map((a) => a.text)).toEqual(['Pas d’hébergement du 12 au 16 mai.', 'Deux hébergements la nuit du 9 mai : Fare et Autre.']);
  });
  it('chevauchement, même entre deux fuseaux', () => {
    const ok = [item({ title: 'x', starts_at: '2028-05-05T08:00', ends_at: '2028-05-05T10:00' }), item({ title: 'y', starts_at: '2028-05-05T10:00', ends_at: '2028-05-05T11:00' })];
    expect(kinds([], ok)).toEqual([]);
    expect(kinds([], [ok[0], { ...ok[1], starts_at: '2028-05-05T09:30' }])).toEqual(['chevauchement']);
    // 10 h 15 aux Marquises = 9 h 45 à Tahiti
    expect(kinds([], [ok[0], { ...ok[1], starts_at: '2028-05-05T10:15', ends_at: '2028-05-05T11:00', tz: 'Pacific/Marquesas' }])).toEqual(['chevauchement']);
  });
  it('trajet absent entre deux îles', () => {
    const two = [stage('a', 'moorea', '2028-05-04', '2028-05-08'), stage('b', 'tahiti', '2028-05-08', '2028-05-16')];
    const beds = [night('n', '2028-05-04', '2028-05-16')];
    expect(kinds(two, beds)).toEqual(['transport']);
    expect(kinds(two, [...beds, item({ title: 'Ferry', type: 'transport', starts_at: '2028-05-08T09:00' })])).toEqual([]);
  });
  it('plongée moins de 24 h avant un vol, pas le snorkeling', () => {
    const fly = item({ title: 'Vol', type: 'transport', starts_at: '2028-05-06T09:00', details: { mode: 'avion' } });
    expect(kinds([], [item({ title: 'Plongée passe sud', starts_at: '2028-05-05T10:00', ends_at: '2028-05-05T12:00' }), fly])).toEqual(['plongee']);
    expect(kinds([], [item({ title: 'Plongée passe sud', starts_at: '2028-05-05T06:00', ends_at: '2028-05-05T08:59' }), fly])).toEqual([]);
    expect(kinds([], [item({ title: 'Snorkeling', starts_at: '2028-05-05T10:00', ends_at: '2028-05-05T12:00' }), fly])).toEqual([]);
  });
  it('dernière nuit, soleil, annulation', () => {
    const last = stage('m', 'moorea', '2028-05-04', '2028-05-16');
    expect(kinds([last], [night('n', '2028-05-04', '2028-05-16')])).toEqual(['retour']);
    expect(kinds([], [item({ title: 'Randonnée', starts_at: '2028-05-05T14:00', ends_at: '2028-05-05T18:30' })])).toEqual(['soleil']);
    expect(kinds([], [item({ title: 'Lodge', status: 'reserve', cancel_before: '2028-01-05' })])).toEqual(['annulation']);
    expect(kinds([], [item({ title: 'Lodge', status: 'reserve', cancel_before: '2028-01-05' })], { ...trip, guards_off: ['annulation'] })).toEqual([]);
  });
});

describe('budget', () => {
  const e = (o: Partial<Expense>) => ({ kind: 'depense', category: 'autre', spent_on: '2028-05-05', item_id: null, stage_id: null, ...o }) as Expense;
  const fare = item({ title: 'fare', type: 'hebergement', status: 'reserve', starts_at: '2028-05-04', ends_at: '2028-05-08', price_minor: 10000, price_currency: 'EUR', price_basis: 'par_nuit' });
  it('ne compte jamais deux fois un élément et sa dépense', () => {
    const before = budgetSummary(trip, [fare], [], []);
    expect(before).toMatchObject({ prevu: 40000, engage: 40000, paye: 0, reste: 40000 });
    const deposit = e({ eur_cents: 10000, item_id: 'fare', category: 'hebergement' });
    expect(budgetSummary(trip, [fare], [deposit], [])).toMatchObject({ prevu: 40000, engage: 40000, paye: 10000, reste: 30000 });
    expect(upcomingPayments(trip, [fare], [deposit], [])).toMatchObject([{ cents: 30000 }]);
    const paid = { ...fare, status: 'paye' as const };
    expect(budgetSummary(trip, [paid], [e({ eur_cents: 41000, item_id: 'fare' })], [])).toMatchObject({ prevu: 41000, engage: 41000, paye: 41000, reste: 0 });
    expect(budgetSummary(trip, [paid], [], [])).toMatchObject({ paye: 40000 });
  });
  it('un remboursement n’est pas une dépense, une idée non plus', () => {
    const idea = item({ title: 'idée', status: 'idee', price_minor: 5000, price_currency: 'EUR' });
    expect(budgetSummary(trip, [idea], [e({ kind: 'remboursement', eur_cents: 9000 })], [])).toMatchObject({ prevu: 0, engage: 0, paye: 0 });
  });
});
