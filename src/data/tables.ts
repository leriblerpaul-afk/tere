/**
 * Description des tables synchronisées. Une seule source pour :
 * la création de la base SQLite locale, la conversion des lignes et la synchro.
 */

export type ColumnType = 'text' | 'int' | 'bool' | 'real' | 'json';

const COMMON = {
  id: 'text',
  couple_id: 'text',
  created_by: 'text',
  created_at: 'text',
  updated_at: 'text',
  deleted_at: 'text',
} as const satisfies Record<string, ColumnType>;

/** Suivi de l'import Claude : `ref` stable, `import_base` = valeurs au dernier import (JSON). */
const IMPORTED = { ref: 'text', import_base: 'json' } as const satisfies Record<string, ColumnType>;

/**
 * Dates et heures : toujours l'heure locale imprimée sur le billet (« 2028-05-04 » ou
 * « 2028-05-04T08:15 ») avec le fuseau IANA à côté. Jamais de conversion par le téléphone.
 * Montants : entiers dans la plus petite unité (centimes ; francs pacifiques entiers).
 */
export const TABLES = {
  tere_trips: {
    ...COMMON,
    title: 'text',
    leave_on: 'text', // départ de la maison
    start_on: 'text', // premier jour sur place
    end_on: 'text', // dernier jour sur place
    home_on: 'text', // retour à la maison
    budget_cents: 'int',
    budget_by_category: 'json',
    usd_rate_micro: 'int',
    guards_off: 'json',
  },
  tere_stages: {
    ...COMMON,
    ...IMPORTED,
    trip_id: 'text',
    island: 'text',
    name: 'text',
    place: 'text',
    lat: 'real',
    lng: 'real',
    arrive_on: 'text',
    depart_on: 'text',
    notes: 'text',
  },
  tere_items: {
    ...COMMON,
    ...IMPORTED,
    trip_id: 'text',
    stage_id: 'text',
    type: 'text',
    title: 'text',
    starts_at: 'text', // absent = idée
    ends_at: 'text',
    tz: 'text',
    end_tz: 'text',
    status: 'text',
    place: 'text',
    lat: 'real',
    lng: 'real',
    phone: 'text',
    url: 'text',
    notes: 'text',
    price_minor: 'int',
    price_currency: 'text',
    price_basis: 'text',
    cancel_before: 'text',
    booking_ref: 'text',
    why: 'text',
    loved: 'json',
    criticized: 'json',
    reviews: 'json',
    sources: 'json',
    checked_on: 'text',
    details: 'json',
  },
  tere_expenses: {
    ...COMMON,
    trip_id: 'text',
    kind: 'text', // 'depense' | 'remboursement'
    title: 'text',
    category: 'text',
    spent_on: 'text',
    amount_minor: 'int',
    currency: 'text',
    rate_micro: 'int',
    eur_cents: 'int',
    paid_by: 'text',
    split_mode: 'text',
    shares: 'json', // [{ user, cents, poids? }] : même ligne que la dépense, donc jamais « à moitié »
    item_id: 'text',
    stage_id: 'text',
    notes: 'text',
  },
  tere_tasks: {
    ...COMMON,
    ...IMPORTED,
    trip_id: 'text',
    list: 'text', // 'avant' | 'valise' | 'depart' | 'retour'
    theme: 'text',
    title: 'text',
    notes: 'text',
    days_before: 'int',
    assignee: 'text', // 'both' ou identifiant de la personne
    done_at: 'text',
    done_by: 'text',
    url: 'text',
    sources: 'json',
    checked_on: 'text',
    sort_order: 'int',
  },
  tere_likes: { ...COMMON, item_id: 'text', user_id: 'text' },
  tere_journal: { ...COMMON, trip_id: 'text', day: 'text', user_id: 'text', text: 'text' },
  /** Journées montrées aux proches. Sans ligne, une journée reste entre vous deux. */
  tere_published: { ...COMMON, trip_id: 'text', day: 'text' },
  tere_files: {
    ...COMMON,
    trip_id: 'text',
    owner_kind: 'text', // 'trip' | 'stage' | 'item' | 'day' | 'expense'
    owner_id: 'text',
    kind: 'text', // 'photo' | 'document'
    name: 'text',
    mime: 'text',
    storage_path: 'text',
    size_bytes: 'int',
    width: 'int',
    height: 'int',
    sort_order: 'int',
    credit: 'json', // { auteur, licence, url } pour Wikimedia Commons
  },
} as const satisfies Record<string, Record<string, ColumnType>>;

export type TableName = keyof typeof TABLES;

/** Ordre de synchro. Pas de clé étrangère entre tables Tere : l'ordre d'arrivée ne peut rien faire rejeter. */
export const TABLE_ORDER: TableName[] = [
  'tere_trips',
  'tere_stages',
  'tere_items',
  'tere_expenses',
  'tere_tasks',
  'tere_likes',
  'tere_journal',
  'tere_published',
  'tere_files',
];

type TsType<T extends ColumnType> = T extends 'bool' ? boolean : T extends 'int' | 'real' ? number | null : T extends 'json' ? unknown : string | null;
export type Row<N extends TableName> = Omit<{ [K in keyof (typeof TABLES)[N]]: TsType<(typeof TABLES)[N][K] & ColumnType> }, 'id' | 'couple_id'> & {
  id: string;
  couple_id: string;
};

