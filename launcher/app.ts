import type { Answer, Result, Sources } from './app.contract.d.ts';

export const grants = 'device.global-shortcuts';

type Row = Result<'results'>[number];

// Placeholder rows until the item providers arrive: enough to lay out and
// select. Each is matched on its title, case aside.
const ROWS: Row[] = [
  { id: 'settings', title: 'Settings', subtitle: 'Offlane Launcher', icon: 'symbol:settings', kind: 'Command', action: 'Open' },
  { id: 'about', title: 'About Offlane Launcher', subtitle: 'Offlane Launcher', icon: 'symbol:info', kind: 'Command', action: 'Open' },
  { id: 'quit', title: 'Quit Offlane Launcher', subtitle: 'Offlane Launcher', icon: 'symbol:close', kind: 'Command', action: 'Quit' },
];

const sources: Sources = {
  results: ([query]): Row[] => {
    const q = query.trim().toLowerCase();
    return q === '' ? ROWS : ROWS.filter((r) => r.title.toLowerCase().includes(q));
  },
};
export const answer: Answer = (source, args, store, storage, native) =>
  sources[source](args, store, storage, native);
