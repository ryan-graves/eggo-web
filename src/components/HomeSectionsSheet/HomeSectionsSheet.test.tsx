import { render, screen, fireEvent, within } from '@testing-library/react';
import { HomeSectionsSheet } from './HomeSectionsSheet';
import type { HomeSectionConfig } from '@/types';

// The lens and the dragged row's glass are lazily loaded WebGL2 enhancements;
// jsdom has no canvas, and the sheet is fully usable without them.
jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: (): (() => null) => () => null,
}));

const SECTIONS: HomeSectionConfig[] = [
  { type: 'recently_added' },
  { type: 'largest', display: 'featured' },
];

function renderSheet(onSave: (sections: HomeSectionConfig[]) => void = jest.fn()): void {
  render(
    <HomeSectionsSheet
      isOpen
      onClose={jest.fn()}
      sections={SECTIONS}
      onSave={onSave}
      availableThemes={['City']}
    />
  );
}

describe('HomeSectionsSheet', () => {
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

  it('shows each section with its card size as a radio group', () => {
    renderSheet();

    const recent = screen.getByRole('radiogroup', { name: 'Display style for Recently Added' });
    expect(within(recent).getByRole('radio', { name: 'Standard' })).toBeChecked();

    const largest = screen.getByRole('radiogroup', { name: 'Display style for Biggest Builds' });
    expect(within(largest).getByRole('radio', { name: 'Featured' })).toBeChecked();
  });

  it('saves a changed card size', () => {
    const onSave = jest.fn();
    renderSheet(onSave);

    const recent = screen.getByRole('radiogroup', { name: 'Display style for Recently Added' });
    fireEvent.click(within(recent).getByRole('radio', { name: 'Gallery' }));
    expect(within(recent).getByRole('radio', { name: 'Gallery' })).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledWith([
      { type: 'recently_added', display: 'gallery' },
      { type: 'largest', display: 'featured' },
    ]);
  });

  it('removes a section', () => {
    const onSave = jest.fn();
    renderSheet(onSave);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Recently Added' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledWith([{ type: 'largest', display: 'featured' }]);
  });
});
