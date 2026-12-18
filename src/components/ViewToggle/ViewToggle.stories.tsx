import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ViewToggle, type BrowseView } from './ViewToggle';

const meta: Meta<typeof ViewToggle> = {
  title: 'Components/ViewToggle',
  component: ViewToggle,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

function ControlledToggle({ initial }: { initial: BrowseView }): React.JSX.Element {
  const [view, setView] = useState<BrowseView>(initial);
  return <ViewToggle value={view} onChange={setView} />;
}

export const Home: Story = {
  args: { value: 'home', onChange: () => {} },
  render: () => <ControlledToggle initial="home" />,
};

export const AllSets: Story = {
  args: { value: 'all', onChange: () => {} },
  render: () => <ControlledToggle initial="all" />,
};
