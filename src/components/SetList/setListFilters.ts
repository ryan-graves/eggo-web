import type { SetStatus } from '@/types';

/**
 * The All Sets filter and sort model and its query-string form. Kept apart
 * from the component so home sections can build "View All" queries (and tests
 * can check them) without importing the list itself.
 */

export type SortField = 'name' | 'dateReceived' | 'pieceCount' | 'setNumber';
export type SortDirection = 'asc' | 'desc';

export interface SetListFilters {
  status: SetStatus | 'all';
  owner: string;
  theme: string;
  query: string;
  sortField: SortField;
  sortDirection: SortDirection;
}

export const DEFAULT_FILTERS: SetListFilters = {
  status: 'all',
  owner: 'all',
  theme: 'all',
  query: '',
  sortField: 'dateReceived',
  sortDirection: 'desc',
};

/** URL search param for each filter. Defaults are omitted from the URL. */
export const FILTER_PARAMS: Record<keyof SetListFilters, string> = {
  status: 'status',
  owner: 'owner',
  theme: 'theme',
  query: 'q',
  sortField: 'sort',
  sortDirection: 'dir',
};

export const STATUS_OPTIONS: { value: SetStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Status' },
  { value: 'unopened', label: 'Unopened' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'rebuild_in_progress', label: 'Rebuilding' },
  { value: 'assembled', label: 'Assembled' },
  { value: 'disassembled', label: 'Disassembled' },
];

export const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: 'dateReceived', label: 'Date Received' },
  { value: 'name', label: 'Name' },
  { value: 'setNumber', label: 'Set Number' },
  { value: 'pieceCount', label: 'Piece Count' },
];

/**
 * Owner and theme are checked against the current collection: a remembered or
 * shared query from another collection would otherwise leave an empty list
 * behind a desktop select that still reads "All". Theme matches
 * case-insensitively, like the filter itself.
 */
export function parseFilters(
  params: URLSearchParams,
  availableOwners: string[],
  availableThemes: string[]
): SetListFilters {
  const status = params.get(FILTER_PARAMS.status);
  const owner = params.get(FILTER_PARAMS.owner);
  const theme = params.get(FILTER_PARAMS.theme);
  const sortField = params.get(FILTER_PARAMS.sortField);
  const sortDirection = params.get(FILTER_PARAMS.sortDirection);
  return {
    status: STATUS_OPTIONS.some((o) => o.value === status)
      ? (status as SetStatus | 'all')
      : DEFAULT_FILTERS.status,
    owner: owner && availableOwners.includes(owner) ? owner : DEFAULT_FILTERS.owner,
    theme:
      theme && availableThemes.some((t) => t.toLowerCase() === theme.toLowerCase())
        ? theme
        : DEFAULT_FILTERS.theme,
    query: params.get(FILTER_PARAMS.query) ?? DEFAULT_FILTERS.query,
    sortField: SORT_OPTIONS.some((o) => o.value === sortField)
      ? (sortField as SortField)
      : DEFAULT_FILTERS.sortField,
    sortDirection:
      sortDirection === 'asc' || sortDirection === 'desc'
        ? sortDirection
        : DEFAULT_FILTERS.sortDirection,
  };
}

export function serializeFilters(filters: SetListFilters): string {
  const params = new URLSearchParams();
  (Object.keys(FILTER_PARAMS) as (keyof SetListFilters)[]).forEach((key) => {
    if (filters[key] !== DEFAULT_FILTERS[key]) params.set(FILTER_PARAMS[key], filters[key]);
  });
  return params.toString();
}

/**
 * A query that names its sort outright, defaults included. A link has to: a
 * bare /all restores the tab's last query instead of the default order.
 */
export function sortQuery(sortField: SortField, sortDirection: SortDirection): string {
  return new URLSearchParams({
    [FILTER_PARAMS.sortField]: sortField,
    [FILTER_PARAMS.sortDirection]: sortDirection,
  }).toString();
}
