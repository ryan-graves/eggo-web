'use client';

import styles from './FilterTags.module.css';

interface FilterTag {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

interface FilterTagsProps {
  tags: FilterTag[];
}

/**
 * The active filters as removable chips. Each chip is one button, so the
 * whole capsule is the target, not just its close mark.
 */
export function FilterTags({ tags }: FilterTagsProps): React.JSX.Element | null {
  if (tags.length === 0) return null;

  return (
    <div className={styles.container}>
      {tags.map((tag) => (
        <button
          key={tag.key}
          type="button"
          onClick={tag.onRemove}
          className={styles.tag}
          aria-label={`Remove ${tag.label}: ${tag.value}`}
        >
          <span className={styles.tagLabel}>{tag.label}:</span>
          <span className={styles.tagValue}>{tag.value}</span>
          <svg
            className={styles.removeIcon}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      ))}
    </div>
  );
}
