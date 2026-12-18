import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: 'VisitBuddy',
  description: 'Doctor visits, notes and medical records for the whole family.',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'VisitBuddy', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#0F766E',
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-cream text-slate-900 antialiased">{children}</body>
    </html>
  );
}
