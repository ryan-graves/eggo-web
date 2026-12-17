'use client';

import { useState } from 'react';
import Image from 'next/image';
import { morphPictureFor } from '@/lib/viewTransitions';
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
 * card-to-page morph lands on the set rather than on a loading block. Arriving
 * any other way, a shimmer holds the space until the picture loads.
 */
export function SetHeroImage({ setId, src, alt }: SetHeroImageProps): React.JSX.Element {
  const [loaded, setLoaded] = useState(false);
  const [preview] = useState(() => morphPictureFor(setId));

  if (!src) {
    return <div className={styles.placeholder}>No Image</div>;
  }

  return (
    <>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- the exact file the card already loaded; next/image would pick another size and fetch it
        <img
          src={preview}
          alt=""
          aria-hidden="true"
          className={`${styles.preview} ${loaded ? styles.previewDone : ''}`}
        />
      ) : (
        !loaded && <div className={`${styles.skeleton} skeleton-shimmer`} />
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
    </>
  );
}
