import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from './Switch';

// The glass canvas is stubbed for every test (jest.setup.ts); the switch
// underneath is what people and assistive technology use.

function renderSwitch(
  props: Partial<React.ComponentProps<typeof Switch>> = {}
): { onChange: jest.Mock; rerender: (next: Partial<React.ComponentProps<typeof Switch>>) => void } {
  const onChange = jest.fn();
  const base = { checked: false, onChange, 'aria-label': 'Public sharing' };
  const view = render(<Switch {...base} {...props} />);
  return {
    onChange,
    rerender: (next) => view.rerender(<Switch {...base} {...props} {...next} />),
  };
}

describe('Switch', () => {
  it('is a named switch that reports its state', () => {
    renderSwitch({ checked: true });

    expect(screen.getByRole('switch', { name: 'Public sharing' })).toBeChecked();
  });

  it('asks to turn on when clicked', async () => {
    const { onChange } = renderSwitch();

    await userEvent.click(screen.getByRole('switch'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('asks to turn off from the keyboard', async () => {
    const { onChange } = renderSwitch({ checked: true });

    screen.getByRole('switch').focus();
    await userEvent.keyboard(' ');

    expect(onChange).toHaveBeenCalledWith(false);
  });

  // Slow enough between events that the release is a drop, not a flick.
  async function drag(control: HTMLElement, from: number, to: number): Promise<void> {
    const user = userEvent.setup({ delay: 100 });
    await user.pointer([
      { keys: '[MouseLeft>]', target: control, coords: { clientX: from } },
      { target: control, coords: { clientX: to } },
      { keys: '[/MouseLeft]', target: control, coords: { clientX: to } },
    ]);
  }

  it('turns on when the knob is dragged across and let go', async () => {
    const { onChange } = renderSwitch();

    await drag(screen.getByRole('switch'), 10, 30);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('stays off when the knob is dragged a little and let go', async () => {
    const { onChange } = renderSwitch();

    await drag(screen.getByRole('switch'), 10, 15);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('holds the chosen position while a change saves, and ignores presses until it has', async () => {
    const { onChange, rerender } = renderSwitch();
    const control = screen.getByRole('switch');

    await userEvent.click(control);
    rerender({ busy: true });

    expect(control).toBeChecked();
    expect(control).toHaveAttribute('aria-busy', 'true');
    expect(control).toBeEnabled();

    await userEvent.click(control);
    expect(onChange).toHaveBeenCalledTimes(1);

    // The save failed: the switch shows what is true again.
    rerender({ busy: false });
    expect(control).not.toBeChecked();
  });

  it('does nothing while disabled', async () => {
    const { onChange } = renderSwitch({ disabled: true });

    await userEvent.click(screen.getByRole('switch'));

    expect(onChange).not.toHaveBeenCalled();
  });
});
