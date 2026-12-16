import { render, screen } from '@testing-library/react';
import { ButtonGlass } from './ButtonGlass';

// The glass layer is a lazily loaded WebGL2 canvas; a stand-in shows what the
// button asked of it.
jest.mock('next/dynamic', () => ({
  __esModule: true,
  default:
    (): ((props: { material: string; trigger: string }) => React.JSX.Element) =>
    ({ material, trigger }) => (
      <span data-testid="glass" data-material={material} data-trigger={trigger} />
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

function renderButton(disabled = false): ReturnType<typeof render> {
  return render(
    <button type="button" className="btn-default btn-primary" disabled={disabled}>
      <ButtonGlass />
      Save
    </button>
  );
}

describe('ButtonGlass', () => {
  it('puts tinted glass behind the label, answering to the whole button', () => {
    mockPlainPreference(false);
    renderButton();

    const glass = screen.getByTestId('glass');
    expect(glass).toHaveAttribute('data-material', 'tinted');
    expect(glass).toHaveAttribute('data-trigger', '.btn-primary');
    // The glass has a host of its own, so the label is never scaled with it.
    expect(glass.parentElement).toHaveClass('btn-glass');
    expect(glass.parentElement).toHaveAttribute('data-glass-host');
    expect(screen.getByRole('button', { name: 'Save' })).not.toHaveAttribute('data-glass-host');
  });

  it('tells the glass when its button is disabled, and when that changes', async () => {
    mockPlainPreference(false);
    const { rerender } = renderButton(true);
    const host = screen.getByTestId('glass').parentElement;

    expect(host).toHaveAttribute('aria-disabled', 'true');

    rerender(
      <button type="button" className="btn-default btn-primary">
        <ButtonGlass />
        Save
      </button>
    );

    await screen.findByRole('button', { name: 'Save' });
    await Promise.resolve();
    expect(host).toHaveAttribute('aria-disabled', 'false');
  });

  it('leaves the plain button alone for people who ask for less transparency or more contrast', () => {
    mockPlainPreference(true);
    renderButton();

    expect(screen.queryByTestId('glass')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });
});
