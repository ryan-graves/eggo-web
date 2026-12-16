import { render, screen, fireEvent } from '@testing-library/react';
import { FilterTags } from './FilterTags';

describe('FilterTags', () => {
  it('renders nothing without active filters', () => {
    const { container } = render(<FilterTags tags={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('names each chip after the filter it removes', () => {
    render(
      <FilterTags
        tags={[
          { key: 'theme', label: 'Theme', value: 'Star Wars', onRemove: jest.fn() },
          { key: 'owner', label: 'Owner', value: 'Ryan', onRemove: jest.fn() },
        ]}
      />
    );

    expect(screen.getByRole('button', { name: 'Remove Theme: Star Wars' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Owner: Ryan' })).toBeInTheDocument();
  });

  it('removes the filter when its chip is pressed', () => {
    const onRemoveTheme = jest.fn();
    const onRemoveOwner = jest.fn();
    render(
      <FilterTags
        tags={[
          { key: 'theme', label: 'Theme', value: 'Star Wars', onRemove: onRemoveTheme },
          { key: 'owner', label: 'Owner', value: 'Ryan', onRemove: onRemoveOwner },
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove Theme: Star Wars' }));

    expect(onRemoveTheme).toHaveBeenCalledTimes(1);
    expect(onRemoveOwner).not.toHaveBeenCalled();
  });
});
