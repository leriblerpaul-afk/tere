/**
 * Contours réels des îles (terre et récif) depuis OpenStreetMap, simplifiés puis versionnés
 * dans src/content/carte/contours.json. © les contributeurs d'OpenStreetMap (ODbL).
 *
 * Lancé par .github/workflows/carte-osm.yml, ou à la main : node scripts/carte-osm.mjs
 * Sans dépendance. Sortie : tableaux d'entiers (degrés × 10 000) en différences successives.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

// [id, sud, ouest, nord, est, tolérance en degrés pour la simplification, surface minimale en km²]
const ZONES = [
  ['societe-vent', -18.0, -150.3, -16.9, -148.9, 0.0007, 0.02],
  ['societe-slv', -17.0, -152.6, -16.2, -150.8, 0.0006, 0.015],
  ['tuamotu-ouest', -17.2, -149.0, -14.4, -144.0, 0.0014, 0.12],
  ['tuamotu-est', -22.5, -144.0, -13.8, -135.5, 0.004, 0.6],
  ['marquises', -10.8, -141.0, -7.7, -138.2, 0.0018, 0.3],
  ['australes', -27.8, -155.0, -21.8, -143.8, 0.0018, 0.3],
  ['gambier', -23.5, -135.4, -22.8, -134.6, 0.0018, 0.1],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query) {
  let last;
  for (let attempt = 0; attempt < 9; attempt++) {
    const url = SERVERS[attempt % SERVERS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'tere-carte/1.0 (script de contours OSM)', Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(240_000),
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
    await sleep(8000 * (attempt + 1));
  }
  throw last;
}

/** Recolle les tronçons bout à bout pour former des anneaux fermés. */
function rings(ways) {
  const key = (p) => p[0].toFixed(7) + ',' + p[1].toFixed(7);
  const out = [];
  const open = [];
  for (const w of ways) {
    if (w.length < 2) continue;
    if (key(w[0]) === key(w[w.length - 1])) out.push(w);
    else open.push(w);
  }
  while (open.length) {
    let line = open.pop();
    for (let found = true; found && key(line[0]) !== key(line[line.length - 1]); ) {
      found = false;
      for (let i = 0; i < open.length; i++) {
        const w = open[i];
        const end = key(line[line.length - 1]);
        if (key(w[0]) === end) line = line.concat(w.slice(1));
        else if (key(w[w.length - 1]) === end) line = line.concat([...w].reverse().slice(1));
        else continue;
        open.splice(i, 1);
        found = true;
        break;
      }
    }
    if (key(line[0]) === key(line[line.length - 1])) out.push(line);
  }
  return out;
}

function areaKm2(r) {
  const k = Math.cos((r[0][1] * Math.PI) / 180);
  let a = 0;
  for (let i = 0; i < r.length - 1; i++) a += r[i][0] * k * r[i + 1][1] - r[i + 1][0] * k * r[i][1];
  return (Math.abs(a) / 2) * 111.32 * 111.32;
}

/** Douglas-Peucker itératif. */
function simplify(points, tol) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let max = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const d = len < 1e-9 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * (px - ax) - dx * (py - ay)) / len;
      if (d > max) [max, idx] = [d, i];
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Entiers (× 10 000), premier point absolu puis différences. */
function encode(ring) {
  const out = [];
  let px = 0;
  let py = 0;
  for (const [x, y] of ring) {
    const ix = Math.round(x * 1e4);
    const iy = Math.round(y * 1e4);
    out.push(ix - px, iy - py);
    [px, py] = [ix, iy];
  }
  return out;
}

const toPoints = (g) => g.map((p) => [p.lon, p.lat]);
const result = { source: "© les contributeurs d'OpenStreetMap (ODbL)", url: 'https://www.openstreetmap.org/copyright', extrait_le: new Date().toISOString().slice(0, 10), zones: {} };

for (const [id, s, w, n, e, tol, minArea] of ZONES) {
  const bbox = `${s},${w},${n},${e}`;
  console.log(id);
  const elements = await overpass(
    `[out:json][timeout:200];(way["natural"="coastline"](${bbox});way["natural"="reef"](${bbox});relation["natural"="reef"](${bbox}););out geom;`,
  );
  const coast = [];
  const reef = [];
  for (const el of elements) {
    if (el.type === 'way' && el.geometry) (el.tags?.natural === 'reef' ? reef : coast).push(toPoints(el.geometry));
    if (el.type === 'relation') for (const m of el.members ?? []) if (m.geometry && m.role !== 'inner') reef.push(toPoints(m.geometry));
  }
  const pack = (list, min) =>
    rings(list)
      .filter((r) => areaKm2(r) >= min)
      .sort((a, b) => areaKm2(b) - areaKm2(a))
      .map((r) => simplify(r, tol))
      .filter((r) => r.length >= 4)
      .map(encode);
  const terre = pack(coast, minArea);
  const recif = pack(reef, minArea * 4);
  if (!terre.length) throw new Error(`Aucune côte trouvée pour ${id}`);
  console.log(`  terre ${terre.length} anneaux, récif ${recif.length}`);
  result.zones[id] = { terre, recif };
  await sleep(4000);
}

mkdirSync('src/content/carte', { recursive: true });
const json = JSON.stringify(result);
writeFileSync('src/content/carte/contours.json', json + '\n');
console.log(`contours.json : ${Math.round(json.length / 1024)} Ko`);
