import { readFileSync, statSync } from 'node:fs';

import detail from '@/content/carte/detail.json';
import { ILES } from '@/content/iles';
import type { Item, Stage } from '@/data/tables';
import { cadreIle, chercherLieux, cuisineLabel, dejaGarde, horairesLabel, ideeDuLieu, ileDeDepart, ilesAExplorer, nomLieu, sorteLabel, sourceLieu, type Lieu } from '@/domain/explorer';

const lieu = (x: Partial<Lieu>): Lieu => ({ id: 'n1', genre: 'manger', sorte: 'restaurant', nom: 'Chez Exemple', lat: -17.5, lng: -149.8, ...x });

describe('horaires OpenStreetMap en français', () => {
  test.each([
    ['24/7', 'Toujours ouvert'],
    ['Mo-Sa 09:00-22:00; Su off', 'lun. à sam. 9 h à 22 h\ndim. fermé'],
    ['Mo-Fr 11:30-13:30,19:00-21:00; Sa 19:00-21:00', 'lun. à ven. 11 h 30 à 13 h 30, 19 h à 21 h\nsam. 19 h à 21 h'],
    ['Mo-Fr 18:00+', 'lun. à ven. à partir de 18 h'],
    ['Mo,PH 07:30-12:00', 'lun., jours fériés 7 h 30 à 12 h'],
  ])('%s', (brut, lisible) => expect(horairesLabel(brut)).toBe(lisible));
  test('une notation inconnue est cachée plutôt que mal traduite', () => {
    expect(horairesLabel('Access forbiden')).toBeNull();
    expect(horairesLabel('sunrise-sunset')).toBeNull();
    expect(horairesLabel(undefined)).toBeNull();
  });
});

test('la cuisine est traduite, sans doublon ni mot anglais', () => {
  expect(cuisineLabel(lieu({ cuisine: 'pizza;italian_pizza;wings;local' }))).toBe('pizza, cuisine locale');
});

test('la recherche ignore accents et ʻeta, et range les sommets à la fin', () => {
  const l = [lieu({ id: 'a', nom: 'Hôtel d’essai', sorte: 'hotel', genre: 'dormir' }), lieu({ id: 'b', nom: 'Aʻo', sorte: 'peak', genre: 'faire' }), lieu({ id: 'c', nom: undefined, sorte: 'beach', genre: 'faire' }), lieu({ id: 'd', nom: 'Zed', sorte: 'museum', genre: 'faire' })];
  expect(chercherLieux(l, 'hotel dessai', null).map((x) => x.id)).toEqual(['a']);
  expect(chercherLieux(l, 'ao', null).map((x) => x.id)).toEqual(['b']);
  expect(chercherLieux(l, 'plage', null).map((x) => x.id)).toEqual(['c']);
  expect(chercherLieux(l, '', 'faire').map((x) => x.id)).toEqual(['d', 'c', 'b']);
});

test('un lieu devient une idée située, reconnue ensuite', () => {
  const l = lieu({ tel: '+689 40 00 00 00;+689 87', site: 'https://exemple.test', horaires: 'Mo-Sa 09:00-22:00', cuisine: 'pizza' });
  const i = ideeDuLieu(l, 'moorea', 'repas', ' Chez Exemple ');
  expect(i).toMatchObject({ type: 'repas', title: 'Chez Exemple', status: 'idee', lat: -17.5, lng: -149.8, phone: '+689 40 00 00 00', url: 'https://exemple.test', details: { ile: 'moorea', osm: 'n1' } });
  expect(i.notes).toContain('à vérifier');
  expect(dejaGarde([i as Item], l)).toBe(i);
  const ici = ideeDuLieu({ ...l, id: 'ici', nom: undefined }, 'moorea', 'activite', 'Notre plage');
  expect(ici.details).toEqual({ ile: 'moorea' });
  expect(dejaGarde([ici as Item], { ...l, id: 'ici' })).toBeUndefined();
});

test('une position approximative ne va ni sur la carte ni dans l’itinéraire', () => {
  expect(ideeDuLieu(lieu({ approx: true, adresse: 'Papeete' }), 'tahiti', 'repas', 'Chez Exemple')).toMatchObject({ lat: null, lng: null, place: 'Papeete' });
});

test('la source d’une fiche est nommée', () => {
  expect(['n1', 'o1', 'q1', 'm-x'].map((id) => sourceLieu(lieu({ id })))).toEqual(['OpenStreetMap', 'Overture Maps', 'Wikidata', 'Tahiti Tourisme']);
});

test('les îles du voyage passent devant', () => {
  const etapes = [{ island: 'fakarava' }, { island: 'moorea' }, { island: 'fakarava' }, { island: 'inconnue' }] as Stage[];
  expect(ilesAExplorer(etapes).slice(0, 2).map((x) => x.id)).toEqual(['fakarava', 'moorea']);
  expect(ilesAExplorer(etapes)).toHaveLength(ILES.length);
  expect(ileDeDepart('inconnue', etapes)).toBe('fakarava');
  expect(ileDeDepart(undefined, [])).toBe('tahiti');
});

test('on trouve la plage de Hitiaʻa et les magasins de vêtements', () => {
  const tahiti = JSON.parse(readFileSync('public/carte/tahiti.json', 'utf8')) as Lieu[];
  expect(chercherLieux(tahiti, 'plage hitiaa', null).map(nomLieu)).toContain('Plage et parc d’Atioropaʻa');
  expect(chercherLieux(tahiti, 'vetements', 'achats').length).toBeGreaterThan(50);
});

test('chaque île a son fond et ses lieux, sous la limite de Cloudflare (25 Mo par fichier)', () => {
  expect(Object.keys(detail.iles).sort()).toEqual(ILES.map((i) => i.id).sort());
  for (const { id, lat, lng } of ILES) {
    expect(statSync(`public/carte/${id}.pmtiles`).size).toBeLessThan(25 * 1024 * 1024);
    const [o, s, e, n] = cadreIle(id);
    expect(lng > o && lng < e && lat > s && lat < n).toBe(true);
    const lieux = JSON.parse(readFileSync(`public/carte/${id}.json`, 'utf8')) as Lieu[];
    for (const l of lieux) {
      expect(sorteLabel(l)).not.toBe('Lieu');
      expect(nomLieu(l)).toBeTruthy();
    }
    expect(new Set(lieux.map((l) => l.id)).size).toBe(lieux.length);
  }
});
