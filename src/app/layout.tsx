import type { Metadata, Viewport } from 'next';
import { Radio_Canada_Big } from 'next/font/google';
import { Providers } from '@/components/Providers';
import './globals.css';

// Single typeface for the whole site. Radio Canada Big is a variable font
// (wght 400–700) — omitting `weight` loads the full axis, so hierarchy can
// lean on weight as well as size.
const radioCanadaBig = Radio_Canada_Big({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-radio-canada-big',
});

const SITE_TITLE = 'Eggo - Lego Collection Manager';
const SITE_DESCRIPTION = 'Track and manage your Lego set collection';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: SITE_TITLE, template: '%s · Eggo' },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'Eggo',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // No maximumScale / userScalable:false — both disable pinch-to-zoom,
  // which fails WCAG SC 1.4.4 (Resize Text). Double-tap zoom (the
  // misfire users complain about) is suppressed at the CSS layer
  // instead via `touch-action: manipulation` in globals.css, which
  // leaves pinch intact for accessibility.
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  // data-scroll-behavior lets Next suspend the smooth scrolling from
  // globals.css while it scrolls a new route to the top; without it the jump
  // from a scrolled list to a set's detail page plays as an animation.
  return (
    <html lang="en" className={radioCanadaBig.variable} data-scroll-behavior="smooth">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
