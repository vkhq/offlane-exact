// Text as the launcher compares it: lower case, accents stripped (so "resume"
// finds "Résumé"), trimmed, with runs of spaces collapsed to one.
//
// The data module runs on Hermes on the Mac, which may lack
// `String.prototype.normalize` and Unicode property escapes in regular
// expressions. Each is checked once; without them a table folds the Latin
// letters with accents, and words are runs of Latin letters and digits.

function unicodePattern(source: string, fallback: string, flags: string): RegExp {
  try {
    return new RegExp(source, flags + 'u');
  } catch {
    return new RegExp(fallback, flags);
  }
}

/** Combining marks: what NFKD splits off a letter with an accent. */
const MARKS = unicodePattern('\\p{M}', '[\\u0300-\\u036f\\u1ab0-\\u1aff\\u1dc0-\\u1dff\\u20d0-\\u20ff\\ufe20-\\ufe2f]', 'g');

/** A word: a run of letters and digits. */
const WORD_SOURCE = ['[\\p{L}\\p{N}]+', '[A-Za-z0-9\\u00c0-\\u024f\\u0370-\\u03ff\\u0400-\\u04ff]+'] as const;
export const wordPattern = () => unicodePattern(WORD_SOURCE[0], WORD_SOURCE[1], 'g');

const canDecompose = (() => {
  try {
    return typeof ''.normalize === 'function' && 'é'.normalize('NFKD').length === 2;
  } catch {
    return false;
  }
})();

// Latin letters with accents and what they fold to, for an engine without NFKD.
const ACCENTED = 'àáâãäåāăąçćĉċčďđèéêëēĕėęěĝğġģĥħìíîïĩīĭįıĵķĺļľŀłñńņňòóôõöøōŏőŕŗřśŝşšţťŧùúûüũūŭůűųŵýÿŷźżž';
const PLAIN = 'aaaaaaaaacccccddeeeeeeeeegggghhiiiiiiiiijklllllnnnnooooooooorrrssssttttuuuuuuuuuuwyyyzzz';
const FOLD = new Map<string, string>();
for (let i = 0; i < ACCENTED.length; i++) FOLD.set(ACCENTED[i], PLAIN[i]);

function stripAccents(text: string): string {
  if (canDecompose) return text.normalize('NFKD').replace(MARKS, '');
  let out = '';
  for (const char of text) out += FOLD.get(char) ?? char;
  return out.replace(MARKS, '');
}

export function normalize(text: string): string {
  return stripAccents(text.toLowerCase()).trim().replace(/\s+/g, ' ');
}
