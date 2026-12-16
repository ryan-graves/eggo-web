'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { PublicCollectionProvider, usePublicCollection } from '@/hooks/usePublicCollection';
import { resetScrollPosition, useScrollMemory } from '@/hooks/useScrollMemory';
import { SetList } from '@/components/SetList';
import { CollectionHome } from '@/components/CollectionHome';
import { BrowseSkeleton, ToolbarSkeleton } from '@/components/BrowseSkeleton';
import { PublicBanner } from '@/components/PublicBanner';
import { Header } from '@/components/Header';
import { ViewToggle, type BrowseView } from '@/components/ViewToggle';
import styles from './page.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';

/** SessionStorage key prefix for the public page's remembered view, per share token. */
const PUBLIC_VIEW_PREFIX = 'eggo_share_view:';

/**
 * SessionStorage key prefix for whether a share has a Home view, per share
 * token. Only the loading skeleton reads it: the collection (and with it the
 * setting) is refetched on every visit, including each return from a set.
 */
const PUBLIC_HAS_HOME_PREFIX = 'eggo_share_has_home:';

function readRememberedView(shareToken: string): BrowseView {
  try {
    return sessionStorage.getItem(`${PUBLIC_VIEW_PREFIX}${shareToken}`) === 'all' ? 'all' : 'home';
  } catch {
    return 'home';
  }
}

function readRememberedHasHome(shareToken: string): boolean {
  try {
    return sessionStorage.getItem(`${PUBLIC_HAS_HOME_PREFIX}${shareToken}`) === 'true';
  } catch {
    return false;
  }
}

function subscribeToNothing(): () => void {
  return () => {};
}

function PublicCollectionContent(): React.JSX.Element {
  const { collection, sets, isLoading, error, shareToken } = usePublicCollection();
  const pathname = usePathname();
  // The view is remembered per tab so coming back from a set (this page
  // remounts) lands on the same view, with its own scroll position.
  const [activeView, setActiveView] = useState<BrowseView>(() => readRememberedView(shareToken));
  useEffect(() => {
    try {
      sessionStorage.setItem(`${PUBLIC_VIEW_PREFIX}${shareToken}`, activeView);
    } catch {
      // Storage unavailable: the view just resets on return.
    }
  }, [shareToken, activeView]);

  // A home section's "View All" opens All Sets on that section's query. Both
  // views share this URL, so the query is handed to SetList rather than put
  // in a link. The toggle clears it: All Sets opened from there starts
  // unfiltered, as it always has.
  const [allSetsQuery, setAllSetsQuery] = useState<string | undefined>(undefined);
  const mainRef = useRef<HTMLElement>(null);
  const handleViewChange = (view: BrowseView): void => {
    setAllSetsQuery(undefined);
    setActiveView(view);
  };
  const handleViewAll = useCallback(
    (query: string): void => {
      setAllSetsQuery(query);
      setActiveView('all');
      // The list starts at its top, now and on a later return from a set.
      resetScrollPosition(`${pathname}:all`);
      window.scrollTo({ top: 0, behavior: 'instant' });
      // The button that was pressed leaves with the Home view; keep keyboard
      // and screen-reader focus on the content that replaced it.
      mainRef.current?.focus({ preventScroll: true });
    },
    [pathname]
  );

  // Until the collection arrives, the skeleton goes by what this tab last saw
  // for the share. Read as an external store so the server render and
  // hydration agree (no Home view) before the remembered value applies.
  const rememberedHasHome = useSyncExternalStore(
    subscribeToNothing,
    () => readRememberedHasHome(shareToken),
    () => false
  );
  const showHomeView = collection
    ? (collection.publicViewSettings?.showHomeView ?? false)
    : rememberedHasHome;
  useEffect(() => {
    if (!collection) return;
    try {
      sessionStorage.setItem(`${PUBLIC_HAS_HOME_PREFIX}${shareToken}`, String(showHomeView));
    } catch {
      // Storage unavailable: the next skeleton assumes no Home view.
    }
  }, [shareToken, collection, showHomeView]);

  const currentView: BrowseView = showHomeView && activeView === 'home' ? 'home' : 'all';
  // Saving pauses while the skeleton is up: it is shorter than the page.
  useScrollMemory(pathname, {
    paused: isLoading,
    ready: !isLoading && !!collection,
    key: `${pathname}:${currentView}`,
  });

  if (!isLoading && (error || !collection)) {
    return (
      <div className={styles.page}>
        <div className={styles.error}>
          <h1>Collection Not Found</h1>
          <p>{error || 'This collection is not available or is no longer public.'}</p>
          <Link href="/" className="btn-default btn-primary" data-glass-host="">
            <ButtonGlass />
            Start Your Own Collection
          </Link>
        </div>
      </div>
    );
  }

  const viewSettings = collection?.publicViewSettings;
  const hideStatus = viewSettings ? !(viewSettings.showStatus ?? true) : false;
  const linkPrefix = `/share/${shareToken}/set`;

  // The same shell while loading and once loaded: the header and toolbar are
  // real as soon as the collection is known (it arrives before its sets), and
  // the sets' place is held by the shared browse skeleton.
  return (
    <div className={styles.page}>
      <Header
        variant="main"
        leftContent={
          <div className={styles.collectionPill}>
            {collection ? (
              <span className={styles.collectionName}>{collection.name}</span>
            ) : (
              <span className={`${styles.collectionName} ${styles.collectionNamePending}`} />
            )}
          </div>
        }
        rightContent={
          <Link href="/" className="btn-default btn-primary" data-glass-host="">
            <ButtonGlass />
            Sign Up
          </Link>
        }
      />

      <main ref={mainRef} tabIndex={-1} className={`${styles.main} content-column`}>
        {showHomeView && (
          <div className={styles.toolbar}>
            {collection ? (
              <ViewToggle value={activeView} onChange={handleViewChange} />
            ) : (
              <ToolbarSkeleton />
            )}
          </div>
        )}

        {isLoading || !collection ? (
          <BrowseSkeleton
            view={currentView}
            sections={collection?.homeSections}
            hideStatus={hideStatus}
          />
        ) : currentView === 'home' ? (
          <CollectionHome
            sets={sets}
            sections={collection.homeSections}
            readOnly
            linkPrefix={linkPrefix}
            hideStatus={hideStatus}
            onViewAll={handleViewAll}
          />
        ) : (
          <SetList
            sets={sets}
            availableOwners={collection.owners}
            linkPrefix={linkPrefix}
            viewSettings={viewSettings}
            emptyMessage="This collection is empty."
            initialQuery={allSetsQuery}
          />
        )}
      </main>

      <PublicBanner />
    </div>
  );
}

export default function PublicCollectionPage(): React.JSX.Element {
  const params = useParams();
  const shareToken = params.shareToken as string;

  return (
    <PublicCollectionProvider shareToken={shareToken}>
      <PublicCollectionContent />
    </PublicCollectionProvider>
  );
}
