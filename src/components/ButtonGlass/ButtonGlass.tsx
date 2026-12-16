'use client';

import dynamic from 'next/dynamic';
import { usePrefersPlainGlass } from '@/hooks/usePrefersPlainGlass';

// The engine is WebGL2 and client-only, so it loads after the page is
// interactive. Until then, and wherever it can't run, the button keeps the
// look `.btn-primary` gives it.
const GlassLayer = dynamic(
  () => import('@/components/liquid-glass/glass-layer').then((module) => module.GlassLayer),
  { ssr: false }
);

/**
 * Turns a primary button into tinted glass: painted in the button's own fill,
 * with a lit rim and a drop shadow, swelling under the pointer and lighting up
 * where it is pressed. Render it as the first child of a `.btn-primary` element
 * that carries `data-glass-host`:
 *
 *   <button className="btn-default btn-primary" data-glass-host="">
 *     <ButtonGlass />
 *     Save
 *   </button>
 */
export function ButtonGlass(): React.JSX.Element {
  const prefersPlain = usePrefersPlainGlass();

  return <GlassLayer material="tinted" disabled={prefersPlain} />;
}
