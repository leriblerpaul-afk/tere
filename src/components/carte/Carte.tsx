import { router } from 'expo-router';
import { memo, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { itemIcon } from '@/components/element/ItemRow';
import { Icon } from '@/components/Icon';
import { Motif } from '@/components/Motif';
import { Photo } from '@/components/Photo';
import { PhotoViewer } from '@/components/PhotoStrip';
import { Chips, openUrl } from '@/components/ui/Bits';
import { Button, IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { ile } from '@/content/iles';
import type { Item, Stage } from '@/data/tables';
import { useTrip } from '@/data/TripProvider';
import { boiteIle, borner, cadrer, courbe, formes, K_MAX, K_MIN, marques, projeter, REGIONS, touche, troncons, versEcran, vueDuVoyage, type Forme, type Vue } from '@/domain/carte';
import { aUneCarte } from '@/domain/explorer';
import { nightsLabel, daysBetween } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { Storage } from '@/lib/kv';
import { openMaps } from '@/lib/maps';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/themes';

import { Baleine } from './Baleine';
import { Voyageur } from './Voyageur';

const MERS = {
  clair: { mer: '#006D77', recif: '#5CC8C2', terre: '#F3E7C8', trait: '#FBF6EC', route: '#F9C24D', encre: '#FBF6EC' },
  nuit: { mer: '#0A2A42', recif: '#1F6673', terre: '#C9BC98', trait: '#F3E7C8', route: '#F5A623', encre: '#FBF6EC' },
};

/** Terres et récifs. Redessinés seulement quand la vue se pose, jamais pendant le geste. */
const Fond = memo(function Fond({ vue, w, h, visited, mer }: { vue: Vue; w: number; h: number; visited: string; mer: (typeof MERS)['clair'] }) {
  const vw = w / vue.k;
  const vh = h / vue.k;
  const cadre = { x0: vue.x - vw / 2, y0: vue.y - vh / 2, x1: vue.x + vw / 2, y1: vue.y + vh / 2 };
  const seen = visited.split(',');
  const px = 1 / vue.k;
  const draw = (f: Forme) => {
    const on = f.sorte === 'terre' && !!f.ile && seen.includes(f.ile);
    const color = f.sorte === 'recif' ? mer.recif : on ? ile(f.ile!).fond : mer.terre;
    return <Path key={`${f.sorte}${f.ile}${f.boite.x0}`} d={f.d} fill={color} stroke={on ? mer.trait : color} strokeWidth={(on ? 1.6 : 1.2) * px} strokeLinejoin="round" />;
  };
  const visible = formes().filter((f) => touche(f.boite, cadre));
  return (
    <Svg width={w} height={h} viewBox={`${cadre.x0} ${cadre.y0} ${vw} ${vh}`} accessible={false}>
      {visible.filter((f) => f.sorte === 'recif').map(draw)}
      {visible.filter((f) => f.sorte === 'terre').map(draw)}
    </Svg>
  );
});

/** Rangée « Aller à », au-dessus de la mer : 44 points et sa marge. */
const PUCES = 44 + spacing.sm;

/** `onEtape` : carte des proches, en lecture seule. Toucher une île du voyage y renvoie, les autres ne réagissent pas. */
export function Carte({ stages, items, onEtape }: { stages: Stage[]; items: Item[]; onEtape?: (s: Stage) => void }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const { theme } = useTheme();
  const mer = theme.dark ? MERS.nuit : MERS.clair;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (Math.abs((size?.w ?? 0) - width) > 1 || Math.abs((size?.h ?? 0) - height) > 1)) setSize({ w: width, h: height });
  };
  return (
    <View style={{ flex: 1, backgroundColor: mer.mer, overflow: 'hidden' }} onLayout={onLayout}>
      {size ? <Scene key={`${Math.round(size.w)}x${Math.round(size.h)}`} w={size.w} h={size.h - PUCES} stages={stages} items={items} mer={mer} onEtape={onEtape} /> : null}
    </View>
  );
}

