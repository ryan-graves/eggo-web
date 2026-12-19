import {
  DISCOVER_COUNT,
  getAllSmartTypes,
  getSessionShuffleSeed,
  resolveSection,
} from './sectionRegistry';
import {
  DEFAULT_FILTERS,
  FILTER_PARAMS,
  SORT_OPTIONS,
  parseFilters,
  serializeFilters,
  type SetListFilters,
} from '@/components/SetList/setListFilters';
import type { HomeSectionConfig, LegoSet, SmartSectionType } from '@/types';

function makeSet(id: string): LegoSet {
  return {
    id,
    collectionId: 'collection-1',
    setNumber: id,
    name: `Set ${id}`,
    pieceCount: 100,
    year: 2020,
    theme: 'City',
    subtheme: null,
    imageUrl: null,
    status: 'unopened',
    hasBeenAssembled: false,
    dateReceived: null,
    owners: [],
    dataSource: 'brickset',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
  };
}

const pool = Array.from({ length: 40 }, (_, i) => makeSet(`set-${i}`));
const discover = resolveSection({ type: 'discover' })!;
const ids = (sets: LegoSet[]): string[] => sets.map((s) => s.id);

describe('discover section', () => {
  it('returns the same picks for the same seed whatever the input order', () => {
    const first = discover.getSets(pool, 0.42);
    const second = discover.getSets([...pool].reverse(), 0.42);

    expect(first).toHaveLength(DISCOVER_COUNT);
    expect(ids(second)).toEqual(ids(first));
  });

  it('keeps the other picks in place when one set leaves the pool', () => {
    const before = discover.getSets(pool, 0.42);
    const removed = before[5].id;
    // The order is total, so the first set outside the picks is the one that
    // should slide in at the end.
    const picked = new Set(ids(before));
    const next = discover.getSets(
      pool.filter((s) => !picked.has(s.id)),
      0.42
    )[0];

    const after = discover.getSets(
      pool.filter((s) => s.id !== removed),
      0.42
    );

    expect(ids(after)).toEqual(
      ids(before)
        .filter((id) => id !== removed)
        .concat(next.id)
    );
  });

  it('orders differently for a different seed', () => {
    expect(ids(discover.getSets(pool, 0.42))).not.toEqual(ids(discover.getSets(pool, 0.99)));
  });

  it('only picks from unopened and disassembled sets', () => {
    const mixed = [
      { ...makeSet('a'), status: 'assembled' as const },
      { ...makeSet('b'), status: 'disassembled' as const },
      { ...makeSet('c'), status: 'in_progress' as const },
      makeSet('d'),
    ];

    expect(ids(discover.getSets(mixed, 0.42)).sort()).toEqual(['b', 'd']);
  });
});

describe('getSessionShuffleSeed', () => {
  it('returns the same seed for the life of the module', () => {
    const seed = getSessionShuffleSeed();

    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(1);
    expect(getSessionShuffleSeed()).toBe(seed);
  });
});

describe('view all queries', () => {
  const THEMES = ['Star Wars', 'City'];
  const parse = (query: string): SetListFilters =>
    parseFilters(new URLSearchParams(query), [], THEMES);
  const viewAll = (config: HomeSectionConfig): string | undefined =>
    resolveSection(config)!.viewAllFilter;

  const EXPECTED: Partial<Record<SmartSectionType, Partial<SetListFilters>>> = {
    recently_added: { sortField: 'dateReceived', sortDirection: 'desc' },
    largest: { sortField: 'pieceCount', sortDirection: 'desc' },
    smallest: { sortField: 'pieceCount', sortDirection: 'asc' },
    unopened: { status: 'unopened' },
    assembled: { status: 'assembled' },
    disassembled: { status: 'disassembled' },
  };

  it.each(Object.entries(EXPECTED))('%s opens All Sets on its own filter or sort', (type, expected) => {
    const query = viewAll({ type: type as SmartSectionType })!;

    expect(parse(query)).toEqual({ ...DEFAULT_FILTERS, ...expected });
  });

  it('only uses params and values All Sets understands', () => {
    const known = Object.values(FILTER_PARAMS);
    const sortFields: string[] = SORT_OPTIONS.map((option) => option.value);
    const queries = [
      ...getAllSmartTypes().map((type) => viewAll({ type })),
      viewAll({ type: 'theme', themeName: 'Star Wars' }),
    ].filter((query): query is string => query !== undefined);

    expect(queries.length).toBeGreaterThan(0);
    queries.forEach((query) => {
      const params = new URLSearchParams(query);
      expect(query).not.toBe('');
      [...params.keys()].forEach((key) => expect(known).toContain(key));
      const sort = params.get(FILTER_PARAMS.sortField);
      if (sort !== null) expect(sortFields).toContain(sort);
      // Nothing was dropped back to a default: re-serializing the parsed
      // filters loses only what equals a default to begin with.
      const parsed = parse(query);
      const kept = new URLSearchParams(serializeFilters(parsed));
      params.forEach((value, key) => {
        const filterKey = (Object.keys(FILTER_PARAMS) as (keyof SetListFilters)[]).find(
          (k) => FILTER_PARAMS[k] === key
        )!;
        expect(parsed[filterKey]).toBe(value);
        if (value !== DEFAULT_FILTERS[filterKey]) expect(kept.get(key)).toBe(value);
      });
    });
  });

  it('names the default sort outright, so /all does not restore a remembered query instead', () => {
    const params = new URLSearchParams(viewAll({ type: 'recently_added' }));

    expect(params.get(FILTER_PARAMS.sortField)).toBe(DEFAULT_FILTERS.sortField);
    expect(params.get(FILTER_PARAMS.sortDirection)).toBe(DEFAULT_FILTERS.sortDirection);
  });

  it('keeps the status and theme links as they were', () => {
    expect(viewAll({ type: 'unopened' })).toBe('status=unopened');
    expect(viewAll({ type: 'assembled' })).toBe('status=assembled');
    expect(viewAll({ type: 'disassembled' })).toBe('status=disassembled');
    expect(viewAll({ type: 'theme', themeName: 'Star Wars' })).toBe('theme=Star%20Wars');
    expect(parse(viewAll({ type: 'theme', themeName: 'Star Wars' })!).theme).toBe('Star Wars');
  });

  it.each(['in_progress', 'discover', 'newest_year', 'oldest_year'] as const)(
    '%s has no query: All Sets cannot express it',
    (type) => {
      expect(viewAll({ type })).toBeUndefined();
    }
  );

  it('marks only the random picks as a sample', () => {
    const samples = getAllSmartTypes().filter((type) => resolveSection({ type })!.isSample);

    expect(samples).toEqual(['discover']);
    expect(resolveSection({ type: 'theme', themeName: 'City' })!.isSample).toBeUndefined();
  });
});
