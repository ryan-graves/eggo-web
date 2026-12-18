import { getSupabaseClient } from './client';
import { getSetDataProvider } from '@/lib/providers';
import { removeImageBackground } from '@/lib/image';
import type {
  CreateLegoSetInput,
  DataSource,
  LegoSet,
  SetStatus,
  UpdateLegoSetInput,
} from '@/types';

const TABLE = 'sets';

interface SetRow {
  id: string;
  collection_id: string;
  set_number: string;
  name: string;
  piece_count: number | null;
  year: number | null;
  theme: string | null;
  subtheme: string | null;
  image_url: string | null;
  custom_image_url: string | null;
  status: SetStatus;
  has_been_assembled: boolean;
  occasion: string | null;
  date_received: string | null;
  owners: string[];
  notes: string | null;
  // Postgres numeric: PostgREST sends a JSON number, but accept a string too.
  retail_price_usd: number | string | null;
  market_value_new_usd: number | string | null;
  market_value_used_usd: number | string | null;
  market_values_updated_at: string | null;
  data_source: DataSource;
  data_source_id: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

function priceFromDb(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined;
  const price = Number(value);
  return Number.isFinite(price) ? price : undefined;
}

function fromDb(row: SetRow): LegoSet {
  return {
    id: row.id,
    collectionId: row.collection_id,
    setNumber: row.set_number,
    name: row.name,
    pieceCount: row.piece_count,
    year: row.year,
    theme: row.theme,
    subtheme: row.subtheme,
    imageUrl: row.image_url,
    customImageUrl: row.custom_image_url ?? undefined,
    status: row.status,
    hasBeenAssembled: row.has_been_assembled,
    occasion: row.occasion ?? undefined,
    dateReceived: row.date_received,
    owners: row.owners ?? [],
    notes: row.notes ?? undefined,
    retailPrice: priceFromDb(row.retail_price_usd),
    marketValueNew: priceFromDb(row.market_value_new_usd),
    marketValueUsed: priceFromDb(row.market_value_used_usd),
    marketValuesUpdatedAt: row.market_values_updated_at ?? undefined,
    dataSource: row.data_source,
    dataSourceId: row.data_source_id ?? undefined,
    lastSyncedAt: row.last_synced_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } as LegoSet;
}

/**
 * camelCase LegoSet (or partial input) → snake_case Postgres columns.
 * Returns only fields present in the input — Postgres ignores unspecified
 * columns on UPDATE and uses defaults on INSERT.
 */
function toDb(input: Partial<LegoSet>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.collectionId !== undefined) out.collection_id = input.collectionId;
  if (input.setNumber !== undefined) out.set_number = input.setNumber;
  if (input.name !== undefined) out.name = input.name;
  if (input.pieceCount !== undefined) out.piece_count = input.pieceCount;
  if (input.year !== undefined) out.year = input.year;
  if (input.theme !== undefined) out.theme = input.theme;
  if (input.subtheme !== undefined) out.subtheme = input.subtheme;
  if (input.imageUrl !== undefined) out.image_url = input.imageUrl;
  if (input.customImageUrl !== undefined) out.custom_image_url = input.customImageUrl;
  if (input.status !== undefined) out.status = input.status;
  if (input.hasBeenAssembled !== undefined) out.has_been_assembled = input.hasBeenAssembled;
  if (input.occasion !== undefined) out.occasion = input.occasion;
  if (input.dateReceived !== undefined) out.date_received = input.dateReceived;
  if (input.owners !== undefined) out.owners = input.owners;
  if (input.notes !== undefined) out.notes = input.notes;
  if (input.retailPrice !== undefined) out.retail_price_usd = input.retailPrice;
  if (input.marketValueNew !== undefined) out.market_value_new_usd = input.marketValueNew;
  if (input.marketValueUsed !== undefined) out.market_value_used_usd = input.marketValueUsed;
  if (input.marketValuesUpdatedAt !== undefined) {
    out.market_values_updated_at = input.marketValuesUpdatedAt;
  }
  if (input.dataSource !== undefined) out.data_source = input.dataSource;
  if (input.dataSourceId !== undefined) out.data_source_id = input.dataSourceId;
  if (input.lastSyncedAt !== undefined) out.last_synced_at = input.lastSyncedAt;
  return out;
}

