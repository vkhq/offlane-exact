import { describe, expect, test } from 'bun:test';

import { affinityKeys, bump, FRECENCY_HALF_LIFE, isEntry, prune, valueAt } from './frecency.ts';
import type { LauncherItem } from './items.ts';
import { normalize } from './normalize.ts';
import { parseScope } from './query.ts';
import { isAlias, matchQuality, matchScore, MIN_MATCH, rank, type RankContext, suggest } from './rank.ts';
import { mixSuggestions, SUGGESTIONS } from './suggestions.ts';

const item = (id: string, title: string, extra: Partial<LauncherItem> = {}): LauncherItem => ({
  id,
  source: 'command',
  title,
  icon: 'symbol:circle',
  actions: ['about'],
  ...extra,
});

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

describe('normalize', () => {
  test('folds case and accents, trims and collapses spaces', () => {
    expect(normalize('  Résumé   Final ')).toBe('resume final');
    expect(normalize('ÉCOLE')).toBe('ecole');
    expect(normalize('naïve\tcafé')).toBe('naive cafe');
  });
});

describe('parseScope', () => {
  test('"f " and "a " name a scope; anything else is the whole query', () => {
    expect(parseScope('f report')).toEqual({ scope: 'files', text: 'report' });
    expect(parseScope('A safari')).toEqual({ scope: 'apps', text: 'safari' });
    expect(parseScope('fa')).toEqual({ scope: null, text: 'fa' });
    expect(parseScope('final')).toEqual({ scope: null, text: 'final' });
  });
  test('"c " is clipboard history only while it is on', () => {
    expect(parseScope('c link')).toEqual({ scope: null, text: 'c link' });
    expect(parseScope('c link', { clipboard: true })).toEqual({ scope: 'clipboard', text: 'link' });
  });
});

describe('frecency', () => {
  test('a use halves in value every half-life', () => {
    expect(valueAt([4, NOW], NOW + FRECENCY_HALF_LIFE)).toBeCloseTo(2);
    expect(valueAt([4, NOW], NOW + 2 * FRECENCY_HALF_LIFE)).toBeCloseTo(1);
  });
  test('a time in the future counts as now', () => {
    expect(valueAt([3, NOW + DAY], NOW)).toBe(3);
  });
  test('a bump adds to the decayed score', () => {
    expect(bump(undefined, NOW)).toEqual([1, NOW]);
    const [score, time] = bump([2, NOW - FRECENCY_HALF_LIFE], NOW);
    expect(score).toBeCloseTo(2);
    expect(time).toBe(NOW);
  });
  test('pruning drops what has faded and keeps the best', () => {
    const table = { a: [5, NOW] as [number, number], b: [1, NOW - 100 * DAY] as [number, number], c: [2, NOW] as [number, number] };
    expect(Object.keys(prune(table, NOW))).toEqual(['a', 'c']);
    expect(Object.keys(prune(table, NOW, FRECENCY_HALF_LIFE, 1))).toEqual(['a']);
  });
  test('affinity learns from the first 1 to 4 characters', () => {
    expect(affinityKeys('Settings')).toEqual(['s', 'se', 'set', 'sett']);
    expect(affinityKeys(' Ab ')).toEqual(['a', 'ab']);
    expect(affinityKeys('')).toEqual([]);
  });
  test('only a pair of finite numbers, the score not negative, is an entry', () => {
    expect(isEntry([1, NOW])).toBe(true);
    expect(isEntry([-1, NOW])).toBe(false);
    expect(isEntry([1, Number.NaN])).toBe(false);
    expect(isEntry([1])).toBe(false);
  });
});

