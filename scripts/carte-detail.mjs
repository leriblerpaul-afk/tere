/**
 * Carte détaillée de l'écran « Explorer » : pour chaque île, un fond de carte (rues, sentiers,
 * bâtiments, zoom 15) et la liste des lieux utiles, tirés d'OpenStreetMap (ODbL).
 *
 * - Fond : extrait des cartes du monde Protomaps, avec l'outil « pmtiles » → public/carte/<île>.pmtiles
 * - Lieux : Overpass → public/carte/<île>.json
 * - Résumé (cadres, tailles, date) → src/content/carte/detail.json
 *
 * Lancé par .github/workflows/carte-detail.yml. À la main : node scripts/carte-detail.mjs <chemin de pmtiles>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';

const PMTILES = process.argv[2] ?? 'pmtiles';
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

// Cadre de chaque île : ouest, sud, est, nord. Terre et récif, avec un peu de marge.
const ILES = {
  tahiti: [-149.647, -17.909, -149.101, -17.474],
  moorea: [-149.941, -17.62, -149.738, -17.456],
  huahine: [-151.078, -16.846, -150.929, -16.668],
  raiatea: [-151.519, -16.948, -151.317, -16.634],
  tahaa: [-151.596, -16.771, -151.393, -16.538],
  borabora: [-151.806, -16.575, -151.675, -16.421],
  maupiti: [-152.312, -16.501, -152.215, -16.4],
  tetiaroa: [-149.617, -17.066, -149.516, -16.968],
  rangiroa: [-147.959, -15.337, -147.196, -14.902],
  tikehau: [-148.303, -15.141, -148.031, -14.89],
  fakarava: [-145.84, -16.566, -145.344, -16.032],
  mataiva: [-148.733, -14.927, -148.609, -14.84],
  ahe: [-146.418, -14.584, -146.203, -14.409],
  manihi: [-146.094, -14.484, -145.821, -14.313],
  toau: [-146.229, -16.062, -145.844, -15.768],
  nukuhiva: [-140.267, -8.981, -139.991, -8.766],
  uapou: [-140.151, -9.499, -140.005, -9.32],
  uahuka: [-139.629, -8.969, -139.469, -8.85],
  hivaoa: [-139.179, -9.876, -138.783, -9.683],
  tahuata: [-139.147, -10.042, -139.019, -9.873],
  fatuhiva: [-138.706, -10.569, -138.594, -10.404],
  rurutu: [-151.392, -22.539, -151.307, -22.416],
  tubuai: [-149.57, -23.441, -149.377, -23.308],
  rimatara: [-152.838, -22.679, -152.775, -22.62],
  raivavae: [-147.731, -23.923, -147.569, -23.817],
  mangareva: [-135.142, -23.321, -134.821, -22.985],
};

/** Étiquettes OpenStreetMap gardées : [clé, valeur, genre, faut-il un nom ?]. La première qui convient gagne. */
const SORTES = [
  ...['hotel', 'guest_house', 'hostel', 'motel', 'apartment', 'chalet', 'camp_site', 'resort'].map((v) => ['tourism', v, 'dormir', true]),
  ['leisure', 'resort', 'dormir', true],
  ...['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'ice_cream', 'food_court'].map((v) => ['amenity', v, 'manger', true]),
  ['amenity', 'marketplace', 'faire', true],
  ['amenity', 'dive_centre', 'faire', true],
  ['shop', 'scuba_diving', 'faire', true],
  ['sport', 'scuba_diving', 'faire', true],
  ['amenity', 'boat_rental', 'faire', true],
  ['tourism', 'viewpoint', 'faire', false],
  ...['attraction', 'museum', 'gallery', 'aquarium', 'zoo', 'theme_park'].map((v) => ['tourism', v, 'faire', true]),
  ['waterway', 'waterfall', 'faire', false],
  ['natural', 'beach', 'faire', false],
  ...['peak', 'cave_entrance', 'spring'].map((v) => ['natural', v, 'faire', true]),
  ...['archaeological_site', 'monument', 'memorial', 'ruins', 'wreck'].map((v) => ['historic', v, 'faire', true]),
  ...['garden', 'park', 'nature_reserve', 'beach_resort', 'marina'].map((v) => ['leisure', v, 'faire', true]),
  ...['pharmacy', 'atm', 'fuel', 'drinking_water', 'toilets'].map((v) => ['amenity', v, 'utile', false]),
  ...['hospital', 'clinic', 'doctors', 'bank', 'post_office', 'police', 'car_rental', 'bicycle_rental', 'ferry_terminal'].map((v) => ['amenity', v, 'utile', true]),
  ...['supermarket', 'convenience', 'bakery'].map((v) => ['shop', v, 'utile', true]),
  ['aeroway', 'aerodrome', 'utile', true],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query) {
  let last;
  for (let essai = 0; essai < 9; essai++) {
    const url = SERVERS[essai % SERVERS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'tere-carte/1.0 (script de lieux OSM)', Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(120_000),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark);
        return json.elements;
      }
      last = new Error(`${url} → HTTP ${res.status}`);
    } catch (e) {
      last = e;
    }
    console.log('  nouvel essai :', last.message);
    await sleep(8000 * (essai + 1));
  }
  throw last;
}

