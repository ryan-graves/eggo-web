import { isSweeping, loadPageSweep, sweepPageFrom, warmPageSweep } from './pageSweep';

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

const mockGetContext = jest.fn();

describe('pageSweep', () => {
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = mockGetContext;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Asked once per page load whether WebGL2 is drawn by a GPU.
    mockGetContext.mockReturnValue({ getExtension: () => null });
    document.body.replaceChildren();
    (document as unknown as DocumentWithTransitions).startViewTransition = jest.fn();
    setMedia([]);
    mockSweepFrom.mockReturnValue({ origin: { x: 10, y: 20 }, keep: [] });
    mockSweepPage.mockReturnValue(true);
    mockWarmSweep.mockReturnValue(jest.fn());
  });

  afterEach(() => {
    // A sweep counts as playing until it has turned the page.
    for (const [options] of mockSweepPage.mock.calls) options.change();
    delete (document as unknown as DocumentWithTransitions).startViewTransition;
    document.documentElement.removeAttribute('data-sweep');
  });

  it('opens the sweep from the control the chosen option is in', async () => {
    await loadPageSweep();
    const { group, option } = control();
    const change = jest.fn(() => 'changed');

    expect(sweepPageFrom(option, change)).toBe(true);

    expect(mockSweepFrom).toHaveBeenCalledWith(group, 'center');
    const options = mockSweepPage.mock.calls[0][0];
    expect(options.origin).toEqual({ x: 10, y: 20 });
    expect(options.change()).toBe('changed');
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('counts as sweeping from the call until the page has turned', async () => {
    await loadPageSweep();
    const { group } = control();

    sweepPageFrom(group, jest.fn());
    expect(isSweeping()).toBe(true);

    mockSweepPage.mock.calls[0][0].change();
    expect(isSweeping()).toBe(false);
  });

  it('reports that nothing played when the sweep declines', async () => {
    await loadPageSweep();
    mockSweepPage.mockReturnValue(false);

    expect(sweepPageFrom(control().option, jest.fn())).toBe(false);
  });

  it.each([
    ['reduced motion', 'prefers-reduced-motion'],
    ['reduced transparency', 'prefers-reduced-transparency'],
    ['more contrast', 'prefers-contrast'],
  ])('leaves the change to the caller under %s', async (_name, query) => {
    await loadPageSweep();
    setMedia([query]);

    expect(sweepPageFrom(control().option, jest.fn())).toBe(false);
    expect(mockSweepPage).not.toHaveBeenCalled();
  });

  it('leaves the change to the caller without view transitions', async () => {
    await loadPageSweep();
    delete (document as unknown as DocumentWithTransitions).startViewTransition;

    expect(sweepPageFrom(control().option, jest.fn())).toBe(false);
    expect(mockSweepPage).not.toHaveBeenCalled();
  });

  it('warms the sweep and stops when asked', async () => {
    const stopWarming = jest.fn();
    mockWarmSweep.mockReturnValue(stopWarming);

    const stop = warmPageSweep();
    await loadPageSweep();
    await Promise.resolve();

    expect(mockWarmSweep).toHaveBeenCalledWith(undefined, 'center');
    stop();
    expect(stopWarming).toHaveBeenCalled();
  });

  it('does not load the sweep for someone who would never see it', () => {
    setMedia(['prefers-reduced-motion']);

    warmPageSweep()();

    expect(mockWarmSweep).not.toHaveBeenCalled();
  });

  it.each([
    ['the browser says so', null],
    [
      'the renderer is a software one',
      {
        getExtension: (name: string) =>
          name === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : null,
        getParameter: () => 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',
      },
    ],
  ])('leaves the change to the caller where WebGL2 is drawn in software: %s', async (_how, gl) => {
    mockGetContext.mockReturnValue(gl);

    await jest.isolateModulesAsync(async () => {
      const fresh = await import('./pageSweep');
      await fresh.loadPageSweep();
      expect(fresh.sweepPageFrom(control().option, jest.fn())).toBe(false);
    });

    expect(mockGetContext).toHaveBeenCalledWith('webgl2', { failIfMajorPerformanceCaveat: true });
    expect(mockSweepPage).not.toHaveBeenCalled();
  });

  it('knows a sweep is playing from the mark it puts on the page', () => {
    expect(isSweeping()).toBe(false);
    document.documentElement.setAttribute('data-sweep', '');
    expect(isSweeping()).toBe(true);
  });
});
