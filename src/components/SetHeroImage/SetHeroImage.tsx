'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cardPictureFor } from '@/lib/viewTransitions';
import styles from './SetHeroImage.module.css';

interface SetHeroImageProps {
  setId: string;
  /** The set's picture, or nothing when it has none. */
  src: string | null | undefined;
  alt: string;
}

/**
 * The large picture on a set's detail page; fills its positioned, square
 * parent. Arriving from the set's card, the card's own picture (already in
 * memory) stands in at once and the full-size one fades in over it, so the
 * page fades in with the set already showing rather than a loading block.
 * Arriving any other way, a skeleton block holds the space until the picture loads.
 */
export function SetHeroImage({ setId, src, alt }: SetHeroImageProps): React.JSX.Element {
  const [loaded, setLoaded] = useState(false);
  const [preview] = useState(() => cardPictureFor(setId));

  if (!src) {
    return <div className={styles.placeholder}>No Image</div>;
  }

  return (
    <div className={styles.frame}>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- the exact file the card already loaded; next/image would pick another size and fetch it
        <img
          src={preview}
          alt=""
          aria-hidden="true"
          className={`${styles.preview} ${loaded ? styles.previewDone : ''}`}
        />
      ) : (
        !loaded && <div className={`${styles.skeleton} skeleton-block skeleton-sheen`} />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 768px) 100vw, 400px"
        className={`${styles.image} ${loaded ? styles.imageLoaded : ''}`}
        priority
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}
