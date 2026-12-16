import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Switch } from './Switch';

const meta: Meta = {
  title: 'Components/Switch',
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

function Controlled({ initial = false }: { initial?: boolean }): React.JSX.Element {
  const [checked, setChecked] = useState(initial);
  return <Switch checked={checked} onChange={setChecked} aria-label="Public sharing" />;
}

/** A change that takes a moment to save: the switch holds the new position and breathes. */
function Saving(): React.JSX.Element {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Switch
      checked={checked}
      busy={busy}
      onChange={(next) => {
        setBusy(true);
        setTimeout(() => {
          setChecked(next);
          setBusy(false);
        }, 1500);
      }}
      aria-label="Public sharing"
    />
  );
}

export const Off: Story = {
  render: () => <Controlled />,
};

export const On: Story = {
  render: () => <Controlled initial />,
};

export const SavesSlowly: Story = {
  render: () => <Saving />,
};

export const Disabled: Story = {
  render: () => <Switch checked={false} onChange={() => {}} disabled aria-label="Public sharing" />,
};
