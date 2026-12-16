import { render, screen } from '@testing-library/react';
import { CollectionHome } from './CollectionHome';

jest.mock('next/link', () => ({
  __esModule: true,
  default: function MockLink({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href: string;
    className?: string;
  }) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

jest.mock('@/components/SetCarousel', () => ({
  SetCarousel: () => null,
}));

jest.mock('@/components/HomeSectionsSheet', () => ({
  HomeSectionsSheet: () => null,
}));

describe('CollectionHome empty collection', () => {
  it('links a member to add their first set', () => {
    render(<CollectionHome sets={[]} onSaveSections={jest.fn()} />);

    expect(screen.getByText('Your collection is empty.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add Set' })).toHaveAttribute('href', '/add-set');
  });

  it('never offers to add a set on a read-only public page', () => {
    render(<CollectionHome sets={[]} readOnly linkPrefix="/share/abc123/set" />);

    expect(screen.getByText('This collection is empty.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add Set' })).not.toBeInTheDocument();
  });

  it('never offers to add a set when cards link into a share page', () => {
    render(<CollectionHome sets={[]} linkPrefix="/share/abc123/set" />);

    expect(screen.queryByRole('link', { name: 'Add Set' })).not.toBeInTheDocument();
  });
});
