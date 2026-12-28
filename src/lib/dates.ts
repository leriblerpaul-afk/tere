/**
 * Dates du voyage : des textes « 2028-05-04 » ou « 2028-05-04T08:15 », dans l'heure du lieu.
 * Les calculs passent par un numéro de jour, jamais par le fuseau du téléphone.
 */
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const pad = (n: number) => String(n).padStart(2, '0');

export const dayOf = (local: string) => local.slice(0, 10);
export const timeOf = (local: string | null | undefined): string | null => (local && local.length >= 16 ? local.slice(11, 16) : null);

/** Nombre de jours depuis 1970 pour une date de calendrier. */
export function dayNumber(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function fromDayNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

export const addDays = (day: string, n: number) => fromDayNumber(dayNumber(day) + n);
/** Jours de a vers b (positif si b est après a). */
export const daysBetween = (a: string, b: string) => dayNumber(b) - dayNumber(a);

/** Décale une date ou une date et heure locale d'un nombre de jours, sans toucher à l'heure. */
export const shiftLocal = (local: string, n: number) => addDays(local, n) + local.slice(10);

export function daysFrom(start: string, end: string): string[] {
  const n = daysBetween(start, end);
  return n < 0 ? [] : Array.from({ length: n + 1 }, (_, i) => addDays(start, i));
}

/** Vrai pour une date réelle (le 31 février est refusé), avec ou sans heure. */
export function isLocal(v: unknown, withTime?: boolean): v is string {
  if (typeof v !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})(T([01]\d|2[0-3]):[0-5]\d)?$/.exec(v);
  if (!m || (withTime === true && !m[4]) || (withTime === false && m[4])) return false;
  return Number(m[2]) >= 1 && Number(m[2]) <= 12 && fromDayNumber(dayNumber(v)) === v.slice(0, 10);
}

const parts = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return { y, m, d };
};
const ord = (d: number) => (d === 1 ? '1er' : String(d));

export const weekday = (day: string) => JOURS[(dayNumber(day) + 4) % 7];
/** « 4 mai » */
export function shortDate(day: string): string {
  const { m, d } = parts(day);
  return `${ord(d)} ${MOIS_COURTS[m - 1]}`;
}
/** « jeudi 4 mai » */
export function longDate(day: string, year = false): string {
  const { y, m, d } = parts(day);
  return `${weekday(day)} ${ord(d)} ${MOIS[m - 1]}${year ? ` ${y}` : ''}`;
}
/** « 4 au 8 mai » ou « 28 mai au 2 juin » */
export function rangeLabel(a: string, b: string): string {
  if (dayOf(a) === dayOf(b)) return shortDate(a);
  const pa = parts(a);
  const pb = parts(b);
  return pa.m === pb.m && pa.y === pb.y ? `${ord(pa.d)} au ${shortDate(b)}` : `${shortDate(a)} au ${shortDate(b)}`;
}
/** « 8 h 15 », « 14 h » */
export function hour(hhmm: string | null | undefined): string {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return m ? `${h} h ${pad(m)}` : `${h} h`;
}
/** « de Paul », « d’Alice » */
export const de = (nom: string) => (/^[aeiouyhàâéèêëîïôöûü]/i.test(nom) ? `d’${nom}` : `de ${nom}`);
export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${Math.abs(n) > 1 ? many : word}`;
export const nightsLabel = (n: number) => plural(n, 'nuit');
export const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const hhmm = (minutes: number) => `${pad(Math.floor((((minutes % 1440) + 1440) % 1440) / 60))}:${pad(Math.round(((minutes % 1440) + 1440) % 1440) % 60)}`;
