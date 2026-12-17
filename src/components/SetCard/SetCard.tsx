'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { LegoSet } from '@/types';
import { SetImage } from '@/components/SetImage';
import { useNavigationLoading } from '@/hooks/useNavigationLoading';
import { navigateWithSetMorph } from '@/lib/viewTransitions';
import styles from './SetCard.module.css';

interface SetCardProps {
  set: LegoSet;
  compact?: boolean;
  /** Optional detail text shown below set number in compact mode */
  detail?: string;
  linkPrefix?: string; // e.g., '/share/abc123/set' for public links
  hideOwner?: boolean; // Hide owner in public view
  hideStatus?: boolean; // Hide status badge in public view
}

const STATUS_LABELS: Record<LegoSet['status'], string> = {
  unopened: 'Unopened',
  in_progress: 'In Progress',
  rebuild_in_progress: 'Rebuilding',
  assembled: 'Assembled',
  disassembled: 'Disassembled',
};

export function SetCard({ set, compact = false, detail, linkPrefix, hideOwner = false, hideStatus = false }: SetCardProps): React.JSX.Element {
  const imageUrl = set.customImageUrl || set.imageUrl;
  const href = linkPrefix ? `${linkPrefix}/${set.id}` : `/set/${set.id}`;
  // An owner's to-do marker, so it stays off public pages (which pass a linkPrefix).
  const needsProcessedImage = !linkPrefix && !!set.imageUrl && !set.customImageUrl;
  const { pendingHref } = useNavigationLoading();
  const isLoading = pendingHref === href;
  const cardClassName = `${styles.card} ${isLoading ? styles.cardLoading : ''}`;
  const router = useRouter();
  const linkRef = useRef<HTMLAnchorElement>(null);

  // Same morph hook as SetPlate: only the clicked card's image + name get a
  // view-transition-name (assigned on click) to morph into the detail hero.
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!linkRef.current) return;
    e.preventDefault();
    navigateWithSetMorph(linkRef.current, () => router.push(href));
  };

  // Fetch the whole set page as soon as a pointer or focus lands on the card.
  // The route is rendered per request, and the default prefetch stops at its
  // shell, so without this every click waits on the server and the morph
  // (which only plays for a page that is ready at once) is down to luck.
  const warmRoute = (): void => {
    router.prefetch(href, { kind: 'full' });
  };

  return (
    <Link
      ref={linkRef}
      href={href}
      onClick={handleClick}
      onPointerEnter={warmRoute}
      onFocus={warmRoute}
      className={cardClassName}
    >
      <div className={styles.imageContainer} data-vt-image>
        <div className={styles.imageInner}>
          <SetImage
            src={imageUrl}
            alt={set.name}
            sizes={compact ? '160px' : '(max-width: 768px) 50vw, 200px'}
          />
        </div>
        {needsProcessedImage && (
          <span className={styles.imageDot} role="img" aria-label="Missing processed image" />
        )}
      </div>

      <div className={styles.content}>
        <h3 className={styles.name} data-vt-name>
          {set.name}
        </h3>
        <p className={styles.setNumber}>#{set.setNumber}</p>

        {!compact && (
          <>
            <div className={styles.meta}>
              {!hideStatus && (
                <span className={`status-badge-sm status-${set.status}`}>
                  {STATUS_LABELS[set.status]}
                </span>
              )}
              {!hideOwner && set.owners.length > 0 && (
                <span className={styles.owner}>{set.owners.join(', ')}</span>
              )}
            </div>

            <div className={styles.details}>
              {set.pieceCount && <span>{set.pieceCount.toLocaleString()} pcs</span>}
              {set.theme && <span>{set.theme}</span>}
            </div>
          </>
        )}

        {compact && (
          <div className={styles.compactFooter}>
            {detail && <span className={styles.detail}>{detail}</span>}
            {!hideStatus && (
              <span className={`status-badge-sm status-${set.status} ${styles.statusCompact}`}>
                {STATUS_LABELS[set.status]}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
