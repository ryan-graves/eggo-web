'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { PublicCollectionProvider, usePublicCollection } from '@/hooks/usePublicCollection';
import { PublicBanner } from '@/components/PublicBanner';
import { Header } from '@/components/Header';
import { STATUS_LABELS } from '@/components/StatusPicker';
import { formatDateForDisplay } from '@/lib/date';
import { SET_IMAGE_VT_NAME, SET_NAME_VT_NAME } from '@/lib/viewTransitions';
import styles from './page.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';

function PublicSetDetailContent(): React.JSX.Element {
  const params = useParams();
  const router = useRouter();
  const { collection, sets, isLoading, error, shareToken } = usePublicCollection();
  const [imageLoaded, setImageLoaded] = useState(false);

  const setId = params.setId as string;
  const set = sets.find((s) => s.id === setId);

  if (isLoading) {
    return (
      <div className={styles.page}>
        <Header variant="detail" onBack={() => router.back()} />
        <div className="page-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Loading set…
        </div>
      </div>
    );
  }

  if (error || !collection) {
    return (
      <div className={styles.page}>
        <div className={styles.notFound}>
          <h1>Collection Not Found</h1>
          <p>This collection is not available or is no longer public.</p>
          <Link href="/" className="btn-default btn-primary" data-glass-host="">
            <ButtonGlass />
            Start Your Own Collection
          </Link>
        </div>
      </div>
    );
  }

  if (!set) {
    return (
      <div className={styles.page}>
        <Header variant="detail" onBack={() => router.push(`/share/${shareToken}`)} />
        <div className={styles.notFound}>
          <h1>Set Not Found</h1>
          <p>The set you&apos;re looking for doesn&apos;t exist or has been removed.</p>
          <Link href={`/share/${shareToken}`} className="btn-default btn-primary" data-glass-host="">
            <ButtonGlass />
            Back to Collection
          </Link>
        </div>
      </div>
    );
  }

  const viewSettings = collection.publicViewSettings;
  const showOwner = viewSettings?.showOwner ?? true;
  const showDateReceived = viewSettings?.showDateReceived ?? true;
  const showOccasion = viewSettings?.showOccasion ?? true;
  const showNotes = viewSettings?.showNotes ?? true;
  // Same switch the shared list reads to hide status badges on its cards.
  const showStatus = viewSettings?.showStatus ?? true;

  const imageUrl = set.customImageUrl || set.imageUrl;

  // Same distilled metadata line as the owner's detail page: skip missing
  // fields and collapse separators.
  const metadataParts: string[] = [];
  if (set.pieceCount) metadataParts.push(`${set.pieceCount.toLocaleString()} pieces`);
  if (set.year) metadataParts.push(String(set.year));
  if (set.theme) {
    metadataParts.push(set.subtheme ? `${set.theme} › ${set.subtheme}` : set.theme);
  }

  // Build story text based on visibility settings
  const buildStoryText = () => {
    const parts: string[] = [];

    if (showOwner && set.owners.length > 0 && showDateReceived && set.dateReceived) {
      parts.push(`${set.owners.join(' & ')} got this on ${formatDateForDisplay(set.dateReceived)}`);
      if (showOccasion && set.occasion) {
        parts.push(`for ${set.occasion}`);
      }
    } else if (showOwner && set.owners.length > 0) {
      parts.push(`Belongs to ${set.owners.join(' & ')}`);
      if (showOccasion && set.occasion) {
        parts.push(`— ${set.occasion}`);
      }
    } else if (showDateReceived && set.dateReceived) {
      parts.push(`Got this on ${formatDateForDisplay(set.dateReceived)}`);
      if (showOccasion && set.occasion) {
        parts.push(`for ${set.occasion}`);
      }
    } else if (showOccasion && set.occasion) {
      parts.push(set.occasion);
    }

    return parts.join(' ');
  };

  const storyText = buildStoryText();
  const hasStory = storyText || set.hasBeenAssembled;

  return (
    <div className={styles.page}>
      <Header variant="detail" title={set.name} onBack={() => router.back()} />

      <main className={styles.main}>
        <div className={styles.content}>
          <div
            className={styles.imageSection}
            style={{ viewTransitionName: SET_IMAGE_VT_NAME }}
          >
            <div className={styles.imageContainer}>
              {imageUrl ? (
                <>
                  {!imageLoaded && (
                    <div className={`${styles.imageSkeleton} skeleton-shimmer`} />
                  )}
                  <Image
                    src={imageUrl}
                    alt={set.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 400px"
                    className={`${styles.image} ${imageLoaded ? styles.imageLoaded : ''}`}
                    priority
                    onLoad={() => setImageLoaded(true)}
                  />
                </>
              ) : (
                <div className={styles.placeholder}>No Image</div>
              )}
            </div>
          </div>

          <div className={styles.details}>
            <div className={styles.heading}>
              <p className={styles.setNumber} aria-label={`Set number ${set.setNumber}`}>
                #{set.setNumber}
              </p>
              <h1
                className={styles.name}
                style={{ viewTransitionName: SET_NAME_VT_NAME }}
              >
                {set.name}
              </h1>
              {metadataParts.length > 0 && (
                <p className={styles.metadata}>
                  {metadataParts.map((part, idx) => (
                    <span key={idx} className={styles.metadataItem}>
                      {idx > 0 && (
                        <span className={styles.metadataSep} aria-hidden="true">
                          {'·'}
                        </span>
                      )}
                      {part}
                    </span>
                  ))}
                </p>
              )}
              {showStatus && (
                <div className={styles.statusRow}>
                  <span className={`status-badge status-${set.status}`}>
                    {STATUS_LABELS[set.status]}
                  </span>
                </div>
              )}
            </div>

            {hasStory && (
              <div className={styles.story}>
                {storyText && <p className={styles.storyText}>{storyText}</p>}
                {set.hasBeenAssembled && (
                  <span className={styles.builtBadge}>Built before</span>
                )}
              </div>
            )}

            {showNotes && set.notes && (
              <section className={styles.notesSection}>
                <h2 className={styles.notesTitle}>Notes</h2>
                <p className={styles.notesContent}>{set.notes}</p>
              </section>
            )}
          </div>
        </div>
      </main>

      <PublicBanner />
    </div>
  );
}

export default function PublicSetDetailPage(): React.JSX.Element {
  const params = useParams();
  const shareToken = params.shareToken as string;

  return (
    <PublicCollectionProvider shareToken={shareToken}>
      <PublicSetDetailContent />
    </PublicCollectionProvider>
  );
}
