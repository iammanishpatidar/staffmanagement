import { Providers } from '@/components/providers';
import type { Metadata } from 'next';
import NextTopLoader from 'nextjs-toploader';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'NxtEdgeAI',
  description: 'You smart learning partner',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en' suppressHydrationWarning className={inter.variable}>
      <body className={inter.className}>
        <NextTopLoader showSpinner={false} shadow={false} color='#7033ff' />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
