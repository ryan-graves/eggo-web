import { fireEvent, render, screen } from '@testing-library/react';
import { SetHeroImage } from './SetHeroImage';
import { morphPictureFor } from '@/lib/viewTransitions';

jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({
    src,
    alt,
    onLoad,
  }: {
    src: string;
    alt: string;
    onLoad: React.ReactEventHandler<HTMLImageElement>;
  }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} onLoad={onLoad} />;
  },
}));

jest.mock('@/lib/viewTransitions', () => ({
  morphPictureFor: jest.fn(),
}));

const mockMorphPictureFor = morphPictureFor as jest.MockedFunction<typeof morphPictureFor>;

describe('SetHeroImage', () => {
  beforeEach(() => {
    mockMorphPictureFor.mockReturnValue(null);
  });

  it('holds the space with a shimmer until the picture loads', () => {
    const { container } = render(
      <SetHeroImage setId="set-1" src="https://example.com/bonsai.png" alt="Bonsai Tree" />
    );
    expect(container.querySelector('.skeleton-shimmer')).toBeInTheDocument();

    fireEvent.load(screen.getByRole('img', { name: 'Bonsai Tree' }));

    expect(container.querySelector('.skeleton-shimmer')).not.toBeInTheDocument();
  });

  it("shows the card's picture at once when arriving from that card", () => {
    mockMorphPictureFor.mockReturnValue('https://example.com/bonsai-256.png');

    const { container } = render(
      <SetHeroImage setId="set-1" src="https://example.com/bonsai.png" alt="Bonsai Tree" />
    );

    expect(mockMorphPictureFor).toHaveBeenCalledWith('set-1');
    expect(container.querySelector('img[aria-hidden="true"]')).toHaveAttribute(
      'src',
      'https://example.com/bonsai-256.png'
    );
    expect(container.querySelector('.skeleton-shimmer')).not.toBeInTheDocument();
  });

  it('shows a placeholder for a set with no picture', () => {
    render(<SetHeroImage setId="set-1" src={null} alt="Bonsai Tree" />);

    expect(screen.getByText('No Image')).toBeInTheDocument();
  });
});
