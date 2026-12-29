import { estConnue, ile, ileId } from '@/content/iles';
import type { Currency, Item, ItemStatus, ItemType, Stage, Task, Trip } from '@/data/tables';
import { hour, isLocal, rangeLabel, shortDate, timeOf } from '@/lib/dates';
import { majorToMinor, minorToMajor } from '@/lib/money';
import { isKnownZone, TAHITI } from '@/lib/tz';
import { uuid5 } from '@/lib/uuid5';

import { CATEGORIES_TACHES, lireTheme } from './categories';
import { STATUS_LABEL, TYPE_LABEL } from './items';
import { byArrival } from './stages';

/** Format d'échange avec Claude : voir docs/FORMAT-IMPORT.md. */
export const FORMAT = 'tere-voyage/1';

type Obj = Record<string, unknown>;
export type EntityTable = 'tere_stages' | 'tere_items' | 'tere_tasks';
type Entity = Stage | Item | Task;

export interface PreviewRow {
  id: string;
  table: EntityTable;
  ref: string;
  title: string;
  subtitle: string;
  state: 'nouveau' | 'modifie' | 'inchange';
  /** Modifiée à la main depuis le dernier import (ou créée à la main). */
  handEdited: boolean;
  /** Libellés des champs qui changent. */
  changes: string[];
  /** Case cochée par défaut. */
  checked: boolean;
  patch: Obj & { id: string };
}

export interface Preview {
  rows: PreviewRow[];
  /** Champs inconnus, valeurs corrigées, lignes ignorées : jamais bloquant. */
  warnings: string[];
  /** Bloquant : ce texte n'est pas un voyage Tere. */
  error: string | null;
}

export interface Existing {
  stages: Stage[];
  items: Item[];
  tasks: Task[];
}
export interface Context {
  tripId: string;
  me: string;
  partner: string | null;
}

export const stageIdFor = (tripId: string, ref: string) => uuid5(tripId, 'etape', ref);
export const itemIdFor = (tripId: string, ref: string) => uuid5(tripId, 'element', ref);
export const taskIdFor = (tripId: string, ref: string) => uuid5(tripId, 'tache', ref);

/** Enlève le texte de Claude autour du JSON (phrases, balises ```json). */
export function extractJson(text: string): unknown {
  const t = text.replace(/^\uFEFF/, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('vide');
    return JSON.parse(t.slice(a, b + 1));
  }
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lecteur tolérant : chaque champ accepté est noté, le reste devient un avertissement. */
class Reader {
  private seen = new Set<string>();
  constructor(
    readonly o: Obj,
    readonly where: string,
    readonly warn: (m: string) => void,
  ) {}
  private take(k: string): unknown {
    this.seen.add(k);
    const v = this.o[k];
    return v === undefined || v === null || v === '' ? undefined : v;
  }
  bad(k: string, why: string) {
    this.warn(`${this.where} : « ${k} » ignoré (${why}).`);
    return undefined;
  }
  text(k: string, max = 4000): string | undefined {
    const v = this.take(k);
    if (v === undefined) return undefined;
    if (typeof v === 'number') return String(v);
    if (typeof v !== 'string') return this.bad(k, 'un texte est attendu');
    return v.trim().slice(0, max) || undefined;
  }
  num(k: string, min: number, max: number): number | undefined {
    const v = this.take(k);
    if (v === undefined) return undefined;
    const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) return this.bad(k, 'nombre hors limites');
    return n;
  }
  local(k: string, withTime?: boolean): string | undefined {
    const v = this.take(k);
    if (v === undefined) return undefined;
    const s = typeof v === 'string' ? v.trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d)/, '$1T$2').replace(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}):\d{2}(\.\d+)?$/, '$1') : v;
    if (isLocal(s, withTime)) return s;
    return this.bad(k, withTime === false ? 'date attendue, comme 2028-05-04' : 'date et heure locales attendues, comme 2028-05-04T08:00');
  }
  oneOf<T extends string>(k: string, values: readonly T[]): T | undefined {
    const v = this.take(k);
    if (v === undefined) return undefined;
    const s = String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() as T;
    return values.includes(s) ? s : (this.bad(k, `valeurs possibles : ${values.join(', ')}`) as undefined);
  }
  url(k: string): string | undefined {
    const v = this.text(k, 2000);
    if (v === undefined) return undefined;
    return /^https?:\/\/[^\s]+$/i.test(v) ? v : this.bad(k, 'adresse web attendue');
  }
  list(k: string): unknown[] | undefined {
    const v = this.take(k);
    if (v === undefined) return undefined;
    if (!Array.isArray(v)) return this.bad(k, 'une liste est attendue');
    return v;
  }
  texts(k: string): string[] | undefined {
    const l = this.list(k)?.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim());
    return l?.length ? l : undefined;
  }
  obj(k: string): Obj | undefined {
    const v = this.take(k);
    if (v === undefined) return undefined;
    return isObj(v) ? v : this.bad(k, 'un objet est attendu');
  }
  done() {
    for (const k of Object.keys(this.o)) if (!this.seen.has(k)) this.warn(`${this.where} : champ « ${k} » inconnu, ignoré.`);
  }
}

