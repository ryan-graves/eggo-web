import type { Metadata } from 'next';
import { PublicCollectionProvider } from '@/hooks/usePublicCollection';
import { getPublicCollectionSummary } from '@/lib/supabase/publicShare';

interface ShareLayoutProps {
  children: React.ReactNode;
  params: Promise<{ shareToken: string }>;
}

/**
 * Tab title and link preview for a shared collection. A link that no longer
 * works keeps the site's default metadata.
 */
export async function generateMetadata({ params }: ShareLayoutProps): Promise<Metadata> {
  const { shareToken } = await params;
  const collection = await getPublicCollectionSummary(shareToken);
  if (!collection) return {};

  const description = `A Lego collection of ${collection.setCount.toLocaleString('en-US')} ${
    collection.setCount === 1 ? 'set' : 'sets'
  }, shared on Eggo.`;

  return {
    title: collection.name,
    description,
    openGraph: { type: 'website', siteName: 'Eggo', title: collection.name, description },
    twitter: { card: 'summary_large_image', title: collection.name, description },
  };
}

/**
 * The collection is loaded once here and shared by the list and every set
 * page under it, so opening a set and coming back never refetches it.
 */
export default async function ShareLayout({
  children,
  params,
}: ShareLayoutProps): Promise<React.JSX.Element> {
  const { shareToken } = await params;
  return <PublicCollectionProvider shareToken={shareToken}>{children}</PublicCollectionProvider>;
}