const court = (s, n = 160) => (s ? s.trim().slice(0, n) : undefined);

function lieu(el) {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat === undefined || t.disused === 'yes' || t.abandoned === 'yes' || /^(private|no)$/.test(t.access ?? '')) return null;
  const nom = court(t['name:fr'] ?? t.name, 90);
  const sorte = SORTES.find(([k, v, , nomme]) => t[k] === v && (nom || !nomme));
  if (!sorte) return null;
  const site = court(t.website ?? t['contact:website'] ?? t.url ?? t['contact:facebook'], 300);
  return {
    id: el.type[0] + el.id,
    genre: sorte[2],
    sorte: sorte[1],
    nom,
    lat: +lat.toFixed(6),
    lng: +lng.toFixed(6),
    tel: court(t.phone ?? t['contact:phone'] ?? t['contact:mobile'], 40),
    site: site && /^https?:\/\//i.test(site) ? site : undefined,
    horaires: court(t.opening_hours, 120),
    cuisine: court(t.cuisine, 80),
    etoiles: /^[1-5]$/.test(t.stars ?? '') ? Number(t.stars) : undefined,
    adresse: court([[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:city']].filter(Boolean).join(', ')) || undefined,
    altitude: /^\d+(\.\d+)?$/.test(t.ele ?? '') ? Math.round(Number(t.ele)) : undefined,
  };
}

/** Le même lieu est souvent saisi en point et en bâtiment : on garde le mieux rempli. */
function sansDoublons(liste) {
  const riches = [...liste].sort((a, b) => Object.values(b).filter(Boolean).length - Object.values(a).filter(Boolean).length);
  const gardes = [];
  for (const l of riches) {
    const loin = l.nom ? 0.002 : 0.0004;
    if (!gardes.some((g) => g.genre === l.genre && (g.nom ?? '').toLowerCase() === (l.nom ?? '').toLowerCase() && g.sorte === l.sorte && Math.abs(g.lat - l.lat) < loin && Math.abs(g.lng - l.lng) < loin)) gardes.push(l);
  }
  return gardes.sort((a, b) => a.id.localeCompare(b.id));
}

/** Dernière carte du monde publiée : on remonte les jours jusqu'à en trouver une. */
async function derniereCarte() {
  for (let j = 1; j < 9; j++) {
    const jour = new Date(Date.now() - j * 86400_000).toISOString().slice(0, 10).replaceAll('-', '');
    const url = `https://build.protomaps.com/${jour}.pmtiles`;
    const res = await fetch(url, { headers: { Range: 'bytes=0-15' } }).catch(() => null);
    if (res?.status === 206) return url;
  }
  throw new Error('Aucune carte Protomaps trouvée cette semaine');
}

mkdirSync('public/carte', { recursive: true });
const carte = await derniereCarte();
console.log(carte);
const detail = { extrait_le: new Date().toISOString().slice(0, 10), iles: {} };
for (const [id, cadre] of Object.entries(ILES)) {
  const [o, s, e, n] = cadre;
  const fond = `public/carte/${id}.pmtiles`;
  execFileSync(PMTILES, ['extract', carte, fond, `--bbox=${cadre.join(',')}`, '--maxzoom=15'], { stdio: ['ignore', 'ignore', 'inherit'] });
  const filtres = [...new Set(SORTES.map((x) => x[0]))].map((k) => `nwr["${k}"~"^(${SORTES.filter((x) => x[0] === k).map((x) => x[1]).join('|')})$"](${s},${o},${n},${e});`);
  const lieux = sansDoublons((await overpass(`[out:json][timeout:90];(${filtres.join('')});out center tags;`)).map(lieu).filter(Boolean));
  writeFileSync(`public/carte/${id}.json`, `[\n${lieux.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
  detail.iles[id] = { cadre, octets: statSync(fond).size, lieux: lieux.length };
  console.log(id, `${Math.round(detail.iles[id].octets / 1024)} Ko, ${lieux.length} lieux`);
  await sleep(3000);
}
if (detail.iles.tahiti.lieux < 50) throw new Error('Trop peu de lieux à Tahiti : la récolte a échoué');
writeFileSync('src/content/carte/detail.json', JSON.stringify(detail, null, 1) + '\n');
