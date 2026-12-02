import type { Answer, Result, Sources } from './app.contract.d.ts';
import { ACTION_TITLES, collect, type LauncherItem, SOURCE_LABELS } from './search/items.ts';

export const grants = 'device.global-shortcuts';

type Row = Result<'results'>[number];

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

const sources: Sources = {
  results: async ([query]) => {
    const q = query.trim().toLowerCase();
    const items = await collect(query);
    return items.filter((item) => q === '' || item.title.toLowerCase().includes(q)).map(toRow);
  },
};
export const answer: Answer = (source, args, store, storage, native) => sources[source](args, store, storage, native);
