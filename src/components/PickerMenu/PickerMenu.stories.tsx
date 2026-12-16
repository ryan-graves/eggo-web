import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { PickerMenu, type PickerMenuOption } from './PickerMenu';

const THEMES: PickerMenuOption<string>[] = [
  { value: 'all', label: 'All Themes' },
  ...['Castle', 'City', 'Icons', 'Ideas', 'Pirates', 'Space', 'Star Wars', 'Technic', 'Town'].map(
    (theme) => ({ value: theme, label: theme })
  ),
];

const SORTS: PickerMenuOption<string>[] = [
  { value: 'dateReceived', label: 'Date Received' },
  { value: 'name', label: 'Name' },
  { value: 'setNumber', label: 'Set Number' },
  { value: 'pieceCount', label: 'Piece Count' },
];

const meta: Meta<typeof PickerMenu> = {
  title: 'Components/PickerMenu',
  component: PickerMenu,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

function ThemePicker(): React.JSX.Element {
  const [theme, setTheme] = useState('all');
  return (
    <PickerMenu
      label="Theme"
      options={THEMES}
      value={theme}
      onChange={setTheme}
      active={theme !== 'all'}
    />
  );
}

function SortPicker(): React.JSX.Element {
  const [sort, setSort] = useState('dateReceived');
  return <PickerMenu label="Sort" prefix="Sort" options={SORTS} value={sort} onChange={setSort} />;
}

export const Filter: Story = {
  args: { label: 'Theme', options: THEMES, value: 'all', onChange: () => {} },
  render: () => <ThemePicker />,
};

export const WithPrefix: Story = {
  args: { label: 'Sort', options: SORTS, value: 'dateReceived', onChange: () => {} },
  render: () => <SortPicker />,
};
