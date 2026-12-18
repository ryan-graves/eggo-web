/**
 * Regression tests for the membership-gated set reads added for issue
 * #58. The gate is now an RLS-bound probe of `collection_members`
 * (not the prior `is_collection_member` RPC, which was spoofable by
 * passing a known member's uid — see PR #59 Copilot review). These
 * tests pin the structural guarantee that a future refactor can't
 * silently drop the membership probe or revert to a spoofable RPC.
 */

import { getSupabaseClient } from './client';
import {
  createSet,
  deleteSet,
  findSetsByNumber,
  getSetsForCollection,
  subscribeToSetsForCollection,
  updateSet,
} from './sets';
import type { CreateLegoSetInput, LegoSet } from '@/types';

interface ChangeListener {
  filter: { event: string; filter?: string };
  listener: (payload: unknown) => void;
}

function makeChainMock() {
  const calls: { method: string; args: unknown[] }[] = [];
  // The membership probe and `updateSet`'s row check both terminate with
  // `.maybeSingle()`; the set fetch terminates with `.order()`. Each leg
  // of the chain gets its own resolved value so we can simulate
  // "non-member" or "no row updated" without affecting the unrelated
  // set-fetch resolution.
  let maybeSingleResolved: unknown = { data: { id: 'membership-row' }, error: null };
  let setsResolved: unknown = { data: [], error: null };
  // `createSet` terminates with `.single()`.
  let singleResolved: unknown = { data: { id: 'new-set' }, error: null };

  const proxy: Record<string, unknown> = {};
  const handler = (method: string) => (...args: unknown[]) => {
    calls.push({ method, args });
    if (method === 'maybeSingle') return Promise.resolve(maybeSingleResolved);
    if (method === 'single') return Promise.resolve(singleResolved);
    // Passing a promise here leaves that fetch pending until the test settles it.
    if (method === 'order') return Promise.resolve(setsResolved);
    return proxy;
  };
  // `rpc` is listed even though no production path calls it — the
  // negative assertion in `getSetsForCollection`'s test (no `.rpc`
  // calls) would otherwise fail with a confusing TypeError if rpc
  // were reintroduced. With it in the proxy, the call is recorded
  // and `expect(...).toBeUndefined()` fires with a clear message.
  for (const m of [
    'from',
    'select',
    'eq',
    'limit',
    'maybeSingle',
    'single',
    'order',
    'rpc',
    'insert',
    'update',
    'delete',
  ]) {
    proxy[m] = handler(m);
  }

  // Realtime: one channel that records the `postgres_changes` listeners so a
  // test can deliver an event to them.
  const changeListeners: ChangeListener[] = [];
  const channel = {
    on: (_type: string, filter: ChangeListener['filter'], listener: ChangeListener['listener']) => {
      changeListeners.push({ filter, listener });
      return channel;
    },
    subscribe: () => channel,
  };
  proxy.channel = () => channel;
  proxy.removeChannel = () => Promise.resolve('ok');

  return {
    proxy,
    calls,
    changeListeners,
    __resolveSingle(value: unknown) {
      singleResolved = value;
    },
    __resolveMaybeSingle(value: unknown) {
      maybeSingleResolved = value;
    },
    __resolveSets(value: unknown) {
      setsResolved = value;
    },
  };
}

// Self-contained factory — captures nothing from outer scope, so the
// hoisting order of jest.mock vs the `mock` const declaration below
// can't trigger a TDZ on `mock` if a future refactor of ./sets calls
// getSupabaseClient at module-init time. The proxy gets wired up via
// mockReturnValue in beforeEach.
jest.mock('./client', () => ({
  getSupabaseClient: jest.fn(),
}));

const mock = makeChainMock();

beforeEach(() => {
  mock.calls.length = 0;
  mock.changeListeners.length = 0;
  mock.__resolveMaybeSingle({ data: { id: 'membership-row' }, error: null });
  mock.__resolveSingle({ data: { id: 'new-set' }, error: null });
  mock.__resolveSets({ data: [], error: null });
  (getSupabaseClient as jest.Mock).mockReturnValue(mock.proxy);
});

