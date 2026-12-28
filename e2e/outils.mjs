import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

import { session } from './serveur.mjs';

const require = createRequire(import.meta.url);
function playwright() {
  for (const from of ['playwright', '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright', process.env.PLAYWRIGHT_DIR].filter(Boolean)) {
    try {
      return require(from);
    } catch {
      // essaie l'emplacement suivant
    }
  }
  throw new Error('Playwright introuvable (npm i -g playwright, puis npx playwright install chromium)');
}
export const { chromium } = playwright();
export const APP = `http://localhost:${process.env.WEB_PORT ?? 8099}`;
export const FORMATS = { petit: { width: 360, height: 800 }, iphone: { width: 390, height: 844 } };

/** Ouvre l'app comme une personne déjà connectée, sur un écran donné. */
export async function ouvrir(browser, personne, { format = 'iphone', theme = 'light', animations = false, scale = 2, heure } = {}) {
  const ctx = await browser.newContext({ viewport: FORMATS[format], colorScheme: theme, deviceScaleFactor: scale, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', reducedMotion: animations ? 'no-preference' : 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  ctx.setDefaultTimeout(12000);
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem('sb-localhost-auth-token')) localStorage.setItem('sb-localhost-auth-token', s);
  }, JSON.stringify(session(personne.id, personne.prenom)));
  const page = await ctx.newPage();
  if (heure) await page.clock.setFixedTime(new Date(heure));
  page.erreurs = [];
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|net::ERR|WebSocket/.test(m.text()) && page.erreurs.push(m.text()));
  await page.goto(APP);
  return page;
}

/** Capture + contrôle automatique : textes coupés, débordements, cibles trop petites. */
export async function capture(page, nom, { controle = true } = {}) {
  mkdirSync('docs/captures', { recursive: true });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `docs/captures/${nom}.jpg`, type: 'jpeg', quality: 80, scale: 'css' });
  if (!controle) return [];
  const soucis = await page.evaluate(() => {
    const out = [];
    const vw = document.documentElement.clientWidth;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight) return null;
      const top = document.elementFromPoint(Math.min(vw - 1, Math.max(0, r.x + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.y + r.height / 2)));
      return top && (el.contains(top) || top.contains(el)) ? r : null;
    };
    if (document.documentElement.scrollWidth > vw + 1) out.push(`page plus large que l'écran (${document.documentElement.scrollWidth})`);
    for (const el of document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=checkbox],[role=switch],[role=link],button,a,input,textarea')) {
      const r = visible(el);
      if (!r || el.closest('svg')) continue;
      const nom = el.getAttribute('aria-label') ?? el.textContent ?? '';
      if ((r.height < 43.5 || r.width < 43.5) && el.dataset.petite === undefined) out.push(`cible ${Math.round(r.width)}×${Math.round(r.height)} : ${nom.slice(0, 40)}`);
      if (!nom.trim() && !el.getAttribute('placeholder')) out.push('bouton sans nom');
    }
    for (const el of document.querySelectorAll('div[dir=auto],span')) {
      if (!el.textContent?.trim() || el.children.length) continue;
      const r = visible(el);
      if (!r) continue;
      let defile = el.parentElement;
      while (defile && !/auto|scroll/.test(getComputedStyle(defile).overflowX)) defile = defile.parentElement;
      if (r.right > vw + 1 && !(defile && defile.scrollWidth > defile.clientWidth)) out.push(`texte hors écran : ${el.textContent.slice(0, 40)}`);
      const s = getComputedStyle(el);
      if (s.overflow === 'hidden' && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== 'ellipsis') out.push(`texte coupé : ${el.textContent.slice(0, 40)}`);
    }
    return [...new Set(out)];
  });
  for (const s of soucis) console.log(`   ⚠ ${nom} : ${s}`);
  return soucis;
}

export async function choisirDate(page, label, valeur) {
  await page.getByLabel(label, { exact: true }).fill(valeur);
}
