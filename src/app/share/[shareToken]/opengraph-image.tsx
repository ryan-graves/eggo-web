import { ImageResponse } from 'next/og';
import { getPublicCollectionImages, getPublicCollectionSummary } from '@/lib/supabase/publicShare';
import { PREVIEW_COLOR, PREVIEW_SIZE, toPreviewThumbnail } from '@/lib/share/previewImage';

export const alt = 'A Lego collection shared on Eggo';
export const size = PREVIEW_SIZE;
export const contentType = 'image/png';

const MAX_PICTURES = 4;
const TILE_SIZE = 250;

/** Link preview for a shared collection: its name, its size, and its newest sets. */
export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ shareToken: string }>;
}): Promise<ImageResponse> {
  const { shareToken } = await params;
  const collection = await getPublicCollectionSummary(shareToken);

  const urls = collection ? await getPublicCollectionImages(collection.id, MAX_PICTURES) : [];
  const pictures = (
    await Promise.all(urls.map((url) => toPreviewThumbnail(url, TILE_SIZE * 2)))
  ).filter((picture): picture is string => picture !== null);

  const title = collection?.name ?? 'A catalog for your Lego collection';
  const detail = collection
    ? `${collection.setCount.toLocaleString('en-US')} ${collection.setCount === 1 ? 'set' : 'sets'}`
    : '';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 64,
          backgroundColor: PREVIEW_COLOR.background,
          color: PREVIEW_COLOR.text,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 34 }}>Eggo</div>
          <div
            style={{
              marginTop: 28,
              fontSize: title.length > 28 ? 64 : 84,
              letterSpacing: -2,
              lineHeight: 1.05,
            }}
          >
            {title}
          </div>
          <div style={{ marginTop: 16, fontSize: 34, color: PREVIEW_COLOR.muted }}>{detail}</div>
        </div>

        <div style={{ display: 'flex', gap: 24 }}>
          {pictures.map((picture, index) => (
            <div
              key={index}
              style={{
                width: TILE_SIZE,
                height: TILE_SIZE,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
                backgroundColor: PREVIEW_COLOR.tile,
                border: `2px solid ${PREVIEW_COLOR.border}`,
                borderRadius: 24,
              }}
            >
              <img
                src={picture}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