describe('getSetsForCollection', () => {
  it('probes collection_members (RLS-bound) before the set fetch when userId is provided', async () => {
    await getSetsForCollection('coll-1', 'user-abc');

    const fromCalls = mock.calls.filter((c) => c.method === 'from');
    expect(fromCalls.map((c) => c.args[0])).toEqual(['collection_members', 'sets']);

    // The membership probe is by collection_id only — the gate
    // derives from the JWT via RLS, NOT from the caller-supplied
    // userId. If a future refactor adds `.eq('user_id', userId)`, it
    // reintroduces the spoofing surface the RPC had.
    const eqCalls = mock.calls.filter((c) => c.method === 'eq');
    expect(eqCalls).toEqual([
      { method: 'eq', args: ['collection_id', 'coll-1'] }, // membership probe
      { method: 'eq', args: ['collection_id', 'coll-1'] }, // set fetch
    ]);

    // Explicitly verify nobody slipped the spoofable RPC back in.
    expect(mock.calls.find((c) => c.method === 'rpc')).toBeUndefined();
  });

  it('returns [] and skips the set fetch when the membership probe returns null (non-member)', async () => {
    mock.__resolveMaybeSingle({ data: null, error: null });

    const result = await getSetsForCollection('coll-1', 'user-abc');

    expect(result).toEqual([]);
    const fromCalls = mock.calls.filter((c) => c.method === 'from');
    expect(fromCalls.map((c) => c.args[0])).toEqual(['collection_members']);
  });

  it('skips the membership probe when userId is omitted (share-flow path)', async () => {
    await getSetsForCollection('coll-1');

    const fromCalls = mock.calls.filter((c) => c.method === 'from');
    expect(fromCalls.map((c) => c.args[0])).toEqual(['sets']);
  });
});

describe('findSetsByNumber', () => {
  it('runs the same RLS-bound short-circuit when userId is provided', async () => {
    mock.__resolveMaybeSingle({ data: null, error: null });

    const result = await findSetsByNumber('coll-1', '75192', 'user-abc');

    expect(result).toEqual([]);
    const fromCalls = mock.calls.filter((c) => c.method === 'from');
    expect(fromCalls.map((c) => c.args[0])).toEqual(['collection_members']);
  });
});

describe('updateSet', () => {
  it('writes collection_id alongside other columns and confirms a row came back', async () => {
    mock.__resolveMaybeSingle({ data: { id: 'set-1' }, error: null });

    await updateSet('set-1', { collectionId: 'coll-2', owners: ['Alyssa'] });

    expect(mock.calls.find((c) => c.method === 'update')).toEqual({
      method: 'update',
      args: [{ collection_id: 'coll-2', owners: ['Alyssa'] }],
    });
    expect(mock.calls.find((c) => c.method === 'eq')).toEqual({
      method: 'eq',
      args: ['id', 'set-1'],
    });
    // The row check is what turns an RLS-hidden row into a visible failure.
    expect(mock.calls.map((c) => c.method)).toEqual(
      expect.arrayContaining(['select', 'maybeSingle'])
    );
  });

  it('throws when the update matched no row (deleted, or RLS hid it)', async () => {
    mock.__resolveMaybeSingle({ data: null, error: null });

    await expect(updateSet('set-1', { name: 'Renamed' })).rejects.toThrow(
      /no longer have access/
    );
  });

  it('surfaces a Postgres error (e.g. WITH CHECK on the destination collection)', async () => {
    mock.__resolveMaybeSingle({
      data: null,
      error: { message: 'new row violates row-level security policy for table "sets"' },
    });

    await expect(updateSet('set-1', { collectionId: 'coll-not-mine' })).rejects.toThrow(
      /row-level security/
    );
  });

  it('skips the request entirely for an empty update', async () => {
    await updateSet('set-1', {});

    expect(mock.calls).toEqual([]);
  });
});

