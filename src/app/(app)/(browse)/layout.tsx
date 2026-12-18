'use client';

import { useState, useEffect, useMemo, Suspense, useSyncExternalStore, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useCollection } from '@/hooks/useCollection';
import { Header } from '@/components/Header';
import { CreateCollection } from '@/components/CreateCollection';
import { CollectionSelector } from '@/components/CollectionSelector';
import { BrowseSkeleton, ToolbarSkeleton } from '@/components/BrowseSkeleton';
import { ViewToggle, type BrowseView } from '@/components/ViewToggle';
import { LAST_BROWSE_PATH_KEY, useNavigation } from '@/hooks/useNavigation';
import {
  resetScrollPosition,
  useSavedScrollPosition,
  useScrollMemory,
} from '@/hooks/useScrollMemory';
import { useSkeletonHandoff } from '@/hooks/useSkeletonHandoff';
import { navigateWithTransition } from '@/lib/viewTransitions';
import { parseHomeSkeleton, readStoredHomeSkeleton } from '@/lib/homeSkeletonMemory';
import styles from './page.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';
import { usePageTitle } from '@/hooks/usePageTitle';

/**
 * How long the view toggle keeps the current view up before falling back to
 * the other view's skeleton. Past the route transition's own patience
 * (lib/viewTransitions), so the two never overlap.
 */
const SLOW_SWITCH_MS = 400;

interface CollectionLayoutProps {
  children: React.ReactNode;
}

function SkeletonHeader(): React.JSX.Element {
  // Render the real Header so the loading state shares its chrome (sticky
  // bar, border, radius, content-width cap) and can't drift from it. The
  // "Eggo" wordmark is static, so it shows immediately; only the dynamic
  // collection selector and avatar are skeletoned.
  return (
    <Header
      variant="main"
      leftContent={<div className={styles.skeletonSelector} />}
      rightContent={<div className={styles.skeletonAvatar} />}
    />
  );
}

function subscribeToNothing(): () => void {
  return () => {};
}

function CollectionSkeleton({ view }: { view: BrowseView }): React.JSX.Element {
  // Home as it looked last time, so the skeleton has the page's real shape
  // before the collection is known. Read as an external store so the server
  // render and hydration agree (the default layout) before it applies.
  const storedHome = useSyncExternalStore(subscribeToNothing, readStoredHomeSkeleton, () => null);
  const rememberedHome = useMemo(() => parseHomeSkeleton(storedHome), [storedHome]);
  // Where the view was left (a reload, a restored tab): the skeleton stands
  // in for the page at that position rather than at the top.
  const scrollTop = useSavedScrollPosition(view === 'all' ? '/all' : '/home');

  return (
    <div className={styles.page}>
      <SkeletonHeader />
      <main className={`${styles.main} content-column`}>
        <div className={styles.toolbar}>
          <ToolbarSkeleton showAddButton />
        </div>
        <BrowseSkeleton
          view={view}
          sections={rememberedHome}
          showCustomize
          scrollTop={scrollTop}
        />
      </main>
    </div>
  );
}

function SuspenseFallback(): React.JSX.Element {
  // Check path directly since we can't use hooks in fallback
  const isAllSets = typeof window !== 'undefined' && window.location.pathname === '/all';
  return <CollectionSkeleton view={isAllSets ? 'all' : 'home'} />;
}

function CollectionError(): React.JSX.Element {
  return (
    <div className={styles.errorState}>
      <h2 className={styles.errorTitle}>We couldn’t load your collection</h2>
      <p className={styles.errorBody}>
        Something went wrong while loading. Check your connection and try again.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="btn-default btn-primary"
      >
        <ButtonGlass />
        Try again
      </button>
    </div>
  );
}

