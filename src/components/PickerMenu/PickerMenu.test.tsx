import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { PickerMenu } from './PickerMenu';

const OPTIONS = [
  { value: 'all', label: 'All Themes' },
  { value: 'castle', label: 'Castle' },
  { value: 'space', label: 'Space' },
  { value: 'star-wars', label: 'Star Wars' },
  { value: 'town', label: 'Town' },
];

const onChange = jest.fn();

function Harness({ initial = 'all' }: { initial?: string }): React.JSX.Element {
  const [value, setValue] = useState(initial);
  return (
    <PickerMenu
      label="Theme"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

function trigger(): HTMLElement {
  return screen.getByRole('combobox', { name: 'Theme' });
}

function highlighted(): string | null {
  const id = trigger().getAttribute('aria-activedescendant');
  return id ? (document.getElementById(id)?.textContent ?? null) : null;
}

describe('PickerMenu', () => {
  beforeEach(() => {
    onChange.mockClear();
  });

  it('shows the current value and keeps the menu closed until asked', () => {
    render(<Harness initial="space" />);

    expect(trigger()).toHaveTextContent('Space');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on click with the current value marked, and picks an option', () => {
    render(<Harness initial="space" />);

    fireEvent.click(trigger());

    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('option', { name: 'Space' })).toHaveAttribute('aria-selected', 'true');
    expect(highlighted()).toBe('Space');

    fireEvent.click(screen.getByRole('option', { name: 'Town' }));

    expect(onChange).toHaveBeenCalledWith('town');
    expect(trigger()).toHaveTextContent('Town');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when the open capsule is clicked again', () => {
    render(<Harness />);

    fireEvent.click(trigger());
    fireEvent.click(trigger());

    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('still closes on a second click in browsers that blur a button as it is pressed', () => {
    render(<Harness />);
    fireEvent.click(trigger());

    // Safari and Firefox on macOS: pointerdown, the button loses focus, then click.
    fireEvent.pointerDown(trigger());
    fireEvent.blur(trigger());
    fireEvent.click(trigger());

    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps focus on the capsule through a press', () => {
    render(<Harness />);

    // An unprevented mousedown is what lets those browsers move focus away.
    expect(fireEvent.mouseDown(trigger())).toBe(false);
  });

  it('does not report a change when the current value is picked again', () => {
    render(<Harness initial="space" />);

    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole('option', { name: 'Space' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('works from the keyboard: arrows move, Enter picks', () => {
    render(<Harness />);

    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(highlighted()).toBe('All Themes');

    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(highlighted()).toBe('Space');

    fireEvent.keyDown(trigger(), { key: 'End' });
    expect(highlighted()).toBe('Town');
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(highlighted()).toBe('Town');

    fireEvent.keyDown(trigger(), { key: 'Home' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('castle');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape without changing the value', () => {
    render(<Harness />);

    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Escape' });

    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('picks the highlighted option when tabbing away', () => {
    render(<Harness />);

    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Tab' });

    expect(onChange).toHaveBeenCalledWith('castle');
  });

  it('jumps to an option as its name is typed, spaces included', () => {
    render(<Harness />);

    for (const key of ['s', 't', 'a', 'r', ' ', 'w']) {
      fireEvent.keyDown(trigger(), { key });
    }

    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(highlighted()).toBe('Star Wars');

    fireEvent.keyDown(trigger(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('star-wars');
  });

  it('cycles through matches when one letter is repeated after a pause', () => {
    jest.useFakeTimers();
    try {
      render(<Harness />);

      fireEvent.keyDown(trigger(), { key: 's' });
      expect(highlighted()).toBe('Space');

      jest.advanceTimersByTime(1000);
      fireEvent.keyDown(trigger(), { key: 's' });
      expect(highlighted()).toBe('Star Wars');
    } finally {
      jest.useRealTimers();
    }
  });

  it('closes when something outside is pressed', () => {
    render(<Harness />);

    fireEvent.click(trigger());
    fireEvent.pointerDown(document.body);

    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('marks the capsule while its filter is applied', () => {
    render(<PickerMenu label="Theme" options={OPTIONS} value="space" onChange={onChange} active />);

    expect(trigger()).toHaveAttribute('data-active');
  });
});