function Scene({ w, h, stages, items, mer, onEtape }: { w: number; h: number; stages: Stage[]; items: Item[]; mer: (typeof MERS)['clair']; onEtape?: (s: Stage) => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const reduced = useReducedMotion();
  // On dessine un peu plus large que l'écran : un petit glissement ne découvre pas de vide.
  const mx = Math.round(w * 0.3);
  const my = Math.round(h * 0.2);
  const W = w + 2 * mx;
  const H = h + 2 * my;
  const [vue, setVue] = useState(() => vueDuVoyage(stages, w, h));
  const [region, setRegion] = useState<string | null>(null);
  const [choix, setChoix] = useState<string | null>(null);

  // La caméra vit sur le fil d'animation. `vue` est la dernière position dessinée nettement.
  const cx = useSharedValue(vue.x);
  const cy = useSharedValue(vue.y);
  const ck = useSharedValue(vue.k);
  const rx = useSharedValue(vue.x);
  const ry = useSharedValue(vue.y);
  const rk = useSharedValue(vue.k);
  useLayoutEffect(() => {
    rx.set(vue.x);
    ry.set(vue.y);
    rk.set(vue.k);
  }, [vue, rx, ry, rk]);
  const scene = useAnimatedStyle(() => ({ transform: [{ translateX: (rx.value - cx.value) * ck.value }, { translateY: (ry.value - cy.value) * ck.value }, { scale: ck.value / rk.value }] }));

  const poser = (x: number, y: number, k: number) => setVue({ x, y, k });
  const aller = (to: Vue) => {
    const v = borner(to);
    if (reduced) {
      cx.set(v.x);
      cy.set(v.y);
      ck.set(v.k);
      setVue(v);
      return;
    }
    const o = { duration: 520, easing: Easing.inOut(Easing.cubic) };
    cx.set(withTiming(v.x, o));
    cy.set(withTiming(v.y, o));
    ck.set(
      withTiming(v.k, o, (fini) => {
        'worklet';
        if (fini) scheduleOnRN(poser, v.x, v.y, v.k);
      }),
    );
  };
  const zoomer = (f: number) => {
    tick();
    aller({ x: cx.get(), y: cy.get(), k: ck.get() * f });
  };

  const start = useSharedValue({ x: 0, y: 0, k: 1, fx: 0, fy: 0 });
  const fin = () => {
    'worklet';
    const v = borner({ x: cx.value, y: cy.value, k: ck.value });
    cx.set(v.x);
    cy.set(v.y);
    ck.set(v.k);
    scheduleOnRN(poser, v.x, v.y, v.k);
  };
  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(8)
    .onStart(() => {
      start.set({ x: cx.value, y: cy.value, k: ck.value, fx: 0, fy: 0 });
    })
    .onUpdate((e) => {
      cx.set(start.value.x - e.translationX / ck.value);
      cy.set(start.value.y - e.translationY / ck.value);
    })
    .onEnd(fin);
  const pinch = Gesture.Pinch()
    .onStart((e) => {
      // Le point du monde sous les doigts reste sous les doigts.
      const fx = cx.value + (e.focalX - w / 2) / ck.value;
      const fy = cy.value + (e.focalY - h / 2) / ck.value;
      start.set({ x: cx.value, y: cy.value, k: ck.value, fx, fy });
    })
    .onUpdate((e) => {
      const k = Math.min(K_MAX, Math.max(K_MIN, start.value.k * e.scale));
      ck.set(k);
      cx.set(start.value.fx - (e.focalX - w / 2) / k);
      cy.set(start.value.fy - (e.focalY - h / 2) / k);
    })
    .onEnd(fin);

  const routes = useMemo(() => troncons(stages, items), [stages, items]);
  const visited = useMemo(() => [...new Set(stages.map((s) => s.island))].join(','), [stages]);
  const pts = useMemo(() => marques(stages, vue, W, H), [stages, vue, W, H]);
  const at = (p: { x: number; y: number }) => versEcran(p, vue, W, H);
  const lignes = routes.map((r) => ({ ...r, pts: courbe(at(r.de), at(r.vers), r.mode) }));
  const lieux = vue.k > 5 ? items.filter((i) => i.lat !== null && i.lng !== null && i.type !== 'note').map((i) => ({ i, p: at(projeter(i.lat!, i.lng!)) })).filter(({ p }) => p.x > 0 && p.y > 0 && p.x < W && p.y < H) : [];

  // La pirogue ne repart que si le trajet a changé depuis la dernière fois.
  const signature = routes.map((r) => `${r.label}${r.mode}`).join('|');
  const [vuTrajet, setVuTrajet] = useState(() => Storage.getItemSync('tere.trajet'));
  const depart = !onEtape && !!signature && signature !== vuTrajet;
  const arrivee = () => {
    Storage.setItemSync('tere.trajet', signature);
    setVuTrajet(signature);
  };
  const [mouvement, setMouvement] = useState(false);
  useAnimatedReaction(
    () => Math.abs(cx.value - rx.value) > 0.001 || Math.abs(ck.value - rk.value) > 0.0001,
    (now, before) => {
      if (now !== before) scheduleOnRN(setMouvement, now);
    },
  );

  const toucher = (id: string, etapes: Stage[]) => {
    if (onEtape && !etapes.length) return;
    tick();
    if (onEtape) onEtape(etapes[etapes.length - 1]);
    else if (etapes.length === 1) router.push({ pathname: '/etape/[id]', params: { id: etapes[0].id } });
    else setChoix(id);
  };
  const sel = choix ? { ile: { ...ile(choix), id: choix }, etapes: stages.filter((s) => s.island === choix) } : null;
  const bord = { borderWidth: 2, borderColor: mer.trait };
  const nuits = (l: Stage[]) => l.reduce((t, s) => t + daysBetween(s.arrive_on, s.depart_on), 0);

  return (
    <>
      <View style={{ backgroundColor: c.background, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <Chips
          label="Aller à"
          value={region}
          onChange={(v) => {
            setRegion(v);
            if (v === 'voyage') aller(vueDuVoyage(stages, w, h));
            else if (v) aller(cadrer(REGIONS.find((r) => r.value === v)!.boite, w, h, 40));
          }}
          options={[...(stages.length ? [{ value: 'voyage', label: 'Mon voyage' }] : []), ...REGIONS]}
        />
      </View>
      <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
        <View style={{ height: h, overflow: 'hidden' }} collapsable={false}>
          <Animated.View style={[{ position: 'absolute', left: -mx, top: -my, width: W, height: H }, scene]}>
            <Fond vue={vue} w={W} h={H} visited={visited} mer={mer} />
            <Svg width={W} height={H} style={{ position: 'absolute' }} accessible={false} pointerEvents="none">
              {pts.filter((m) => Math.hypot(m.at.x - m.vrai.x, m.at.y - m.vrai.y) > 16).map((m) => (
                <Path key={m.id} d={`M${m.vrai.x} ${m.vrai.y}L${m.at.x} ${m.at.y}`} stroke={mer.trait} strokeWidth={1.5} opacity={0.7} />
              ))}
              {lignes.map((l, n) => (
                <Path
                  key={n}
                  d={`M${l.pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`}
                  fill="none"
                  stroke={mer.route}
                  strokeWidth={l.mode === 'avion' ? 2.6 : 3.2}
                  strokeLinecap="round"
                  strokeDasharray={l.mode === 'avion' ? '12 8' : l.mode === 'bateau' ? '1 7' : '4 9'}
                  opacity={l.mode === 'inconnu' ? 0.65 : 1}
                />
              ))}
            </Svg>
            {lieux.map(({ i, p }) => (
              <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={i.title} onPress={() => router.push({ pathname: '/element/[id]', params: { id: i.id } })} style={{ position: 'absolute', left: p.x - 22, top: p.y - 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={itemIcon(i)} color={c.primary} size={19} />
                </View>
              </Pressable>
            ))}
            {pts.map((m) => {
              const on = m.etapes.length > 0;
              const label = on ? onEtape ? m.ile.nom : `${m.ile.nom}, ${nightsLabel(nuits(m.etapes))}` : `${m.ile.nom}, pas dans le voyage`;
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() => toucher(m.id, m.etapes)}
                  style={{ position: 'absolute', left: m.at.x - 45, top: m.at.y - 22, width: 90, minHeight: 44, alignItems: 'center' }}>
                  {on ? (
                    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: m.ile.fond, borderWidth: 2, borderColor: mer.trait, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      <Motif id={m.ile.motif} fond={m.ile.fond} encre={m.ile.encre} size={38} />
                    </View>
                  ) : (
                    <View style={{ height: 24, justifyContent: 'flex-end', alignItems: 'center' }}>{m.grande ? null : <View style={{ width: 9, height: 9, borderRadius: 5, marginBottom: -2, borderWidth: 2, borderColor: mer.mer, backgroundColor: mer.trait, transform: [{ scale: 1.4 }] }} />}</View>
                  )}
                  <View style={{ backgroundColor: mer.mer, borderRadius: radius.sm, paddingHorizontal: 5, marginTop: on ? 1 : 3 }}>
                    <Text variant="caption" center numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: mer.encre, fontSize: 15, lineHeight: 19, fontFamily: on ? 'TereTexte-Bold' : 'TereTexte-Regular' }}>
                      {m.ile.nom}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {depart && !mouvement ? <Voyageur key={signature} lignes={lignes} fond={mer.trait} encre={mer.mer} onEnd={arrivee} /> : null}
          </Animated.View>
          <Baleine w={w} h={h} />
        </View>
      </GestureDetector>

      <View style={{ position: 'absolute', right: spacing.md, bottom: spacing.md, gap: spacing.sm }}>
        <IconButton icon="plus" label="Zoomer" bg={c.surface} style={bord} onPress={() => zoomer(2)} />
        <IconButton icon="minus" label="Dézoomer" bg={c.surface} style={bord} onPress={() => zoomer(0.5)} />
      </View>
      {onEtape ? null : <Button title="Explorer" icon="map" kind="accent" small style={{ position: 'absolute', left: spacing.md, bottom: 44, borderWidth: 2, borderColor: mer.trait }} onPress={() => router.push('/explorer')} />}
      <Pressable accessibilityRole="link" accessibilityLabel="© les contributeurs d’OpenStreetMap" onPress={() => openUrl('https://www.openstreetmap.org/copyright')} style={{ position: 'absolute', left: spacing.md, bottom: 0, minHeight: 44, justifyContent: 'center' }}>
        <Text variant="caption" style={{ color: mer.encre, backgroundColor: mer.mer, borderRadius: radius.sm, paddingHorizontal: 4, fontSize: 13, lineHeight: 17 }}>
          © les contributeurs d’OpenStreetMap
        </Text>
      </Pressable>

      {sel ? (
        <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, backgroundColor: c.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <View style={{ width: 56, height: 56, borderRadius: radius.md, overflow: 'hidden', backgroundColor: sel.ile.fond }}>
              <Motif id={sel.ile.motif} fond={sel.ile.fond} encre={sel.ile.encre} size={56} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="heading">{sel.ile.nom}</Text>
              <Text variant="caption" tone="muted">
                {sel.ile.archipel}
                {sel.ile.atoll ? ', atoll' : ''}
              </Text>
            </View>
            <IconButton icon="close" label="Fermer" onPress={() => setChoix(null)} />
          </View>
          {sel.etapes.map((s) => (
            <Button key={s.id} title={`Étape du ${s.arrive_on.slice(8).replace(/^0/, '')}, ${nightsLabel(daysBetween(s.arrive_on, s.depart_on))}`} kind="secondary" onPress={() => router.push({ pathname: '/etape/[id]', params: { id: s.id } })} />
          ))}
          {sel.etapes.length ? <Vignettes etapes={sel.etapes} /> : null}
          {sel.etapes.length ? null : (
            <Button
              title="Ajouter au voyage"
              icon="plus"
              onPress={() => {
                setChoix(null);
                router.push({ pathname: '/etape/nouvelle', params: { ile: sel.ile.id } });
              }}
            />
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {aUneCarte(sel.ile.id) ? (
              <Button
                title="Explorer cette île"
                icon="map"
                kind={sel.etapes.length ? 'accent' : 'secondary'}
                small
                onPress={() => {
                  setChoix(null);
                  router.push({ pathname: '/explorer', params: { ile: sel.ile.id } });
                }}
              />
            ) : null}
            <Button
              title="Voir de près"
              icon="search"
              kind="ghost"
              small
              onPress={() => {
                setChoix(null);
                aller(cadrer(boiteIle(sel.ile.id), w, h, 70));
              }}
            />
            <Button title="Y aller" icon="pin" kind="ghost" small onPress={() => openMaps({ lat: sel.ile.lat, lng: sel.ile.lng, label: sel.ile.nom })} />
          </View>
        </View>
      ) : null}
    </>
  );
}

/** Vos photos prises sur cette île. */
function Vignettes({ etapes }: { etapes: Stage[] }) {
  const { files } = useTrip();
  const [voir, setVoir] = useState<number | null>(null);
  const photos = files.filter((f) => f.kind === 'photo' && etapes.some((s) => f.owner_id === s.id || (f.owner_kind === 'day' && f.owner_id >= s.arrive_on && f.owner_id <= s.depart_on)));
  if (!photos.length) return null;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        {photos.slice(0, 4).map((p, n) => (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Photo ${n + 1} sur ${photos.length}, agrandir`} onPress={() => setVoir(n)} style={{ flex: 1, maxWidth: 120 }}>
            <Photo file={p} style={{ height: 72, borderRadius: radius.md }} />
          </Pressable>
        ))}
      </View>
      <PhotoViewer photos={photos} index={voir} onIndex={setVoir} />
    </>
  );
}
