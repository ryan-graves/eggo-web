'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useCollection } from '@/hooks/useCollection';
import { Header } from '@/components/Header';
import { StatusControl } from '@/components/StatusControl';
import { formatDateForDisplay } from '@/lib/date';
import { formatUsd, getMarketValue } from '@/lib/pricing';
import { ANALYTICS_EXCLUDE_CLASS } from '@/lib/analytics';
import { normalizeSetNumber } from '@/lib/providers/bricksetMapping';
import { LAST_BROWSE_PATH_KEY, useNavigation } from '@/hooks/useNavigation';
import { SET_IMAGE_VT_NAME, SET_NAME_VT_NAME } from '@/lib/viewTransitions';
import styles from './page.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';
import { usePageTitle } from '@/hooks/usePageTitle';

function SetDetailLoading(): React.JSX.Element {
  return (
    <div className={styles.page}>
      <Header variant="detail" />
      <div className="page-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        Loading set…
      </div>
    </div>
  );
}

function SetDetailContent(): React.JSX.Element {
  const params = useParams();
  const { navigateTo, router } = useNavigation();
  const { sets, isInitializing, isSwitchingCollection } = useCollection();
  const [imageLoaded, setImageLoaded] = useState(false);

  const setId = params.id as string;
  const set = sets.find((s) => s.id === setId);
  usePageTitle(set?.name);

  // Prefetch the back navigation target for instant return
  useEffect(() => {
    const lastBrowsePath =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(LAST_BROWSE_PATH_KEY) : null;
    router.prefetch(lastBrowsePath || '/home');
  }, [router]);

  const openEdit = () => {
    navigateTo(`/set/${setId}/edit`);
  };

  // A collection switch (e.g. right after moving this set) keeps the previous
  // list on screen until the new one arrives, so wait rather than judging
  // "not found" against the wrong collection.
  if (isInitializing || isSwitchingCollection) {
    return <SetDetailLoading />;
  }

  if (!set) {
    return (
      <div className={styles.page}>
        <Header variant="detail" />
        <div className={styles.notFound}>
          <h1>Set Not Found</h1>
          <p>The set you&apos;re looking for doesn&apos;t exist or has been removed.</p>
          <Link href="/home" className="btn-default btn-primary">
            <ButtonGlass />
            Back to Collection
          </Link>
        </div>
      </div>
    );
  }

  const imageUrl = set.customImageUrl || set.imageUrl;

  // Distilled metadata line: skip missing fields and collapse separators.
  const metadataParts: React.ReactNode[] = [];
  if (set.pieceCount) {
    metadataParts.push(
      <span key="pieces">{set.pieceCount.toLocaleString()} pieces</span>
    );
  }
  if (set.year) metadataParts.push(<span key="year">{set.year}</span>);
  if (set.theme) {
    const themeLabel = set.subtheme ? `${set.theme} › ${set.subtheme}` : set.theme;
    const themeHref = `/all?theme=${encodeURIComponent(set.theme)}`;
    metadataParts.push(
      <Link key="theme" href={themeHref} className={styles.themeLink}>
        {themeLabel}
      </Link>
    );
  }
  // Brickset has a page for nearly every set whatever source we used, so the
  // link doesn't depend on dataSource. dataSourceId keeps the "number-variant"
  // both providers report (setNumber drops the variant for display), so a
  // 6075-2 doesn't land on 6075-1; sets without one fall back to the number.
  const bricksetHref = `https://brickset.com/sets/${encodeURIComponent(
    set.dataSourceId ?? normalizeSetNumber(set.setNumber)
  )}`;
  metadataParts.push(
    <a
      key="brickset"
      href={bricksetHref}
      target="_blank"
      rel="noopener noreferrer"
      className={`${styles.themeLink} ${styles.externalLink}`}
      aria-label="View on Brickset (opens in a new tab)"
    >
      Brickset
      <svg
        className={styles.externalIcon}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h7v7M13 3L3 13" />
      </svg>
    </a>
  );

  const marketValue = getMarketValue(set);
  const marketValueDate = set.marketValuesUpdatedAt
    ? new Date(set.marketValuesUpdatedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;
  const hasPrices = marketValue !== null || set.retailPrice !== undefined;

  const editButton = (
    <button
      type="button"
      onClick={openEdit}
      className={`btn-default btn-icon ${styles.headerAction}`}
      aria-label="Edit set"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    </button>
  );

  return (
    <div className={styles.page}>
      <Header variant="detail" title={set.name} rightContent={editButton} />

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
              <p
                className={styles.setNumber}
                aria-label={`Set number ${set.setNumber}`}
              >
                #{set.setNumber}
              </p>
              <h1
                className={styles.name}
                style={{ viewTransitionName: SET_NAME_VT_NAME }}
              >
                {set.name}
              </h1>
              <p className={styles.metadata}>
                {metadataParts.map((node, idx) => (
                  <span key={idx} className={styles.metadataItem}>
                    {idx > 0 && (
                      <span className={styles.metadataSep} aria-hidden="true">
                        {'·'}
                      </span>
                    )}
                    {node}
                  </span>
                ))}
              </p>
              {hasPrices && (
                <dl className={`${styles.prices} ${ANALYTICS_EXCLUDE_CLASS}`}>
                  {marketValue && (
                    <div className={styles.priceRow}>
                      <dt className={styles.priceLabel}>Market value</dt>
                      <dd className={styles.priceValue}>
                        {formatUsd(marketValue.amount)}
                        <span className={styles.priceNote}>
                          {marketValue.condition === 'new' ? 'Sealed' : 'Opened'}, BrickLink
                          {marketValueDate && <>, {marketValueDate}</>}
                        </span>
                      </dd>
                    </div>
                  )}
                  {set.retailPrice !== undefined && (
                    <div className={styles.priceRow}>
                      <dt className={styles.priceLabel}>Original retail</dt>
                      <dd className={styles.priceValue}>{formatUsd(set.retailPrice)}</dd>
                    </div>
                  )}
                </dl>
              )}
              <div className={styles.statusRow}>
                <StatusControl setId={set.id} currentStatus={set.status} />
              </div>
            </div>

            {/* Collection Story — narrative engine unchanged per design direction. */}
            {(set.owners.length > 0 || set.dateReceived || set.hasBeenAssembled) && (
              <div className={styles.story}>
                <p className={styles.storyText}>
                  {set.owners.length > 0 && set.dateReceived ? (
                    <>
                      {set.owners.join(' & ')} got this on {formatDateForDisplay(set.dateReceived)}
                      {set.occasion ? <> for {set.occasion}</> : <>, for fun</>}
                    </>
                  ) : set.owners.length > 0 ? (
                    <>
                      Belongs to {set.owners.join(' & ')}
                      {set.occasion && <> {'—'} {set.occasion}</>}
                    </>
                  ) : set.dateReceived ? (
                    <>
                      Got this on {formatDateForDisplay(set.dateReceived)}
                      {set.occasion ? <> for {set.occasion}</> : <>, for fun</>}
                    </>
                  ) : null}
                </p>
                {set.hasBeenAssembled && (
                  <span className={styles.builtBadge}>Built before</span>
                )}
              </div>
            )}

            {set.notes && (
              <section className={styles.notesSection}>
                <h2 className={styles.notesTitle}>Notes</h2>
                <p className={styles.notesContent}>{set.notes}</p>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function SetDetailPage(): React.JSX.Element {
  return (
    <Suspense fallback={<SetDetailLoading />}>
      <SetDetailContent />
    </Suspense>
  );
}
