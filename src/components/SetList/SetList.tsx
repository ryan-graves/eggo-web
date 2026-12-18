'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { SetCard } from '@/components/SetCard';
import { FilterSheet } from '@/components/FilterSheet';
import { FilterTags } from '@/components/FilterTags';
import { PickerMenu, type PickerMenuOption } from '@/components/PickerMenu';
import { ALL_SETS_QUERY_KEY } from '@/hooks/useNavigation';
import { getDateSortString } from '@/lib/date';
import { storeGridRows } from '@/lib/gridRowMemory';
import { formatUsd, getSetValue } from '@/lib/pricing';
import { ANALYTICS_EXCLUDE_CLASS } from '@/lib/analytics';
import type { LegoSet, PublicViewSettings } from '@/types';
import {
  DEFAULT_FILTERS,
  FILTER_PARAMS,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  parseFilters,
  serializeFilters,
  type SetListFilters,
  type SortField,
} from './setListFilters';
import styles from './SetList.module.css';

interface SetListProps {
  sets: LegoSet[];
  availableOwners: string[];
  /** For public share links — prefix for set detail URLs */
  linkPrefix?: string;
  /** Public view settings — controls which fields are visible */
  viewSettings?: PublicViewSettings;
  /** Empty state message when collection has no sets at all */
  emptyMessage?: string;
  /** Mirror filters and sort into the URL (the /all route only). */
  syncFiltersToUrl?: boolean;
  /**
   * Filters and sort to start from, in the /all query format (e.g. a home
   * section's "View All" query on the public share page, which has no /all
   * URL). Read once on mount; with syncFiltersToUrl the URL decides instead.
   */
  initialQuery?: string;
  /** Show the value of the listed sets in the stats line. Members only, never on public share pages. */
  showValue?: boolean;
}

/**
 * The URL wins when it carries any filter (a "View All" deep link from home,
 * a shared link, a refresh). A bare /all falls back to the query from the
 * last visit in this tab, so leaving and coming back keeps the same view.
 */
function readInitialFilters(
  searchParams: URLSearchParams,
  availableOwners: string[],
  availableThemes: string[]
): SetListFilters {
  const hasUrlFilters = Object.values(FILTER_PARAMS).some((param) => searchParams.has(param));
  if (hasUrlFilters || typeof window === 'undefined') {
    return parseFilters(searchParams, availableOwners, availableThemes);
  }
  let remembered: string | null = null;
  try {
    remembered = sessionStorage.getItem(ALL_SETS_QUERY_KEY);
  } catch {
    // Storage can be unavailable (private browsing, blocked by policy); the
    // URL alone still works.
  }
  return remembered
    ? parseFilters(new URLSearchParams(remembered), availableOwners, availableThemes)
    : DEFAULT_FILTERS;
}

function collectThemes(sets: LegoSet[]): string[] {
  const themeSet = new Set<string>();
  sets.forEach((set) => {
    if (set.theme) themeSet.add(set.theme);
  });
  return Array.from(themeSet).sort();
}

