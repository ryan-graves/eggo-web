import { act, renderHook } from '@testing-library/react';
import { usePageTitle } from './usePageTitle';

describe('usePageTitle', () => {
  beforeEach(() => {
    document.title = 'Eggo - Lego Collection Manager';
  });

  it('names the tab after the page and restores the title on unmount', () => {
    const { unmount } = renderHook(() => usePageTitle('Bonsai Tree'));

    expect(document.title).toBe('Bonsai Tree · Eggo');

    unmount();

    expect(document.title).toBe('Eggo - Lego Collection Manager');
  });

  it('follows the name when it changes', () => {
    const { rerender, unmount } = renderHook(({ title }) => usePageTitle(title), {
      initialProps: { title: 'Bonsai Tree' },
    });

    rerender({ title: 'Titanic' });

    expect(document.title).toBe('Titanic · Eggo');

    unmount();

    expect(document.title).toBe('Eggo - Lego Collection Manager');
  });

  it('takes the title back when the framework rewrites it', async () => {
    const { unmount } = renderHook(() => usePageTitle('Bonsai Tree'));

    // Next.js replaces the <title> element on a navigation.
    await act(async () => {
      document.querySelector('title')?.remove();
      const fresh = document.createElement('title');
      fresh.textContent = 'Eggo - Lego Collection Manager';
      document.head.append(fresh);
      await Promise.resolve();
    });

    expect(document.title).toBe('Bonsai Tree · Eggo');
    expect(document.querySelectorAll('title')).toHaveLength(1);

    unmount();

    expect(document.title).toBe('Eggo - Lego Collection Manager');
  });

  it('leaves the title alone while there is no name yet', () => {
    renderHook(() => usePageTitle(undefined));

    expect(document.title).toBe('Eggo - Lego Collection Manager');
  });
});
