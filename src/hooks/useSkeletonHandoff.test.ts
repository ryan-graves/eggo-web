import { act, renderHook } from '@testing-library/react';
import { useSkeletonHandoff } from './useSkeletonHandoff';

/**
 * A stand-in for the browser API that holds each update callback until the
 * test runs it, the way the browser runs it a frame later, after picturing the
 * old page.
 */
function installViewTransitions(): { updates: (() => void)[] } {
  const updates: (() => void)[] = [];
  document.startViewTransition = ((update: () => void) => {
    let finish: () => void = () => {};
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    updates.push(() => {
      update();
      finish();
    });
    return { finished, updateCallbackDone: finished, skipTransition: jest.fn() };
  }) as unknown as typeof document.startViewTransition;
  return { updates };
}

describe('useSkeletonHandoff', () => {
  afterEach(() => {
    delete document.documentElement.dataset.vtNav;
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('follows the loading flag where there is no View Transitions API', () => {
    const { result, rerender } = renderHook(({ isLoading }) => useSkeletonHandoff(isLoading), {
      initialProps: { isLoading: true },
    });
    expect(result.current).toBe(true);

    rerender({ isLoading: false });

    expect(result.current).toBe(false);
  });

  it('shows content at once when nothing was loading', () => {
    const { updates } = installViewTransitions();

    const { result } = renderHook(() => useSkeletonHandoff(false));

    expect(result.current).toBe(false);
    expect(updates).toHaveLength(0);
  });

  it('keeps the skeleton up until the transition has pictured it, then dissolves', async () => {
    const { updates } = installViewTransitions();
    const { result, rerender } = renderHook(({ isLoading }) => useSkeletonHandoff(isLoading), {
      initialProps: { isLoading: true },
    });

    rerender({ isLoading: false });

    // Loading is over, but the swap waits for the transition's callback.
    expect(result.current).toBe(true);
    expect(updates).toHaveLength(1);
    expect(document.documentElement.dataset.vtNav).toBe('dissolve');

    await act(async () => {
      updates[0]();
    });

    expect(result.current).toBe(false);
    expect(document.documentElement.dataset.vtNav).toBeUndefined();
  });

  it('hands over again after a later load', async () => {
    const { updates } = installViewTransitions();
    const { result, rerender } = renderHook(({ isLoading }) => useSkeletonHandoff(isLoading), {
      initialProps: { isLoading: true },
    });
    rerender({ isLoading: false });
    await act(async () => {
      updates[0]();
    });

    rerender({ isLoading: true });
    expect(result.current).toBe(true);

    rerender({ isLoading: false });
    expect(result.current).toBe(true);
    expect(updates).toHaveLength(2);

    await act(async () => {
      updates[1]();
    });
    expect(result.current).toBe(false);
  });
});
