import { forwardRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { SetCard } from './SetCard';
import type { LegoSet } from '@/types';

// Mock Next.js Image component
jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  },
}));

// Mock Next.js Link (forwardRef so the SetCard's linkRef populates)
jest.mock('next/link', () => ({
  __esModule: true,
  default: forwardRef<
    HTMLAnchorElement,
    {
      children: React.ReactNode;
      href: string;
      className?: string;
      onClick?: (e: React.MouseEvent) => void;
      onPointerEnter?: () => void;
      onFocus?: () => void;
    }
  >(function MockLink({ children, href, onClick, onPointerEnter, onFocus }, ref) {
    return (
      <a ref={ref} href={href} onClick={onClick} onPointerEnter={onPointerEnter} onFocus={onFocus}>
        {children}
      </a>
    );
  }),
}));

const mockPrefetch = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), prefetch: mockPrefetch }),
}));

const mockSet: LegoSet = {
  id: 'set-1',
  collectionId: 'collection-1',
  setNumber: '75192',
  name: 'Millennium Falcon',
  pieceCount: 7541,
  year: 2017,
  theme: 'Star Wars',
  subtheme: 'Ultimate Collector Series',
  imageUrl: 'https://example.com/falcon.jpg',
  status: 'assembled',
  hasBeenAssembled: true,
  occasion: 'Birthday',
  dateReceived: '2020-01-01',
  owners: ['Ryan'],
  dataSource: 'rebrickable',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('SetCard', () => {
  it('renders set name and number', () => {
    render(<SetCard set={mockSet} />);

    expect(screen.getByText('Millennium Falcon')).toBeInTheDocument();
    expect(screen.getByText('#75192')).toBeInTheDocument();
  });

  it('renders set image when available', () => {
    render(<SetCard set={mockSet} />);

    const image = screen.getByRole('img', { name: 'Millennium Falcon' });
    expect(image).toHaveAttribute('src', 'https://example.com/falcon.jpg');
  });

  it('renders placeholder when no image', () => {
    const setWithoutImage = { ...mockSet, imageUrl: null };
    render(<SetCard set={setWithoutImage} />);

    expect(screen.getByRole('img', { name: 'No image' })).toBeInTheDocument();
  });

  it('prefers custom image over default image', () => {
    const setWithCustomImage = {
      ...mockSet,
      customImageUrl: 'https://example.com/custom.jpg',
    };
    render(<SetCard set={setWithCustomImage} />);

    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('src', 'https://example.com/custom.jpg');
  });

  it('flags a set whose image has not been processed, for the owner', () => {
    render(<SetCard set={mockSet} />);

    expect(screen.getByRole('img', { name: 'Missing processed image' })).toBeInTheDocument();
  });

  it('does not flag a set that has a processed image', () => {
    render(<SetCard set={{ ...mockSet, customImageUrl: 'https://example.com/custom.jpg' }} />);

    expect(screen.queryByRole('img', { name: 'Missing processed image' })).not.toBeInTheDocument();
  });

  it('never shows the missing-image flag on a public page', () => {
    render(<SetCard set={mockSet} linkPrefix="/share/abc123/set" />);

    expect(screen.queryByRole('img', { name: 'Missing processed image' })).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/share/abc123/set/set-1');
  });

  it('renders status label', () => {
    render(<SetCard set={mockSet} />);

    expect(screen.getByText('Assembled')).toBeInTheDocument();
  });

  it('renders owner when present', () => {
    render(<SetCard set={mockSet} />);

    expect(screen.getByText('Ryan')).toBeInTheDocument();
  });

  it('does not render owner when empty', () => {
    const setWithoutOwner = { ...mockSet, owners: [] };
    render(<SetCard set={setWithoutOwner} />);

    expect(screen.queryByText('Ryan')).not.toBeInTheDocument();
  });

  it('renders piece count formatted with locale', () => {
    render(<SetCard set={mockSet} />);

    expect(screen.getByText('7,541 pcs')).toBeInTheDocument();
  });

  it('renders theme', () => {
    render(<SetCard set={mockSet} />);

    expect(screen.getByText('Star Wars')).toBeInTheDocument();
  });

  it('links to the set detail page', () => {
    render(<SetCard set={mockSet} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/set/set-1');
  });

  it('fetches the set page when the pointer reaches the card', () => {
    mockPrefetch.mockClear();
    render(<SetCard set={mockSet} linkPrefix="/share/token/set" />);

    fireEvent.pointerEnter(screen.getByRole('link'));

    expect(mockPrefetch).toHaveBeenCalledWith('/share/token/set/set-1', { kind: 'full' });
  });

  it('renders different status labels correctly', () => {
    const statusTests = [
      { status: 'unopened', label: 'Unopened' },
      { status: 'in_progress', label: 'In Progress' },
      { status: 'rebuild_in_progress', label: 'Rebuilding' },
      { status: 'assembled', label: 'Assembled' },
      { status: 'disassembled', label: 'Disassembled' },
    ] as const;

    statusTests.forEach(({ status, label }) => {
      const { unmount } = render(<SetCard set={{ ...mockSet, status }} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      unmount();
    });
  });
});
