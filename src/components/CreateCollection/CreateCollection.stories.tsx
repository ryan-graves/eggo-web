import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import styles from './CreateCollection.module.css';

interface DemoProps {
  title?: string;
  description?: string;
  name?: string;
  owners?: string;
  error?: string;
  submitting?: boolean;
  compact?: boolean;
}

// A standalone copy of the component's markup, so the stories don't need to
// mock the useCollection hook.
function CreateCollectionDemo({
  title = 'Create Your Collection',
  description = 'Set up your Lego collection to start tracking your sets.',
  name,
  owners,
  error,
  submitting = false,
  compact = false,
}: DemoProps): React.JSX.Element {
  return (
    <div className={compact ? `${styles.container} ${styles.containerCompact}` : styles.container}>
      <div className={styles.card}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.description}>{description}</p>

        <form className={`form-fields ${styles.form}`} onSubmit={(e) => e.preventDefault()}>
          <div className="form-field">
            <label htmlFor="name" className="form-label">
              Collection Name
            </label>
            <input
              id="name"
              type="text"
              defaultValue={name}
              placeholder="e.g., The Graves Collection"
              className="form-input"
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="owners" className="form-label">
              Owners
            </label>
            <input
              id="owners"
              type="text"
              defaultValue={owners}
              placeholder="e.g., Ryan, Alyssa"
              className="form-input"
              disabled={submitting}
              aria-describedby="owners-hint"
            />
            <p id="owners-hint" className={styles.hint}>
              Separate multiple owners with commas
            </p>
          </div>

          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}

          <button type="submit" className="btn-default btn-primary" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create Collection'}
          </button>
        </form>
      </div>
    </div>
  );
}

const meta: Meta = {
  title: 'Components/CreateCollection',
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;

export const Default: StoryObj = {
  render: () => <CreateCollectionDemo />,
};

/** The copy and top-aligned layout used on /collections/new, when the user already has a collection. */
export const AdditionalCollection: StoryObj = {
  render: () => (
    <CreateCollectionDemo
      compact
      title="Start another collection"
      description="It gets its own sets, owners, and share link."
    />
  ),
};

export const WithError: StoryObj = {
  render: () => (
    <CreateCollectionDemo
      name="My Collection"
      owners="Ryan"
      error="Network error: Failed to create collection"
    />
  ),
};

export const Loading: StoryObj = {
  render: () => (
    <CreateCollectionDemo name="The Graves Collection" owners="Ryan, Alyssa" submitting />
  ),
};
