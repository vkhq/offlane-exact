// What a query asks to be searched.

/** One kind of thing to search, instead of everything. */
export type Scope = 'files' | 'apps' | 'clipboard';

const SCOPES: Record<string, Scope> = { f: 'files', a: 'apps', c: 'clipboard' };

/** A query starting with "f " or "a " searches only files or apps, for the
 *  text after it; and "c " clipboard history, while it is on. */
export function parseScope(
  query: string,
  { clipboard = false }: { clipboard?: boolean } = {},
): { scope: Scope | null; text: string } {
  const match = (clipboard ? /^([fac])\s([\s\S]*)$/i : /^([fa])\s([\s\S]*)$/i).exec(query);
  if (!match) return { scope: null, text: query };
  return { scope: SCOPES[match[1].toLowerCase()], text: match[2] };
}
