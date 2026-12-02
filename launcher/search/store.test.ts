import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';

import { FRECENCY_HALF_LIFE } from './frecency.ts';
import { type Db, readContext, recordUse, SCHEMA } from './store.ts';

const NOW = 1_800_000_000_000;

async function open(): Promise<Db> {
  const sqlite = new Database(':memory:');
  const db: Db = {
    query: async (sql, params = []) => ({ rows: sqlite.query(sql).values(...(params as never[])) as unknown[][] }),
    execute: async (sql, params = []) => sqlite.query(sql).run(...(params as never[])),
  };
  for (const statement of SCHEMA) await db.execute(statement);
  return db;
}

describe('store', () => {
  test('nothing used yet: empty tables', async () => {
    expect(await readContext(await open(), NOW)).toEqual({ frecency: {}, affinity: {}, now: NOW });
  });
  test('a use raises frecency and teaches each prefix of the query', async () => {
    const db = await open();
    await recordUse(db, 'command:about', 'ab', NOW);
    await recordUse(db, 'command:about', 'abo', NOW);
    const { frecency, affinity } = await readContext(db, NOW);
    expect(frecency['command:about']).toEqual([2, NOW]);
    expect(affinity.a['command:about']).toEqual([2, NOW]);
    expect(affinity.abo['command:about']).toEqual([1, NOW]);
    expect(affinity.abou).toBeUndefined();
  });
  test('an empty query teaches no prefix', async () => {
    const db = await open();
    await recordUse(db, 'command:quit', '', NOW);
    expect((await readContext(db, NOW)).affinity).toEqual({});
  });
  test('what has faded to nothing is dropped at the next use', async () => {
    const db = await open();
    await recordUse(db, 'old', 'o', NOW);
    const later = NOW + 10 * FRECENCY_HALF_LIFE;
    await recordUse(db, 'new', 'n', later);
    const { frecency, affinity } = await readContext(db, later);
    expect(Object.keys(frecency)).toEqual(['new']);
    expect(affinity.o.old).toBeDefined(); // another prefix's table is pruned when it is next used
  });
});
