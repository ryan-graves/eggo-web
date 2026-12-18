'use client';

import { SegmentedControl, type SegmentedOption } from '@/components/SegmentedControl';
import styles from './ViewToggle.module.css';

export type BrowseView = 'home' | 'all';

interface ViewToggleProps {
  value: BrowseView;
  onChange: (view: BrowseView) => void;
}

const OPTIONS: readonly SegmentedOption<BrowseView>[] = [
  {
    value: 'home',
    label: 'Home',
    icon: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
  },
  {
    value: 'all',
    label: 'All Sets',
    icon: (
      <>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
      </>
    ),
  },
];

/** The Home / All Sets switch in the browse toolbar. */
export function ViewToggle({ value, onChange }: ViewToggleProps): React.JSX.Element {
  return (
    <SegmentedControl
      label="View"
      value={value}
      options={OPTIONS}
      onChange={onChange}
      className={styles.toggle}
    />
  );
}