const safeUrl = (u: unknown): u is string => typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u);

function sources(r: Reader): { titre: string; url: string }[] | undefined {
  const l = r.list('sources');
  const out = (l ?? []).filter(isObj).filter((s) => safeUrl(s.url)).map((s) => ({ titre: String(s.titre ?? s.url), url: s.url as string }));
  if (l && out.length < l.length) r.warn(`${r.where} : ${l.length - out.length} source(s) sans adresse web, ignorée(s).`);
  return out.length ? out : undefined;
}

const LABELS: Record<string, string> = {
  island: 'île', name: 'nom', place: 'lieu', lat: 'position', lng: 'position', arrive_on: 'arrivée', depart_on: 'départ', notes: 'notes', stage_id: 'étape', type: 'type', title: 'titre',
  starts_at: 'début', ends_at: 'fin', tz: 'fuseau', end_tz: 'fuseau d’arrivée', status: 'statut', phone: 'téléphone', url: 'lien', price_minor: 'prix', price_currency: 'prix', price_basis: 'prix',
  cancel_before: 'annulation', why: 'pourquoi', loved: 'avis', criticized: 'avis', reviews: 'avis', sources: 'sources', checked_on: 'vérifié le', details: 'détails', theme: 'thème', list: 'liste', days_before: 'échéance', assignee: 'qui',
};

/** Comparaison stable (l'ordre des clés d'un objet ne compte pas ; null = absent). */
export function same(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown =>
    v === undefined ? null : Array.isArray(v) ? v.map(norm) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== null && v[k] !== undefined).map((k) => [k, norm(v[k])])) : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

