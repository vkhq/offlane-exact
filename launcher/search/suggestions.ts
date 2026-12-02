// What the launcher suggests before anything is typed: what is used most,
// then the defaults to fill the list.
import type { LauncherItem } from './items.ts';

/** How many suggestions there are. */
export const SUGGESTIONS = 5;

/** The suggestions: the items used most (`used`, best first), then `fill`
 *  for the places left, each item once, at most SUGGESTIONS of them. */
export function mixSuggestions(used: readonly LauncherItem[], fill: readonly LauncherItem[] = []): LauncherItem[] {
  const top = used.slice(0, SUGGESTIONS);
  const taken = new Set(top.map(({ id }) => id));
  return [...top, ...fill.filter(({ id }) => !taken.has(id))].slice(0, SUGGESTIONS);
}
