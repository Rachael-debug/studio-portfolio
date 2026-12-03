import type { Metadata, Viewport } from 'next';
import './globals.css';
import { OWNER } from '@/lib/content';

export const metadata: Metadata = {
  title: `${OWNER.name} · Portfolio`,
  description: `${OWNER.name}, ${OWNER.role}. Step into the studio.`,
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1b1a19' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Tektur:wght@500;700&family=Inter+Tight:wght@500;700&family=Inter:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
