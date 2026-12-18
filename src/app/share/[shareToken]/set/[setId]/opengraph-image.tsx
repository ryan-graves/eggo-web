import { ImageResponse } from 'next/og';
import { getPublicCollectionSummary, getPublicSetSummary } from '@/lib/supabase/publicShare';
import { PREVIEW_COLOR, PREVIEW_SIZE, toPreviewThumbnail } from '@/lib/share/previewImage';

export const alt = 'A Lego set shared on Eggo';
export const size = PREVIEW_SIZE;
export const contentType = 'image/png';

const PICTURE_SIZE = 460;

/** Link preview for one set of a shared collection: its picture beside its name. */
export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ shareToken: string; setId: string }>;
}): Promise<ImageResponse> {
  const { shareToken, setId } = await params;
  const [collection, set] = await Promise.all([
    getPublicCollectionSummary(shareToken),
    getPublicSetSummary(shareToken, setId),
  ]);
  const picture = set?.imageUrl ? await toPreviewThumbnail(set.imageUrl, PICTURE_SIZE * 2) : null;

  const title = set?.name ?? 'A catalog for your Lego collection';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 56,
          padding: 64,
          backgroundColor: PREVIEW_COLOR.background,
          color: PREVIEW_COLOR.text,
        }}
      >
        {picture && (
          <div
            style={{
              width: PICTURE_SIZE + 40,
              height: PICTURE_SIZE + 40,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              backgroundColor: PREVIEW_COLOR.tile,
              border: `2px solid ${PREVIEW_COLOR.border}`,
              borderRadius: 32,
            }}
          >
            <img src={picture} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ fontSize: 34 }}>Eggo</div>
          {set && (
            <div style={{ marginTop: 28, fontSize: 30, color: PREVIEW_COLOR.muted }}>
              {`#${set.setNumber}`}
            </div>
          )}
          <div
            style={{
              marginTop: 8,
              fontSize: title.length > 24 ? 52 : 68,
              letterSpacing: -1.5,
              lineHeight: 1.08,
            }}
          >
            {title}
          </div>
          {collection && set && (
            <div style={{ marginTop: 20, fontSize: 30, color: PREVIEW_COLOR.muted }}>
              {collection.name}
            </div>
          )}
        </div>
      </div>
    ),
    size
  );
}
