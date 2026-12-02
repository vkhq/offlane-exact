// What the launcher learns from use, kept in SQLite: each item's frecency,
// and which items each query prefix led to (affinity).
import { affinityKeys, AFFINITY_HALF_LIFE, bump, type Entry, type FrecencyTable, FRECENCY_HALF_LIFE, isEntry, prune } from './frecency.ts';
import type { RankContext } from './rank.ts';

/** The part of a SQLite connection the store uses: Exact's, or bun:sqlite's in unit tests. */
export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[][] }>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
}

export const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS frecency (id TEXT PRIMARY KEY, score REAL NOT NULL, time REAL NOT NULL)',
  'CREATE TABLE IF NOT EXISTS affinity (prefix TEXT NOT NULL, id TEXT NOT NULL, score REAL NOT NULL, time REAL NOT NULL, PRIMARY KEY (prefix, id))',
];

const entry = (score: unknown, time: unknown): Entry | null => {
  const e = [Number(score), Number(time)];
  return isEntry(e) ? e : null;
};

/** Everything learnt, as ranking reads it. */
export async function readContext(db: Db, now: number): Promise<RankContext> {
  const frecency: FrecencyTable = {};
  for (const [id, score, time] of (await db.query('SELECT id, score, time FROM frecency')).rows) {
    const e = entry(score, time);
    if (e) frecency[String(id)] = e;
  }
  const affinity: Record<string, FrecencyTable> = {};
  for (const [prefix, id, score, time] of (await db.query('SELECT prefix, id, score, time FROM affinity')).rows) {
    const e = entry(score, time);
    if (e) (affinity[String(prefix)] ??= {})[String(id)] = e;
  }
  return { frecency, affinity, now };
}

/** A use of `id` at `now`, after typing `query`: its frecency rises, and
 *  each prefix of the query learns that it led here. Entries that have
 *  faded to nothing are dropped. */
export async function recordUse(db: Db, id: string, query: string, now: number): Promise<void> {
  const { frecency, affinity } = await readContext(db, now);
  const used = bump(frecency[id], now);
  await db.execute('INSERT OR REPLACE INTO frecency (id, score, time) VALUES (?, ?, ?)', [id, used[0], used[1]]);
  const kept = prune({ ...frecency, [id]: used }, now, FRECENCY_HALF_LIFE);
  for (const old of Object.keys(frecency)) {
    if (!(old in kept)) await db.execute('DELETE FROM frecency WHERE id = ?', [old]);
  }
  for (const prefix of affinityKeys(query)) {
    const table = affinity[prefix] ?? {};
    const led = bump(table[id], now, 1, AFFINITY_HALF_LIFE);
    await db.execute('INSERT OR REPLACE INTO affinity (prefix, id, score, time) VALUES (?, ?, ?, ?)', [prefix, id, led[0], led[1]]);
    const still = prune({ ...table, [id]: led }, now, AFFINITY_HALF_LIFE);
    for (const old of Object.keys(table)) {
      if (!(old in still)) await db.execute('DELETE FROM affinity WHERE prefix = ? AND id = ?', [prefix, old]);
    }
  }
}
