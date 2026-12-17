import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonGlass } from '@/components/ButtonGlass';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound(): React.JSX.Element {
  return (
    <main className="page-message">
      <Link href="/" className="page-message-mark">
        Eggo
      </Link>
      <h1 className="page-message-title">This page doesn&apos;t exist</h1>
      <p className="page-message-text">
        The link may be out of date, or the address may have a typo in it.
      </p>
      <div className="page-message-actions">
        <Link href="/" className="btn-default btn-primary">
          <ButtonGlass />
          Go to Eggo
        </Link>
      </div>
    </main>
  );
}
