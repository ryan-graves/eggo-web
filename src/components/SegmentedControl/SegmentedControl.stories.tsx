import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

type Size = 'gallery' | 'standard' | 'featured';

const OPTIONS: readonly SegmentedOption<Size>[] = [
  { value: 'gallery', label: 'Gallery' },
  { value: 'standard', label: 'Standard' },
  { value: 'featured', label: 'Featured' },
];

const meta: Meta = {
  title: 'Components/SegmentedControl',
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

function Controlled({ small }: { small?: boolean }): React.JSX.Element {
  const [value, setValue] = useState<Size>('standard');
  return (
    <SegmentedControl
      label="Card size"
      value={value}
      options={OPTIONS}
      onChange={setValue}
      size={small ? 'small' : 'default'}
      equalWidth={small}
    />
  );
}

export const Default: Story = {
  render: () => <Controlled />,
};

export const SmallEqualWidth: Story = {
  render: () => (
    <div style={{ width: 300 }}>
      <Controlled small />
    </div>
  ),
};
