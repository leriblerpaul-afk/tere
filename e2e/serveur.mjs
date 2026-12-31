/**
 * Faux Supabase pour les parcours en navigateur : même API (auth, tables, stockage, temps réel),
 * mais un vrai Postgres derrière, avec le vrai schéma de Tandem, tere.sql et les vraies règles RLS.
 * Sert aussi l'app construite (dist/) comme Cloudflare Pages.
 *
 * Usage : voir e2e/README.md. Personnes et données fictives uniquement.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';

import pg from 'pg';
import { WebSocketServer } from 'ws';

const API = Number(process.env.API_PORT ?? 54321);
const WEB = Number(process.env.WEB_PORT ?? 8099);
const DIST = process.env.DIST ?? 'dist';
pg.types.setTypeParser(20, Number); // bigint
pg.types.setTypeParser(1082, (v) => v); // date
pg.types.setTypeParser(1184, (v) => new Date(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')).toISOString()); // timestamptz
const pool = new pg.Pool({ database: process.env.TERE_E2E_DB ?? 'tere_e2e', max: 8 });

export const PERSONNES = {
  alice: { id: 'a0000000-0000-4000-8000-00000000000a', prenom: 'Alice' },
  bob: { id: 'b0000000-0000-4000-8000-00000000000b', prenom: 'Bob' },
};

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
export function session(id, prenom) {
  const exp = Math.floor(Date.now() / 1000) + 86400;
  const user = { id, aud: 'authenticated', role: 'authenticated', email: `${prenom.toLowerCase()}@exemple.test`, app_metadata: {}, user_metadata: { full_name: prenom }, created_at: '2026-01-01T00:00:00Z' };
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.sig`, token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: `r-${id}`, user };
}
const subOf = (token) => {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).sub ?? null;
  } catch {
    return null;
  }
};

/** Requête avec le rôle et l'identité de la personne : les règles RLS s'appliquent vraiment. */
async function as(user, fn) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${user ? 'authenticated' : 'anon'}`);
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}

const columns = new Map();
async function columnsOf(table) {
  if (!columns.has(table)) {
    const { rows } = await pool.query(`select column_name as name, udt_name as type from information_schema.columns where table_schema = 'public' and table_name = $1`, [table]);
    columns.set(table, rows);
  }
  return columns.get(table);
}
const id = (n) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(n)) throw Object.assign(new Error('nom invalide'), { code: '42601' });
  return `"${n}"`;
};
const OPS = { eq: '=', neq: '<>', gte: '>=', gt: '>', lte: '<=', lt: '<' };

function where(params, values) {
  const out = [];
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const [, op, val] = /^(\w+)\.(.*)$/s.exec(v);
    if (op === 'is') out.push(`${id(k)} is ${val === 'null' ? 'null' : 'not null'}`);
    else if (op === 'in') {
      values.push(val.slice(1, -1).split(',').map((s) => s.replace(/^"|"$/g, '')));
      out.push(`${id(k)}::text = any($${values.length})`);
    } else {
      values.push(val);
      out.push(`${id(k)} ${OPS[op]} $${values.length}`);
    }
  }
  return out.length ? ` where ${out.join(' and ')}` : '';
}

const files = new Map();
const sockets = new Set();

async function broadcast(table, rows) {
  const cols = await columnsOf(table);
  for (const s of sockets) {
    for (const [topic, sub] of s.topics) {
      const ids = sub.changes.filter((c) => c.table === table);
      for (const row of rows) {
        const match = ids.filter((c) => !c.filter || c.filter === `couple_id=eq.${row.couple_id}`);
        if (match.length) s.emit(topic, 'postgres_changes', { ids: match.map((m) => m.id), data: { schema: 'public', table, commit_timestamp: row.updated_at, type: 'UPDATE', columns: cols, record: row, old_record: { id: row.id }, errors: null } });
      }
    }
  }
}

async function rest(req, url, user, body) {
  const path = url.pathname.slice('/rest/v1/'.length);
  if (path.startsWith('rpc/')) {
    const fn = id(path.slice(4));
    const args = body.length ? JSON.parse(body) : {};
    const keys = Object.keys(args);
    // Fonction qui renvoie une valeur simple : l'API la donne telle quelle, sans tableau.
    const { rows: [def] } = await pool.query(`select p.proretset, t.typtype from pg_proc p join pg_type t on t.oid = p.prorettype where p.proname = $1 and p.pronamespace = 'public'::regnamespace`, [path.slice(4)]);
    if (def && !def.proretset && def.typtype !== 'c') return [200, Object.values((await as(user, (c) => c.query(`select public.${fn}(${keys.map((k, i) => `${id(k)} => $${i + 1}`).join(', ')})`, keys.map((k) => args[k])))).rows[0])[0] || null];
    const rows = await as(user, async (c) => (await c.query(`select * from public.${fn}(${keys.map((k, i) => `${id(k)} => $${i + 1}`).join(', ')})`, keys.map((k) => args[k]))).rows);
    return [200, /object/.test(req.headers.accept ?? '') || path === 'rpc/create_couple' || path === 'rpc/join_couple' ? rows[0] : rows];
  }
  const table = id(path);
  const values = [];
  if (req.method === 'GET') {
    const cond = where(url.searchParams, values);
    const cols = url.searchParams.get('select') ?? '*';
    const list = cols === '*' ? '*' : cols.split(',').map((c) => id(c.trim())).join(', ');
    const order = (url.searchParams.get('order') ?? '').split(',').filter(Boolean).map((o) => `${id(o.split('.')[0])} ${/\.desc/.test(o) ? 'desc' : 'asc'}`);
    const limit = Number(url.searchParams.get('limit') ?? 1000);
    const { rows } = await as(user, (c) => c.query(`select ${list} from public.${table}${cond}${order.length ? ` order by ${order.join(', ')}` : ''} limit ${limit}`, values));
    if (/vnd\.pgrst\.object/.test(req.headers.accept ?? '')) return rows.length === 1 ? [200, rows[0]] : [406, { code: 'PGRST116', message: `${rows.length} rows` }];
    return [200, rows];
  }
  if (req.method === 'DELETE') {
    const cond = where(url.searchParams, values);
    if (!cond) return [400, { code: '21000', message: 'DELETE requires a WHERE clause' }];
    await as(user, (c) => c.query(`delete from public.${table}${cond}`, values));
    return [204, null];
  }
  const input = JSON.parse(body);
  const list = Array.isArray(input) ? input : [input];
  const known = (await columnsOf(path)).map((c) => c.name);
  const used = [...new Set(list.flatMap(Object.keys))];
  const missing = used.find((c) => !known.includes(c));
  if (missing) return [400, { code: 'PGRST204', message: `Could not find the '${missing}' column of '${path}' in the schema cache` }];
  const names = used.map(id);
  let rows;
  if (req.method === 'POST') {
    // Sans « upsert », une insertion simple, sans relecture : comme PostgREST avec return=minimal.
    if (!/merge-duplicates/.test(req.headers.prefer ?? '')) {
      await as(user, (c) => c.query(`insert into public.${table} (${names.join(', ')}) select ${names.join(', ')} from jsonb_populate_recordset(null::public.${table}, $1::jsonb)`, [JSON.stringify(list)]));
      return [201, null];
    }
    const sql = `insert into public.${table} (${names.join(', ')}) select ${names.join(', ')} from jsonb_populate_recordset(null::public.${table}, $1::jsonb)
      on conflict (id) do update set ${names.filter((n) => n !== '"id"').map((n) => `${n} = excluded.${n}`).join(', ')} returning *`;
    rows = (await as(user, (c) => c.query(sql, [JSON.stringify(list)]))).rows;
  } else if (req.method === 'PATCH') {
    if (!/return=representation/.test(req.headers.prefer ?? '')) {
      const cond = where(url.searchParams, values);
      values.push(...used.map((u) => list[0][u]));
      await as(user, (c) => c.query(`update public.${table} set ${names.map((n, i) => `${n} = $${values.length - names.length + i + 1}`).join(', ')}${cond}`, values));
      return [204, null];
    }
    values.push(JSON.stringify(list[0]));
    const cond = where(url.searchParams, values);
    rows = (await as(user, (c) => c.query(`update public.${table} t set ${names.map((n) => `${n} = r.${n}`).join(', ')} from jsonb_populate_record(null::public.${table}, $1::jsonb) r ${cond.replace(/"(\w+)" (=|::)/g, 't."$1" $2')} returning t.*`, values))).rows;
  } else return [405, {}];
  broadcast(path, rows).catch(() => {});
  return [200, rows];
}

async function storage(req, url, user, body) {
  const p = decodeURIComponent(url.pathname.slice('/storage/v1/object/'.length));
  // Comme le vrai stockage de ce projet : sans compte, pas de lecture directe.
  if (p.startsWith('authenticated/tere/') && req.method === 'GET') return [400, { statusCode: '403', error: 'Unauthorized', message: 'Invalid Compact JWS' }];
  // Plusieurs adresses d'un coup : une ligne par fichier, avec son erreur s'il n'est pas lisible.
  if (p === 'sign/tere' && req.method === 'POST') {
    const { paths } = JSON.parse(body);
    const { rows } = await as(user, (c) => c.query(`select name from storage.objects where bucket_id = 'tere' and name = any($1)`, [paths]));
    const ok = new Set(rows.map((r) => r.name));
    return [200, paths.map((path) => (ok.has(path) ? { path, error: null, signedURL: `/object/sign/tere/${path}?token=ok` } : { path, error: 'Either the object does not exist or you do not have access to it', signedURL: null }))];
  }
  if (p.startsWith('sign/') && req.method === 'POST') {
    const name = p.slice('sign/tere/'.length);
    const { rows } = await as(user, (c) => c.query(`select 1 from storage.objects where bucket_id = 'tere' and name = $1`, [name]));
    return rows.length ? [200, { signedURL: `/object/sign/tere/${name}?token=ok` }] : [400, { statusCode: '404', error: 'not_found', message: 'Object not found' }];
  }
  if (p.startsWith('sign/')) {
    const f = files.get(p.slice('sign/tere/'.length));
    return f ? [200, f.body, f.mime] : [404, {}];
  }
  if (req.method === 'DELETE') {
    const { prefixes } = JSON.parse(body);
    await as(user, (c) => c.query(`delete from storage.objects where bucket_id = 'tere' and name = any($1)`, [prefixes]));
    for (const n of prefixes) files.delete(n);
    return [200, prefixes.map((name) => ({ name }))];
  }
  const name = p.slice('tere/'.length);
  let mime = req.headers['content-type'];
  let data = body;
  if (/multipart/.test(mime)) {
    const form = await new Response(body, { headers: { 'content-type': mime } }).formData();
    const file = [...form.values()].find((v) => typeof v !== 'string');
    mime = file.type;
    data = Buffer.from(await file.arrayBuffer());
  }
  const { rows: [bucket] } = await pool.query(`select * from storage.buckets where id = 'tere'`);
  if (!bucket.allowed_mime_types.includes(mime)) return [415, { statusCode: '415', message: `mime type ${mime} is not supported` }];
  if (data.length > bucket.file_size_limit) return [413, { statusCode: '413', message: 'too large' }];
  await as(user, async (c) => {
    await c.query(`delete from storage.objects where bucket_id = 'tere' and name = $1`, [name]);
    await c.query(`insert into storage.objects (bucket_id, name, metadata) values ('tere', $1, $2)`, [name, { size: data.length, mimetype: mime }]);
  });
  files.set(name, { body: data, mime });
  return [200, { Key: `tere/${name}`, Id: randomUUID() }];
}

const api = http.createServer(async (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  if (req.method === 'OPTIONS') return res.writeHead(204, { ...cors, 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*' }).end();
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const url = new URL(req.url, `http://localhost:${API}`);
  const user = subOf((req.headers.authorization ?? '').replace('Bearer ', ''));
  let out;
  try {
    if (url.pathname.startsWith('/rest/v1/')) out = await rest(req, url, user, body);
    else if (url.pathname.startsWith('/storage/v1/')) out = await storage(req, url, user, body);
    else if (url.pathname === '/auth/v1/user') out = [200, session(user, 'x').user];
    else if (url.pathname === '/auth/v1/token') {
      const uid = JSON.parse(body).refresh_token?.slice(2);
      const who = Object.values(PERSONNES).find((p) => p.id === uid);
      out = who ? [200, session(who.id, who.prenom)] : [400, { error: 'invalid_grant' }];
    } else if (url.pathname === '/auth/v1/logout') out = [204, null];
    else out = [404, { message: 'inconnu' }];
  } catch (e) {
    out = [e.code === '42501' ? 403 : 400, { code: e.code, message: e.message }];
    if (process.env.VERBOSE) console.error(req.method, req.url, e.code, e.message);
  }
  const [status, data, mime] = out;
  res.writeHead(status, { ...cors, 'content-type': mime ?? 'application/json' }).end(Buffer.isBuffer(data) ? data : data === null ? undefined : JSON.stringify(data));
});

