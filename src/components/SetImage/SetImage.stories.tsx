import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SetImage } from './SetImage';

const meta: Meta<typeof SetImage> = {
  title: 'Components/SetImage',
  component: SetImage,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: 200, height: 200 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    alt: 'Millennium Falcon',
    sizes: '200px',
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
