import { render, screen } from '@testing-library/react';
import { ButtonGlass } from './ButtonGlass';

// The glass layer is a lazily loaded WebGL2 canvas; a stand-in shows what the
// button asked of it.
jest.mock('next/dynamic', () => ({
  __esModule: true,
  default:
    (): ((props: { material: string; disabled: boolean }) => React.JSX.Element) =>
    ({ material, disabled }) => (
      <span data-testid="glass" data-material={material} data-disabled={String(disabled)} />
    ),
}));

function mockPlainPreference(matches: boolean): void {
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

describe('ButtonGlass', () => {
  it('paints the button as tinted glass', () => {
    mockPlainPreference(false);

    render(
      <button type="button" className="btn-default btn-primary" data-glass-host="">
        <ButtonGlass />
        Save
      </button>
    );

    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(screen.getByTestId('glass')).toHaveAttribute('data-material', 'tinted');
    expect(screen.getByTestId('glass')).toHaveAttribute('data-disabled', 'false');
  });

  it('keeps the plain button for people who ask for less transparency or more contrast', () => {
    mockPlainPreference(true);

    render(
      <button type="button" className="btn-default btn-primary" data-glass-host="">
        <ButtonGlass />
        Save
      </button>
    );

    expect(screen.getByTestId('glass')).toHaveAttribute('data-disabled', 'true');
  });
});
