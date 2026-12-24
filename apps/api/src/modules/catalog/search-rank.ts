/**
 * Shop search ranking (small catalogue, scored in memory).
 *
 * Rules, in this order:
 *  1. If any product NAME matches every search word, only those products are shown ("Vase" -> vases only).
 *  2. Otherwise products whose name or CATEGORY matches every word.
 *  3. Otherwise any text match (subtitle, description).
 * An exact SKU always counts as a name match. Umlauts, ß, accents and a few shop synonyms are folded,
 * so "Kerzenstander", "Kerzenstaender" and "Kerzenhalter" find "Kerzenständer".
 */
export interface SearchDoc {
  id: string;
  sku: string;
  names: string[];
  categories: string[];
  texts: string[]; // subtitle + description
}

const SYNONYMS: string[][] = [
  ['vase', 'vasen', 'vases'],
  ['kerzenhalter', 'kerzenstander', 'kerzenleuchter', 'leuchter', 'candleholder', 'candlestick', 'candlesticks', 'شمعدان', 'شمعدانات'],
  ['kandelaber', 'candelabra', 'candelabrum'],
  ['laterne', 'laternen', 'windlicht', 'lantern', 'lanterns', 'فانوس', 'فوانيس'],
  ['schale', 'schalen', 'bowl', 'bowls', 'طبق', 'صحن'],
  ['serviettenhalter', 'napkinholder'],
  ['kupfer', 'copper', 'نحاس'],
  ['messing', 'brass'],
  ['alabaster', 'الباستر'],
];

/** lower case, umlauts/ß/accents folded (ä, ae -> a), Arabic alef/ta-marbuta/diacritics unified */
export function fold(v: string | null | undefined): string {
  return (v ?? '')
    .toLocaleLowerCase('de')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

const words = (t: string) => t.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** every search word with its folded spellings and synonyms */
export function expandQuery(q: string): string[][] {
  return words(fold(q.trim()))
    .filter((w) => w.length >= 2)
    .map((w) => {
      const variants = new Set([w]);
      for (const group of SYNONYMS) {
        const g = group.map(fold);
        if (g.some((s) => s === w || (w.length >= 4 && s.startsWith(w)))) g.forEach((s) => variants.add(s));
      }
      return [...variants];
    });
}

/** score of one word in one text: whole text > whole word > word start > inside a compound word */
function wordScore(text: string, variants: string[]): number {
  if (!text) return 0;
  let best = 0;
  const ws = words(text);
  for (const v of variants) {
    if (text === v) best = Math.max(best, 4);
    else if (ws.includes(v)) best = Math.max(best, 3);
    else if (ws.some((w) => w.startsWith(v))) best = Math.max(best, 2);
    else if (v.length >= 3 && text.includes(v)) best = Math.max(best, 1);
  }
  return best;
}

/** score of all words against a list of texts; 0 unless EVERY word is found somewhere in them */
function allWords(texts: string[], q: string[][]): number {
  const folded = texts.map(fold).filter(Boolean);
  let sum = 0;
  for (const variants of q) {
    const s = Math.max(0, ...folded.map((t) => wordScore(t, variants)));
    if (!s) return 0;
    sum += s;
  }
  return sum;
}

/** id -> score for the products that should be shown, best first when sorted by score */
export function rankSearch(docs: SearchDoc[], query: string): Map<string, number> {
  const q = expandQuery(query);
  const out = new Map<string, number>();
  if (!q.length) return out;
  const skuHit = (d: SearchDoc) => fold(d.sku) === fold(query.trim());
  const tiers = [
    (d: SearchDoc) => (skuHit(d) ? 100 : allWords(d.names, q)),
    (d: SearchDoc) => allWords([...d.names, ...d.categories], q),
    (d: SearchDoc) => allWords([...d.names, ...d.categories, ...d.texts], q),
  ];
  for (const tier of tiers) {
    for (const d of docs) {
      const s = tier(d);
      if (s > 0) out.set(d.id, s);
    }
    if (out.size) return out;
  }
  return out;
}
