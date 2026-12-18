import { render, screen, fireEvent } from '@testing-library/react';
import { FilterSheet } from './FilterSheet';
import type { SetStatus } from '@/types';

const STATUS_OPTIONS: { value: SetStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'assembled', label: 'Assembled' },
];

const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'year', label: 'Year' },
];

function renderSheet(
  props: Partial<React.ComponentProps<typeof FilterSheet>> = {}
): React.ComponentProps<typeof FilterSheet> {
  const allProps: React.ComponentProps<typeof FilterSheet> = {
    isOpen: true,
    onClose: jest.fn(),
    statusFilter: 'all',
    onStatusChange: jest.fn(),
    ownerFilter: 'all',
    onOwnerChange: jest.fn(),
    themeFilter: 'all',
    onThemeChange: jest.fn(),
    sortField: 'name',
    onSortFieldChange: jest.fn(),
    sortDirection: 'asc',
    onSortDirectionChange: jest.fn(),
    availableOwners: ['Ryan', 'Alyssa'],
    availableThemes: ['City', 'Star Wars'],
    statusOptions: STATUS_OPTIONS,
    sortOptions: SORT_OPTIONS,
    ...props,
  };
  render(<FilterSheet {...allProps} />);
  return allProps;
}

describe('FilterSheet', () => {
  it('labels each native select', () => {
    renderSheet();

    expect(screen.getByLabelText('Status')).toHaveValue('all');
    expect(screen.getByLabelText('Owner')).toHaveValue('all');
    expect(screen.getByLabelText('Theme')).toHaveValue('all');
    expect(screen.getByLabelText('Sort By')).toHaveValue('name');
  });

  it('applies a filter as soon as it is chosen', () => {
    const props = renderSheet();

    fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'Star Wars' } });

    expect(props.onThemeChange).toHaveBeenCalledWith('Star Wars');
  });

  it('closes with Done', () => {
    const props = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(props.onClose).toHaveBeenCalled();
  });

  it('offers Clear all only while a filter is active', () => {
    renderSheet();

    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('resets every filter with Clear all and leaves the sort alone', () => {
    const props = renderSheet({ statusFilter: 'assembled', themeFilter: 'City' });

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));

    expect(props.onStatusChange).toHaveBeenCalledWith('all');
    expect(props.onOwnerChange).toHaveBeenCalledWith('all');
    expect(props.onThemeChange).toHaveBeenCalledWith('all');
    expect(props.onSortFieldChange).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('hides the status field on pages that hide status', () => {
    renderSheet({ hideStatus: true });

    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument();
  });
});
