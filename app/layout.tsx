import type { Metadata, Viewport } from 'next';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/dancing-script/500.css';
import '@fontsource/dancing-script/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import './globals.css';
import { birthdayConfig } from '@/config/birthday';

export const metadata: Metadata = {
  title: `For ${birthdayConfig.name} ♥`,
  description: 'Something special is waiting for you…',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#170d22',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
