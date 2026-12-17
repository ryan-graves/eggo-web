'use client';

import Link from 'next/link';
import { ButtonGlass } from '@/components/ButtonGlass';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps): React.JSX.Element {
  return (
    <main className="page-message">
      <h1 className="page-message-title">Something went wrong</h1>
      <p className="page-message-text">{error.message || 'An unexpected error occurred.'}</p>
      {error.digest && <p className="page-message-detail">Error ID: {error.digest}</p>}
      <div className="page-message-actions">
        <button type="button" onClick={reset} className="btn-default btn-primary">
          <ButtonGlass />
          Try again
        </button>
        <Link href="/" className="btn-default btn-secondary">
          Go home
        </Link>
      </div>
    </main>
  );
}
