'use client';

import { useCallback } from 'react';
import Image from 'next/image';
import styles from './SetImage.module.css';

interface SetImageProps {
  /** The set's picture, or nothing when it has none. */
  src: string | null | undefined;
  alt: string;
  /** Passed to next/image; the picture always fills its positioned parent. */
  sizes: string;
}

const settle = (event: React.SyntheticEvent<HTMLImageElement>): void => {
  delete event.currentTarget.dataset.pending;
};

/**
 * A set's picture as cards show it: contained in its parent, fading in when it
 * arrives over the network, with a brick mark standing in when there is none.
 * A picture that is already there (cached, or loaded before hydration) is shown
 * at once, so returning to a list doesn't replay the fade on every card.
 */
export function SetImage({ src, alt, sizes }: SetImageProps): React.JSX.Element {
  // Marked on the element rather than in state: the ref runs before the first
  // paint, so a picture still on its way starts hidden without a re-render.
  const watch = useCallback((image: HTMLImageElement | null): void => {
    if (image && !image.complete) image.dataset.pending = '';
  }, []);

  if (!src) {
    return <span className={styles.placeholder} role="img" aria-label="No image" />;
  }

  return (
    <Image
      ref={watch}
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className={styles.image}
      onLoad={settle}
      onError={settle}
    />
  );
}
