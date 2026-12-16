import { render, screen, fireEvent } from '@testing-library/react';
import { ViewToggle } from './ViewToggle';

// The lens is a lazily loaded WebGL2 enhancement drawn on a canvas; jsdom has
// neither, and the toggle is fully usable without it.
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

  it('keeps only the selected view in the tab order', () => {
    render(<ViewToggle value="all" onChange={jest.fn()} />);

    expect(screen.getByRole('radio', { name: 'All Sets' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Home' })).toHaveAttribute('tabindex', '-1');
  });

  it('moves the selection and focus with the arrow keys, wrapping at the ends', () => {
    const onChange = jest.fn();
    render(<ViewToggle value="home" onChange={onChange} />);
    const group = screen.getByRole('radiogroup', { name: 'View' });

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('all');
    expect(screen.getByRole('radio', { name: 'All Sets' })).toHaveFocus();

    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('all');
  });

  it('ignores keys that do not move the selection', () => {
    const onChange = jest.fn();
    render(<ViewToggle value="home" onChange={onChange} />);

    fireEvent.keyDown(screen.getByRole('radiogroup', { name: 'View' }), { key: 'a' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('ends the press the lens follows as soon as it starts', () => {
    // jsdom has no PointerEvent; this carries the one field the lens reads.
    class PointerEventStub extends MouseEvent {
      readonly pointerId: number;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    }
    const original = window.PointerEvent;
    window.PointerEvent = PointerEventStub as unknown as typeof PointerEvent;
    const onPointerUp = jest.fn();
    window.addEventListener('pointerup', onPointerUp);

    try {
      render(<ViewToggle value="home" onChange={jest.fn()} />);
      fireEvent.pointerDown(screen.getByRole('radio', { name: 'All Sets' }), { pointerId: 7 });

      expect(onPointerUp).toHaveBeenCalledTimes(1);
      expect((onPointerUp.mock.calls[0][0] as PointerEvent).pointerId).toBe(7);
    } finally {
      window.removeEventListener('pointerup', onPointerUp);
      window.PointerEvent = original;
    }
  });

  it('marks the selected pill for the lens to pick up', () => {
    const { container } = render(<ViewToggle value="all" onChange={jest.fn()} />);

    const pills = container.querySelectorAll('[data-glass-highlight]');
    expect(pills).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'All Sets' })).toContainElement(
      pills[0] as HTMLElement
    );
  });
});
