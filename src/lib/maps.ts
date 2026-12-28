import { Linking, Platform } from 'react-native';

/** « Y aller » : Google Maps sur Android, Plans sur iPhone, y compris depuis la web app. */
export function openMaps(p: { lat: number | null; lng: number | null; label: string }) {
  const iphone = Platform.OS === 'ios' || (Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/.test(navigator.userAgent));
  const at = p.lat !== null && p.lng !== null ? `${p.lat},${p.lng}` : null;
  const q = encodeURIComponent(p.label);
  const url = iphone
    ? `https://maps.apple.com/?${at ? `ll=${at}&q=${q}` : `q=${q}`}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(at ?? p.label)}`;
  Linking.openURL(url).catch(() => {});
}

/** Page Google Maps d'un lieu public, avec ses avis et ses photos. On n'en garde rien : Google l'interdit. */
export function openAvis(nom: string, ile: string) {
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${nom}, ${ile}, Polynésie française`)}`).catch(() => {});
}