const clean = (o: Obj): Obj => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** Lit un voyage collé et le compare à ce qui existe. N'écrit rien. */
export function previewImport(text: string, existing: Existing, ctx: Context): Preview {
  const warnings: string[] = [];
  const warn = (m: string) => {
    if (!warnings.includes(m)) warnings.push(m);
  };
  const fail = (error: string): Preview => ({ rows: [], warnings: [], error });
  if (!text.trim()) return fail('Colle d’abord le bloc donné par Claude.');
  let root: unknown;
  try {
    root = extractJson(text);
  } catch {
    return fail('Ce texte n’est pas un JSON complet. Recopie tout le bloc, de la première accolade à la dernière.');
  }
  if (!isObj(root)) return fail('Ce JSON ne contient pas de voyage.');
  if (root.format !== FORMAT) return fail(`Format « ${String(root.format ?? 'absent')} » non reconnu : la première ligne doit être "format": "${FORMAT}".`);

  const top = new Reader(root, 'Voyage', warn);
  top.text('format');
  const rows: PreviewRow[] = [];
  const seenRefs = new Set<string>();

  const each = (key: string, label: string, fn: (r: Reader, ref: string) => void) => {
    (top.list(key) ?? []).forEach((o, i) => {
      const n = `${label} ${i + 1}`;
      if (!isObj(o)) return warn(`${n} : ligne ignorée, un objet est attendu.`);
      const ref = typeof o.ref === 'string' || typeof o.ref === 'number' ? String(o.ref).trim().slice(0, 120) : '';
      if (!ref) return warn(`${n} : ligne ignorée, « ref » manque.`);
      const k = `${key}:${ref}`;
      if (seenRefs.has(k)) return warn(`${n} : « ${ref} » apparaît deux fois, seule la première est gardée.`);
      seenRefs.add(k);
      const r = new Reader(o, `${label} « ${ref} »`, warn);
      r.text('ref');
      fn(r, ref);
      r.done();
    });
  };

  const push = (table: EntityTable, id: string, ref: string, title: string, subtitle: string, fields: Obj, defaults: Obj, prev: Entity | undefined) => {
    const f = clean(fields);
    if (!prev) {
      rows.push({ id, table, ref, title, subtitle, state: 'nouveau', handEdited: false, changes: [], checked: true, patch: { ...defaults, ...f, id, ref, trip_id: ctx.tripId, import_base: f } });
      return;
    }
    const cur = prev as unknown as Obj;
    const changed = Object.keys(f).filter((k) => !same(f[k], cur[k]));
    const base = isObj(prev.import_base) ? prev.import_base : null;
    const handEdited = !base || Object.keys(base).some((k) => !same(base[k], cur[k]));
    const deleted = !!prev.deleted_at;
    const state = deleted ? 'nouveau' : changed.length ? 'modifie' : 'inchange';
    rows.push({
      id: prev.id,
      table,
      ref,
      title,
      subtitle: deleted ? `${subtitle}, supprimé dans l’app` : subtitle,
      state,
      handEdited: handEdited || deleted,
      changes: deleted ? [] : [...new Set(changed.map((k) => LABELS[k] ?? k))],
      checked: state !== 'inchange' && !handEdited && !deleted,
      patch: { ...f, id: prev.id, ref: prev.ref ?? ref, deleted_at: null, import_base: { ...(base ?? {}), ...f } },
    });
  };

  // ---------- étapes ----------
  const stageByRef = new Map<string, string>();
  for (const s of existing.stages) if (!s.deleted_at) stageByRef.set(s.ref ?? s.id, s.id);
  each('etapes', 'Étape', (r, ref) => {
    const rawIsland = r.text('ile', 60);
    const arrive = r.local('arrivee', false);
    const depart = r.local('depart', false);
    const fields: Obj = { place: r.text('lieu', 200), lat: r.num('lat', -90, 90), lng: r.num('lng', -180, 180), notes: r.text('notes') };
    if (!rawIsland || !arrive || !depart) return warn(`${r.where} : ligne ignorée, « ile », « arrivee » et « depart » sont obligatoires.`);
    if (depart < arrive) return warn(`${r.where} : ligne ignorée, le départ est avant l’arrivée.`);
    const island = ileId(rawIsland);
    if (!island) return warn(`${r.where} : ligne ignorée, île illisible.`);
    if (!estConnue(island)) warn(`${r.where} : l’île « ${rawIsland} » n’est pas sur notre carte, elle aura un motif neutre.`);
    const id = existing.stages.find((s) => s.ref === ref || s.id === ref)?.id ?? stageIdFor(ctx.tripId, ref);
    const prev = existing.stages.find((s) => s.id === id);
    stageByRef.set(ref, id);
    const name = estConnue(island) ? ile(island).nom : rawIsland;
    push('tere_stages', id, ref, name, rangeLabel(arrive, depart), { ...fields, island, name, arrive_on: arrive, depart_on: depart }, {}, prev);
  });

  // ---------- éléments ----------
  each('elements', 'Élément', (r, ref) => {
    const type = r.oneOf<ItemType>('type', ['hebergement', 'transport', 'activite', 'repas', 'note']);
    const title = r.text('titre', 200);
    const f: Obj = {
      type,
      title,
      starts_at: r.local('debut'),
      ends_at: r.local('fin'),
      status: r.oneOf<ItemStatus>('statut', ['idee', 'choisi', 'reserve', 'paye']),
      place: r.text('lieu', 300),
      lat: r.num('lat', -90, 90),
      lng: r.num('lng', -180, 180),
      phone: r.text('telephone', 60),
      url: r.url('url'),
      notes: r.text('notes'),
      cancel_before: r.local('annulation_avant'),
      why: r.text('pourquoi'),
      loved: r.texts('aime'),
      criticized: r.texts('critique'),
      sources: sources(r),
      checked_on: r.local('verifie_le', false),
      details: r.obj('details'),
    };
    const tz = r.text('fuseau', 60);
    if (tz) f.tz = isKnownZone(tz) ? tz : r.bad('fuseau', 'fuseau IANA attendu, comme Pacific/Tahiti');
    // Fuseau d'arrivée d'un vol : dans `details`, pour rester dans le format.
    const details = f.details as Obj | undefined;
    if (details && typeof details.fuseau_arrivee === 'string') {
      if (isKnownZone(details.fuseau_arrivee)) f.end_tz = details.fuseau_arrivee;
      else warn(`${r.where} : fuseau d’arrivée inconnu, ignoré.`);
      const { fuseau_arrivee: _drop, ...rest } = details;
      f.details = Object.keys(rest).length ? rest : undefined;
    }
    if (details && Object.keys(details).length === 0) f.details = undefined;
    const reviews = r.list('avis');
    if (reviews) {
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
      const ok = reviews.filter(isObj).filter((a) => typeof a.site === 'string' && a.site.trim());
      f.reviews = ok.length ? ok.map((a) => ({ site: a.site, note: n(a.note), sur: n(a.sur), nombre: n(a.nombre), url: safeUrl(a.url) ? a.url : null })) : undefined;
      if (ok.length < reviews.length) warn(`${r.where} : avis sans nom de site, ignoré.`);
    }
    const price = r.obj('prix');
    if (price) {
      const p = new Reader(price, `${r.where}, prix`, warn);
      const amount = p.num('montant', 0, 100_000_000);
      const cur = p.text('monnaie')?.toUpperCase();
      const basis = p.oneOf('base', ['total', 'par_personne', 'par_nuit'] as const);
      p.done();
      if (amount !== undefined && (cur === 'XPF' || cur === 'EUR' || cur === 'USD')) Object.assign(f, { price_minor: majorToMinor(amount, cur), price_currency: cur, price_basis: basis ?? 'total' });
      else if (amount !== undefined) warn(`${r.where} : prix ignoré, monnaie attendue XPF, EUR ou USD.`);
    }
    const stageRef = r.text('etape', 120);
    if (stageRef) {
      const sid = stageByRef.get(stageRef);
      if (sid) f.stage_id = sid;
      else warn(`${r.where} : étape « ${stageRef} » introuvable, élément importé sans étape.`);
    }
    if (!type || !title) return warn(`${r.where} : ligne ignorée, « type » et « titre » sont obligatoires.`);
    if (f.starts_at && f.ends_at) {
      const zoneShift = f.end_tz && f.end_tz !== (f.tz ?? TAHITI);
      if ((f.ends_at as string).slice(0, 10) < (f.starts_at as string).slice(0, 10) && !zoneShift) {
        warn(`${r.where} : fin avant le début, fin ignorée.`);
        f.ends_at = undefined;
      }
    }
    const id = existing.items.find((x) => x.ref === ref || x.id === ref)?.id ?? itemIdFor(ctx.tripId, ref);
    const prev = existing.items.find((x) => x.id === id);
    const status = (f.status as ItemStatus | undefined) ?? 'idee';
    const sub = [TYPE_LABEL[type], f.starts_at ? [shortDate(String(f.starts_at)), hour(timeOf(String(f.starts_at)))].filter(Boolean).join(' à ') : 'dans Idées', status === 'idee' ? null : STATUS_LABEL[status].toLowerCase()].filter(Boolean).join(', ');
    push('tere_items', id, ref, title, sub, f, { status: 'idee', tz: TAHITI }, prev);
  });

  // ---------- tâches ----------
  each('taches', 'Tâche', (r, ref) => {
    // Une catégorie créée dans l'app repasse telle quelle ; les autres se lisent sans accents ni majuscules.
    const brut = r.text('theme', 120);
    const theme = brut === undefined ? undefined : [brut, brut.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()].find((x) => lireTheme(x));
    if (brut !== undefined && !theme) r.bad('theme', `valeurs possibles : ${CATEGORIES_TACHES.map((c) => c.id).join(', ')}`);
    const title = r.text('titre', 200);
    const who = r.oneOf('qui', ['moi', 'partenaire', 'les_deux'] as const);
    if (who === 'partenaire' && !ctx.partner) warn(`${r.where} : ta moitié n’a pas encore rejoint l’espace, tâche mise pour vous deux.`);
    const f: Obj = {
      theme,
      title,
      days_before: r.num('jours_avant_depart', -60, 1000),
      assignee: who === undefined ? undefined : who === 'moi' ? ctx.me : who === 'partenaire' ? (ctx.partner ?? 'both') : 'both',
      url: r.url('url'),
      notes: r.text('notes'),
      sources: sources(r),
      checked_on: r.local('verifie_le', false),
    };
    if (typeof f.days_before === 'number') f.days_before = Math.round(f.days_before);
    if (!theme || !title) return warn(`${r.where} : ligne ignorée, « theme » et « titre » sont obligatoires.`);
    const id = existing.tasks.find((x) => x.ref === ref || x.id === ref)?.id ?? taskIdFor(ctx.tripId, ref);
    const prev = existing.tasks.find((x) => x.id === id);
    push('tere_tasks', id, ref, title, lireTheme(theme)!.cat.label, f, { list: theme.split('|')[0] === 'valise' ? 'valise' : 'avant', assignee: 'both', sort_order: 1000 }, prev);
  });

  top.done();
  if (!rows.length && !warnings.length) return fail('Ce voyage est vide : aucune étape, aucun élément, aucune tâche.');
  return { rows, warnings, error: null };
}