// ---------- types pratiques pour l'interface ----------

export type ItemType = 'hebergement' | 'transport' | 'activite' | 'repas' | 'note';
export type ItemStatus = 'idee' | 'choisi' | 'reserve' | 'paye';
export type Currency = 'XPF' | 'EUR' | 'USD';
export type PriceBasis = 'total' | 'par_personne' | 'par_nuit';
/** Thèmes du contenu de départ. Une tâche enregistrée peut porter une catégorie plus précise. */
export type Theme = 'papiers' | 'reservations' | 'sante' | 'argent' | 'telephone' | 'assurance' | 'maison' | 'valise';
export type SplitMode = 'moitie' | 'parts' | 'montants' | 'seul';
export type ExpenseCategory = 'vols' | 'hebergement' | 'transport' | 'activites' | 'repas' | 'courses' | 'souvenirs' | 'autre';

export interface Source {
  titre: string;
  url: string;
}
export interface Review {
  site: string;
  note?: number | null;
  sur?: number | null;
  nombre?: number | null;
  url?: string | null;
}
export interface Share {
  user: string;
  cents: number;
  poids?: number;
}
export interface Credit {
  auteur: string;
  licence: string;
  url: string;
}

type Typed<N extends TableName, T> = Omit<Row<N>, keyof T> & T;

export type Trip = Typed<
  'tere_trips',
  { title: string; start_on: string; end_on: string; budget_by_category: Partial<Record<ExpenseCategory, number>> | null; guards_off: string[] | null }
>;
export type Stage = Typed<'tere_stages', { trip_id: string; island: string; name: string; arrive_on: string; depart_on: string }>;
export type Item = Typed<
  'tere_items',
  {
    trip_id: string;
    type: ItemType;
    title: string;
    status: ItemStatus;
    price_currency: Currency | null;
    price_basis: PriceBasis | null;
    loved: string[] | null;
    criticized: string[] | null;
    reviews: Review[] | null;
    sources: Source[] | null;
    details: Record<string, unknown> | null;
  }
>;
export type Expense = Typed<
  'tere_expenses',
  {
    trip_id: string;
    kind: 'depense' | 'remboursement';
    title: string;
    category: ExpenseCategory;
    spent_on: string;
    amount_minor: number;
    currency: Currency;
    rate_micro: number;
    eur_cents: number;
    paid_by: string;
    split_mode: SplitMode;
    shares: Share[];
  }
>;
export type Task = Typed<'tere_tasks', { trip_id: string; list: 'avant' | 'valise' | 'depart' | 'retour'; /** Catégorie et emoji, voir `domain/categories.ts`. */ theme: string; title: string; assignee: string; sources: Source[] | null }>;
export type Like = Typed<'tere_likes', { item_id: string; user_id: string }>;
export type Journal = Typed<'tere_journal', { day: string; user_id: string; text: string }>;
export type Published = Typed<'tere_published', { day: string }>;
export type FileRow = Typed<
  'tere_files',
  { owner_kind: OwnerKind; owner_id: string; kind: 'photo' | 'document'; name: string; mime: string; storage_path: string; credit: Credit | null }
>;
export type OwnerKind = 'trip' | 'stage' | 'item' | 'day' | 'expense';

export function columnsOf(table: TableName): string[] {
  return Object.keys(TABLES[table]);
}

const columnTypes = (table: TableName) => Object.entries(TABLES[table]) as [string, ColumnType][];

export function sqliteType(type: ColumnType): string {
  return type === 'text' || type === 'json' ? 'TEXT' : type === 'real' ? 'REAL' : 'INTEGER';
}

/** SQL de création d'une table locale (types SQLite). */
export function createTableSql(table: TableName): string {
  const cols = Object.entries(TABLES[table]).map(([name, type]) => {
    return name === 'id' ? `id TEXT PRIMARY KEY NOT NULL` : `${name} ${sqliteType(type)}`;
  });
  return `CREATE TABLE IF NOT EXISTS ${table} (${cols.join(', ')});`;
}

/** Valeur prête pour SQLite (booléens en 0/1). */
export function toSqlValue(type: ColumnType, value: unknown): string | number | null {
  if (value === undefined || value === null) return type === 'bool' ? 0 : null;
  if (type === 'bool') return value ? 1 : 0;
  if (type === 'json') return JSON.stringify(value);
  if (type === 'int' || type === 'real') return typeof value === 'number' ? value : Number(value);
  return String(value);
}

function parseJson(v: unknown): unknown {
  if (typeof v !== 'string') return v ?? null;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

/** Ligne lue dans SQLite → objet typé (0/1 → booléens). */
export function fromSqlRow<N extends TableName>(table: N, raw: Record<string, unknown>): Row<N> {
  const out: Record<string, unknown> = {};
  for (const [name, type] of columnTypes(table)) {
    const v = raw[name];
    out[name] = type === 'bool' ? v === 1 || v === true : type === 'json' ? parseJson(v) : (v ?? null);
  }
  return out as Row<N>;
}

/** Ne garde que les colonnes connues (pour l'envoi à Supabase), avec des types JSON propres. */
export function toRemoteRow(table: TableName, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, type] of columnTypes(table)) {
    if (name === 'updated_at') continue; // fixé par le serveur
    const v = row[name];
    if (v === undefined) continue;
    out[name] = type === 'bool' ? !!v : v;
  }
  return out;
}
