import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['172.30.93.209'],
  turbopack: {
    // Tailwind CSS v4 needs this loader to process `@import "tailwindcss"` / `@theme`.
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
    resolveAlias: {
      '@coinbase/cdp-sdk': './src/lib/empty-module.ts',
      '@metamask/sdk': './src/lib/empty-module.ts',
    },
  },
};

export default nextConfig;
