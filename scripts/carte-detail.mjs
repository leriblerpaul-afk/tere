/**
 * Carte détaillée de l'écran « Explorer » : pour chaque île, un fond de carte (rues, sentiers,
 * bâtiments, zoom 15) tiré d'OpenStreetMap (ODbL). Les lieux viennent de scripts/lieux-recolte.mjs et scripts/lieux.mjs.
 *
 * - Fond : extrait des cartes du monde Protomaps, avec l'outil « pmtiles » → public/carte/<île>.pmtiles
 * - Résumé (cadres, tailles, date) → src/content/carte/detail.json
 *
 * Lancé par .github/workflows/carte-detail.yml. À la main : node scripts/carte-detail.mjs <chemin de pmtiles>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const PMTILES = process.argv[2] ?? 'pmtiles';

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
const avant = JSON.parse(readFileSync('src/content/carte/detail.json', 'utf8'));
const detail = { extrait_le: new Date().toISOString().slice(0, 10), lieux_le: avant.lieux_le, iles: {} };
for (const [id, cadre] of Object.entries(ILES)) {
  const fond = `public/carte/${id}.pmtiles`;
  execFileSync(PMTILES, ['extract', carte, fond, `--bbox=${cadre.join(',')}`, '--maxzoom=15'], { stdio: ['ignore', 'ignore', 'inherit'] });
  detail.iles[id] = { cadre, octets: statSync(fond).size, lieux: avant.iles[id]?.lieux ?? 0 };
  console.log(id, `${Math.round(detail.iles[id].octets / 1024)} Ko`);
}
writeFileSync('src/content/carte/detail.json', JSON.stringify(detail, null, 1) + '\n');
