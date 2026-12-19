import sharp from 'sharp';

/**
 * Shared pieces of the link-preview images drawn for shared collections and
 * their sets (the `opengraph-image.tsx` routes under `src/app/share`).
 */

export const PREVIEW_SIZE = { width: 1200, height: 630 };

// Raw values: the previews are drawn to a PNG, where the app's CSS tokens
// don't exist. They mirror the light theme's background, text and border
// colours. Text is set in the renderer's built-in font, which has one weight.
export const PREVIEW_COLOR = {
  background: '#fafafa',
  tile: '#ffffff',
  border: '#e4e4e7',
  text: '#18181b',
  muted: '#71717a',
};

const FETCH_TIMEOUT_MS = 4000;

/**
 * A set picture as a small PNG data URI. Cutouts are PNG or WebP and can be
 * several megabytes; the renderer wants small PNGs. Returns null for a picture
 * that can't be fetched or decoded, so the preview is drawn without it.
 */
export async function toPreviewThumbnail(url: string, maxSize: number): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) return null;
    const thumbnail = await sharp(Buffer.from(await response.arrayBuffer()))
      .resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();
    return `data:image/png;base64,${thumbnail.toString('base64')}`;
  } catch {
    return null;
  }
}
