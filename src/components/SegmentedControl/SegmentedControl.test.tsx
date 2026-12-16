import { render, screen, fireEvent } from '@testing-library/react';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

// The lens is a lazily loaded WebGL2 enhancement drawn on a canvas; jsdom has
// neither, and the control is fully usable without it.
jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: (): (() => null) => () => null,
}));

type Size = 'gallery' | 'standard' | 'featured';

const OPTIONS: readonly SegmentedOption<Size>[] = [
  { value: 'gallery', label: 'Gallery' },
  { value: 'standard', label: 'Standard' },
  { value: 'featured', label: 'Featured' },
];

function renderControl(value: Size, onChange: (value: Size) => void = jest.fn()): void {
  render(<SegmentedControl label="Card size" value={value} options={OPTIONS} onChange={onChange} />);
}

describe('SegmentedControl', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      })),
    });
  });

  it('exposes the options as a named radio group with the current one checked', () => {
    renderControl('standard');

    expect(screen.getByRole('radiogroup', { name: 'Card size' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Gallery' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Featured' })).not.toBeChecked();
  });

  it('calls onChange with the clicked option', () => {
    const onChange = jest.fn();
    renderControl('standard', onChange);

    fireEvent.click(screen.getByRole('radio', { name: 'Featured' }));

    expect(onChange).toHaveBeenCalledWith('featured');
  });

  it('keeps only the selected option in the tab order', () => {
    renderControl('featured');

    expect(screen.getByRole('radio', { name: 'Featured' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Gallery' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('radio', { name: 'Standard' })).toHaveAttribute('tabindex', '-1');
  });

  it('moves the selection and focus with the arrow keys, wrapping at the ends', () => {
    const onChange = jest.fn();
    renderControl('featured', onChange);
    const group = screen.getByRole('radiogroup', { name: 'Card size' });

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('gallery');
    expect(screen.getByRole('radio', { name: 'Gallery' })).toHaveFocus();

    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('standard');
  });

  it('ignores keys that do not move the selection', () => {
    const onChange = jest.fn();
    renderControl('standard', onChange);

    fireEvent.keyDown(screen.getByRole('radiogroup', { name: 'Card size' }), { key: 'a' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('marks the selected pill for the lens to pick up', () => {
    const { container } = render(
      <SegmentedControl label="Card size" value="gallery" options={OPTIONS} onChange={jest.fn()} />
    );

    const pills = container.querySelectorAll('[data-glass-highlight]');
    expect(pills).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Gallery' })).toContainElement(
      pills[0] as HTMLElement
    );
  });
});
