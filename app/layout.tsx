import type { Metadata } from 'next';
import './globals.css';
import Script from 'next/script';
import { headers } from 'next/headers';
import { Analytics } from '@vercel/analytics/next';
import PiAppStudioSignIn from '@/components/PiAppStudioSignIn';
import LanguagePreferenceControl from '@/components/LanguagePreferenceControl';

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      'https://foresight-paths-mainnet-ze0ro99s-projects.vercel.app',
  ),
  icons: { icon: '/foresight-paths-observatory.webp', apple: '/foresight-paths-observatory.webp' },
  title: 'Foresight Paths Observatory — Global Intelligence & Strategic Analysis',
  description:
    'Explore Insights and Discover New Paths with source-attributed global news, geospatial event mapping, evidence analysis, scenario forecasting, and AI-assisted project reviews.',
  openGraph: {
    title: 'Foresight Paths Observatory — Global Intelligence & Strategic Analysis',
    description:
      'Explore Insights and Discover New Paths through source-attributed global signals, geospatial event maps, evidence-based analysis, and AI-assisted scenarios.',
    type: 'website',
    images: ['/foresight-paths-observatory.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Foresight Paths Observatory — Global Intelligence & Strategic Analysis',
    description:
      'Explore Insights and Discover New Paths through source-attributed global signals, geospatial event maps, evidence-based analysis, and AI-assisted scenarios.',
    images: ['/foresight-paths-observatory.webp'],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" dir="ltr">
      <head>
        <Script
          id="pi-browser-sdk"
          src="https://sdk.minepi.com/pi-sdk.js"
          strategy="beforeInteractive"
          nonce={nonce}
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#07070B] text-[#F3F4F6] antialiased selection:bg-[#9333EA]/30 selection:text-white"
      >
        {children}
        <LanguagePreferenceControl />
        <PiAppStudioSignIn />
        <Analytics />
      </body>
    </html>
  );
}
