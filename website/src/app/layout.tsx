import type { Metadata } from 'next';
import { Noto_Sans_Tamil, Plus_Jakarta_Sans } from 'next/font/google';

import { HtmlLang } from '@/components/HtmlLang';

import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const tamil = Noto_Sans_Tamil({ subsets: ['tamil'], variable: '--font-tamil', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'PlayArena — Book sports courts by the hour', template: '%s · PlayArena' },
  description:
    'Book Badminton, Table Tennis, Chess and Boxing venues in Ambattur, Chennai by the hour. Pick a slot, pay online, show your ticket at the desk.',
  icons: { icon: '/images/tn-emblem.png' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${tamil.variable}`}>
      <body>
        <HtmlLang />
        {children}
      </body>
    </html>
  );
}
