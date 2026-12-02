import type { Answer, Database, Result, Sources, Storage } from './app.contract.d.ts';
import { ACTION_TITLES, collect, COMMANDS, type LauncherItem, SOURCE_LABELS } from './search/items.ts';
import { rank, suggest } from './search/rank.ts';
import { readContext, recordUse, SCHEMA } from './search/store.ts';
import { mixSuggestions, SUGGESTIONS } from './search/suggestions.ts';

const DB = 'app:/data/launcher.db';
export const grants = ['device.global-shortcuts', `sqlite.open ${DB}`].join('\n');

type Row = Result<'results'>[number];

// One answer at a time on the database, closed after each: on the web an
// open database holds its cross-tab lock.
let last: Promise<unknown> = Promise.resolve();
function use<T>(storage: Storage, work: (db: Database) => Promise<T>): Promise<T> {
  const run = last.then(async () => {
    const db = await storage.sqlite.open(DB);
    try {
      for (const statement of SCHEMA) await db.execute(statement);
      return await work(db);
    } finally {
      await db.close();
    }
  });
  last = run.catch(() => {});
  return run;
}

/** An item as its row shows it: the footer says what ↵ does, by its first action. */
export const toRow = (item: LauncherItem): Row => ({
  id: item.id,
  title: item.title,
  subtitle: item.subtitle ?? '',
  icon: item.icon,
  kind: SOURCE_LABELS[item.source],
  action: ACTION_TITLES[item.actions[0]],
  run: item.actions[0],
});

/** The rows for a query: what matches, best first; with nothing typed, the
 *  items used most, then the commands to fill the list. */
export async function search(query: string, storage: Storage, now: number): Promise<Row[]> {
  const items = await collect(query);
  const context = await use(storage, (db) => readContext(db, now)).catch(() => ({ frecency: {}, affinity: {}, now }));
  const found = query.trim() === ''
    ? mixSuggestions(suggest(items, context.frecency, now, SUGGESTIONS), COMMANDS)
    : rank(query, items, context);
  return found.map(toRow);
}

const sources: Sources = {
  results: ([query], _store, storage) => search(query, storage, Date.now()),
  recordUse: ([id, query], _store, storage) =>
    use(storage, async (db) => {
      await recordUse(db, id, query, Date.now());
      return { ok: true };
    }),
};
export const answer: Answer = (source, args, store, storage, native) => sources[source](args, store, storage, native);
