import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SetHeroImage } from './SetHeroImage';

const meta: Meta<typeof SetHeroImage> = {
  title: 'Components/SetHeroImage',
  component: SetHeroImage,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: 400, height: 400 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    setId: 'set-1',
    alt: 'Millennium Falcon',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const WithPicture: Story = {
  args: {
    src: 'https://cdn.rebrickable.com/media/sets/75192-1/55843.jpg',
  },
};

export const NoPicture: Story = {
  args: {
    src: null,
  },
};
