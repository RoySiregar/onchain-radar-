import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: 'OnChain Radar — Multi-chain EVM Telemetry',
  description:
    'Inspect any EVM address across Base, Arbitrum, Optimism and Base Sepolia: native balance, nonce, and live block telemetry.',
  applicationName: 'OnChain Radar',
  keywords: [
    'web3', 'EVM', 'wagmi', 'viem', 'Base', 'Arbitrum', 'Optimism',
    'blockchain explorer', 'nonce', 'balance',
  ],
  authors: [{ name: 'Roy Siregar' }],
  openGraph: {
    title: 'OnChain Radar — Multi-chain EVM Telemetry',
    description:
      'Inspect any EVM address across Base, Arbitrum, Optimism and Base Sepolia: native balance, nonce, and live block telemetry.',
    type: 'website',
    siteName: 'OnChain Radar',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OnChain Radar — Multi-chain EVM Telemetry',
    description:
      'Inspect any EVM address across Base, Arbitrum, Optimism and Base Sepolia: native balance, nonce, and live block telemetry.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#07090d] text-zinc-100 font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
