import type { TripFile } from '@/data/files';
import type { Expense, Item, Journal, Stage, Trip } from '@/data/tables';
import { pdfDepuisImages } from '@/lib/pdf';

import { chiffres } from '../chiffres';
import { composer, mosaique, PAGE, pagesDuJour, photosDuLivre } from '../livre';
import { estReve, reveId, reveProposes, trierReves } from '../reves';

const photo = (id: string, width = 1200, height = 900, o: Partial<TripFile> = {}) => ({ id, owner_kind: 'day', owner_id: '2028-05-07', kind: 'photo', width, height, ...o }) as TripFile;
/** Dix lettres par ligne : assez pour vérifier la mise en page. */
const couper = (t: string) => t.match(/.{1,10}/g) ?? [];
const jour = { day: '2028-05-07', lieu: 'Moʻorea', island: 'moorea' };
const trip = { id: '00000000-0000-4000-8000-000000000001', title: 'Polynésie', start_on: '2028-05-04', end_on: '2028-05-14' } as Trip;
const stages = [
  { id: 't', island: 'tahiti', name: 'Tahiti', arrive_on: '2028-05-04', depart_on: '2028-05-06' },
  { id: 'm', island: 'moorea', name: 'Moʻorea', arrive_on: '2028-05-06', depart_on: '2028-05-10' },
] as Stage[];
const mot = (day: string, user_id: string, text: string) => ({ day, user_id, text }) as Journal;

test('mosaïque : rien ne dépasse, rien n’est déformé', () => {
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const l = Array.from({ length: n }, (_, k) => photo(`${k}`, k % 2 ? 900 : 1200, k % 2 ? 1600 : 900));
    const { cadres, bas } = mosaique(l, 100, 500);
    expect(cadres).toHaveLength(n);
    expect(bas).toBeLessThanOrEqual(600.01);
    for (const c of cadres) {
      expect(c.x).toBeGreaterThanOrEqual(PAGE.marge - 0.01);
      expect(c.x + c.w).toBeLessThanOrEqual(PAGE.w - PAGE.marge + 0.01);
      expect(c.w / c.h).toBeCloseTo(c.photo.width! / c.photo.height!, 2);
    }
  }
});

test('une longue journée continue sur d’autres pages, sans perdre un mot ni une photo', () => {
  const texte = Array.from({ length: 900 }, (_, k) => String(k).padStart(9, '0') + ' ').join('');
  const p = pagesDuJour(jour, Array.from({ length: 17 }, (_, k) => photo(`${k}`)), [{ auteur: 'Alice', texte }, { auteur: 'Bob', texte: 'Raie !' }], couper);
  expect(p.flatMap((x) => x.cadres)).toHaveLength(17);
  expect(p.flatMap((x) => x.lignes).filter((l) => /^\d/.test(l.texte))).toHaveLength(900);
  expect(p.every((x) => x.lignes.every((l) => l.y <= PAGE.bas))).toBe(true);
  expect(p[0].suite).toBe(false);
  expect(p.slice(1).every((x) => x.suite)).toBe(true);
});

test('le livre suit le voyage : une étape sans souvenir n’a pas de page, une photo libre n’y entre pas', () => {
  const p = composer(
    {
      trip, stages, items: [], reves: [{ id: 'r', title: 'Raie', details: { reve: true, fait: '2028-05-08' } } as unknown as Item, { id: 's', title: 'Baleine', details: { reve: true } } as unknown as Item],
      journal: [mot('2028-05-07', 'b', 'Oh'), mot('2028-05-07', 'a', 'Ah'), mot('2028-05-20', 'a', 'Retour')],
      files: [photo('1'), photo('libre', 10, 10, { credit: { auteur: 'x', licence: 'y', url: 'z' } }), photo('rr', 900, 900, { owner_kind: 'item', owner_id: 'r' })],
      prenoms: ['Alice', 'Bob'], auteur: (i) => i, chiffres: [], mot: { reo: 'Māuruuru', fr: 'Merci' },
    },
    couper,
  );
  expect(p.map((x) => x.genre)).toEqual(['couverture', 'carte', 'etape', 'jour', 'jour', 'reves', 'fin']);
  expect(photosDuLivre(p).map((f) => f.id)).toEqual(['1', 'rr']);
  expect(p[3]).toMatchObject({ lieu: 'Moʻorea', lignes: [{ texte: 'a', gras: true }, { texte: 'Ah' }, { texte: '' }, { texte: 'b', gras: true }, { texte: 'Oh' }] });
  expect(p[4]).toMatchObject({ lieu: 'En route' });
});

