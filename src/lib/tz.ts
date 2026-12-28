import { dayNumber, fromDayNumber } from './dates';

/**
 * Décalages horaires calculés sans dépendre du téléphone : les zones du voyage ont leurs règles ici,
 * les autres passent par Intl. Un horaire se stocke en heure locale du billet + fuseau IANA.
 */
export const TAHITI = 'Pacific/Tahiti';

const FIXED: Record<string, number> = {
  'Pacific/Tahiti': -600,
  'Pacific/Marquesas': -570,
  'Pacific/Gambier': -540,
  'Pacific/Honolulu': -600,
  UTC: 0,
};
const EUROPE: Record<string, number> = { 'Europe/Paris': 60 };
const USA: Record<string, number> = { 'America/Los_Angeles': -480, 'America/New_York': -300 };

export const ZONES: { id: string; label: string }[] = [
  { id: 'Pacific/Tahiti', label: 'Tahiti' },
  { id: 'Pacific/Marquesas', label: 'Marquises' },
  { id: 'Pacific/Gambier', label: 'Gambier' },
  { id: 'Europe/Paris', label: 'Paris' },
  { id: 'America/Los_Angeles', label: 'Los Angeles, San Francisco' },
];
export const zoneLabel = (tz: string | null | undefined) => ZONES.find((z) => z.id === tz)?.label ?? tz?.split('/').pop()?.replace(/_/g, ' ') ?? '';

/** Jour du n-ième dimanche du mois (n = -1 : le dernier), en numéro de jour. */
function sunday(year: number, month: number, n: number): number {
  const pad = (x: number) => String(x).padStart(2, '0');
  if (n > 0) {
    const first = dayNumber(`${year}-${pad(month)}-01`);
    return first + ((7 - ((first + 4) % 7)) % 7) + 7 * (n - 1);
  }
  const last = dayNumber(month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`) - 1;
  return last - ((last + 4) % 7);
}

export function isKnownZone(tz: string): boolean {
  if (tz in FIXED || tz in EUROPE || tz in USA) return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return /\//.test(tz);
  } catch {
    return false;
  }
}

/** Décalage (minutes par rapport à UTC) à un instant donné en minutes UTC depuis 1970. */
export function offsetAt(tz: string, utcMin: number): number {
  if (tz in FIXED) return FIXED[tz];
  const year = Number(fromDayNumber(Math.floor(utcMin / 1440)).slice(0, 4));
  if (tz in EUROPE) {
    const from = sunday(year, 3, -1) * 1440 + 60;
    const to = sunday(year, 10, -1) * 1440 + 60;
    return EUROPE[tz] + (utcMin >= from && utcMin < to ? 60 : 0);
  }
  if (tz in USA) {
    const std = USA[tz];
    const from = sunday(year, 3, 2) * 1440 + 120 - std;
    const to = sunday(year, 11, 1) * 1440 + 120 - (std + 60);
    return std + (utcMin >= from && utcMin < to ? 60 : 0);
  }
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
        .formatToParts(new Date(utcMin * 60_000))
        .map((x) => [x.type, x.value]),
    );
    return dayNumber(`${p.year}-${p.month}-${p.day}`) * 1440 + Number(p.hour) * 60 + Number(p.minute) - utcMin;
  } catch {
    return FIXED[TAHITI];
  }
}

/** Heure locale + fuseau → minutes UTC depuis 1970. Sans heure : minuit. */
export function toUtcMinutes(local: string, tz: string | null | undefined): number {
  const zone = tz || TAHITI;
  const wall = dayNumber(local) * 1440 + (local.length >= 16 ? Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16)) : 0);
  let utc = wall - offsetAt(zone, wall);
  utc = wall - offsetAt(zone, utc);
  return utc;
}

/** Durée réelle en minutes entre deux heures locales, chacune dans son fuseau. */
export const durationMinutes = (start: string, startTz: string | null, end: string, endTz: string | null) =>
  toUtcMinutes(end, endTz ?? startTz) - toUtcMinutes(start, startTz);

/** Heure locale (« 2028-05-04T08:15 ») d'un instant dans un fuseau. */
export function localAt(tz: string, now: Date = new Date()): string {
  const utc = Math.floor(now.getTime() / 60_000);
  const wall = utc + offsetAt(tz, utc);
  const m = ((wall % 1440) + 1440) % 1440;
  return `${fromDayNumber(Math.floor(wall / 1440))}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function durationLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