/** Lignes à enregistrer, regroupées par table. */
export function batchesFor(rows: PreviewRow[], checked: Set<string>): { table: EntityTable; rows: (Obj & { id: string })[] }[] {
  // Un élément coché dont l'étape nouvelle n'est pas cochée ne doit pas pointer dans le vide.
  const skipped = new Set(rows.filter((r) => r.table === 'tere_stages' && r.state === 'nouveau' && !checked.has(r.id)).map((r) => r.id));
  return (['tere_stages', 'tere_items', 'tere_tasks'] as const)
    .map((table) => ({
      table,
      rows: rows
        .filter((r) => r.table === table && checked.has(r.id))
        .map((r) => (typeof r.patch.stage_id === 'string' && skipped.has(r.patch.stage_id) ? { ...r.patch, stage_id: null } : r.patch)),
    }))
    .filter((b) => b.rows.length > 0);
}

/** « Copier pour Claude » : même format, sans documents, références de réservation ni dépenses. */
export function exportForClaude(trip: Trip, stages: Stage[], items: Item[], tasks: Task[], ctx: Context): Obj {
  const refOf = new Map(stages.map((s) => [s.id, s.ref ?? s.id]));
  return {
    format: FORMAT,
    etapes: byArrival(stages).map((s) => ({ ref: s.ref ?? s.id, ile: s.island, lieu: s.place, lat: s.lat, lng: s.lng, arrivee: s.arrive_on, depart: s.depart_on, notes: s.notes })),
    elements: [...items]
      .sort((a, b) => (a.starts_at ?? '9').localeCompare(b.starts_at ?? '9') || a.id.localeCompare(b.id))
      .map((i) => ({
        ref: i.ref ?? i.id,
        etape: i.stage_id ? (refOf.get(i.stage_id) ?? null) : null,
        type: i.type,
        titre: i.title,
        debut: i.starts_at,
        fin: i.ends_at,
        fuseau: i.tz,
        statut: i.status,
        lieu: i.place,
        lat: i.lat,
        lng: i.lng,
        telephone: i.phone,
        url: i.url,
        notes: i.notes,
        prix: i.price_minor !== null && i.price_currency ? { montant: minorToMajor(i.price_minor, i.price_currency as Currency), monnaie: i.price_currency, base: i.price_basis ?? 'total' } : null,
        annulation_avant: i.cancel_before,
        pourquoi: i.why,
        aime: i.loved ?? [],
        critique: i.criticized ?? [],
        avis: i.reviews ?? [],
        sources: i.sources ?? [],
        verifie_le: i.checked_on,
        details: { ...(i.details ?? {}), ...(i.end_tz ? { fuseau_arrivee: i.end_tz } : {}) },
      })),
    taches: tasks.map((t) => ({
      ref: t.ref ?? t.id,
      theme: t.theme,
      titre: t.title,
      jours_avant_depart: t.days_before,
      qui: t.assignee === ctx.me ? 'moi' : t.assignee === ctx.partner ? 'partenaire' : 'les_deux',
      url: t.url,
      notes: t.notes,
      sources: t.sources ?? [],
      verifie_le: t.checked_on,
    })),
  };
}
