import type { Metadata } from 'next';
import { getPublicCollectionSummary, getPublicSetSummary } from '@/lib/supabase/publicShare';

interface ShareSetLayoutProps {
  children: React.ReactNode;
  params: Promise<{ shareToken: string; setId: string }>;
}

/** Tab title and link preview for one set of a shared collection. */
export async function generateMetadata({ params }: ShareSetLayoutProps): Promise<Metadata> {
  const { shareToken, setId } = await params;
  const [collection, set] = await Promise.all([
    getPublicCollectionSummary(shareToken),
    getPublicSetSummary(shareToken, setId),
  ]);
  if (!collection || !set) return {};

  const description = `Lego set ${set.setNumber} in ${collection.name}, shared on Eggo.`;

  return {
    // The collection layout above sets a plain title, which drops the root
    // layout's "%s · Eggo" template for this segment.
    title: { absolute: `${set.name} · Eggo` },
    description,
    openGraph: { type: 'website', siteName: 'Eggo', title: set.name, description },
    twitter: { card: 'summary_large_image', title: set.name, description },
  };
}

export default function ShareSetLayout({ children }: ShareSetLayoutProps): React.ReactNode {
  return children;
}
