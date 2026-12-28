/** Après « expo export » : donne au service worker la liste des fichiers à garder hors ligne. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dist = process.argv[2] ?? 'dist';
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.slice(dist.length))
  .filter((f) => /^\/(_expo|assets|maplibre)\//.test(f) && !/\.map$|sitemap|unmatched|LICENSE/.test(f))
  .sort();
const hash = createHash('sha256');
for (const f of ['/index.html', '/sw.js', ...files]) hash.update(f).update(readFileSync(dist + f));
const sw = readFileSync(`${dist}/sw.js`, 'utf8')
  .replace("const VERSION = 'dev'", `const VERSION = '${hash.digest('hex').slice(0, 12)}'`)
  .replace('const FICHIERS = []', `const FICHIERS = ${JSON.stringify(files)}`);
if (!sw.includes('/_expo/')) throw new Error('precache : sw.js inattendu');
writeFileSync(`${dist}/sw.js`, sw);
console.log(`Hors ligne : ${files.length} fichiers en réserve.`);