// Temps réel : juste ce qu'il faut du protocole Phoenix (v1 objet, v2 tableau).
new WebSocketServer({ server: api }).on('connection', (ws, req) => {
  const v2 = /vsn=2/.test(req.url);
  ws.topics = new Map();
  const send = (joinRef, ref, topic, event, payload) => ws.send(JSON.stringify(v2 ? [joinRef, ref, topic, event, payload] : { join_ref: joinRef, ref, topic, event, payload }));
  ws.emitTo = send;
  const peer = { topics: ws.topics, emit: (topic, event, payload) => ws.readyState === 1 && send(ws.topics.get(topic)?.joinRef ?? null, null, topic, event, payload) };
  sockets.add(peer);
  ws.on('close', () => sockets.delete(peer));
  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const [joinRef, ref, topic, event, payload] = v2 ? m : [m.join_ref, m.ref, m.topic, m.event, m.payload];
    if (event === 'phx_join') {
      const changes = (payload.config?.postgres_changes ?? []).map((c, i) => ({ ...c, id: i + 1 }));
      ws.topics.set(topic, { joinRef, changes });
      send(joinRef, ref, topic, 'phx_reply', { status: 'ok', response: { postgres_changes: changes } });
      send(joinRef, null, topic, 'system', { status: 'ok', extension: 'postgres_changes', message: 'Subscribed to PostgreSQL', channel: topic.replace('realtime:', '') });
    } else {
      if (event === 'phx_leave') ws.topics.delete(topic);
      send(joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} });
    }
  });
});

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const web = http.createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let file = join(DIST, path);
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  let corps = readFileSync(file);
  // L'adresse de l'API est écrite dans le build : chaque file de parcours a la sienne.
  if (API !== 54321 && file.endsWith('.js')) corps = corps.toString('utf8').replaceAll('localhost:54321', `localhost:${API}`);
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(corps);
});