export function SetList({
  sets,
  availableOwners,
  linkPrefix,
  viewSettings,
  emptyMessage = 'No sets in your collection yet. Add your first set!',
  syncFiltersToUrl = false,
  initialQuery,
  showValue = false,
}: SetListProps): React.JSX.Element {
  // Filters and sort live in the URL — only when syncFiltersToUrl is set (the
  // /all route), never on public share pages.
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const themes = useMemo(() => collectThemes(sets), [sets]);
  const [filters, setFilters] = useState<SetListFilters>(() => {
    if (syncFiltersToUrl) {
      return readInitialFilters(new URLSearchParams(searchParams), availableOwners, themes);
    }
    return initialQuery
      ? parseFilters(new URLSearchParams(initialQuery), availableOwners, themes)
      : DEFAULT_FILTERS;
  });
  const {
    status: statusFilter,
    owner: ownerFilter,
    theme: themeFilter,
    query: searchQuery,
    sortField,
    sortDirection,
  } = filters;
  const setFilter = useCallback(
    <K extends keyof SetListFilters>(key: K, value: SetListFilters[K]): void => {
      setFilters((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
    },
    []
  );
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);

  // Mirror the filters back into the URL so back navigation, refresh, and
  // sharing reflect the current view, and remember them for the next bare
  // visit to /all. The History API integrates with the Next router (it updates
  // useSearchParams) without a navigation on every search keystroke, and
  // replaceState keeps it out of the history stack. The comparison goes
  // through URLSearchParams so a deep link's %20 and our + don't differ.
  useEffect(() => {
    if (!syncFiltersToUrl) return;
    const query = serializeFilters(filters);
    const currentQuery = new URLSearchParams(window.location.search).toString();
    if (window.location.pathname !== pathname || currentQuery !== query) {
      window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
    }
    try {
      sessionStorage.setItem(ALL_SETS_QUERY_KEY, query);
    } catch {
      // Storage unavailable: the URL still carries the view.
    }
  }, [syncFiltersToUrl, filters, pathname]);

  // When the page is left or put away (a reload, a tab sent to the
  // background and later discarded), remember where the rows on screen sat,
  // so the skeleton it reopens with stands exactly where the cards will be.
  const gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const remember = (): void => {
      if (gridRef.current) storeGridRows(gridRef.current);
    };
    const rememberWhenHidden = (): void => {
      if (document.visibilityState === 'hidden') remember();
    };
    window.addEventListener('pagehide', remember);
    document.addEventListener('visibilitychange', rememberWhenHidden);
    return () => {
      window.removeEventListener('pagehide', remember);
      document.removeEventListener('visibilitychange', rememberWhenHidden);
    };
  }, []);

  const hideOwner = viewSettings ? !viewSettings.showOwner : false;
  const hideStatus = viewSettings ? !(viewSettings.showStatus ?? true) : false;

  // Filter and sort sets
  const filteredSets = useMemo(() => {
    let result = [...sets];

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (set) =>
          set.name.toLowerCase().includes(query) ||
          set.setNumber.toLowerCase().includes(query) ||
          set.theme?.toLowerCase().includes(query)
      );
    }

    // Apply status filter (only if status is visible)
    if (!hideStatus && statusFilter !== 'all') {
      result = result.filter((set) => set.status === statusFilter);
    }

    // Apply owner filter (only if owner is visible)
    if (!hideOwner && ownerFilter !== 'all') {
      result = result.filter((set) => set.owners.includes(ownerFilter));
    }

    // Apply theme filter (case-insensitive, matching how theme home sections resolve)
    if (themeFilter !== 'all') {
      const theme = themeFilter.toLowerCase();
      result = result.filter((set) => set.theme?.toLowerCase() === theme);
    }

    // Sort
    result.sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'setNumber':
          comparison = a.setNumber.localeCompare(b.setNumber, undefined, { numeric: true });
          break;
        case 'pieceCount':
          // A set with no piece count goes last in either direction, rather
          // than leading "smallest first" as if it had none.
          if (!a.pieceCount !== !b.pieceCount) return a.pieceCount ? -1 : 1;
          comparison = (a.pieceCount || 0) - (b.pieceCount || 0);
          break;
        case 'dateReceived':
          comparison = getDateSortString(a.dateReceived).localeCompare(getDateSortString(b.dateReceived));
          break;
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [sets, searchQuery, statusFilter, ownerFilter, themeFilter, sortField, sortDirection, hideOwner, hideStatus]);

  const ownerOptions = useMemo<PickerMenuOption<string>[]>(
    () => [
      { value: 'all', label: 'All Owners' },
      ...availableOwners.map((owner) => ({ value: owner, label: owner })),
    ],
    [availableOwners]
  );
  const themeOptions = useMemo<PickerMenuOption<string>[]>(
    () => [
      { value: 'all', label: 'All Themes' },
      ...themes.map((theme) => ({ value: theme, label: theme })),
    ],
    [themes]
  );

  const toggleSortDirection = (): void => {
    setFilter('sortDirection', sortDirection === 'asc' ? 'desc' : 'asc');
  };

  const handleSortChange = (field: SortField): void => {
    if (field === sortField) {
      toggleSortDirection();
    } else {
      setFilters((prev) => ({ ...prev, sortField: field, sortDirection: 'desc' }));
    }
  };

  // Build filter tags for active filters
  const filterTags = useMemo(() => {
    const tags = [];

    if (!hideStatus && statusFilter !== 'all') {
      const statusLabel = STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label || statusFilter;
      tags.push({
        key: 'status',
        label: 'Status',
        value: statusLabel,
        onRemove: () => setFilter('status', 'all'),
      });
    }

    if (!hideOwner && ownerFilter !== 'all') {
      tags.push({
        key: 'owner',
        label: 'Owner',
        value: ownerFilter,
        onRemove: () => setFilter('owner', 'all'),
      });
    }

    if (themeFilter !== 'all') {
      tags.push({
        key: 'theme',
        label: 'Theme',
        value: themeFilter,
        onRemove: () => setFilter('theme', 'all'),
      });
    }

    return tags;
  }, [statusFilter, ownerFilter, themeFilter, hideOwner, hideStatus, setFilter]);

  const activeFilterCount = filterTags.length;

  // The stats line reads as the collection total unless the selection is
  // shown against it, so with any filter or search active it says
  // "12 of 142 sets · 3,400 of 58,210 pieces".
  const hasActiveFilters = activeFilterCount > 0 || searchQuery !== '';
  const sumPieces = (list: LegoSet[]): number =>
    list.reduce((sum, s) => sum + (s.pieceCount || 0), 0);
  const totalPieces = useMemo(() => sumPieces(sets), [sets]);
  const filteredPieces = sumPieces(filteredSets);
  const setCountLabel = hasActiveFilters
    ? `${filteredSets.length} of ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}`
    : `${filteredSets.length} ${filteredSets.length === 1 ? 'set' : 'sets'}`;
  const pieceCountLabel = hasActiveFilters
    ? `${filteredPieces.toLocaleString()} of ${totalPieces.toLocaleString()} pieces`
    : `${filteredPieces.toLocaleString()} pieces`;

  // The value follows the same pattern, and is left out when no set in the
  // collection has a price. "Est." because sets with no market value yet
  // count at their original retail price.
  const sumValue = (list: LegoSet[]): number =>
    list.reduce((sum, s) => sum + (getSetValue(s)?.amount ?? 0), 0);
  const hasPrices = useMemo(() => sets.some((s) => getSetValue(s) !== null), [sets]);
  const totalValue = useMemo(() => sumValue(sets), [sets]);
  const filteredValue = sumValue(filteredSets);
  const valueLabel = hasActiveFilters
    ? `${formatUsd(filteredValue, { wholeDollars: true })} of ${formatUsd(totalValue, { wholeDollars: true })} est. market value`
    : `${formatUsd(filteredValue, { wholeDollars: true })} est. market value`;

  return (
    <div className={styles.container}>
      {/* Mobile filter bar */}
      <div className={`${styles.filterBar} ${styles.mobileFilters} glass-host vt-filter-bar`}>
        <div className={styles.search}>
          <input
            type="search"
            placeholder="Search sets..."
            aria-label="Search sets"
            value={searchQuery}
            onChange={(e) => setFilter('query', e.target.value)}
            className={styles.searchInput}
          />
        </div>
        <button
          type="button"
          onClick={() => setIsFilterSheetOpen(true)}
          className={`btn-default ${styles.filterButton}`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
          Filters
          {activeFilterCount > 0 && (
            <span className={styles.filterBadge}>{activeFilterCount}</span>
          )}
        </button>
      </div>

      {/* Filter tags (shown on mobile when filters are active) */}
      <div className={styles.mobileFilterTags}>
        <FilterTags tags={filterTags} />
      </div>

      {/* Desktop filter bar */}
      <div className={`${styles.filterBar} ${styles.desktopFilters} glass-host vt-filter-bar`}>
        <div className={styles.search}>
          <input
            type="search"
            placeholder="Search sets..."
            aria-label="Search sets"
            value={searchQuery}
            onChange={(e) => setFilter('query', e.target.value)}
            className={styles.searchInput}
          />
        </div>

        {!hideStatus && (
          <PickerMenu
            label="Status"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(status) => setFilter('status', status)}
            active={statusFilter !== 'all'}
          />
        )}

        {!hideOwner && (
          <PickerMenu
            label="Owner"
            options={ownerOptions}
            value={ownerFilter}
            onChange={(owner) => setFilter('owner', owner)}
            active={ownerFilter !== 'all'}
          />
        )}

        <PickerMenu
          label="Theme"
          options={themeOptions}
          value={themeFilter}
          onChange={(theme) => setFilter('theme', theme)}
          active={themeFilter !== 'all'}
        />

        <div className={styles.sortGroup}>
          <PickerMenu
            label="Sort"
            prefix="Sort"
            options={SORT_OPTIONS}
            value={sortField}
            onChange={handleSortChange}
            align="end"
          />
          <button
            type="button"
            onClick={toggleSortDirection}
            className={styles.sortButton}
            aria-label={`Sort ${sortDirection === 'asc' ? 'descending' : 'ascending'}`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={sortDirection === 'asc' ? styles.sortIconAsc : undefined}
            >
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      <div className={styles.stats}>
        <span>{setCountLabel}</span>
        {filteredSets.length > 0 && <span className={styles.totalPieces}>{pieceCountLabel}</span>}
        {filteredSets.length > 0 && showValue && hasPrices && (
          <span
            className={`${styles.totalValue} ${ANALYTICS_EXCLUDE_CLASS}`}
            title="BrickLink market value (new if sealed, used if opened), or original retail price for sets with no market value yet"
          >
            {valueLabel}
          </span>
        )}
      </div>

      {filteredSets.length === 0 ? (
        <div className={styles.empty}>
          {sets.length === 0 ? (
            <p>{emptyMessage}</p>
          ) : (
            <p>No sets match your filters.</p>
          )}
        </div>
      ) : (
        <div ref={gridRef} className={styles.grid}>
          {filteredSets.map((set) => (
            <SetCard key={set.id} set={set} linkPrefix={linkPrefix} hideOwner={hideOwner} hideStatus={hideStatus} />
          ))}
        </div>
      )}

      {/* Filter sheet for mobile */}
      <FilterSheet
        isOpen={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        statusFilter={statusFilter}
        onStatusChange={(status) => setFilter('status', status)}
        ownerFilter={ownerFilter}
        onOwnerChange={(owner) => setFilter('owner', owner)}
        themeFilter={themeFilter}
        onThemeChange={(theme) => setFilter('theme', theme)}
        sortField={sortField}
        onSortFieldChange={(field) => setFilter('sortField', field as SortField)}
        sortDirection={sortDirection}
        onSortDirectionChange={(direction) => setFilter('sortDirection', direction)}
        availableOwners={hideOwner ? [] : availableOwners}
        availableThemes={themes}
        statusOptions={STATUS_OPTIONS}
        sortOptions={SORT_OPTIONS}
        hideStatus={hideStatus}
      />
    </div>
  );
}
