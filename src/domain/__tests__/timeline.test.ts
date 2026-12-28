import type { Item, Stage } from '@/data/tables';

import { emptyDraft, readDraft, cleanUrl } from '../form';
import { resize } from '../stages';
import { legs, momentOf, ownerOf, stageDays, tripKm } from '../timeline';

const stage = (id: string, island: string, arrive_on: string, depart_on: string) => ({ id, island, name: island, arrive_on, depart_on, lat: null, lng: null }) as Stage;
const item = (id: string, type: string, starts_at: string | null, extra: object = {}) => ({ id, type, title: id, starts_at, ends_at: null, status: 'choisi', details: null, stage_id: null, ...extra }) as unknown as Item;
const A = stage('a', 'tahiti', '2028-05-04', '2028-05-06');
const B = stage('b', 'moorea', '2028-05-06', '2028-05-10');
const trip = { leave_on: '2028-05-03', start_on: '2028-05-04', end_on: '2028-05-10', home_on: '2028-05-12' };

describe('moment du voyage', () => {
  it('compte les jours avant le départ de la maison, pas avant l’arrivée', () => {
    expect(momentOf(trip, new Date('2028-05-01T12:00:00Z'))).toMatchObject({ moment: 'avant', days: 2 });
  });
  it('le matin du départ à Paris, il est encore la veille à Tahiti : on montre le jour du billet', () => {
    expect(momentOf(trip, new Date('2028-05-03T06:00:00Z'))).toMatchObject({ moment: 'pendant', today: '2028-05-03' });
  });
  it('le dernier soir à Tahiti compte encore, alors qu’il est déjà demain à Paris', () => {
    expect(momentOf(trip, new Date('2028-05-11T08:00:00Z'))).toMatchObject({ moment: 'pendant', today: '2028-05-10' });
    expect(momentOf(trip, new Date('2028-05-11T11:00:00Z')).moment).toBe('apres');
  });
});

describe('fil de l’itinéraire', () => {
  it('place chaque trajet entre les bonnes étapes, une seule fois, sans rien perdre', () => {
    const items = [
      item('vol-aller', 'transport', '2028-05-03T10:00', { title: 'Vol Paris' }),
      item('ferry', 'transport', '2028-05-06T09:00', { title: 'Ferry' }),
      item('plage', 'activite', '2028-05-07'),
      item('voiture', 'transport', '2028-05-07', { title: 'Voiture de location' }),
      item('vol-retour', 'transport', '2028-05-10T22:00', { title: 'Vol retour' }),
      item('repos', 'note', '2028-05-12'),
    ];
    const l = legs([B, A], items);
    expect(l.map((x) => x.items.map((i) => i.id))).toEqual([['vol-aller'], ['ferry'], ['vol-retour', 'repos']]);
    const shown = new Set([...l.flatMap((x) => x.items), ...[A, B].flatMap((s) => stageDays(s, [A, B], items).days.flatMap((d) => d.items))].map((i) => i.id));
    expect(shown.size).toBe(items.length);
  });
  it('sans étape, montre quand même ce qui est daté', () => {
    expect(legs([], [item('vol', 'transport', '2028-05-03')])[0].items).toHaveLength(1);
  });
  it('garde visible un élément tombé hors des dates de son étape', () => {
    const lost = item('x', 'activite', '2028-05-20', { stage_id: 'a' });
    expect(ownerOf(lost, [A, B])!.id).toBe('a');
    expect(stageDays(A, [A, B], [lost]).outside).toEqual([lost]);
  });
  it('mesure la distance entre les îles', () => {
    expect(tripKm([A, B])).toBeGreaterThan(30);
    expect(tripKm([A, B])).toBeLessThan(60);
  });
});

describe('changer le nombre de nuits', () => {
  const C = stage('c', 'huahine', '2028-05-10', '2028-05-12');
  it('décale les étapes suivantes', () => {
    const r = resize([A, B, C], 'a', 3, new Set());
    expect(r.stages.map((s) => [s.arrive_on, s.depart_on])).toEqual([['2028-05-04', '2028-05-07'], ['2028-05-07', '2028-05-11'], ['2028-05-11', '2028-05-13']]);
  });
  it('s’arrête à une étape réservée et signale le conflit', () => {
    const r = resize([A, B, C], 'a', 4, new Set(['b']));
    expect(r.stages.map((s) => s.id)).toEqual(['a']);
    expect(r.conflict!.id).toBe('b');
  });
});

describe('formulaire', () => {
  it('refuse un titre vide, un prix illisible et une adresse fausse', () => {
    expect(readDraft(emptyDraft('activite', { price: 'cher', url: 'pas un site' }), []).errors).toMatchObject({ title: expect.any(String), price: expect.any(String), url: expect.any(String) });
  });
  it('complète une adresse sans https', () => {
    expect(cleanUrl('exemple.pf/plage')).toBe('https://exemple.pf/plage');
    expect(cleanUrl('javascript:alert(1)')).toBeNull();
  });
  it('accepte un vol qui arrive « avant » son heure de départ', () => {
    const r = readDraft(emptyDraft('transport', { title: 'Vol', day: '2028-05-03', start: '23:00', endDay: '2028-05-03', end: '13:00', tz: 'Europe/Paris', endTz: 'America/Los_Angeles' }), []);
    expect(r.values).toMatchObject({ starts_at: '2028-05-03T23:00', ends_at: '2028-05-03T13:00', tz: 'Europe/Paris', end_tz: 'America/Los_Angeles' });
  });
  it('garde les détails importés que le formulaire ne connaît pas', () => {
    const existing = { id: 'x', details: { genre: 'plongée', duree: '3 h' } } as unknown as Item;
    expect(readDraft(emptyDraft('activite', { title: 'Lagon', extra: { duree: '' } }), [], existing).values!.details).toEqual({ genre: 'plongée' });
  });
  it('une idée sans date garde son île', () => {
    expect(readDraft(emptyDraft('activite', { title: 'Lagon', island: 'maupiti' }), []).values).toMatchObject({ starts_at: null, status: 'idee', details: { ile: 'maupiti' } });
  });
});