export async function demarrer() {
  for (const p of Object.values(PERSONNES)) {
    await pool.query(`insert into auth.users (id, raw_user_meta_data) values ($1, $2) on conflict do nothing`, [p.id, { full_name: p.prenom }]);
    await pool.query(`insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name`, [p.id, p.prenom]);
  }
  const { rows: [me] } = await pool.query('select couple_id from public.profiles where id = $1', [PERSONNES.alice.id]);
  if (!me.couple_id) {
    const space = await as(PERSONNES.alice.id, async (c) => (await c.query(`select * from public.create_couple('Nous deux')`)).rows[0]);
    await as(PERSONNES.bob.id, (c) => c.query('select * from public.join_couple($1)', [space.invite_code]));
  }
  await Promise.all([new Promise((r) => api.listen(API, r)), new Promise((r) => web.listen(WEB, r))]);
}

/** Remet le voyage à zéro entre deux parcours. */
export async function vider() {
  for (const t of ['trips', 'stages', 'items', 'expenses', 'tasks', 'likes', 'journal', 'published', 'files', 'follow_links', 'followers', 'follow_likes', 'follow_comments', 'follow_urls']) await pool.query(`truncate public.tere_${t} cascade`);
  // Le calendrier de Tandem (faux, local) aussi : une échéance retirée par un parcours ne reviendrait pas dans le suivant.
  await pool.query('truncate public.events cascade');
  await pool.query(`delete from storage.objects where bucket_id = 'tere'`);
  files.clear();
}
export const sql = (q, v) => pool.query(q, v).then((r) => r.rows);
export async function arreter() {
  for (const s of sockets) s.topics.clear();
  api.closeAllConnections();
  web.closeAllConnections();
  api.close();
  web.close();
  await pool.end();
}

if (process.argv[1]?.endsWith('serveur.mjs')) {
  await demarrer();
  console.log(`App : http://localhost:${WEB}   API : http://localhost:${API}`);
}