describe('matching', () => {
  const settings = item('command:settings', 'Open Settings', { keywords: ['preferences'] });
  test('each rule scores below the one before', () => {
    expect(matchScore('open', settings)).toBe(1);
    expect(matchScore('sett', settings)).toBe(0.92);
    expect(matchScore('os', settings)).toBe(0.9);
    expect(matchScore('pref', settings)).toBe(0.85);
    expect(matchScore('ttin', settings)).toBe(0.7);
    expect(matchScore('ferenc', settings)).toBe(0.6);
    expect(matchScore('zebra', settings)).toBe(0);
  });
  test('accents and case are ignored on both sides', () => {
    expect(matchScore('Préférences', settings)).toBe(0.85);
  });
  test('a fuzzy match forgives letters left out', () => {
    expect(matchQuality('sttngs', settings)).toBeGreaterThanOrEqual(MIN_MATCH);
    expect(matchQuality('qzx', settings)).toBe(0);
  });
  test('a description word counts only for longer queries', () => {
    const about = item('command:about', 'About', { description: 'Shows which version is running' });
    expect(matchQuality('vers', about)).toBe(0.4);
    expect(matchQuality('with', about)).toBe(0);
  });
  test('an alias is what is typed, whole', () => {
    expect(isAlias(' ST ', 'st')).toBe(true);
    expect(isAlias('s', 'st')).toBe(false);
    expect(isAlias('st', undefined)).toBe(false);
  });
});

describe('rank', () => {
  const items = [
    item('a', 'Activity Monitor', { source: 'app' }),
    item('b', 'Calculator', { source: 'app' }),
    item('c', 'Calendar', { source: 'app' }),
    item('d', 'Open Settings', { keywords: ['preferences'] }),
  ];
  const context = (partial: Partial<RankContext> = {}): RankContext => ({ frecency: {}, affinity: {}, now: NOW, ...partial });

  test('an empty query gives none', () => {
    expect(rank('  ', items)).toEqual([]);
  });
  test('a better match ranks first; equal ones go by title', () => {
    expect(rank('cal', items).map(({ id }) => id)).toEqual(['b', 'c']);
  });
  test('use lifts an item among equal matches', () => {
    const used = context({ frecency: { c: [5, NOW] } });
    expect(rank('cal', items, used).map(({ id }) => id)).toEqual(['c', 'b']);
  });
  test('a query that often led to an item lifts it', () => {
    const led = context({ affinity: { c: { c: [3, NOW] } } });
    expect(rank('cal', items, led).map(({ id }) => id)).toEqual(['c', 'b']);
  });
  test('use never puts a much weaker match above a strong one', () => {
    const used = context({ frecency: { d: [50, NOW] } });
    expect(rank('a', items, used)[0].id).toBe('a');
  });
  test('an alias typed whole puts its item first', () => {
    expect(rank('xs', items, context({ aliases: { b: 'xs' } }))[0].id).toBe('b');
  });
  test('commands win a tie with apps', () => {
    const tie = [item('app', 'Notes', { source: 'app' }), item('cmd', 'Notes')];
    expect(rank('notes', tie).map(({ id }) => id)).toEqual(['cmd', 'app']);
  });
  test('at most `limit` items', () => {
    expect(rank('a', items, undefined, 2)).toHaveLength(2);
  });
});

describe('suggestions', () => {
  const items = [item('a', 'Alpha'), item('b', 'Beta'), item('c', 'Gamma')];
  test('the items used most, by frecency now; unused and gone ones left out', () => {
    const frecency = { b: [4, NOW] as [number, number], a: [8, NOW - 2 * FRECENCY_HALF_LIFE] as [number, number], gone: [9, NOW] as [number, number] };
    expect(suggest(items, frecency, NOW).map(({ id }) => id)).toEqual(['b', 'a']);
  });
  test('equal values go by title', () => {
    const frecency = { c: [1, NOW] as [number, number], b: [1, NOW] as [number, number] };
    expect(suggest(items, frecency, NOW).map(({ id }) => id)).toEqual(['b', 'c']);
  });
  test('defaults fill what use leaves, each item once, at most five', () => {
    const many = Array.from({ length: 8 }, (_, i) => item(`f${i}`, `Fill ${i}`));
    expect(mixSuggestions([items[1]], [items[1], ...many]).map(({ id }) => id)).toEqual(['b', 'f0', 'f1', 'f2', 'f3']);
    expect(mixSuggestions([], items)).toHaveLength(3);
    expect(mixSuggestions(many)).toHaveLength(SUGGESTIONS);
  });
});
