import { isSweeping, loadThemeSweep, sweepTheme, warmThemeSweep } from './themeSweep';

const mockSweepPage = jest.fn();
const mockSweepFrom = jest.fn();
const mockWarmSweep = jest.fn();

jest.mock('@/components/liquid-glass/glass-sweep', () => ({
  sweepPage: (...args: unknown[]) => mockSweepPage(...args),
  sweepFrom: (...args: unknown[]) => mockSweepFrom(...args),
  warmSweep: (...args: unknown[]) => mockWarmSweep(...args),
}));

interface DocumentWithTransitions {
  startViewTransition?: unknown;
}

function setMedia(matching: string[]): void {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: matching.some((part) => query.includes(part)),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

function control(): { group: HTMLElement; option: HTMLElement } {
  const group = document.createElement('div');
  group.setAttribute('role', 'radiogroup');
  const option = document.createElement('button');
  group.append(option);
  document.body.append(group);
  return { group, option };
}

describe('themeSweep', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    document.body.replaceChildren();
    (document as unknown as DocumentWithTransitions).startViewTransition = jest.fn();
    setMedia([]);
    mockSweepFrom.mockReturnValue({ origin: { x: 10, y: 20 }, keep: [] });
    mockSweepPage.mockReturnValue(true);
    mockWarmSweep.mockReturnValue(jest.fn());
  });

  afterEach(() => {
    delete (document as unknown as DocumentWithTransitions).startViewTransition;
    document.documentElement.removeAttribute('data-sweep');
  });

  it('opens the sweep from the control the chosen option is in', async () => {
    await loadThemeSweep();
    const { group, option } = control();
    const change = jest.fn();

    expect(sweepTheme(option, change)).toBe(true);

    expect(mockSweepFrom).toHaveBeenCalledWith(group, 'center');
    expect(mockSweepPage).toHaveBeenCalledWith(
      expect.objectContaining({ origin: { x: 10, y: 20 }, change })
    );
  });

  it('reports that nothing played when the sweep declines', async () => {
    await loadThemeSweep();
    mockSweepPage.mockReturnValue(false);

    expect(sweepTheme(control().option, jest.fn())).toBe(false);
  });

  it.each([
    ['reduced motion', 'prefers-reduced-motion'],
    ['reduced transparency', 'prefers-reduced-transparency'],
    ['more contrast', 'prefers-contrast'],
  ])('leaves the change to the caller under %s', async (_name, query) => {
    await loadThemeSweep();
    setMedia([query]);

    expect(sweepTheme(control().option, jest.fn())).toBe(false);
    expect(mockSweepPage).not.toHaveBeenCalled();
  });

  it('leaves the change to the caller without view transitions', async () => {
    await loadThemeSweep();
    delete (document as unknown as DocumentWithTransitions).startViewTransition;

    expect(sweepTheme(control().option, jest.fn())).toBe(false);
    expect(mockSweepPage).not.toHaveBeenCalled();
  });

  it('warms the sweep for the control and stops when asked', async () => {
    const stopWarming = jest.fn();
    mockWarmSweep.mockReturnValue(stopWarming);
    const { group } = control();

    const stop = warmThemeSweep(group);
    await loadThemeSweep();
    await Promise.resolve();

    expect(mockWarmSweep).toHaveBeenCalledWith(group, 'center');
    stop();
    expect(stopWarming).toHaveBeenCalled();
  });

  it('does not load the sweep for someone who would never see it', () => {
    setMedia(['prefers-reduced-motion']);

    warmThemeSweep(control().group)();

    expect(mockWarmSweep).not.toHaveBeenCalled();
  });

  it('knows a sweep is playing from the mark it puts on the page', () => {
    expect(isSweeping()).toBe(false);
    document.documentElement.setAttribute('data-sweep', '');
    expect(isSweeping()).toBe(true);
  });
});
