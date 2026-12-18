import { dissolveInPlace } from './viewTransitions';

const mockIsSweeping = jest.fn();

jest.mock('./pageSweep', () => ({
  isSweeping: () => mockIsSweeping(),
}));

describe('a change in place while the color mode sweep plays', () => {
  beforeEach(() => {
    document.startViewTransition = jest.fn() as unknown as typeof document.startViewTransition;
    window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  });

  afterEach(() => {
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('is left to its caller: a second transition would end the sweep', () => {
    mockIsSweeping.mockReturnValue(true);
    const update = jest.fn();

    expect(dissolveInPlace(update)).toBe(false);

    expect(update).not.toHaveBeenCalled();
    expect(document.startViewTransition).not.toHaveBeenCalled();
  });
});