/**
 * RLS-bound membership probe. Returns true if the JWT-authenticated
 * user is a member of the given collection. Non-spoofable: RLS on
 * `collection_members` uses `auth.uid()`, so the result reflects who
 * the supabase-js client's JWT says they are, not anything passed in
 * from the client.
 *
 * Shared by `getSetsForCollection` and `findSetsByNumber` — security-
 * relevant gating, kept as one implementation so the two call sites
 * can't silently drift. See issue #58 / PR #59.
 */
async function isCurrentUserCollectionMember(collectionId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('collection_members')
    .select('id')
    .eq('collection_id', collectionId)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data != null;
}

/**
 * A change this browser just wrote. Every write below reports one, so a live
 * `subscribeToSetsForCollection` list shows the user's own change at once
 * instead of waiting for realtime to echo it: the echo for an insert or
 * update lands a round trip after the page has gone back to the list, and
 * there is none for a delete (see the subscription).
 */
type LocalSetChange = { type: 'saved'; set: LegoSet } | { type: 'deleted'; setId: string };

const localChangeListeners = new Set<(change: LocalSetChange) => void>();

function reportLocalChange(change: LocalSetChange): void {
  for (const listener of localChangeListeners) listener(change);
}

/**
 * `sets` (one collection's list, newest first) with a local change applied.
 * Returns the same array when the change doesn't touch this list.
 */
function withLocalChange(sets: LegoSet[], change: LocalSetChange, collectionId: string): LegoSet[] {
  const id = change.type === 'deleted' ? change.setId : change.set.id;
  const isListed = sets.some((s) => s.id === id);
  // Deleted, or saved into another collection (a move).
  if (change.type === 'deleted' || change.set.collectionId !== collectionId) {
    return isListed ? sets.filter((s) => s.id !== id) : sets;
  }
  const saved = change.set;
  return isListed ? sets.map((s) => (s.id === id ? saved : s)) : [saved, ...sets];
}

export async function createSet(data: CreateLegoSetInput): Promise<string> {
  const supabase = getSupabaseClient();
  const { data: row, error } = await supabase
    .from(TABLE)
    .insert(toDb(data as Partial<LegoSet>))
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  const set = fromDb(row as SetRow);
  reportLocalChange({ type: 'saved', set });
  return set.id;
}

export async function getSet(setId: string): Promise<LegoSet | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('id', setId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? fromDb(data as SetRow) : null;
}

/**
 * Fetch all sets in a collection. When `userId` is provided, gates the
 * read on membership via an RLS-bound probe of `collection_members`
 * and returns `[]` if the JWT user isn't a member — defense in depth
 * for issue #58. Without `userId`, falls back to RLS-only behavior
 * (used by /share/{token} viewers, which are intentional non-member
 * readers of public collections).
 *
 * The `userId` parameter is only a signal "perform the gate"; the
 * actual membership check derives from `auth.uid()` via RLS on
 * `collection_members`, so it can't be spoofed by passing a known
 * member's uid (which the earlier RPC-based check allowed).
 */
export async function getSetsForCollection(
  collectionId: string,
  userId?: string,
): Promise<LegoSet[]> {
  if (userId && !(await isCurrentUserCollectionMember(collectionId))) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('collection_id', collectionId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => fromDb(r as SetRow));
}

