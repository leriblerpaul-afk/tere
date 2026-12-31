/**
 * Récolte brute des lieux de l'écran « Explorer », dans trois sources libres :
 * OpenStreetMap (ODbL), Overture Maps (CDLA Permissive 2.0 / Apache 2.0), Wikidata (CC0).
 * Écrit recolte/*.json, que scripts/lieux.mjs trie et réunit.
 *
 * Lancé par .github/workflows/lieux.yml (il faut le module Python duckdb).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const AGENT = { 'User-Agent': 'carte-lieux/1.0 (script de lieux libres)' };
const ILES = Object.entries(JSON.parse(readFileSync('src/content/carte/detail.json', 'utf8')).iles).map(([id, i]) => [id, i.cadre]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function insister(essais, faire) {
  let last;
  for (let i = 0; i < essais; i++) {
    try {
      return await faire(i);
    } catch (e) {
      last = e;
      console.log('  nouvel essai :', e.message);
      await sleep(5000 * (i + 1));
    }
  }
  throw last;
}

/** Tout ce qui porte une de ces étiquettes ; le tri fin se fait dans lieux.mjs. */
const ETIQUETTES = [
  '["tourism"]', '["historic"]', '["craft"]', '["sport"]', '["shop"]', '["club"]', '["healthcare"]["name"]', '["office"]["name"]',
  '["leisure"]["name"]', '["leisure"~"^(beach_resort|marina|slipway|playground|picnic_table)$"]', '["amenity"]["name"]',
  '["amenity"~"^(pharmacy|atm|fuel|drinking_water|toilets|shower|charging_station|marketplace|boat_rental|ferry_terminal|post_office|laundry|car_wash)$"]',
  '["waterway"="waterfall"]', '["natural"="beach"]', '["natural"]["name"]', '["place"~"^(islet|island)$"]["name"]', '["man_made"]["name"]', '["seamark:type"]["seamark:name"]',
  '["aeroway"~"^(aerodrome|helipad)$"]', '["route"~"^(hiking|foot|bicycle|mtb)$"]', '["highway"~"^(path|track|footway)$"]["name"]', '["water"]["name"]', '["mountain_pass"]["name"]',
];

async function osm() {
  const tout = {};
  for (const [id, [o, s, e, n]] of ILES) {
    const requete = `[out:json][timeout:90];(${ETIQUETTES.map((f) => `nwr${f}(${s},${o},${n},${e});`).join('')});out center tags;`;
    tout[id] = await insister(9, async (i) => {
      const res = await fetch(SERVERS[i % SERVERS.length], { method: 'POST', headers: { ...AGENT, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: 'data=' + encodeURIComponent(requete), signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark);
      return json.elements;
    });
    console.log('osm', id, tout[id].length);
    await sleep(2000);
  }
  if (tout.tahiti.length < 500) throw new Error('Trop peu de lieux OpenStreetMap à Tahiti');
  return tout;
}

/** Dernière version d'Overture, lue dans la liste publique du dépôt de données. */
async function versionOverture() {
  const xml = await (await fetch('https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/', { headers: AGENT })).text();
  const v = [...xml.matchAll(/<Prefix>release\/([^/<]+)\/<\/Prefix>/g)].map((m) => m[1]).sort().at(-1);
  if (!v) throw new Error('Aucune version d’Overture trouvée');
  return v;
}
async function overture() {
  const v = await versionOverture();
  console.log('overture', v);
  const ou = ILES.map(([, [o, s, e, n]]) => `(bbox.xmin between ${o} and ${e} and bbox.ymin between ${s} and ${n})`).join(' or ');
  const sql = `install httpfs; load httpfs; set s3_region='us-west-2';
copy (select id, names, taxonomy, basic_category, confidence, operating_status, websites, socials, phones, addresses, sources, bbox.xmin as lng, bbox.ymin as lat
  from read_parquet('s3://overturemaps-us-west-2/release/${v}/theme=places/type=place/*')
  where bbox.xmin between -153 and -134 and bbox.ymin between -24 and -8 and (${ou})) to 'recolte/overture.json' (format json, array true);`;
  await insister(3, async () => execFileSync('python3', ['-c', 'import duckdb, sys; duckdb.execute(sys.argv[1])', sql], { stdio: 'inherit' }));
  return v;
}

async function wikidata() {
  const tout = {};
  for (const [id, [o, s, e, n]] of ILES) {
    const q = `SELECT ?x ?c ?t ?tLabel ?fr ?en ?ty WHERE { SERVICE wikibase:box { ?x wdt:P625 ?c . bd:serviceParam wikibase:cornerSouthWest "Point(${o} ${s})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${e} ${n})"^^geo:wktLiteral . }
OPTIONAL { ?x wdt:P31 ?t } OPTIONAL { ?x rdfs:label ?fr FILTER(lang(?fr)="fr") } OPTIONAL { ?x rdfs:label ?en FILTER(lang(?en)="en") } OPTIONAL { ?x rdfs:label ?ty FILTER(lang(?ty)="ty") } SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en" . } }`;
    tout[id] = await insister(4, async () => {
      const res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: AGENT, signal: AbortSignal.timeout(70_000) });
      if (!res.ok) throw new Error(`Wikidata HTTP ${res.status}`);
      return (await res.json()).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, x]) => [k, x.value])));
    });
    await sleep(1500);
  }
  return tout;
}

mkdirSync('recolte', { recursive: true });
const ecrire = (nom, x) => writeFileSync(`recolte/${nom}.json`, JSON.stringify(x));
const [o, version, w] = await Promise.all([osm(), overture(), wikidata()]);
ecrire('osm', o);
ecrire('wikidata', w);
ecrire('version', { recolte_le: new Date().toISOString().slice(0, 10), overture: version });
