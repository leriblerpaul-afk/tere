export interface LatLng {
  lat: number;
  lng: number;
}
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceKm(a: LatLng, b: LatLng): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Lever et coucher du soleil en minutes depuis minuit, heure locale (équations de la NOAA).
 * Précision de l'ordre d'une à deux minutes sous les tropiques, largement assez pour un programme.
 */
export function sunTimes(day: string, p: LatLng, offsetMinutes: number): { lever: number; coucher: number } {
  const [y, m, d] = day.split('-').map(Number);
  const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86_400_000);
  const g = ((2 * Math.PI) / 365) * (n - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(rad(90.833)) / (Math.cos(rad(p.lat)) * Math.cos(dec)) - Math.tan(rad(p.lat)) * Math.tan(dec);
  const h = (Math.acos(Math.max(-1, Math.min(1, cosH))) * 180) / Math.PI;
  const noon = 720 - 4 * p.lng - eq + offsetMinutes;
  return { lever: Math.round(noon - 4 * h), coucher: Math.round(noon + 4 * h) };
}
