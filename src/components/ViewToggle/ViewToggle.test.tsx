import { render, screen, fireEvent } from '@testing-library/react';
import { ViewToggle } from './ViewToggle';

// The lens (see SegmentedControl) is a lazily loaded WebGL2 enhancement; jsdom
// has no canvas, and the toggle is fully usable without it.
jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: (): (() => null) => () => null,
}));

function mockMatchMedia(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })),
  });
}

describe('ViewToggle', () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  it('exposes the two views as a radio group with the current one checked', () => {
    render(<ViewToggle value="home" onChange={jest.fn()} />);

    expect(screen.getByRole('radiogroup', { name: 'View' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Home' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'All Sets' })).not.toBeChecked();
  });

  it('calls onChange with the clicked view', () => {
    const onChange = jest.fn();
    render(<ViewToggle value="home" onChange={onChange} />);

    fireEvent.click(screen.getByRole('radio', { name: 'All Sets' }));

    expect(onChange).toHaveBeenCalledWith('all');
  });
});