/**
 * Live list of the sets in a single collection. Realtime covers changes made
 * elsewhere (another device, another member): any row-level event refetches
 * the list rather than applying a delta, which is fine at our scale and avoids
 * reconciling postgres_changes payloads against an in-memory list. Changes
 * made in this browser (`createSet`, `updateSet`, `deleteSet`,
 * `refreshSetMetadata`) don't wait for that: they are applied to the list as
 * soon as the write succeeds, then confirmed by a refetch.
 *
 * `userId` is the membership gate: refetches go through
 * `getSetsForCollection(collectionId, userId)`, so a non-member who
 * somehow got this collection id (stale localStorage, leaked URL) gets
 * an empty list rather than the public-RLS read of the collection's
 * sets. See issue #58.
 *
 * Supabase evaluates the `collection_id=eq.X` filter against the NEW row,
 * so this channel does not fire when a set is moved OUT of the collection
 * (only the destination's channel does). The app compensates by switching
 * the active collection to the destination after a move; coming back to
 * the source re-subscribes, and the initial refetch picks up the removal.
 * (A move made in this browser is a local change, so it leaves the source
 * list at once.)
 *
 * A DELETE never matches that filter either: Supabase can't filter delete
 * events, and the old record it reports holds only the primary key. So
 * deletions are heard through a second listener with no row filter, which
 * refetches when the deleted id is one of this list's. That listener is sent
 * the id of every set deleted in any collection, and nothing else about it.
 */
