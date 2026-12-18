import type { BrowseView } from '@/components/ViewToggle';
import type { HomeSkeletonSection } from '@/lib/homeSkeletonMemory';
import { AllSetsSkeleton } from './AllSetsSkeleton';
import { HomeSkeleton } from './HomeSkeleton';

interface BrowseSkeletonProps {
  /** Which browse view is loading. */
  view: BrowseView;
  /**
   * Home view: the collection's saved layout once known, or the layout
   * remembered from the last visit; the default layout otherwise.
   */
  sections?: HomeSkeletonSection[];
  /** Home view: reserve the Customize row, which only members see. */
  showCustomize?: boolean;
  /** Leave status badges out, as public pages that hide status do. */
  hideStatus?: boolean;
}

/**
 * Loading placeholder for the Home and All Sets views, shared by the
 * signed-in browse layout and the public share page. It mirrors the loaded
 * layout box for box so content doesn't jump when it arrives; the page
 * supplies its own header and toolbar (see ToolbarSkeleton).
 */
export function BrowseSkeleton({
  view,
  sections,
  showCustomize = false,
  hideStatus = false,
}: BrowseSkeletonProps): React.JSX.Element {
  return view === 'all' ? (
    <AllSetsSkeleton hideStatus={hideStatus} />
  ) : (
    <HomeSkeleton sections={sections} showCustomize={showCustomize} hideStatus={hideStatus} />
  );
}
