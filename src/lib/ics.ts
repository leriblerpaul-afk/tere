/** Fichier d'agenda (.ics) : journées entières avec une alerte le matin même, à 9 h. */
export interface IcsDay {
  id: string;
  day: string;
  title: string;
  body: string;
}

const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const octets = (s: string) => new TextEncoder().encode(s).length;

/** Lignes d'au plus 75 octets, sans couper un caractère (RFC 5545). */
export function fold(line: string): string {
  let out = '';
  let size = 0;
  for (const ch of line) {
    const n = octets(ch);
    if (size + n > 74) {
      out += '\r\n ';
      size = 1;
    }
    out += ch;
    size += n;
  }
  return out;
}

export function buildIcs(events: IcsDay[], stamp: string): string {
  const compact = (d: string) => d.replace(/-/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tere//Preparatifs//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Tere'];
  for (const e of events)
    lines.push(
      'BEGIN:VEVENT', `UID:${e.id}@tere`, `DTSTAMP:${stamp.replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${compact(e.day)}`,
      `SUMMARY:${escapeText(e.title)}`, `DESCRIPTION:${escapeText(e.body)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT',
    );
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