describe('subscribeToSetsForCollection', () => {
  const NEVER = new Promise<never>(() => {});
  const subscriptions: (() => void)[] = [];

  afterEach(() => {
    for (const unsubscribe of subscriptions.splice(0)) unsubscribe();
  });

  function row(id: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      id,
      collection_id: 'coll-1',
      set_number: '10001-1',
      name: `Set ${id}`,
      status: 'unopened',
      owners: [],
      ...overrides,
    };
  }

  const flushPromises = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  /** Subscribes to coll-1 and waits for the first list, which holds `rows`. */
  async function subscribe(rows: Record<string, unknown>[]): Promise<{
    onSets: jest.Mock<void, [LegoSet[]]>;
    unsubscribe: () => void;
  }> {
    mock.__resolveSets({ data: rows, error: null });
    const onSets = jest.fn<void, [LegoSet[]]>();
    const unsubscribe = subscribeToSetsForCollection('coll-1', 'user-abc', onSets);
    subscriptions.push(unsubscribe);
    await flushPromises();
    expect(lastIds(onSets)).toEqual(rows.map((r) => r.id));
    return { onSets, unsubscribe };
  }

  function lastIds(onSets: jest.Mock<void, [LegoSet[]]>): string[] {
    return (onSets.mock.lastCall?.[0] ?? []).map((set) => set.id);
  }

  function listFetchCount(): number {
    return mock.calls.filter((c) => c.method === 'order').length;
  }

  const newSet = { collectionId: 'coll-1', name: 'Set c' } as CreateLegoSetInput;

  // Realtime can't be what updates the list after the user's own change: a
  // DELETE never matches the channel's `collection_id` filter, and an INSERT
  // arrives a round trip after the page has already gone back to the list.
  // So wherever a test sets `NEVER`, the server doesn't answer again at all.
  it('drops a deleted set from the list without waiting for the server', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);
    mock.__resolveSets(NEVER);

    await deleteSet('a');

    expect(lastIds(onSets)).toEqual(['b']);
  });

  it('puts a created set at the front of the list without waiting for the server', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);
    mock.__resolveSets(NEVER);
    mock.__resolveSingle({ data: row('c'), error: null });

    await expect(createSet(newSet)).resolves.toBe('c');

    expect(lastIds(onSets)).toEqual(['c', 'a', 'b']);
  });

  it('swaps in an updated set where it was', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);
    mock.__resolveSets(NEVER);
    mock.__resolveMaybeSingle({ data: row('b', { name: 'Renamed' }), error: null });

    await updateSet('b', { name: 'Renamed' });

    expect(lastIds(onSets)).toEqual(['a', 'b']);
    expect(onSets.mock.lastCall?.[0][1].name).toBe('Renamed');
  });

  it('drops a set that was moved to another collection', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);
    mock.__resolveSets(NEVER);
    mock.__resolveMaybeSingle({ data: row('a', { collection_id: 'coll-2' }), error: null });

    await updateSet('a', { collectionId: 'coll-2' });

    expect(lastIds(onSets)).toEqual(['b']);
  });

  it("leaves the list alone for a change to another collection's set", async () => {
    const { onSets } = await subscribe([row('a')]);
    mock.__resolveSingle({ data: row('z', { collection_id: 'coll-2' }), error: null });
    const fetchesBefore = listFetchCount();

    await createSet({ ...newSet, collectionId: 'coll-2' });
    await deleteSet('not-in-this-list');
    await flushPromises();

    expect(onSets).toHaveBeenCalledTimes(1);
    expect(listFetchCount()).toBe(fetchesBefore);
  });

  it('confirms a local change against the server afterwards', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);
    // The server's list after the delete also holds a set added elsewhere.
    mock.__resolveSets({ data: [row('x'), row('b')], error: null });

    await deleteSet('a');
    await flushPromises();

    expect(lastIds(onSets)).toEqual(['x', 'b']);
  });

  it('does not let a fetch that started before a delete bring the set back', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);

    // A realtime event starts a fetch, and the server reads the list while
    // the set is still there.
    let settleStaleFetch: (value: unknown) => void = () => {};
    mock.__resolveSets(new Promise((resolve) => (settleStaleFetch = resolve)));
    mock.changeListeners[0].listener({ eventType: 'UPDATE' });
    await flushPromises();

    mock.__resolveSets({ data: [row('b')], error: null });
    await deleteSet('a');
    expect(lastIds(onSets)).toEqual(['b']);

    settleStaleFetch({ data: [row('a'), row('b')], error: null });
    await flushPromises();

    expect(lastIds(onSets)).toEqual(['b']);
    const listsAfterDelete = onSets.mock.calls.slice(1).map(([sets]) => sets.map((s) => s.id));
    expect(listsAfterDelete.every((ids) => !ids.includes('a'))).toBe(true);
  });

  it('applies a change made while the first list is still loading once it lands', async () => {
    let settleFirstFetch: (value: unknown) => void = () => {};
    mock.__resolveSets(new Promise((resolve) => (settleFirstFetch = resolve)));
    const onSets = jest.fn<void, [LegoSet[]]>();
    subscriptions.push(subscribeToSetsForCollection('coll-1', 'user-abc', onSets));
    await flushPromises();

    mock.__resolveSets({ data: [row('b')], error: null });
    await deleteSet('a');
    settleFirstFetch({ data: [row('a'), row('b')], error: null });
    await flushPromises();

    expect(onSets.mock.calls.map(([sets]) => sets.map((s) => s.id))).toEqual([['b']]);
  });

  it('refetches when realtime reports the deletion of a set in the list', async () => {
    const { onSets } = await subscribe([row('a'), row('b')]);
    // DELETE events can't be filtered by collection, so they come through a
    // listener of their own with no row filter.
    const deletions = mock.changeListeners.find((l) => l.filter.event === 'DELETE');
    expect(deletions?.filter.filter).toBeUndefined();
    const fetchesBefore = listFetchCount();

    deletions?.listener({ eventType: 'DELETE', old: { id: 'someone-elses-set' } });
    await flushPromises();
    expect(listFetchCount()).toBe(fetchesBefore);

    mock.__resolveSets({ data: [row('b')], error: null });
    deletions?.listener({ eventType: 'DELETE', old: { id: 'a' } });
    await flushPromises();

    expect(lastIds(onSets)).toEqual(['b']);
  });

  it('stops hearing local changes once unsubscribed', async () => {
    const { onSets, unsubscribe } = await subscribe([row('a'), row('b')]);

    unsubscribe();
    await deleteSet('a');
    await flushPromises();

    expect(onSets).toHaveBeenCalledTimes(1);
  });
});
