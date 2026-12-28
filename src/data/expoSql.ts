import { openDatabaseAsync } from 'expo-sqlite';

import type { SqlDb, SqlParam } from './sql';

/** Base SQLite du téléphone. */
export async function openExpoDb(name = 'tere.db'): Promise<SqlDb> {
  const db = await openDatabaseAsync(name);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  // Une transaction à la fois : SQLite refuse un BEGIN dans un BEGIN.
  let lock: Promise<void> = Promise.resolve();
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params: SqlParam[] = []) => {
      await db.runAsync(sql, params);
    },
    all: <T,>(sql: string, params: SqlParam[] = []) => db.getAllAsync<T>(sql, params),
    transaction: (fn) => {
      const run = () => db.withTransactionAsync(fn);
      const next = lock.then(run, run);
      lock = next.catch(() => {});
      return next;
    },
  };
}
