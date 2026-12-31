import type { ExpressionSpecification, GeoJSONSource, GeolocateControl, Map as Carte, MapMouseEvent, MapTouchEvent } from 'maplibre-gl';
import { PMTiles, Protocol } from 'pmtiles';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { IconButton } from '@/components/ui/Button';
import { cadreIle, discret, GENRES as TOUS, nomLieu, rang, type Genre } from '@/domain/explorer';
import { Alert } from '@/lib/alert';
import { fondDeCarte } from '@/lib/carteDetail';
import { tick } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/themes';

import { COULEUR_GENRE, COULEURS, pastilleSvg, styleCarte } from './style';
import type { CarteDetailProps } from './types';

type MapLibre = typeof import('maplibre-gl');
type Fenetre = typeof window & { maplibregl?: MapLibre };

const protocole = new Protocol();
let moteur: Promise<MapLibre> | null = null;
/** Charge MapLibre depuis /maplibre (copié dans public/, gardé hors ligne) à la première ouverture seulement. */
function chargerMoteur(): Promise<MapLibre> {
  moteur ??= new Promise<MapLibre>((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/maplibre/maplibre-gl.css';
    document.head.appendChild(css);
    // Notre bouton « Me situer » remplace celui de MapLibre, trop petit pour un doigt.
    const style = document.createElement('style');
    style.textContent = '.maplibregl-ctrl-top-right{display:none}';
    document.head.appendChild(style);
    const s = document.createElement('script');
    s.src = '/maplibre/maplibre-gl.js';
    s.onload = () => {
      const lib = (window as Fenetre).maplibregl!;
      lib.addProtocol('pmtiles', protocole.tile);
      resolve(lib);
    };
    s.onerror = () => {
      moteur = null;
      reject(new Error('Carte indisponible'));
    };
    document.head.appendChild(s);
  });
  return moteur;
}

const GENRES: (Genre | 'garde')[] = [...TOUS.map((g) => g.value), 'garde'];
async function ajouterPastilles(carte: Carte, sombre: boolean) {
  await Promise.all(
    GENRES.map(async (g) => {
      const img = new Image(68, 68);
      img.src = `data:image/svg+xml,${encodeURIComponent(pastilleSvg(g, sombre))}`;
      await img.decode();
      if (!carte.hasImage(g)) carte.addImage(g, img, { pixelRatio: 2 });
    }),
  );
}
const VIDE = { type: 'FeatureCollection' as const, features: [] };
const point = (lng: number, lat: number, properties: Record<string, unknown>) => ({ type: 'Feature' as const, properties, geometry: { type: 'Point' as const, coordinates: [lng, lat] } });
const APPUI_LONG = 550;
/** De loin, commerces et services laissent la place à ce qui sert au voyage. */
const DE_LOIN: ['any', ...ExpressionSpecification[]] = ['any', ['!', ['get', 'discret']], ['>=', ['zoom'], 13]];