function CollectionLayoutContent({ children }: CollectionLayoutProps): React.JSX.Element {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { navigateTo } = useNavigation();
  const { user } = useAuth();
  const { collections, activeCollection, setActiveCollection, sets, isInitializing, collectionsError, collectionsEverLoaded, setsError } = useCollection();
  usePageTitle(activeCollection?.name);
  const [isPending, startTransition] = useTransition();
  const [pendingView, setPendingView] = useState<BrowseView | null>(null);

  const actualIsAllSets = pathname === '/all';
  // Use pending view during transition, fall back to actual path
  const isAllSetsView = isPending && pendingView !== null ? pendingView === 'all' : actualIsAllSets;

  // Store the current browse path, including any active filter query, so set
  // detail pages can return to the same filtered view.
  useEffect(() => {
    const query = searchParams.toString();
    sessionStorage.setItem(
      LAST_BROWSE_PATH_KEY,
      query ? `${pathname}?${query}` : pathname
    );
  }, [pathname, searchParams]);

  // The skeleton dissolves into the page rather than being cut to it.
  const showSkeleton = useSkeletonHandoff(isInitializing);

  // The view toggle dissolves one view into the other. A view that isn't
  // ready by the time that transition gives up gets its skeleton instead.
  const [slowView, setSlowView] = useState<BrowseView | null>(null);
  useEffect(() => {
    if (!isPending || pendingView === null) return;
    const timer = window.setTimeout(() => setSlowView(pendingView), SLOW_SWITCH_MS);
    return () => window.clearTimeout(timer);
  }, [isPending, pendingView]);
  const showSwitchSkeleton = useSkeletonHandoff(
    isPending && pendingView !== null && slowView === pendingView
  );

  // Restore scroll when returning to a browse view (e.g. back from a set
  // detail page). Saving pauses during the view toggle's transition, whose
  // skeleton shrinks the page and would record a clamped position.
  useScrollMemory(pathname, { paused: isPending, ready: !showSkeleton });

  // Prefetch the routes reachable from here, for instant navigation: a route
  // transition only plays for a route that is ready within a few frames.
  useEffect(() => {
    router.prefetch('/home');
    router.prefetch('/all');
    router.prefetch('/settings');
    router.prefetch('/add-set');
    router.prefetch('/collection-settings');
  }, [router]);

  // Prefetch all set detail routes and preload images for instant navigation.
  // `kind: 'full'` because the route is rendered per request: the default
  // prefetch stops at its shell and the click would still wait on the server.
  useEffect(() => {
    if (sets.length === 0) return;

    const prefetchSets = () => {
      for (const set of sets) {
        router.prefetch(`/set/${set.id}`, { kind: 'full' });

        // Preload the set image into the browser cache
        const imageUrl = set.customImageUrl || set.imageUrl;
        if (imageUrl) {
          const img = new window.Image();
          img.src = imageUrl;
        }
      }
    };

    // Use requestIdleCallback to avoid blocking the main thread
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetchSets);
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(prefetchSets, 200);
    return () => clearTimeout(id);
  }, [sets, router]);

  const handleViewChange = (view: BrowseView) => {
    const targetPath = view === 'all' ? '/all' : '/home';
    if (pathname === targetPath) return;

    // Track pending view for immediate visual feedback
    setPendingView(view);
    setSlowView(null);
    // The toggle lands at the top by design; a later return should too.
    resetScrollPosition(targetPath);

    // A React transition keeps the current view up until the other is ready,
    // and the view transition dissolves between the two.
    navigateWithTransition(
      'switch',
      () => {
        startTransition(() => {
          router.push(targetPath);
        });
      },
      targetPath
    );
  };

  const openAddForm = () => {
    navigateTo('/add-set');
  };

  const avatarLink = user?.user_metadata?.avatar_url ? (
    <Link
      href="/settings"
      className={styles.avatarLink}
      onClick={(event) => {
        // Plain clicks go through navigateTo for the route transition; a
        // modified click (new tab, new window) is left to the link.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigateTo('/settings');
      }}
    >
      <Image
        src={user.user_metadata?.avatar_url}
        alt=""
        width={32}
        height={32}
        className={styles.avatar}
        referrerPolicy="no-referrer"
      />
    </Link>
  ) : null;

  if (showSkeleton) {
    return <CollectionSkeleton view={pathname === '/all' ? 'all' : 'home'} />;
  }

  // A collections load that has never succeeded leaves nothing to work with —
  // show a full-page error. Once collections have loaded at least once, a later
  // refetch failure falls through to the normal shell (or the create-collection
  // screen). A failed sets load is likewise handled inside the shell.
  if (collectionsError && !collectionsEverLoaded) {
    return (
      <div className={styles.page}>
        <Header variant="main" rightContent={avatarLink} />
        <CollectionError />
      </div>
    );
  }

  if (collections.length === 0) {
    return (
      <div className={styles.page}>
        <Header variant="main" rightContent={avatarLink} />
        <CreateCollection />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Header
        variant="main"
        leftContent={
          <CollectionSelector
            collections={collections}
            activeCollection={activeCollection}
            onSelect={setActiveCollection}
            onCreateClick={() => navigateTo('/collections/new')}
            onSettingsClick={activeCollection ? () => navigateTo('/collection-settings') : undefined}
          />
        }
        rightContent={avatarLink}
      />

      <main className={`${styles.main} content-column`}>
        <div className={styles.toolbar}>
          <ViewToggle value={isAllSetsView ? 'all' : 'home'} onChange={handleViewChange} />
          <button
            type="button"
            onClick={openAddForm}
            className={`btn-default btn-primary ${styles.addButton}`}
          >
            <ButtonGlass />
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
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add Set
          </button>
        </div>

        {setsError ? (
          <CollectionError />
        ) : showSwitchSkeleton ? (
          <BrowseSkeleton
            view={isAllSetsView ? 'all' : 'home'}
            sections={activeCollection?.homeSections}
            showCustomize
          />
        ) : (
          children
        )}
      </main>

    </div>
  );
}

export default function CollectionLayout({ children }: CollectionLayoutProps): React.JSX.Element {
  return (
    <Suspense fallback={<SuspenseFallback />}>
      <CollectionLayoutContent>{children}</CollectionLayoutContent>
    </Suspense>
  );
}
