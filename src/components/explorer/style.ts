import type { StyleSpecification } from 'maplibre-gl';

import contours from '@/content/carte/contours.json';
import type { Genre } from '@/domain/explorer';

/** Couleurs de la carte détaillée : le même lagon que la carte illustrée, en plus calme sous les noms. */
export const COULEURS = {
  clair: { mer: '#1A8790', recif: '#7FD3CC', terre: '#F6EDD6', foret: '#DCE3BC', bati: '#E2D0A5', eau: '#7FD3CC', route: '#FFFDF7', bord: '#D2BE90', sentier: '#A0703C', texte: '#0E2F33', halo: '#F6EDD6', pastille: '#FFFDF7' },
  nuit: { mer: '#0A1C33', recif: '#164a5c', terre: '#21394f', foret: '#24443f', bati: '#34506a', eau: '#164a5c', route: '#67839b', bord: '#182c40', sentier: '#D9A766', texte: '#F6EFDF', halo: '#182c40', pastille: '#112743' },
};
export const COULEUR_GENRE: Record<'clair' | 'nuit', Record<Genre | 'garde', string>> = {
  clair: { dormir: '#4A1F8A', manger: '#B3202C', faire: '#006D77', achats: '#8A4B00', utile: '#48605F', services: '#5C5470', nature: '#3E6B2A', garde: '#C92A36' },
  nuit: { dormir: '#D6BFF5', manger: '#FF9A91', faire: '#5CC8C2', achats: '#FFC078', utile: '#B3C3D1', services: '#C4BBD6', nature: '#A9D68C', garde: '#FF8F84' },
};

/** Récifs de la carte illustrée, dans le cadre de l'île : OpenStreetMap ne les met pas dans le fond de carte. */
export function recifs([o, s, e, n]: [number, number, number, number]) {
  const polygones: [number, number][][][] = [];
  for (const z of Object.values(contours.zones as Record<string, { recif: number[][] }>))
    for (const anneau of z.recif) {
      let x = 0;
      let y = 0;
      const pts: [number, number][] = [];
      for (let i = 0; i < anneau.length; i += 2) {
        x += anneau[i];
        y += anneau[i + 1];
        pts.push([x / 1e4, y / 1e4]);
      }
      if (pts.some(([lng, lat]) => lng > o && lng < e && lat > s && lat < n)) polygones.push([pts]);
    }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'MultiPolygon' as const, coordinates: polygones } };
}

const GRAS = ['TereTexte-Bold'];
const NORMAL = ['TereTexte-Regular'];

