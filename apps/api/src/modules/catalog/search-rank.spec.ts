import { expandQuery, fold, rankSearch, type SearchDoc } from './search-rank';

const doc = (id: string, name: string, category: string, text = '', sku = id.toUpperCase()): SearchDoc => ({
  id,
  sku,
  names: [name],
  categories: [category],
  texts: [text],
});

// the live problem: one category "Deko & Vasen" also holds candle holders and lanterns
const catalogue: SearchDoc[] = [
  doc('v1', 'Kupfervase Nil', 'Deko & Vasen', 'Handgehämmert'),
  doc('v2', 'Hohe Vase aus Kupfer mit Rosen', 'Deko & Vasen'),
  doc('k1', 'Hoher Kerzenständer', 'Deko & Vasen', 'Passt neben jede Vase'),
  doc('l1', 'Orientalische Laterne', 'Deko & Vasen', 'Schön neben einer Vase'),
  doc('a1', 'Alabaster Kerzenhalter rot', 'Kerzenhalter'),
  doc('k3', 'Dreiarmiger Kandelaber', 'Kerzenhalter'),
  doc('s1', 'Präsentationsschale', 'Schalen', 'Für Obst oder als Deko'),
];
const ids = (q: string) => [...rankSearch(catalogue, q).entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

describe('shop search ranking', () => {
  it('"Vase" shows only vases, not candle holders or lanterns from the same category', () => {
    expect(ids('Vase').sort()).toEqual(['v1', 'v2']);
    expect(ids('vasen').sort()).toEqual(['v1', 'v2']);
  });

  it('finds multi-word names: "Alabaster Kerzenhalter"', () => {
    expect(ids('Alabaster Kerzenhalter')).toEqual(['a1']);
  });

  it('folds umlauts and knows synonyms (Kerzenstander / Kerzenstaender / Kerzenhalter)', () => {
    expect(ids('Kerzenstander')).toContain('k1');
    expect(ids('Kerzenstaender')).toContain('k1');
    expect(ids('kerzenhalter')).toEqual(expect.arrayContaining(['k1', 'a1']));
    expect(ids('Prasentationsschale')).toEqual(['s1']);
    expect(ids('lantern')).toEqual(['l1']);
  });

  it('falls back to category, then to description, only when no name matches', () => {
    expect(ids('Deko').sort()).toEqual(['k1', 'l1', 'v1', 'v2']); // category tier
    expect(ids('Obst')).toEqual(['s1']); // description tier
  });

  it('an exact SKU is a hit; unknown words find nothing', () => {
    expect(ids('K3')).toEqual(['k3']);
    expect(ids('Serviettenhalter')).toEqual([]);
    expect(ids(' ')).toEqual([]);
  });

  it('fold / expandQuery basics', () => {
    expect(fold('Kerzenständer')).toBe(fold('Kerzenstaender'));
    expect(fold('Größe')).toBe('grosse');
    expect(expandQuery('Vase')[0]).toEqual(expect.arrayContaining(['vase', 'vasen']));
  });
});
