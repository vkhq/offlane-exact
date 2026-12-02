// The launcher's items, and the providers that list them.

/** Where an item came from. Apps and files arrive in later steps. */
export type Source = 'command' | 'app' | 'file';

/** What can be done to an item; the first of an item's is what ↵ does. */
export type ActionId = 'open-settings' | 'quit' | 'about';

/** One row in the results. */
export interface LauncherItem {
  /** Stable across launches: `${source}:${key}`, e.g. "command:settings". */
  id: string;
  source: Source;
  title: string;
  /** A second line: an app's folder, a command's owner. */
  subtitle?: string;
  /** A symbol, `symbol:<role>`. */
  icon: string;
  /** Other words it is found by. */
  keywords?: string[];
  /** What it does, in a sentence: its words find it too, after its name and keywords. */
  description?: string;
  /** What can be done to it, the first being what ↵ does. */
  actions: ActionId[];
}

/** What the footer says ↵ does, by action. */
export const ACTION_TITLES: Record<ActionId, string> = {
  'open-settings': 'Open',
  quit: 'Quit',
  about: 'Open',
};

/** What each kind of item is called in its row. */
export const SOURCE_LABELS: Record<Source, string> = {
  command: 'Command',
  app: 'Application',
  file: 'File',
};

/** Something that lists items. A provider that lists the same items for
 *  every query (commands) leaves the matching to ranking; one that searches
 *  for itself (files, later) answers for the query. */
export interface Provider {
  id: string;
  items(query: string): LauncherItem[] | Promise<LauncherItem[]>;
}

const APP = 'Offlane Launcher';

/** The launcher's own commands. */
export const COMMANDS: readonly LauncherItem[] = [
  {
    id: 'command:settings',
    source: 'command',
    title: 'Open Settings',
    subtitle: APP,
    icon: 'symbol:settings',
    keywords: ['preferences', 'options', 'hotkey'],
    actions: ['open-settings'],
  },
  {
    id: 'command:about',
    source: 'command',
    title: 'About Offlane Launcher',
    subtitle: APP,
    icon: 'symbol:info',
    keywords: ['version'],
    actions: ['about'],
  },
  {
    id: 'command:quit',
    source: 'command',
    title: 'Quit Offlane Launcher',
    subtitle: APP,
    icon: 'symbol:close',
    keywords: ['exit', 'close'],
    actions: ['quit'],
  },
];

export const commandsProvider: Provider = { id: 'commands', items: () => [...COMMANDS] };

/** Every provider, in the order their items tie-break. */
export const PROVIDERS: readonly Provider[] = [commandsProvider];

/** Every provider's items for a query. A provider that fails gives none,
 *  so one broken source never empties the list. */
export async function collect(query: string, providers: readonly Provider[] = PROVIDERS): Promise<LauncherItem[]> {
  const lists = await Promise.all(
    providers.map(async (provider) => {
      try {
        return await provider.items(query);
      } catch {
        return [];
      }
    }),
  );
  return lists.flat();
}