/** Style MapLibre au-dessus du fond Protomaps. Pas de `glyphs` : les noms sont dessinés avec les polices de l'app, donc hors ligne. */
export function styleCarte(source: string, sombre: boolean, cadre: [number, number, number, number]): StyleSpecification {
  const c = COULEURS[sombre ? 'nuit' : 'clair'];
  const largeur = (a: number, b: number, d: number): ['interpolate', ['exponential', number], ['zoom'], ...number[]] => ['interpolate', ['exponential', 1.6], ['zoom'], 10, a, 14, b, 18, d];
  const nom: ['coalesce', ['get', string], ['get', string]] = ['coalesce', ['get', 'name:fr'], ['get', 'name']];
  const grandes: ['in', ['get', string], ['literal', string[]]] = ['in', ['get', 'kind'], ['literal', ['highway', 'major_road', 'medium_road']]];
  return {
    version: 8,
    sources: { fond: { type: 'vector', url: `pmtiles://${source}` }, recifs: { type: 'geojson', data: recifs(cadre) } },
    layers: [
      { id: 'mer', type: 'background', paint: { 'background-color': c.mer } },
      { id: 'recif', type: 'fill', source: 'recifs', paint: { 'fill-color': c.recif } },
      { id: 'terre', type: 'fill', source: 'fond', 'source-layer': 'earth', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': c.terre } },
      { id: 'foret', type: 'fill', source: 'fond', 'source-layer': 'landuse', filter: ['in', ['get', 'kind'], ['literal', ['forest', 'wood', 'park', 'nature_reserve', 'garden', 'golf_course', 'scrub', 'grass', 'grassland', 'national_park']]], paint: { 'fill-color': c.foret, 'fill-opacity': 0.8 } },
      { id: 'eau', type: 'fill', source: 'fond', 'source-layer': 'water', filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['in', ['get', 'kind'], ['literal', ['lake', 'water', 'river', 'basin', 'reservoir', 'swimming_pool']]]], paint: { 'fill-color': c.eau } },
      { id: 'riviere', type: 'line', source: 'fond', 'source-layer': 'water', minzoom: 11, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'kind'], ['literal', ['river', 'stream', 'canal']]]], paint: { 'line-color': c.eau, 'line-width': largeur(0.4, 1.4, 4) } },
      { id: 'bati', type: 'fill', source: 'fond', 'source-layer': 'buildings', minzoom: 13.5, paint: { 'fill-color': c.bati } },
      { id: 'sentier', type: 'line', source: 'fond', 'source-layer': 'roads', minzoom: 12, filter: ['==', ['get', 'kind'], 'path'], paint: { 'line-color': c.sentier, 'line-width': largeur(0.6, 1.3, 3), 'line-dasharray': [2, 1.5] } },
      { id: 'rue-bord', type: 'line', source: 'fond', 'source-layer': 'roads', minzoom: 11.5, filter: ['==', ['get', 'kind'], 'minor_road'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.bord, 'line-width': largeur(0.6, 4, 20) } },
      { id: 'route-bord', type: 'line', source: 'fond', 'source-layer': 'roads', filter: grandes, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.bord, 'line-width': largeur(2.2, 7, 28) } },
      { id: 'rue', type: 'line', source: 'fond', 'source-layer': 'roads', minzoom: 11.5, filter: ['==', ['get', 'kind'], 'minor_road'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.route, 'line-width': largeur(0.2, 2.6, 17) } },
      { id: 'route', type: 'line', source: 'fond', 'source-layer': 'roads', filter: grandes, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.route, 'line-width': largeur(1.2, 5, 25) } },
      { id: 'piste', type: 'line', source: 'fond', 'source-layer': 'roads', minzoom: 11, filter: ['==', ['get', 'kind'], 'aeroway'], paint: { 'line-color': c.route, 'line-width': largeur(1, 6, 60) } },
      { id: 'nom-rue', type: 'symbol', source: 'fond', 'source-layer': 'roads', minzoom: 14.5, filter: ['!=', ['get', 'kind'], 'ferry'], layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': NORMAL, 'text-size': 13 }, paint: { 'text-color': c.texte, 'text-halo-color': c.halo, 'text-halo-width': 1.5 } },
      { id: 'nom-eau', type: 'symbol', source: 'fond', 'source-layer': 'water', minzoom: 11, filter: ['all', ['==', ['geometry-type'], 'Point'], ['has', 'name']], layout: { 'text-field': nom, 'text-font': NORMAL, 'text-size': 14, 'text-max-width': 7 }, paint: { 'text-color': sombre ? c.texte : '#073E45', 'text-halo-color': c.recif, 'text-halo-width': 1 } },
      { id: 'nom-lieu', type: 'symbol', source: 'fond', 'source-layer': 'places', filter: ['in', ['get', 'kind'], ['literal', ['locality', 'neighbourhood', 'macrohood']]], layout: { 'text-field': nom, 'text-font': GRAS, 'text-size': ['interpolate', ['linear'], ['zoom'], 10, 13, 15, 18], 'text-max-width': 8, 'symbol-sort-key': ['get', 'sort_key'] }, paint: { 'text-color': c.texte, 'text-halo-color': c.halo, 'text-halo-width': 1.8 } },
    ],
  };
}

/** Pastilles : fond rond et icône au trait, les mêmes tracés que <Icon>. */
const TRACES: Record<Genre | 'garde', string> = {
  dormir: 'M3 19V6M3 15h18v4M21 15v-2.5a3 3 0 0 0-3-3h-7V15M7 11.5a1.5 1.5 0 1 0 0-.1',
  manger: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5.5S15.5 3 17 3z',
  faire: 'M3.5 8h13v4a3.5 3.5 0 0 1-3.5 3.5c-1.5 0-2-1.5-3-1.5s-1.5 1.5-3 1.5A3.5 3.5 0 0 1 3.5 12zM20 3v11.5a4.5 4.5 0 0 1-4.5 4.5H13',
  achats: 'M5 8h14l-1 12H6zM8.5 10V7a3.5 3.5 0 0 1 7 0v3',
  utile: 'M12 10.5v7M12 6v.1',
  services: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6',
  nature: 'M2.5 19l6.5-11 4 6.5 2.5-3.5 6 8z',
  garde: 'M12 20s-7-4.4-9.2-9A4.8 4.8 0 0 1 12 6.6 4.8 4.8 0 0 1 21.2 11C19 15.6 12 20 12 20z',
};
export function pastilleSvg(genre: Genre | 'garde', sombre: boolean): string {
  const t = sombre ? 'nuit' : 'clair';
  const couleur = COULEUR_GENRE[t][genre];
  const fond = COULEURS[t].pastille;
  const plein = genre === 'garde';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="${plein ? couleur : fond}" stroke="${plein ? fond : couleur}" stroke-width="2"/><path transform="translate(7.4 7.4) scale(.8)" d="${TRACES[genre]}" fill="${plein ? fond : 'none'}" stroke="${plein ? fond : couleur}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
