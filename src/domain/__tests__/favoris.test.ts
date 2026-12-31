import type { Item, Like } from '@/data/tables';
import type { Lieu } from '@/domain/explorer';
import { ileDuFavori, lignesFavoris, lireCsv, lireFavoris, placerFavoris, positionDuLien } from '@/domain/favoris';
import { likeId } from '@/domain/ideas';

const TRIP = '11111111-1111-4111-8111-111111111111';
const ctx = { tripId: TRIP, me: 'alice' };
const lieu = (x: Partial<Lieu>): Lieu => ({ id: 'n1', genre: 'manger', sorte: 'restaurant', nom: 'Snack Exemple', lat: -17.49, lng: -149.85, ...x });
const etoiles = (...f: [string, number, number][]) =>
  JSON.stringify({ type: 'FeatureCollection', features: f.map(([name, lng, lat]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { date: '2027-01-01T00:00:00Z', google_maps_url: `http://maps.google.com/?cid=${Math.round(Math.abs(lng * 1e6))}`, location: { name, address: 'PK 1', country_code: 'PF' } } })) });

test('le lien donne une position exacte, une zone, ou rien', () => {
  expect(positionDuLien('https://www.google.com/maps/search/-17.5,-149.8')).toEqual({ lat: -17.5, lng: -149.8, approx: false });
  expect(positionDuLien('https://www.google.com/maps/place/X/@-17,-149/data=!3d-17.51!4d-149.81')).toMatchObject({ lat: -17.51, lng: -149.81 });
  // Opéra de Sydney et Colisée : deux faces différentes du globe.
  const sydney = positionDuLien('https://www.google.com/maps/place/A/data=!4m2!3m1!1s0x6b12ae665e892fdd:0x3133f8d75a1ac251');
  expect(sydney.approx).toBe(true);
  expect(sydney.lat).toBeCloseTo(-33.857, 1);
  expect(sydney.lng).toBeCloseTo(151.215, 1);
  const rome = positionDuLien('https://www.google.com/maps/place/B/data=!4m2!3m1!1s0x132f61b6532013ad:0x28f1c82e908503c4');
  expect(rome.lat).toBeCloseTo(41.89, 1);
  expect(rome.lng).toBeCloseTo(12.49, 1);
  expect(positionDuLien('https://maps.app.goo.gl/abc').lat).toBeNull();
});

test('le CSV accepte guillemets, virgules et retours à la ligne', () => {
  expect(lireCsv('a,"b, ""c""\nd",e\n\nf,g,h')).toEqual([['a', 'b, "c"\nd', 'e'], ['f', 'g', 'h']]);
});

test('une liste CSV se lit en anglais, en français, et sous une description', () => {
  const en = lireFavoris('Title,Note,URL,Tags,Comment\nSnack Exemple,midi,"https://www.google.com/maps/search/-17.49,-149.85",,bon\n,,,,\n');
  expect(en).toEqual([{ nom: 'Snack Exemple', note: 'midi\nbon', url: 'https://www.google.com/maps/search/-17.49,-149.85', adresse: null, lat: -17.49, lng: -149.85, approx: false }]);
  expect(lireFavoris('Nos envies\n\nTitre,Note,URL,Commentaire\nPlage,,https://www.google.com/maps/search/-17.5,-149.8,')?.[0].nom).toBe('Plage');
  expect(lireFavoris('a,b\n1,2')).toBeNull();
  expect(lireFavoris('{"format":"tere-voyage/1"}')).toBeNull();
});

test('les étoiles se lisent dans l’ancien et le nouveau format, sans le point 0,0', () => {
  expect(lireFavoris(etoiles(['Plage', -149.85, -17.49]))?.[0]).toMatchObject({ nom: 'Plage', lat: -17.49, lng: -149.85, adresse: 'PK 1' });
  const ancien = JSON.stringify({ features: [{ geometry: { coordinates: [0, 0] }, properties: { Title: 'Vieux', 'Google Maps URL': 'https://maps.google.com/?q=-16.5,-151.74', Location: { Address: 'Bora' } } }] });
  expect(lireFavoris(ancien)?.[0]).toMatchObject({ nom: 'Vieux', lat: -16.5, lng: -151.74, adresse: 'Bora' });
});

test('chaque favori va sur son île, le reste du monde est laissé de côté', () => {
  expect(ileDuFavori({ lat: -17.49, lng: -149.85, approx: false })).toBe('moorea');
  expect(ileDuFavori({ lat: 48.85, lng: 2.35, approx: false })).toBeNull();
  // Au large : seule une position déduite du lien a droit à une marge.
  expect(ileDuFavori({ lat: -17.44, lng: -149.85, approx: true })).toBe('moorea');
  expect(ileDuFavori({ lat: -17.44, lng: -149.85, approx: false })).toBeNull();
});

test('un favori devient une idée aimée, complétée par Explorer, et une seule fois', () => {
  const f = lireFavoris(etoiles(['SNACK EXEMPLE', -149.8505, -17.4902], ['Notre coin', -149.8, -17.55], ['Louvre', 2.33, 48.86]))!;
  const lieux = () => [lieu({ tel: '+689 40 00 00 00' }), lieu({ id: 'n2', nom: 'Snack Exemple', lat: -17.6, lng: -149.75 })];
  const { places, ailleurs } = placerFavoris([...f, ...f], lieux, [], [], ctx);
  expect(ailleurs).toBe(2);
  expect(places.map((p) => [p.favori.nom, p.lieu?.id])).toEqual([['Notre coin', undefined], ['SNACK EXEMPLE', 'n1']]);
  const [idees, coeurs] = lignesFavoris(places, ctx);
  expect(idees.rows[1]).toMatchObject({ type: 'repas', title: 'SNACK EXEMPLE', status: 'idee', phone: '+689 40 00 00 00', details: { ile: 'moorea', osm: 'n1' }, trip_id: TRIP });
  expect(idees.rows[0]).toMatchObject({ type: 'activite', lat: -17.55, details: { ile: 'moorea' } });
  expect(coeurs.rows).toHaveLength(2);

  // Réimporter, ou importer sur l'autre téléphone, ne recrée rien : il ne manque que le cœur de Bob.
  const items = idees.rows as unknown as Item[];
  const likes = coeurs.rows as unknown as Like[];
  expect(lignesFavoris(placerFavoris(f, lieux, items, likes, ctx).places, ctx)).toEqual([]);
  const bob = lignesFavoris(placerFavoris(f, lieux, items, likes, { ...ctx, me: 'bob' }).places, { ...ctx, me: 'bob' });
  expect(bob.map((b) => b.table)).toEqual(['tere_likes']);
  expect(bob[0].rows[0].id).toBe(likeId(items[0].id, 'bob'));
});

test('une position déduite du lien n’est jamais montrée comme exacte', () => {
  const p = placerFavoris([{ nom: 'Inconnu', url: 'https://g.test', note: null, adresse: null, lat: -17.5, lng: -149.83, approx: true }], () => [], [], [], ctx).places;
  expect(lignesFavoris(p, ctx)[0].rows[0]).toMatchObject({ lat: null, lng: null, url: 'https://g.test' });
});