/** Carte détaillée d'une île. Tout le fond est en mémoire : elle bouge sans réseau. */
export function CarteDetail({ ile, lieux, tout, gardes, choix, onLieu, onGarde, onVide, onPoser, onErreur }: CarteDetailProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const sombre = theme.dark;
  const reduit = useReducedMotion();
  const boite = useRef<ComponentRef<typeof View>>(null);
  const carte = useRef<Carte | null>(null);
  const position = useRef<GeolocateControl | null>(null);
  const [prete, setPrete] = useState(false);

  const toucher = useEffectEvent((m: Carte, e: MapMouseEvent) => {
    const { x, y } = e.point;
    const trouves = m.queryRenderedFeatures([[x - 20, y - 20], [x + 20, y + 20]], { layers: ['gardes', 'lieux', 'points'] });
    const loin = (f: (typeof trouves)[number]) => {
      const p = m.project((f.geometry as unknown as { coordinates: [number, number] }).coordinates);
      return Math.hypot(p.x - x, p.y - y) - (f.layer.id === 'gardes' ? 12 : f.layer.id === 'lieux' ? 6 : 0);
    };
    const f = trouves.sort((a, b) => loin(a) - loin(b))[0];
    if (!f) return onVide();
    tick();
    if (f.layer.id === 'gardes') onGarde(String(f.properties.id));
    else onLieu(String(f.properties.id));
  });
  const poser = useEffectEvent((lat: number, lng: number) => {
    tick();
    onPoser(lat, lng);
  });
  const erreur = useEffectEvent(() => onErreur());

  useEffect(() => {
    let vivante = true;
    let m: Carte | null = null;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    const cle = `${ile}.pmtiles`;
    Promise.all([chargerMoteur(), fondDeCarte(ile), document.fonts.load('16px TereTexte-Bold'), document.fonts.load('16px TereTexte-Regular')])
      .then(async ([lib, donnees]) => {
        if (!vivante) return;
        protocole.add(new PMTiles({ getKey: () => cle, getBytes: async (debut, taille) => ({ data: donnees.slice(debut, debut + taille) }) }));
        const cadre = cadreIle(ile);
        const [o, s, e, n] = cadre;
        const dx = (e - o) * 0.6;
        const dy = (n - s) * 0.6;
        m = new lib.Map({
          container: boite.current as unknown as HTMLElement,
          style: styleCarte(cle, sombre, cadre),
          bounds: [o, s, e, n],
          fitBoundsOptions: { padding: 12 },
          maxBounds: [o - dx, s - dy, e + dx, n + dy],
          maxZoom: 19,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          localIdeographFontFamily: false,
        });
        const la = m;
        la.touchZoomRotate.disableRotation();
        la.keyboard.disableRotation();
        const geo = new lib.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true });
        geo.on('outofmaxbounds', () => Alert.alert('Tu n’es pas sur cette île', 'Choisis l’île où tu te trouves, puis réessaie.'));
        geo.on('error', () => Alert.alert('Position introuvable', 'Autorise la localisation pour Tere dans les réglages du téléphone. Elle reste sur ton téléphone.'));
        la.addControl(geo);
        await Promise.all([ajouterPastilles(la, sombre), new Promise<void>((fini) => (la.isStyleLoaded() ? fini() : la.once('load', () => fini())))]);
        if (!vivante) return;
        const t = sombre ? 'nuit' : 'clair';
        la.addSource('lieux', { type: 'geojson', data: VIDE });
        la.addSource('gardes', { type: 'geojson', data: VIDE });
        la.addSource('choix', { type: 'geojson', data: VIDE });
        const noms = { 'text-font': ['TereTexte-Bold'], 'text-size': 13, 'text-anchor': 'top' as const, 'text-offset': [0, 1.35] as [number, number], 'text-max-width': 9, 'text-optional': true };
        const encre = { 'text-color': COULEURS[t].texte, 'text-halo-color': COULEURS[t].halo, 'text-halo-width': 1.6 };
        la.addLayer({ id: 'points', type: 'circle', source: 'lieux', filter: DE_LOIN, paint: { 'circle-color': ['get', 'couleur'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2, 13, 4.5], 'circle-stroke-width': 1, 'circle-stroke-color': COULEURS[t].pastille } });
        la.addLayer({ id: 'lieux', type: 'symbol', source: 'lieux', filter: DE_LOIN, layout: { 'icon-image': ['get', 'genre'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.75, 15, 1], 'icon-padding': 1, 'symbol-sort-key': ['get', 'rang'], 'text-field': ['step', ['zoom'], '', 13, ['get', 'nom']], ...noms }, paint: encre });
        la.addLayer({ id: 'choix', type: 'circle', source: 'choix', paint: { 'circle-radius': 24, 'circle-color': c.sun, 'circle-opacity': 0.55, 'circle-stroke-color': c.sun, 'circle-stroke-width': 3 } }, 'lieux');
        la.addLayer({ id: 'gardes', type: 'symbol', source: 'gardes', layout: { 'icon-image': 'garde', 'icon-allow-overlap': true, 'icon-size': 1, 'text-field': ['step', ['zoom'], '', 12, ['get', 'nom']], ...noms }, paint: encre });

        // Les noms de villages passent avant les pastilles.
        la.moveLayer('nom-lieu');

        let pose = 0;
        const annuler = () => clearTimeout(minuteur);
        la.on('click', (ev) => {
          annuler();
          if (Date.now() - pose > 900) toucher(la, ev);
        });
        la.on('contextmenu', (ev) => {
          annuler();
          if (Date.now() - pose < 900) return;
          pose = Date.now();
          poser(ev.lngLat.lat, ev.lngLat.lng);
        });
        // iPhone n'envoie pas « contextmenu » : on chronomètre le doigt.
        la.on('touchstart', (ev: MapTouchEvent) => {
          annuler();
          if (ev.points.length > 1) return;
          minuteur = setTimeout(() => {
            pose = Date.now();
            poser(ev.lngLat.lat, ev.lngLat.lng);
          }, APPUI_LONG);
        });
        la.on('touchend', annuler);
        la.on('touchcancel', annuler);
        la.on('movestart', annuler);
        la.on('dragstart', annuler);
        carte.current = la;
        position.current = geo;
        setPrete(true);
      })
      .catch(() => vivante && erreur());
    return () => {
      vivante = false;
      clearTimeout(minuteur);
      carte.current = null;
      position.current = null;
      m?.remove();
    };
  }, [ile, sombre, c.sun]);

  useEffect(() => {
    if (!prete) return;
    const gardesOsm = new Set(gardes.map((g) => g.details?.osm));
    carte.current?.getSource<GeoJSONSource>('lieux')?.setData({
      type: 'FeatureCollection',
      features: lieux.filter((l) => !l.approx && !gardesOsm.has(l.id)).map((l) => point(l.lng, l.lat, { id: l.id, genre: l.genre, couleur: COULEUR_GENRE[sombre ? 'nuit' : 'clair'][l.genre], nom: nomLieu(l), rang: rang(l), discret: tout && discret(l) })),
    });
    carte.current?.getSource<GeoJSONSource>('gardes')?.setData({ type: 'FeatureCollection', features: gardes.map((g) => point(g.lng!, g.lat!, { id: g.id, nom: g.title })) });
  }, [prete, lieux, gardes, tout, sombre]);

  useEffect(() => {
    if (!prete || !carte.current) return;
    carte.current.getSource<GeoJSONSource>('choix')?.setData(choix ? { type: 'FeatureCollection', features: [point(choix.lng, choix.lat, {})] } : VIDE);
    // Le lieu reste visible au-dessus de sa fiche.
    if (choix) carte.current.easeTo({ center: [choix.lng, choix.lat], zoom: Math.max(carte.current.getZoom(), 14), offset: [0, -carte.current.getContainer().clientHeight * 0.24], duration: reduit ? 0 : 500 });
  }, [prete, choix, reduit]);

  return (
    <View style={{ flex: 1, backgroundColor: COULEURS[sombre ? 'nuit' : 'clair'].mer }}>
      <View ref={boite} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      {prete ? null : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Chargement de la carte">
          <ActivityIndicator color="#FFFDF7" size="large" />
        </View>
      )}
      <View style={{ position: 'absolute', right: spacing.md, bottom: spacing.md, gap: spacing.sm }}>
        <IconButton icon="pin" label="Me situer" bg={c.surface} onPress={() => position.current?.trigger()} />
        <IconButton icon="plus" label="Zoomer" bg={c.surface} onPress={() => carte.current?.zoomIn({ duration: reduit ? 0 : 300 })} />
        <IconButton icon="minus" label="Dézoomer" bg={c.surface} onPress={() => carte.current?.zoomOut({ duration: reduit ? 0 : 300 })} />
      </View>
    </View>
  );
}
