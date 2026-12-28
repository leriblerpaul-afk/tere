import { addDays, daysBetween, isLocal, longDate, rangeLabel, shiftLocal } from '../dates';
import { distanceKm, sunTimes } from '../geo';
import { durationMinutes, localAt, offsetAt, toUtcMinutes } from '../tz';
import { uuid5 } from '../uuid5';

describe('dates du voyage', () => {
  it('compte et décale sans fuseau, années bissextiles comprises', () => {
    expect(daysBetween('2028-02-27', '2028-03-01')).toBe(3);
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(shiftLocal('2028-05-04T08:15', -4)).toBe('2028-04-30T08:15');
    expect(isLocal('2027-02-29')).toBe(false);
    expect(isLocal('2028-02-29T24:00')).toBe(false);
  });
  it('écrit en français', () => {
    expect(longDate('2028-05-01', true)).toBe('lundi 1er mai 2028');
    expect(rangeLabel('2028-05-04', '2028-05-08')).toBe('4 au 8 mai');
    expect(rangeLabel('2028-05-28', '2028-06-02')).toBe('28 mai au 2 juin');
  });
});

describe('fuseaux', () => {
  it('Tahiti a 12 h de moins que Paris l’été, 11 h l’hiver', () => {
    const diff = (day: string) => offsetAt('Europe/Paris', toUtcMinutes(`${day}T12:00`, 'Europe/Paris')) - offsetAt('Pacific/Tahiti', 0);
    expect(diff('2028-07-15')).toBe(12 * 60);
    expect(diff('2028-01-15')).toBe(11 * 60);
  });
  it('suit les changements d’heure exactement comme Intl', () => {
    for (const tz of ['Europe/Paris', 'America/Los_Angeles', 'America/New_York']) {
      for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2029, 0, 1); t += 6 * 3_600_000 + 17 * 60_000) {
        const intl = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(new Date(t)).replace(' ', 'T');
        expect(localAt(tz, new Date(t))).toBe(intl);
      }
    }
  });
  it('un vol aller part et arrive le même jour malgré plus de 20 h de trajet', () => {
    const d = durationMinutes('2028-05-03T11:00', 'Europe/Paris', '2028-05-03T21:30', 'Pacific/Tahiti');
    expect(d).toBe(22 * 60 + 30);
  });
  it('un vol retour arrive un ou deux jours plus tard', () => {
    expect(durationMinutes('2028-05-20T23:55', 'Pacific/Tahiti', '2028-05-22T10:55', 'Europe/Paris')).toBe(23 * 60);
    expect(durationMinutes('2028-05-20T08:00', 'Pacific/Tahiti', '2028-05-21T18:00', 'Europe/Paris')).toBe(22 * 60);
  });
  it('les Marquises ont une demi-heure d’avance', () => {
    expect(durationMinutes('2028-05-05T08:00', 'Pacific/Tahiti', '2028-05-05T11:45', 'Pacific/Marquesas')).toBe(195);
  });
});

it('soleil à Tahiti : jours courts, proches de 5 h 50 et 17 h 55 en septembre', () => {
  const s = sunTimes('2028-09-20', { lat: -17.65, lng: -149.45 }, -600);
  expect(Math.abs(s.lever - 350)).toBeLessThan(8);
  expect(Math.abs(s.coucher - 1075)).toBeLessThan(8);
});
it('distance Tahiti, Bora Bora : environ 260 km', () => {
  expect(distanceKm({ lat: -17.55, lng: -149.61 }, { lat: -16.44, lng: -151.75 })).toBeGreaterThan(250);
});
it('identifiants stables, identiques à la référence', () => {
  expect(uuid5('6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'ʻuru', 'b')).toBe('ad514037-081b-5938-b1a9-2355ff38e095');
});
