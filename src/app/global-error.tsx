'use client';

import './globals.css';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Replaces the root layout when it fails, so nothing the layout provides is
 * here: no providers, no web font, no saved colour mode. The page follows the
 * system colour scheme and uses plain shared classes only.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps): React.JSX.Element {
  return (
    <html lang="en">
      <body>
        <main className="page-message">
          <h1 className="page-message-title">Something went wrong</h1>
          <p className="page-message-text">{error.message || 'An unexpected error occurred.'}</p>
          {error.digest && <p className="page-message-detail">Error ID: {error.digest}</p>}
          <div className="page-message-actions">
            <button type="button" onClick={reset} className="btn-default btn-primary">
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
