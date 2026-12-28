/**
 * Génère les icônes PNG (app, Android adaptative, ouverture, web app) à partir du motif tiare.
 * Usage : NODE_PATH=$(npm root -g) node --experimental-strip-types scripts/make-icons.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { motifPaths } from '../src/design/motifs.ts';

const require = createRequire(process.env.PLAYWRIGHT_DIR ?? '/usr/lib/node_modules/');
const { chromium } = require('playwright');
const LAGON = '#006D77';
const SABLE = '#FBF6EC';
const p = motifPaths('tiare');

/** part : place du motif dans l'icône (1 = bord à bord). Le motif tient dans un rayon de 100. */
function svg(size, { fond = 'none', encre = SABLE, coupe = LAGON, part = 0.8, couture = true } = {}) {
  const v = 200 / part;
  const points = couture ? `<path d="${p.forme}" fill="none" stroke="${encre}" stroke-width="10" stroke-dasharray="4 3.4" opacity=".65"/><path d="${p.forme}" fill="none" stroke="${fond === 'none' ? coupe : fond}" stroke-width="8"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-v / 2} ${-v / 2} ${v} ${v}"><rect x="${-v / 2}" y="${-v / 2}" width="${v}" height="${v}" fill="${fond}"/>${points}<path d="${p.forme}" fill="${encre}"/><path d="${p.coupes}" fill="${coupe}"/></svg>`;
}
/** Une seule couleur, coupes ajourées (icône à thème et notifications Android). */
const mono = (size, part) => {
  const v = 200 / part;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-v / 2} ${-v / 2} ${v} ${v}"><mask id="m"><path d="${p.forme}" fill="#fff"/><path d="${p.coupes}" fill="#000"/></mask><rect x="-100" y="-100" width="200" height="200" fill="#fff" mask="url(#m)"/></svg>`;
};

const plein = { fond: LAGON };
const out = [
  ['assets/images/icon.png', 1024, svg(1024, plein)],
  ['assets/images/android-icon-foreground.png', 1024, svg(1024, { part: 0.56 })],
  ['assets/images/android-icon-monochrome.png', 1024, mono(1024, 0.56)],
  ['assets/images/splash-icon.png', 512, svg(512, { encre: LAGON, coupe: SABLE, part: 0.94, couture: false })],
  ['assets/images/splash-icon-nuit.png', 512, svg(512, { encre: '#5CC8C2', coupe: '#0A1C33', part: 0.94, couture: false })],
  ['assets/images/notification-icon.png', 96, mono(96, 0.96)],
  ['public/icons/apple-touch-icon.png', 180, svg(180, plein)],
  ['public/icons/icon-192.png', 192, svg(192, plein)],
  ['public/icons/icon-512.png', 512, svg(512, plein)],
  ['public/icons/icon-maskable-512.png', 512, svg(512, { ...plein, part: 0.66 })],
  ['public/favicon.png', 48, svg(48, { ...plein, part: 0.94, couture: false })],
];
mkdirSync('assets/images', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, content] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent">${content}</body>`);
  writeFileSync(file, await page.locator('svg').screenshot({ omitBackground: true }));
}
await browser.close();
console.log(out.length, 'icônes');