test('le PDF a une table exacte et garde les images octet pour octet', () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0, 200, 0xff, 0xd9]);
  const b = pdfDepuisImages([{ jpeg, largeur: 10, hauteur: 14 }, { jpeg, largeur: 10, hauteur: 14 }], 'Polynésie ʻ');
  const t = Buffer.from(b).toString('latin1');
  expect(t.startsWith('%PDF-1.4')).toBe(true);
  const debut = Number(/startxref\n(\d+)/.exec(t)![1]);
  expect(t.slice(debut, debut + 4)).toBe('xref');
  const lignes = [...t.slice(debut).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  expect(lignes).toHaveLength(9);
  lignes.forEach((o, i) => expect(t.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true));
  expect(t.split(Buffer.from(jpeg).toString('latin1'))).toHaveLength(3);
  expect(t).toContain('02BB>');
});

test('chiffres : seulement ce qui est passé, sans les idées ni les photos libres', () => {
  const vol = (id: string, a: string, o: Partial<Item> = {}) => ({ id, type: 'transport', title: 'Vol', status: 'paye', tz: 'Pacific/Tahiti', end_tz: null, starts_at: `${a}T10:00`, ends_at: `${a}T11:30`, details: { mode: 'avion' }, ...o }) as Item;
  const d = {
    trip, stages, items: [vol('1', '2028-05-06'), vol('2', '2028-05-12'), vol('3', '2028-05-06', { status: 'idee' })],
    reves: [{ details: { reve: true, fait: '2028-05-07' } }, { details: { reve: true } }] as unknown as Item[],
    expenses: [{ id: 'a', kind: 'depense', title: 'Dîner', spent_on: '2028-05-07', eur_cents: 5000 }, { id: 'b', kind: 'remboursement', title: 'x', spent_on: '2028-05-07', eur_cents: 9000 }] as Expense[],
    journal: [mot('2028-05-07', 'a', 'L’eau était claire')], files: [photo('1'), photo('2', 1, 1, { credit: { auteur: '', licence: '', url: '' } })],
  };
  const c = chiffres(d, '2028-05-08');
  const v = Object.fromEntries(c.liste.map((x) => [x.id, x.valeur]));
  expect(v).toMatchObject({ nuits: '4', iles: '2', vols: '1', photos: '1', jours: '1', mots: '4', reves: '1/2' });
  expect(c.liste.find((x) => x.id === 'vols')!.nom).toContain('1 h 30');
  expect(c.depense).toEqual({ titre: 'Dîner', cents: 5000 });
  expect(chiffres(d, '2028-05-20').liste.find((x) => x.id === 'nuits')!.valeur).toBe('10');
});

test('rêves : reconnus, proposés une seule fois, les réalisés à la fin', () => {
  expect(estReve({ details: { reve: true } })).toBe(true);
  expect(estReve({ details: { ile: 'moorea' } })).toBe(false);
  const tout = reveProposes(trip, [], true);
  expect(reveProposes(trip, [], false)).toHaveLength(tout.length - 1);
  expect(reveProposes(trip, [{ id: reveId(trip.id, 'raie') }], true)).toHaveLength(tout.length - 1);
  const r = trierReves([{ id: 'a', details: { reve: true, fait: '2028-05-07' } }, { id: 'b', details: { reve: true } }] as unknown as Item[]);
  expect(r.map((x) => x.id)).toEqual(['b', 'a']);
});
