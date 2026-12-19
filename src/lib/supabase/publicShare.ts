import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from './config';

/**
 * Server-side reads of a publicly shared collection, for page metadata and
 * link-preview images. Uses the publishable key with no session, so RLS
 * answers exactly as it does for an anonymous visitor: only collections with
 * `is_public = true`, and only their sets.
 */

export interface PublicCollectionSummary {
  id: string;
  name: string;
  setCount: number;
}

export interface PublicSetSummary {
  name: string;
  setNumber: string;
  imageUrl: string | null;
}

const SHARE_TOKEN = /^[A-Za-z0-9]{12}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function anonymousClient(): SupabaseClient {
  return createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function getPublicCollectionSummary(
  shareToken: string
): Promise<PublicCollectionSummary | null> {
  if (!isSupabaseConfigured() || !SHARE_TOKEN.test(shareToken)) return null;
  const supabase = anonymousClient();

  const { data: collection, error } = await supabase
    .from('collections')
    .select('id, name')
    .eq('public_share_token', shareToken)
    .eq('is_public', true)
    .limit(1)
    .maybeSingle();
  if (error || !collection) return null;

  const { count } = await supabase
    .from('sets')
    .select('id', { count: 'exact', head: true })
    .eq('collection_id', collection.id);

  return { id: collection.id, name: collection.name, setCount: count ?? 0 };
}

export async function getPublicSetSummary(
  shareToken: string,
  setId: string
): Promise<PublicSetSummary | null> {
  if (!UUID.test(setId)) return null;
  const collection = await getPublicCollectionSummary(shareToken);
  if (!collection) return null;

  const { data, error } = await anonymousClient()
    .from('sets')
    .select('name, set_number, image_url, custom_image_url')
    .eq('id', setId)
    .eq('collection_id', collection.id)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;

  return {
    name: data.name,
    setNumber: data.set_number,
    imageUrl: data.custom_image_url ?? data.image_url ?? null,
  };
}

/**
 * Pictures for a collection's preview image: its most recently added sets
 * that have a processed cutout.
 */
export async function getPublicCollectionImages(
  collectionId: string,
  limit: number
): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await anonymousClient()
    .from('sets')
    .select('custom_image_url')
    .eq('collection_id', collectionId)
    .not('custom_image_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data.map((row) => row.custom_image_url as string);
}
