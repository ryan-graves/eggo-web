import { fireEvent, render, screen } from '@testing-library/react';
import { SetImage } from './SetImage';

jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({
    src,
    alt,
    ref,
    onLoad,
  }: {
    src: string;
    alt: string;
    ref: React.Ref<HTMLImageElement>;
    onLoad: React.ReactEventHandler<HTMLImageElement>;
  }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img ref={ref} src={src} alt={alt} onLoad={onLoad} />;
  },
}));

describe('SetImage', () => {
  it('shows the picture with its alt text', () => {
    render(<SetImage src="https://example.com/falcon.png" alt="Millennium Falcon" sizes="200px" />);

    expect(screen.getByRole('img', { name: 'Millennium Falcon' })).toHaveAttribute(
      'src',
      'https://example.com/falcon.png'
    );
  });

  it('hides a picture that is still loading and reveals it when it arrives', () => {
    const { container } = render(
      <SetImage src="https://example.com/falcon.png" alt="Millennium Falcon" sizes="200px" />
    );
    const image = screen.getByRole('img', { name: 'Millennium Falcon' });

    // The placeholder block that holds its place follows it in the markup,
    // which is what lets the pending mark drive it from CSS.
    expect(image.nextElementSibling).toBe(container.querySelector('.skeleton-block'));
    expect(image.nextElementSibling).toHaveAttribute('aria-hidden', 'true');

    // jsdom never loads images, so the picture is still on its way.
    expect(image).toHaveAttribute('data-pending');

    fireEvent.load(image);

    expect(image).not.toHaveAttribute('data-pending');
  });

  it('stands a brick mark in for a set with no picture', () => {
    render(<SetImage src={null} alt="Millennium Falcon" sizes="200px" />);

    expect(screen.getByRole('img', { name: 'No image' })).toBeInTheDocument();
  });
});
