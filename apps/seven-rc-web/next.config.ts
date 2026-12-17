import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // E2E builds into its own dir so it can run next to a developer's `next dev` on the same app.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  transpilePackages: ['@17suit/ui', '@17suit/core', '@17suit/module-seven-reservations-club'],
  // Guest links already shared on WhatsApp/email used Spanish paths; keep them working.
  redirects() {
    return Promise.resolve([
      {
        source: '/c/:slug/reserva/:token/calendario',
        destination: '/c/:slug/booking/:token/calendar',
        permanent: true,
      },
      {
        source: '/c/:slug/reserva/:token',
        destination: '/c/:slug/booking/:token',
        permanent: true,
      },
    ]);
  },
  turbopack: {
    resolveAlias: {
      'react-native': 'react-native-web',
    },
  },
};

export default nextConfig;
