import { ILES } from '@/content/iles';
import { RUBRIQUES } from '@/content/infos';
import { TACHES } from '@/content/taches';
import type { Item, Task, Trip } from '@/data/tables';
import { buildIcs, fold } from '@/lib/ics';

import { previewImport, exportForClaude } from '../exchange';
import { bagLimits, contextOf, dueDay, mergeTasks, reminders, taskRow, upcoming } from '../tasks';

const trip = { id: '00000000-0000-4000-8000-000000000001', couple_id: 'c', title: 'Test', leave_on: '2028-05-03', start_on: '2028-05-04', end_on: '2028-05-22', home_on: '2028-05-24' } as Trip;
const people = ['alice', 'bob'];
const merge = (rows: Task[] = [], items: Item[] = [], t = trip) => mergeTasks(rows, t, [], items, people);
const trajet = (title: string, details: object = {}) => ({ id: title, type: 'transport', title, status: 'choisi', details }) as unknown as Item;

describe('contenu de départ', () => {
  it('références uniques, textes à la bonne longueur, sources complètes', () => {
    expect(new Set(TACHES.map((t) => t.ref)).size).toBe(TACHES.length);
    for (const t of TACHES) {
      expect(t.title.length).toBeLessThanOrEqual(200);
      for (const s of t.sources ?? []) expect(s?.url).toMatch(/^https:\/\//);
      if (t.list === 'avant') expect(t.days_before).toBeGreaterThan(0);
    }
    for (const x of RUBRIQUES.flatMap((r) => r.infos)) {
      for (const s of x.sources) expect(s?.url).toMatch(/^https:\/\//);
      if (x.ou) expect(ILES.some((i) => i.id === x.ou || i.archipel === x.ou)).toBe(true);
    }
  });
  it('identifiants stables : deux téléphones créent la même ligne', () => {
    expect(merge().map((t) => t.id)).toEqual(merge().map((t) => t.id));
    expect(new Set(merge().map((t) => t.id)).size).toBe(merge().length);
  });
  it('une tâche touchée remplace le contenu, une tâche supprimée ne revient pas', () => {
    const t = merge()[0];
    const row = { ...taskRow(t, { done_at: 'x' }) } as Task;
    expect(row).toMatchObject({ id: t.id, title: t.title, trip_id: trip.id, done_at: 'x' });
    expect(row).not.toHaveProperty('origine');
    expect(merge([row]).filter((x) => x.id === t.id)).toEqual([row]);
    expect(merge([{ ...row, deleted_at: 'x' } as Task]).some((x) => x.id === t.id)).toBe(false);
    expect(taskRow(row, { done_at: null })).toEqual({ id: t.id, done_at: null });
  });
  it('s’adapte au voyage : baleines en saison, plongée si elle est prévue', () => {
    const has = (l: Task[], ref: string) => l.some((t) => t.ref?.startsWith(`tere-${ref}`));
    expect(has(merge(), 'baleines')).toBe(false);
    expect(has(merge([], [], { ...trip, start_on: '2028-07-10', end_on: '2028-07-25' }), 'baleines')).toBe(true);
    expect(has(merge(), 'v-carnet')).toBe(false);
    expect(has(merge([], [{ type: 'activite', title: 'Plongée au tombant' } as Item]), 'v-carnet')).toBe(true);
    expect(contextOf(trip, [], [trajet('Ferry du matin')]).bateau).toBe(true);
  });
  it('réimporter l’export de Tere ne change rien', () => {
    const tasks = merge();
    const json = JSON.stringify(exportForClaude(trip, [], [], tasks, { tripId: trip.id, me: 'alice', partner: 'bob' }));
    const p = previewImport(json, { stages: [], items: [], tasks }, { tripId: trip.id, me: 'alice', partner: 'bob' });
    expect(p.error).toBeNull();
    expect(new Set(p.rows.map((r) => r.state))).toEqual(new Set(['inchange']));
  });
});

describe('échéances', () => {
  it('suivent la date de départ', () => {
    expect(dueDay({ days_before: 60 }, trip)).toBe('2028-03-04');
    expect(dueDay({ days_before: 60 }, { ...trip, leave_on: '2028-05-13' })).toBe('2028-03-14');
  });
  it('rappels : les miens, à venir, et les annulations la veille', () => {
    const tasks = merge();
    const mine = { ...tasks[0], id: 'b', assignee: 'bob', days_before: 10, list: 'avant' } as Task;
    const item = { id: 'i', title: 'Pension', status: 'reserve', cancel_before: '2028-04-10T18:00' } as Item;
    const r = reminders([...tasks, mine], [item], trip, 'alice', '2028-04-01');
    expect(r.some((x) => x.id === 'b')).toBe(false);
    expect(r.every((x) => x.day >= '2028-04-01')).toBe(true);
    expect(r.find((x) => x.id === 'annulation-i')!.day).toBe('2028-04-09');
    expect(upcoming(tasks, trip)[0].due < '2028-01-01').toBe(true);
  });
  it('agenda valide, lignes courtes, accents intacts', () => {
    const ics = buildIcs([{ id: 'a', day: '2028-04-09', title: 'Été ; ʻuru, à réserver', body: 'é'.repeat(120) }], '2028-01-01T08:00:00.000Z');
    expect(ics).toContain('DTSTART;VALUE=DATE:20280409\r\n');
    expect(ics).toContain('DTSTAMP:20280101T080000Z');
    expect(ics).toContain('SUMMARY:Été \\; ʻuru\\, à réserver');
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(fold('é'.repeat(120)).replace(/\r\n /g, '')).toBe('é'.repeat(120));
  });
});

describe('poids des valises', () => {
  it('garde le transport le plus strict, le billet l’emporte, l’inconnu est signalé', () => {
    const b = bagLimits([trajet('Vol Air Tahiti Nui'), trajet('Vol', { compagnie: 'Air Tahiti' }), trajet('Vol', { compagnie: 'Compagnie X' })]);
    expect(b.strictest.soute!.soute).toBe(23);
    expect(b.strictest.cabine).toMatchObject({ carrier: 'Air Tahiti', cabine: 5 });
    expect(b.unknown).toHaveLength(1);
    expect(bagLimits([trajet('Vol', { compagnie: 'Air Moana', bagages: '15 kg' })]).strictest.soute!.soute).toBe(15);
    expect(bagLimits([]).strictest.soute).toBeNull();
  });
});
