'use client';

import { useId, useState } from 'react';
import { useCollection } from '@/hooks/useCollection';
import styles from './CreateCollection.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';

interface CreateCollectionProps {
  /** Heading above the form. Defaults to the first-run onboarding copy. */
  title?: string;
  /** Supporting line under the heading. Defaults to the onboarding copy. */
  description?: string;
  /**
   * Called after the collection exists and has become the active one. The
   * onboarding screen omits it because the browse layout unmounts this form
   * as soon as the user has a collection.
   */
  onCreated?: (collectionId: string) => void;
  /**
   * Drops the onboarding screen's vertical centering so the card sits at
   * the top of a page that already has a header.
   */
  compact?: boolean;
}

type CreateCollectionField = 'name' | 'owners';

interface CreateCollectionError {
  message: string;
  /** The field to fix, when the problem is one field's value. */
  field?: CreateCollectionField;
}

export function CreateCollection({
  title = 'Create Your Collection',
  description = 'Set up your Lego collection to start tracking your sets.',
  onCreated,
  compact = false,
}: CreateCollectionProps): React.JSX.Element {
  const { createNewCollection } = useCollection();
  const [name, setName] = useState('');
  const [ownersInput, setOwnersInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<CreateCollectionError | null>(null);
  const id = useId();
  const nameId = `${id}-name`;
  const ownersId = `${id}-owners`;
  const hintId = `${id}-owners-hint`;
  const errorId = `${id}-error`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError({ message: 'Please enter a collection name', field: 'name' });
      return;
    }

    const owners = ownersInput
      .split(',')
      .map((o) => o.trim())
      .filter((o) => o.length > 0);

    if (owners.length === 0) {
      setError({ message: 'Please enter at least one owner name', field: 'owners' });
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const collectionId = await createNewCollection(name.trim(), owners);
      onCreated?.(collectionId);
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : 'Failed to create collection' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nameInvalid = error?.field === 'name';
  const ownersInvalid = error?.field === 'owners';

  return (
    <div className={compact ? `${styles.container} ${styles.containerCompact}` : styles.container}>
      <div className={styles.card}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.description}>{description}</p>

        <form onSubmit={handleSubmit} className={`form-fields ${styles.form}`}>
          <div className="form-field">
            <label htmlFor={nameId} className="form-label">
              Collection Name
            </label>
            <input
              id={nameId}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., The Graves Collection"
              className="form-input"
              disabled={isSubmitting}
              aria-invalid={nameInvalid || undefined}
              aria-describedby={nameInvalid ? errorId : undefined}
            />
          </div>

          <div className="form-field">
            <label htmlFor={ownersId} className="form-label">
              Owners
            </label>
            <input
              id={ownersId}
              type="text"
              value={ownersInput}
              onChange={(e) => setOwnersInput(e.target.value)}
              placeholder="e.g., Ryan, Alyssa"
              className="form-input"
              disabled={isSubmitting}
              aria-invalid={ownersInvalid || undefined}
              aria-describedby={ownersInvalid ? `${hintId} ${errorId}` : hintId}
            />
            <p id={hintId} className={styles.hint}>
              Separate multiple owners with commas
            </p>
          </div>

          {error && (
            <p id={errorId} role="alert" className="form-error">
              {error.message}
            </p>
          )}

          <button type="submit" className="btn-default btn-primary" disabled={isSubmitting} data-glass-host="">
            <ButtonGlass />
            {isSubmitting ? 'Creating…' : 'Create Collection'}
          </button>
        </form>
      </div>
    </div>
  );
}