export function subscribeToSetsForCollection(
  collectionId: string,
  userId: string,
  callback: (sets: LegoSet[]) => void,
  onError?: (error: Error) => void
): () => void {
  const supabase = getSupabaseClient();
  // Suppress callbacks from a refetch that's still in flight after unsubscribe,
  // so a stale failure can't surface against a since-switched collection.
  let cancelled = false;
  // The list as last delivered; null until the first fetch lands.
  let current: LegoSet[] | null = null;
  // Counts local changes, so a fetch can tell that one landed while it was in
  // flight. Its snapshot may predate that change, and delivering it would
  // bring a just-deleted set back with no realtime event to remove it again.
  let localChanges = 0;
  // One fetch at a time, so an older snapshot can't land after a newer one;
  // requests made meanwhile collapse into a single follow-up.
  let isFetching = false;
  let refetchQueued = false;

  const refetch = async (): Promise<void> => {
    if (isFetching) {
      refetchQueued = true;
      return;
    }
    isFetching = true;
    do {
      refetchQueued = false;
      const localChangesAtStart = localChanges;
      try {
        const sets = await getSetsForCollection(collectionId, userId);
        if (cancelled) return;
        // Every local change queues a follow-up, so a skipped snapshot is
        // always replaced by one taken after the change.
        if (localChanges === localChangesAtStart) {
          current = sets;
          callback(sets);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('[subscribeToSetsForCollection] refetch error:', err);
        onError?.(err as Error);
      }
    } while (refetchQueued);
    isFetching = false;
  };

  const onLocalChange = (change: LocalSetChange): void => {
    if (current) {
      const next = withLocalChange(current, change, collectionId);
      if (next === current) return;
      current = next;
      callback(next);
    }
    localChanges++;
    void refetch();
  };
  localChangeListeners.add(onLocalChange);

  void refetch();

  const channel = supabase
    .channel(`sets:${collectionId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sets',
        filter: `collection_id=eq.${collectionId}`,
      },
      () => {
        void refetch();
      }
    )
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'sets' }, (payload) => {
      const deletedId = (payload.old as { id?: string }).id;
      if (!current || current.some((s) => s.id === deletedId)) void refetch();
    })
    .subscribe();

  return () => {
    cancelled = true;
    localChangeListeners.delete(onLocalChange);
    void supabase.removeChannel(channel);
  };
}

/**
 * Updates the given columns. Throws when no row comes back: the set was
 * deleted, or the caller isn't a member of its collection, in which case RLS
 * hides the row and PostgREST updates nothing without reporting an error.
 * Moving a set (`collectionId`) also requires membership of the destination;
 * RLS's WITH CHECK rejects that with a Postgres error, which throws too.
 */
export async function updateSet(setId: string, data: UpdateLegoSetInput): Promise<void> {
  const columns = toDb(data as Partial<LegoSet>);
  // PostgREST treats an empty PATCH as a no-op that matches no rows, which
  // would read as "not found" below.
  if (Object.keys(columns).length === 0) return;

  const supabase = getSupabaseClient();
  const { data: updated, error } = await supabase
    .from(TABLE)
    .update(columns)
    .eq('id', setId)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!updated) throw new Error('Set not found or you no longer have access to it');
  reportLocalChange({ type: 'saved', set: fromDb(updated as SetRow) });
}

export async function deleteSet(setId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from(TABLE).delete().eq('id', setId);
  if (error) throw new Error(error.message);
  reportLocalChange({ type: 'deleted', setId });
}

export async function getSetsByOwner(
  collectionId: string,
  owner: string
): Promise<LegoSet[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('collection_id', collectionId)
    .contains('owners', [owner])
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => fromDb(r as SetRow));
}

export async function getSetsByStatus(
  collectionId: string,
  status: SetStatus
): Promise<LegoSet[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('collection_id', collectionId)
    .eq('status', status)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => fromDb(r as SetRow));
}

export async function getSetsByTheme(
  collectionId: string,
  theme: string
): Promise<LegoSet[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('collection_id', collectionId)
    .eq('theme', theme)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => fromDb(r as SetRow));
}

export async function findSetByNumber(
  collectionId: string,
  setNumber: string
): Promise<LegoSet | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('collection_id', collectionId)
    .eq('set_number', setNumber)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? fromDb(data as SetRow) : null;
}

/**
 * Find existing sets with a given set number in a collection. Used by
 * the add-set flow for duplicate detection. Same membership gate as
 * `getSetsForCollection` — non-members get an empty result.
 */
export async function findSetsByNumber(
  collectionId: string,
  setNumber: string,
  userId?: string,
): Promise<LegoSet[]> {
  if (userId && !(await isCurrentUserCollectionMember(collectionId))) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('collection_id', collectionId)
    .eq('set_number', setNumber)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => fromDb(r as SetRow));
}

export interface RefreshSetResult {
  set: LegoSet | null;
  backgroundRemovalError: string | null;
}

/**
 * Refresh a set's metadata from the external data provider. Re-fetches
 * name/pieceCount/year/theme/subtheme/image and optionally re-runs
 * background removal.
 */
export async function refreshSetMetadata(setId: string): Promise<RefreshSetResult> {
  const set = await getSet(setId);
  if (!set) return { set: null, backgroundRemovalError: null };

  const provider = getSetDataProvider();
  const lookupResult = await provider.lookupSet(set.setNumber);
  if (!lookupResult) {
    throw new Error(`Set ${set.setNumber} not found in ${provider.name}`);
  }

  let processedImageUrl: string | null = null;
  let backgroundRemovalError: string | null = null;
  if (lookupResult.imageUrl) {
    const bgResult = await removeImageBackground(lookupResult.imageUrl, setId);
    processedImageUrl = bgResult.processedImageUrl;
    backgroundRemovalError = bgResult.error;
  }

  const updates: Partial<LegoSet> = {
    name: lookupResult.name,
    pieceCount: lookupResult.pieceCount,
    year: lookupResult.year,
    theme: lookupResult.theme,
    subtheme: lookupResult.subtheme,
    imageUrl: lookupResult.imageUrl,
    dataSource: provider.name as DataSource,
    dataSourceId: lookupResult.sourceId,
  };
  if (processedImageUrl) updates.customImageUrl = processedImageUrl;

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from(TABLE)
    .update({ ...toDb(updates), last_synced_at: new Date().toISOString() })
    .eq('id', setId);
  if (error) throw new Error(error.message);

  const updatedSet = await getSet(setId);
  if (updatedSet) reportLocalChange({ type: 'saved', set: updatedSet });
  return { set: updatedSet, backgroundRemovalError };
}
